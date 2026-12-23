-- ============================================================================
-- PHASE 02 SECURITY HARDENING: PLAN-SEC-01, PLAN-SEC-02, PLAN-SEC-03, PLAN-DAT-02
-- Branch: task/PLAN-SEC-04-09
-- STATUS: STAGED FOR HUMAN REVIEW — DO NOT APPLY TO PRODUCTION WITHOUT APPROVAL
--
-- Fixes confirmed in live SQL audit (2026-12-23):
--   1. [P0][PLAN-SEC-02] rpc_verify_person_and_application:
--      - Stop trusting client-supplied `p_hub_id`; ALWAYS derive hub from `requisitions.hub_id`.
--      - When `p_person_id` is provided, verify person exists AND belongs to an allowed hub.
--      - Always insert `v_req.hub_id` into `persons` instead of `COALESCE(p_hub_id, v_req.hub_id)`.
--   2. [P0][PLAN-SEC-03][PLAN-DAT-02] rpc_reveal_person_pii:
--      - Enforce real MFA assurance level (`auth.jwt() ->> 'aal' = 'aal2'`).
--      - Enforce Fail-Closed (`RULE-DAT-12`): return error + audit DENY if decryption fails;
--        NEVER return raw/fallback ciphertext on error.
--   3. [P0][PLAN-SEC-01] Explicit least-privilege EXECUTE grants (REVOKE PUBLIC, anon).
-- ============================================================================

-- 1. Hardened rpc_reveal_person_pii (PLAN-SEC-03 MFA AAL2 + PLAN-DAT-02 Fail-Closed)
CREATE OR REPLACE FUNCTION public.rpc_reveal_person_pii(
  p_person_id TEXT,
  p_reason    TEXT DEFAULT 'OPERATIONAL_VERIFICATION'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_aal      TEXT := COALESCE(auth.jwt() ->> 'aal', 'aal1');
  v_hub_id   TEXT;
  v_key      TEXT := _fn_get_pii_key();
  v_row      person_pii%ROWTYPE;
  v_phone    TEXT;
  v_nid      TEXT;
  v_addr     TEXT;
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-12') THEN
    RETURN _fn_deny_and_log('PII_REVEAL', 'PERSON_PII', p_person_id, 'Chỉ ACT-04 hoặc ACT-12 được giải mã PII Vault.');
  END IF;

  -- PLAN-SEC-03 (RULE-SEC-05): Require verified MFA session (AAL2) for PII decryption
  IF v_aal <> 'aal2' THEN
    RETURN _fn_deny_and_log('PII_REVEAL', 'PERSON_PII', p_person_id, 'Yêu cầu xác thực MFA (AAL2) thực tế trước khi giải mã PII Vault.');
  END IF;

  SELECT hub_id INTO v_hub_id FROM persons WHERE person_id = p_person_id;
  IF v_hub_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'NOT_FOUND', 'message', 'Không tìm thấy hồ sơ người lao động.');
  END IF;
  IF NOT is_hub_allowed(v_hub_id) THEN
    RETURN _fn_deny_and_log('PII_REVEAL', 'PERSON_PII', p_person_id, 'Từ chối giải mã PII chéo Hub.');
  END IF;

  SELECT * INTO v_row FROM person_pii WHERE person_id = p_person_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PII_NOT_FOUND', 'message', 'Chưa có dữ liệu mã hóa trong PII Vault cho ' || p_person_id);
  END IF;
  IF v_row.anonymized_at IS NOT NULL OR v_row.phone_encrypted = 'ANONYMIZED' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'ANONYMIZED', 'message', 'Hồ sơ PII đã bị xóa/ẩn danh hóa theo I18.');
  END IF;

  -- PLAN-DAT-02 (RULE-DAT-12): Strictly Fail-Closed on decryption failure
  BEGIN
    v_phone := extensions.pgp_sym_decrypt(decode(v_row.phone_encrypted, 'base64'), v_key);
    v_nid := extensions.pgp_sym_decrypt(decode(v_row.national_id_enc, 'base64'), v_key);
    IF v_row.address_enc IS NOT NULL THEN
      v_addr := extensions.pgp_sym_decrypt(decode(v_row.address_enc, 'base64'), v_key);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    PERFORM _fn_append_audit(
      'HUMAN', v_user_id, v_role, 'PII_VAULT_DECRYPT_ERROR', 'PERSON_PII', p_person_id, 'DENY',
      'Giải mã PII Vault thất bại (Fail-Closed): ' || SQLSTATE,
      jsonb_build_object('reason', p_reason, 'sqlstate', SQLSTATE)
    );
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'DECRYPTION_FAILED',
      'message', 'Không thể giải mã dữ liệu PII Vault. Đã từ chối theo nguyên tắc Fail-Closed.'
    );
  END;

  PERFORM _fn_append_audit(
    'HUMAN', v_user_id, v_role, 'PII_VAULT_REVEALED', 'PERSON_PII', p_person_id, 'ALLOW',
    'Giải mã PII Vault cho ' || p_person_id || ' (' || COALESCE(p_reason, '') || ')',
    jsonb_build_object('reason', p_reason, 'aal', v_aal)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'person_id', p_person_id,
    'phone', v_phone,
    'national_id', v_nid,
    'address', v_addr
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_reveal_person_pii(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_reveal_person_pii(TEXT, TEXT) TO authenticated;

-- 2. Hardened rpc_verify_person_and_application (PLAN-SEC-02 authoritative hub scope + person check)
CREATE OR REPLACE FUNCTION public.rpc_verify_person_and_application(
  p_submission_id TEXT,
  p_person_id     TEXT DEFAULT NULL,
  p_full_name     TEXT DEFAULT NULL,
  p_phone         TEXT DEFAULT NULL,
  p_national_id   TEXT DEFAULT NULL,
  p_date_of_birth DATE DEFAULT NULL,
  p_gender        TEXT DEFAULT 'Nam',
  p_hub_id        TEXT DEFAULT NULL -- Kept for API compatibility; IGNORED for authorization & persistence
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_sub         application_submissions%ROWTYPE;
  v_req         requisitions%ROWTYPE;
  v_existing_p  persons%ROWTYPE;
  v_person_id   TEXT := NULLIF(p_person_id, '');
  v_app_id      TEXT;
  v_dup_id      TEXT;
  v_matched_pid TEXT;
  v_phone_hash  TEXT;
  v_nid_hash    TEXT;
  v_phone_mask  TEXT;
  v_nid_mask    TEXT;
  v_ver_status  TEXT := 'VERIFIED';
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-05', 'ACT-02', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('ATS_VERIFY', 'APPLICATION_SUBMISSION', p_submission_id, 'Không có quyền xác minh hồ sơ ATS.');
  END IF;

  SELECT * INTO v_sub FROM application_submissions WHERE submission_id = p_submission_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'SUBMISSION_NOT_FOUND', 'message', 'Không tìm thấy lượt nộp hồ sơ.');
  END IF;

  SELECT * INTO v_req FROM requisitions WHERE requisition_id = v_sub.requisition_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'REQUISITION_NOT_FOUND', 'message', 'Không tìm thấy đơn tuyển nguồn.');
  END IF;

  -- PLAN-SEC-02 (RULE-SEC-04): NEVER trust client-supplied p_hub_id; enforce authoritative requisition hub
  IF NOT is_hub_allowed(v_req.hub_id) THEN
    RETURN _fn_deny_and_log('ATS_VERIFY', 'APPLICATION_SUBMISSION', p_submission_id, 'Từ chối xác minh hồ sơ ngoài Hub.');
  END IF;

  -- If client references an existing person_id, verify it exists AND belongs to an allowed hub
  IF v_person_id IS NOT NULL THEN
    SELECT * INTO v_existing_p FROM persons WHERE person_id = v_person_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'PERSON_NOT_FOUND', 'message', 'Không tìm thấy hồ sơ người lao động được liên kết.');
    END IF;
    IF NOT is_hub_allowed(v_existing_p.hub_id) THEN
      RETURN _fn_deny_and_log('ATS_VERIFY', 'PERSON', v_person_id, 'Từ chối liên kết hồ sơ người lao động ngoài Hub.');
    END IF;
  END IF;

  IF p_phone IS NOT NULL AND p_phone <> '' THEN
    v_phone_hash := 'sha256:' || encode(extensions.digest(convert_to(regexp_replace(p_phone, '\D', '', 'g'), 'UTF8'), 'sha256'), 'hex');
    v_phone_mask := CASE WHEN length(p_phone) >= 7 THEN left(p_phone, 4) || '***' || right(p_phone, 3) ELSE v_sub.phone_masked END;
  ELSE
    v_phone_hash := 'sha256:' || encode(extensions.digest(convert_to(v_sub.submission_id, 'UTF8'), 'sha256'), 'hex');
    v_phone_mask := COALESCE(NULLIF(v_sub.phone_masked, ''), '0900***000');
  END IF;

  IF p_national_id IS NOT NULL AND p_national_id <> '' THEN
    v_nid_hash := 'sha256:' || encode(extensions.digest(convert_to(trim(p_national_id), 'UTF8'), 'sha256'), 'hex');
    v_nid_mask := CASE WHEN length(p_national_id) >= 6 THEN left(p_national_id, 6) || '***' || right(p_national_id, 3) ELSE '***' END;
  ELSE
    v_nid_hash := 'PENDING:' || v_sub.submission_id;
    v_nid_mask := 'Chờ xác minh';
    v_ver_status := 'PENDING_VERIFICATION';
  END IF;

  IF v_person_id IS NULL THEN
    SELECT person_id INTO v_matched_pid FROM persons
     WHERE phone_hash = v_phone_hash OR (p_national_id IS NOT NULL AND national_id_hash = v_nid_hash)
     LIMIT 1;
    IF v_matched_pid IS NOT NULL AND v_ver_status = 'VERIFIED' THEN
      SELECT * INTO v_existing_p FROM persons WHERE person_id = v_matched_pid;
      IF NOT is_hub_allowed(v_existing_p.hub_id) THEN
        RETURN _fn_deny_and_log('ATS_VERIFY', 'PERSON', v_matched_pid, 'Từ chối tự động liên kết hồ sơ trùng ngoài Hub.');
      END IF;
      v_person_id := v_matched_pid;
    ELSE
      v_person_id := _fn_gen_id('PER');
      INSERT INTO persons (
        person_id, code, full_name, phone_masked, phone_hash, national_id_masked, national_id_hash,
        date_of_birth, gender, hub_id, verification_status, source_channel
      ) VALUES (
        v_person_id, 'UV-' || substring(replace(v_person_id, 'PER-', '') from 1 for 6),
        COALESCE(NULLIF(p_full_name, ''), NULLIF(v_sub.full_name, ''), 'Ứng viên mới'),
        v_phone_mask, v_phone_hash, v_nid_mask, v_nid_hash,
        p_date_of_birth, COALESCE(p_gender, 'Nam'), v_req.hub_id, -- Always authoritative v_req.hub_id
        v_ver_status, v_sub.source_channel
      );
      IF v_matched_pid IS NOT NULL THEN
        v_dup_id := _fn_gen_id('DUP');
        INSERT INTO duplicate_candidates (duplicate_id, submission_id, primary_person_id, suspected_person_id, match_reason, confidence_pct, status)
        VALUES (v_dup_id, p_submission_id, v_matched_pid, v_person_id, 'Trùng số điện thoại khi thiếu CCCD (DL-01)', 85, 'OPEN');
      END IF;
    END IF;
  END IF;

  IF v_role IN ('ACT-04', 'ACT-12', 'ACT-14') AND p_phone IS NOT NULL AND p_national_id IS NOT NULL AND p_national_id <> '' THEN
    PERFORM rpc_ingest_person_pii(v_person_id, p_phone, p_national_id, NULL);
  END IF;

  v_app_id := _fn_gen_id('APP');
  INSERT INTO applications (
    application_id, person_id, requisition_id, jd_version_id, customer_id, hub_id, site_id,
    source_channel, partner_id, status, application_status, history
  ) VALUES (
    v_app_id, v_person_id, v_sub.requisition_id, v_sub.jd_version_id, v_req.customer_id, v_req.hub_id, v_req.site_id,
    v_sub.source_channel, v_sub.partner_id,
    CASE WHEN v_ver_status = 'VERIFIED' THEN 'RECEIVED' ELSE 'PENDING_VERIFICATION' END,
    CASE WHEN v_ver_status = 'VERIFIED' THEN 'RECEIVED' ELSE 'PENDING_VERIFICATION' END,
    jsonb_build_array(jsonb_build_object(
      'historyId', _fn_gen_id('H'), 'fromStatus', 'NEW',
      'toStatus', CASE WHEN v_ver_status = 'VERIFIED' THEN 'RECEIVED' ELSE 'PENDING_VERIFICATION' END,
      'jdVersionId', v_sub.jd_version_id, 'changedBy', v_user_id, 'changedAt', CURRENT_DATE::text
    ))
  );

  UPDATE application_submissions
     SET person_id = v_person_id,
         linked_application_id = v_app_id,
         status = CASE WHEN v_dup_id IS NOT NULL THEN 'DUPLICATE_FLAGGED' ELSE 'LINKED' END,
         updated_at = NOW()
   WHERE submission_id = p_submission_id;

  IF v_sub.consent_id IS NOT NULL THEN
    UPDATE consents SET person_id = v_person_id WHERE consent_id = v_sub.consent_id AND person_id IS NULL;
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'ATS_VERIFIED', 'APPLICATION', v_app_id, 'ALLOW',
    'Xác minh định danh & tạo hồ sơ ứng tuyển từ ' || p_submission_id,
    jsonb_build_object('person_id', v_person_id, 'hub_id', v_req.hub_id, 'duplicate_id', v_dup_id));

  RETURN jsonb_build_object(
    'ok', true,
    'person_id', v_person_id,
    'application_id', v_app_id,
    'duplicate_id', v_dup_id,
    'verification_status', v_ver_status
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_verify_person_and_application(TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_verify_person_and_application(TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT) TO authenticated;
