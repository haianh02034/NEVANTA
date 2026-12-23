-- ============================================================================
-- PHASE 02 & 03 HARDENING: PLAN-SEC-07, PLAN-DAT-04, PLAN-DAT-06, PLAN-DAT-08
-- Branch: task/PLAN-SEC-04-09
-- STATUS: STAGED FOR HUMAN REVIEW — DO NOT APPLY TO PRODUCTION WITHOUT APPROVAL
--
-- Fixes confirmed in live SQL audit (2026-12-23):
--   1. [PLAN-DAT-04] Add keyed HMAC-SHA256 helper `_fn_pii_hmac(TEXT)` backed by
--      a dedicated secret key in `private_secrets.app_keys` (`person_pii_hmac_key`).
--   2. [PLAN-SEC-07] Add server-side per-publication rate limit counter inside
--      `rpc_submit_public_application` to throttle public spam submissions.
--   3. [PLAN-DAT-06] Encrypt candidate full phone number using `pgp_sym_encrypt`
--      into `submitted_payload.phone_encrypted` so authorized recruiters do not
--      lose candidate contact info while keeping `phone_masked` in lookup columns.
--   4. [PLAN-DAT-08] Set uploaded CV metadata `sync_status = 'QUARANTINED'`
--      instead of prematurely marking `'SYNCED'` before real malware scanning.
-- ============================================================================

-- 1. Provision dedicated HMAC key (idempotent) for keyed PII hashing (PLAN-DAT-04)
INSERT INTO private_secrets.app_keys (key_name, key_value)
VALUES ('person_pii_hmac_key', encode(extensions.gen_random_bytes(32), 'hex'))
ON CONFLICT (key_name) DO NOTHING;

CREATE OR REPLACE FUNCTION public._fn_get_pii_hmac_key()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions, private_secrets, pg_temp
AS $$
  SELECT key_value FROM private_secrets.app_keys WHERE key_name = 'person_pii_hmac_key' LIMIT 1;
$$;

REVOKE EXECUTE ON FUNCTION public._fn_get_pii_hmac_key() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._fn_pii_hmac(p_input TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, private_secrets, pg_temp
AS $$
DECLARE
  v_key TEXT := public._fn_get_pii_hmac_key();
BEGIN
  IF v_key IS NULL OR v_key = '' THEN
    RAISE EXCEPTION 'Missing PII HMAC key (Fail-Closed)';
  END IF;
  RETURN 'hmac-sha256:' || encode(
    extensions.hmac(convert_to(COALESCE(p_input, ''), 'UTF8'), convert_to(v_key, 'UTF8'), 'sha256'),
    'hex'
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public._fn_pii_hmac(TEXT) FROM PUBLIC, anon, authenticated;

-- 2. Private rate-limit bucket table for public submission throttling (PLAN-SEC-07)
CREATE TABLE IF NOT EXISTS private_secrets.public_rate_limits (
  bucket_key   TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hit_count    INTEGER NOT NULL DEFAULT 1
);

REVOKE ALL ON TABLE private_secrets.public_rate_limits FROM PUBLIC, anon, authenticated;

-- 3. Hardened rpc_submit_public_application (PLAN-SEC-07 + PLAN-DAT-06 + PLAN-DAT-08)
CREATE OR REPLACE FUNCTION public.rpc_submit_public_application(
  p_publication_id   TEXT,
  p_full_name        TEXT,
  p_phone            TEXT,
  p_consent_accepted BOOLEAN,
  p_idempotency_key  TEXT,
  p_locale           TEXT DEFAULT 'vi',
  p_notice_version   TEXT DEFAULT 'I18-v1.0',
  p_file_meta        JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, private_secrets, pg_temp
AS $$
DECLARE
  v_role         TEXT := auth_nevanta_role();
  v_pub          web_publications%ROWTYPE;
  v_existing     application_submissions%ROWTYPE;
  v_consent_id   TEXT;
  v_sub_id       TEXT;
  v_receipt_id   TEXT;
  v_corr_id      TEXT;
  v_phone_mask   TEXT;
  v_phone_enc    TEXT;
  v_pii_key      TEXT := _fn_get_pii_key();
  v_file_name    TEXT := COALESCE(p_file_meta ->> 'fileName', '');
  v_file_size    BIGINT := COALESCE((p_file_meta ->> 'sizeBytes')::bigint, 0);
  v_file_content TEXT := COALESCE(p_file_meta ->> 'sampleText', '');
  v_ext          TEXT;
  v_idem_key     TEXT := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
  v_bucket_key   TEXT;
  v_hits         INTEGER;
BEGIN
  IF v_role = 'ACT-13' THEN
    RETURN _fn_deny_and_log('WEB_SUBMIT_APP', 'WEB_PUBLICATION', p_publication_id, 'ACT-13 chỉ đọc (Read-only).');
  END IF;

  IF COALESCE(p_consent_accepted, FALSE) = FALSE THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'CONSENT_REQUIRED', 'message', 'Bắt buộc đồng ý chính sách bảo vệ dữ liệu cá nhân (I18).');
  END IF;

  IF trim(COALESCE(p_full_name, '')) = '' OR trim(COALESCE(p_phone, '')) = '' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'VALIDATION_ERROR', 'message', 'Vui lòng nhập đầy đủ họ tên và số điện thoại.');
  END IF;

  -- PLAN-SEC-07: Fixed-window server-side rate limiting (max 20 submissions / minute / publication)
  v_bucket_key := 'pub:' || COALESCE(p_publication_id, 'UNKNOWN') || ':' || to_char(NOW() AT TIME ZONE 'UTC', 'YYYYMMDDHH24MI');
  INSERT INTO private_secrets.public_rate_limits (bucket_key, window_start, hit_count)
  VALUES (v_bucket_key, NOW(), 1)
  ON CONFLICT (bucket_key) DO UPDATE
    SET hit_count = private_secrets.public_rate_limits.hit_count + 1
  RETURNING hit_count INTO v_hits;

  IF v_hits > 20 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'RATE_LIMITED',
      'message', 'Hệ thống tạm giới hạn tần suất nộp hồ sơ. Vui lòng thử lại sau ít phút.'
    );
  END IF;

  IF v_file_size < 0 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_FILE_SIZE', 'message', 'Dung lượng tệp không hợp lệ (< 0).');
  END IF;

  IF v_file_size > 5242880 THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'FILE_TOO_LARGE', 'message', 'Dung lượng tệp vượt quá giới hạn 5MB.');
  END IF;

  -- File security validation (extension, <= 5MB, EICAR check)
  IF v_file_name <> '' THEN
    v_ext := lower(substring(v_file_name from '\.([^.]+)$'));
    IF v_ext IS NULL OR v_ext NOT IN ('pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png') THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_FILE_TYPE', 'message', 'Định dạng tệp CV không được hỗ trợ.');
    END IF;
    IF v_file_content ILIKE '%EICAR-STANDARD-ANTIVIRUS-TEST-FILE%' OR v_file_name ILIKE '%eicar%' THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'MALWARE_DETECTED', 'message', 'Tệp đính kèm chứa chữ ký mã độc (EICAR) — từ chối tiếp nhận.');
    END IF;
  END IF;

  SELECT * INTO v_pub FROM web_publications WHERE publication_id = p_publication_id;
  IF NOT FOUND OR v_pub.status <> 'PUBLISHED' OR v_pub.valid_to < (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'PUBLICATION_CLOSED', 'message', 'Tin tuyển dụng đã đóng, thu hồi hoặc hết hạn nhận hồ sơ.');
  END IF;

  -- Idempotency check serialized via transaction-scoped advisory lock
  IF v_idem_key IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('pub_app:' || v_idem_key));
    SELECT * INTO v_existing FROM application_submissions WHERE idempotency_key = v_idem_key LIMIT 1;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', true, 'submission_id', v_existing.submission_id, 'receipt_id', v_existing.receipt_id,
        'consent_id', v_existing.consent_id, 'correlation_id', v_existing.correlation_id, 'duplicate', true
      );
    END IF;
  END IF;

  -- PLAN-DAT-06: Fail-Closed encryption of full candidate phone number
  IF v_pii_key IS NULL OR v_pii_key = '' THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'ENCRYPTION_UNAVAILABLE', 'message', 'Không thể mã hóa thông tin liên hệ (Fail-Closed).');
  END IF;
  v_phone_enc := encode(extensions.pgp_sym_encrypt(trim(p_phone), v_pii_key), 'base64');

  v_consent_id := _fn_gen_id('CNS');
  v_sub_id     := _fn_gen_id('SUB');
  v_receipt_id := 'NVT-' || to_char(NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));
  v_corr_id    := _fn_gen_id('CORR');
  v_phone_mask := CASE WHEN length(p_phone) >= 7 THEN left(p_phone, 4) || '***' || right(p_phone, 3) ELSE '0900***000' END;

  INSERT INTO consents (consent_id, person_id, consent_type, notice_version, purpose, consent_status)
  VALUES (v_consent_id, NULL, 'RECRUITMENT_PROCESSING', COALESCE(p_notice_version, 'I18-v1.0'), 'RECRUITMENT', 'GRANTED');

  INSERT INTO application_submissions (
    submission_id, person_id, requisition_id, jd_version_id, source_channel,
    consent_accepted, consent_version, receipt_id, idempotency_key, publication_id,
    full_name, phone_masked, status, consent_id, correlation_id, locale, submitted_payload
  ) VALUES (
    v_sub_id, NULL, v_pub.requisition_id, v_pub.jd_version_id, 'WEB_DIRECT',
    TRUE, COALESCE(p_notice_version, 'I18-v1.0'), v_receipt_id, v_idem_key,
    p_publication_id, trim(p_full_name), v_phone_mask, 'RECEIVED', v_consent_id, v_corr_id, COALESCE(p_locale, 'vi'),
    jsonb_build_object(
      'full_name', trim(p_full_name),
      'phone_masked', v_phone_mask,
      'phone_encrypted', v_phone_enc,
      'phone_hmac', public._fn_pii_hmac(regexp_replace(p_phone, '\D', '', 'g')),
      'locale', COALESCE(p_locale, 'vi'),
      'file_name', NULLIF(v_file_name, '')
    )
  );

  -- PLAN-DAT-08: Never mark CV metadata SYNCED prior to real upload & malware scan
  IF v_file_name <> '' THEN
    INSERT INTO workspace_documents (doc_id, object_ref_id, object_type, title, drive_path, classification, sync_status)
    VALUES (_fn_gen_id('WSD'), v_sub_id, 'APPLICATION_SUBMISSION', v_file_name, '/NEVANTA/VAULT/QUARANTINE/' || v_sub_id || '/' || v_file_name, 'RESTRICTED', 'QUARANTINED');
  END IF;

  PERFORM _fn_emit_outbox('ATS_INT01', 'WEB_APPLICATION_RECEIVED', jsonb_build_object(
    'submission_id', v_sub_id, 'receipt_id', v_receipt_id, 'correlation_id', v_corr_id,
    'publication_id', p_publication_id, 'requisition_id', v_pub.requisition_id
  ));

  PERFORM _fn_append_audit('SYSTEM', 'PUBLIC_WEB', 'ACT-16', 'WEB_APPLICATION_SUBMITTED', 'APPLICATION_SUBMISSION', v_sub_id, 'ALLOW',
    'Tiếp nhận ứng tuyển trực tuyến ' || v_receipt_id || ' (đã mã hóa SĐT gốc, không lưu PII thô).',
    jsonb_build_object('receipt_id', v_receipt_id, 'correlation_id', v_corr_id));

  RETURN jsonb_build_object(
    'ok', true, 'submission_id', v_sub_id, 'receipt_id', v_receipt_id,
    'consent_id', v_consent_id, 'correlation_id', v_corr_id, 'duplicate', false
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_submit_public_application(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
