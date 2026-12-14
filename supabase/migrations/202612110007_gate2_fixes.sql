-- ============================================================================
-- NEVANTA Database Migration 0007: Gate 2 Security, State-Machine & RPC Repairs
-- ============================================================================
-- Additive migration on top of 202612110005 & 202612110006 (already applied on
-- remote cqhdivxbfupocoidmjqx). Addresses all Gate 2 findings:
--   1. ACT-13 & Role Guards on RUN_EXPORT + EXPIRE_SCAN (G2-R1 F1/F2, G2-C1 F1)
--   2. Block Two-Hop Terminal Application State Bypass (G2-C1 F2)
--   3. UC-24 6th Store Purge for CV & Support workspace_documents (G2-C1 F3)
--   4. Public Application Concurrency Lock & Negative File Size Guard (G2-C1 F4/F5)
--   5. Cross-Customer Transfer K03A Isolation (G2-C2 RPC-1, A05-3)
--   6. Dual-Unverified K03A Observation Fix (G2-C2 RPC-6, A05-4)
--   7. Snapshot Adjustment Line Metric Sync & Outbox Routing (G2-C2 RPC-2, A04-5)
--   8. Rubric Non-Negative Weight Validation & CHECK Constraint (G2-C2 RPC-3, UC-14)
--   9. Batch Ingest Aggregate Counts from integration_batch_lines (G2-C2 RPC-4)
--  10. Cost Allocation Zero-Denominator Handling (G2-C2 RPC-5, TC-U08-05)
--  11. Silent PII Deny Cleanup in rpc_verify_person_and_application (G2-R1 F3)
--  12. Explicit REVOKE / GRANT on all recreated functions
-- ============================================================================

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. Schema Additions & Constraints (Items 5 & 8)
-- ----------------------------------------------------------------------------
ALTER TABLE checkpoints
  ADD COLUMN IF NOT EXISTS k03a_eligible BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE checkpoints cp
   SET k03a_eligible = FALSE
 WHERE k03a_eligible = TRUE
   AND EXISTS (
     SELECT 1
       FROM placement_transitions pt
       JOIN placements p_old ON p_old.placement_id = pt.old_placement_id
       JOIN placements p_new ON p_new.placement_id = pt.new_placement_id
      WHERE p_new.placement_id = cp.placement_id
        AND p_old.customer_id <> p_new.customer_id
   );

ALTER TABLE job_rubrics
  DROP CONSTRAINT IF EXISTS chk_job_rubrics_weights_nonneg;
ALTER TABLE job_rubrics
  ADD CONSTRAINT chk_job_rubrics_weights_nonneg
  CHECK (
    skill_weight >= 0
    AND effort_weight >= 0
    AND responsibility_weight >= 0
    AND condition_weight >= 0
  );

-- ----------------------------------------------------------------------------
-- 2. Application State Machine Trigger Guard (Item 2)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_applications_guard_and_sync()
RETURNS TRIGGER AS $$
DECLARE
  v_target TEXT;
BEGIN
  IF NEW.application_status IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.application_status IS DISTINCT FROM OLD.application_status) THEN
    NEW.status := NEW.application_status;
  ELSE
    NEW.application_status := NEW.status;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_target := NEW.application_status;
    IF OLD.status IN ('REJECTED', 'WITHDRAWN', 'OFFER_EXPIRED', 'MERGED')
       AND v_target IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'State violation: terminal application status (%) cannot transition to %', OLD.status, v_target;
    END IF;

    IF OLD.status = 'NO_SHOW'
       AND v_target IS DISTINCT FROM OLD.status
       AND v_target NOT IN ('INTERVIEWING', 'REJECTED', 'WITHDRAWN') THEN
      RAISE EXCEPTION 'State violation: terminal/NO_SHOW application status (%) cannot transition to %', OLD.status, v_target;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 3. Public Application Concurrency & File Size Guard (Item 4)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_submit_public_application(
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
SET search_path = public, extensions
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
  v_file_name    TEXT := COALESCE(p_file_meta ->> 'fileName', '');
  v_file_size    BIGINT := COALESCE((p_file_meta ->> 'sizeBytes')::bigint, 0);
  v_file_content TEXT := COALESCE(p_file_meta ->> 'sampleText', '');
  v_ext          TEXT;
  v_idem_key     TEXT := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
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
  IF NOT FOUND OR v_pub.status <> 'PUBLISHED' OR v_pub.valid_to < CURRENT_DATE THEN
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
    jsonb_build_object('full_name', trim(p_full_name), 'phone_masked', v_phone_mask, 'locale', COALESCE(p_locale, 'vi'), 'file_name', NULLIF(v_file_name, ''))
  );

  IF v_file_name <> '' THEN
    INSERT INTO workspace_documents (doc_id, object_ref_id, object_type, title, drive_path, classification, sync_status)
    VALUES (_fn_gen_id('WSD'), v_sub_id, 'APPLICATION_SUBMISSION', v_file_name, '/NEVANTA/VAULT/SUBMISSIONS/' || v_sub_id || '/' || v_file_name, 'RESTRICTED', 'SYNCED');
  END IF;

  PERFORM _fn_emit_outbox('ATS_INT01', 'WEB_APPLICATION_RECEIVED', jsonb_build_object(
    'submission_id', v_sub_id, 'receipt_id', v_receipt_id, 'correlation_id', v_corr_id,
    'publication_id', p_publication_id, 'requisition_id', v_pub.requisition_id
  ));

  PERFORM _fn_append_audit('SYSTEM', 'PUBLIC_WEB', 'ACT-16', 'WEB_APPLICATION_SUBMITTED', 'APPLICATION_SUBMISSION', v_sub_id, 'ALLOW',
    'Tiếp nhận ứng tuyển trực tuyến ' || v_receipt_id || ' (không lưu PII thô).',
    jsonb_build_object('receipt_id', v_receipt_id, 'correlation_id', v_corr_id));

  RETURN jsonb_build_object(
    'ok', true, 'submission_id', v_sub_id, 'receipt_id', v_receipt_id,
    'consent_id', v_consent_id, 'correlation_id', v_corr_id, 'duplicate', false
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Silent PII Deny Cleanup in rpc_verify_person_and_application (Item 11)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_verify_person_and_application(
  p_submission_id TEXT,
  p_person_id     TEXT DEFAULT NULL,
  p_full_name     TEXT DEFAULT NULL,
  p_phone         TEXT DEFAULT NULL,
  p_national_id   TEXT DEFAULT NULL,
  p_date_of_birth DATE DEFAULT NULL,
  p_gender        TEXT DEFAULT 'Nam',
  p_hub_id        TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_sub         application_submissions%ROWTYPE;
  v_req         requisitions%ROWTYPE;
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
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy lượt nộp hồ sơ.');
  END IF;
  SELECT * INTO v_req FROM requisitions WHERE requisition_id = v_sub.requisition_id;
  IF NOT is_hub_allowed(COALESCE(p_hub_id, v_req.hub_id)) THEN
    RETURN _fn_deny_and_log('ATS_VERIFY', 'APPLICATION_SUBMISSION', p_submission_id, 'Từ chối xác minh hồ sơ ngoài Hub.');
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
    SELECT person_id INTO v_matched_pid FROM persons WHERE phone_hash = v_phone_hash OR (p_national_id IS NOT NULL AND national_id_hash = v_nid_hash) LIMIT 1;
    IF v_matched_pid IS NOT NULL AND v_ver_status = 'VERIFIED' THEN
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
        p_date_of_birth, COALESCE(p_gender, 'Nam'), COALESCE(p_hub_id, v_req.hub_id),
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

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'ATS_APPLICATION_VERIFIED', 'APPLICATION', v_app_id, 'ALLOW',
    'Liên kết lượt nộp ' || p_submission_id || ' -> ' || v_person_id || ' (' || v_ver_status || ').');

  RETURN jsonb_build_object('ok', true, 'person_id', v_person_id, 'application_id', v_app_id,
    'duplicate_candidate_id', v_dup_id, 'verification_status', v_ver_status);
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Application Advance RPC State Guard (Item 2)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_advance_application(
  p_application_id TEXT,
  p_to_status      TEXT,
  p_note           TEXT DEFAULT '',
  p_payload        JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role       TEXT := auth_nevanta_role();
  v_user_id    TEXT := auth_nevanta_user_id();
  v_app        applications%ROWTYPE;
  v_appt_id    TEXT;
  v_offer_id   TEXT;
  v_hist_item  JSONB;
  v_next_no    INTEGER;
  v_resched_id TEXT;
BEGIN
  IF v_role NOT IN ('ACT-04', 'ACT-05', 'ACT-02', 'ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('ATS_ADVANCE', 'APPLICATION', p_application_id, 'Không có quyền cập nhật trạng thái ứng tuyển.');
  END IF;

  SELECT * INTO v_app FROM applications WHERE application_id = p_application_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy hồ sơ ứng tuyển.');
  END IF;
  IF NOT is_hub_allowed(v_app.hub_id) THEN
    RETURN _fn_deny_and_log('ATS_ADVANCE', 'APPLICATION', p_application_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF v_app.status IN ('REJECTED', 'WITHDRAWN', 'OFFER_EXPIRED', 'MERGED')
     AND p_to_status IS DISTINCT FROM v_app.status THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'TERMINAL_STATE_LOCKED',
      'message', 'Hồ sơ đã ở trạng thái kết thúc (' || v_app.status || '), không thể chuyển sang ' || p_to_status || '.'
    );
  END IF;

  IF v_app.status = 'NO_SHOW'
     AND p_to_status IS DISTINCT FROM v_app.status
     AND p_to_status NOT IN ('INTERVIEWING', 'REJECTED', 'WITHDRAWN') THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'TERMINAL_STATE_LOCKED',
      'message', 'Hồ sơ NO_SHOW chỉ được chuyển sang INTERVIEWING (hẹn lại), REJECTED hoặc WITHDRAWN.'
    );
  END IF;

  IF p_to_status = 'SCREENING' THEN
    INSERT INTO application_screenings (screening_id, application_id, screened_by, screening_result, notes)
    VALUES (_fn_gen_id('SCR'), p_application_id, v_user_id, COALESCE(p_payload ->> 'screening_result', 'PASS'), COALESCE(p_note, ''));
  ELSIF p_to_status = 'INTERVIEWING' THEN
    SELECT COALESCE(MAX(appointment_no), 0) + 1 INTO v_next_no FROM interview_appointments WHERE application_id = p_application_id;
    v_appt_id := _fn_gen_id('APT');
    v_resched_id := NULLIF(trim(COALESCE(p_payload ->> 'rescheduled_from_id', '')), '');
    INSERT INTO interview_appointments (
      appointment_id, application_id, jd_version_id, rescheduled_from_id, appointment_no,
      scheduled_at, location, appointment_status, attendance_status, created_by
    ) VALUES (
      v_appt_id, p_application_id, v_app.jd_version_id, v_resched_id, v_next_no,
      COALESCE((p_payload ->> 'scheduled_at')::timestamptz, NOW() + INTERVAL '1 day'),
      COALESCE(p_payload ->> 'location', 'Nhà máy / Hub'), 'SCHEDULED', 'PENDING', v_user_id
    );
  ELSIF p_to_status = 'NO_SHOW' THEN
    UPDATE interview_appointments
       SET attendance_status = 'NO_SHOW', appointment_status = 'COMPLETED', updated_at = NOW()
     WHERE application_id = p_application_id AND appointment_status = 'SCHEDULED';
  ELSIF p_to_status = 'OFFERED' THEN
    v_offer_id := _fn_gen_id('OFR');
    INSERT INTO offers (offer_id, application_id, offered_salary, offer_status, expires_at)
    VALUES (v_offer_id, p_application_id, COALESCE((p_payload ->> 'offer_salary')::bigint, 10000000), 'ISSUED',
      COALESCE((p_payload ->> 'expires_at')::timestamptz, NOW() + INTERVAL '7 days'));
  ELSIF p_to_status = 'OFFER_ACCEPTED' THEN
    UPDATE offers SET offer_status = 'ACCEPTED', updated_at = NOW()
     WHERE application_id = p_application_id AND offer_status = 'ISSUED';
    INSERT INTO offer_responses (response_id, offer_id, response)
    SELECT _fn_gen_id('OFRR'), offer_id, 'ACCEPTED' FROM offers WHERE application_id = p_application_id ORDER BY created_at DESC LIMIT 1;
  END IF;

  INSERT INTO application_status_history (status_history_id, application_id, jd_version_id, old_status, new_status, changed_by, reason)
  VALUES (_fn_gen_id('ASH'), p_application_id, v_app.jd_version_id, v_app.status, p_to_status, v_user_id, COALESCE(p_note, ''));

  v_hist_item := jsonb_build_object(
    'historyId', _fn_gen_id('H'), 'fromStatus', v_app.status, 'toStatus', p_to_status,
    'jdVersionId', v_app.jd_version_id, 'changedBy', v_user_id, 'changedAt', CURRENT_DATE::text, 'note', COALESCE(p_note, '')
  );

  UPDATE applications
     SET status = p_to_status,
         application_status = p_to_status,
         interview_date = COALESCE((p_payload ->> 'interview_date')::date, interview_date),
         offer_salary = COALESCE((p_payload ->> 'offer_salary')::bigint, offer_salary),
         history = history || jsonb_build_array(v_hist_item),
         updated_at = NOW()
   WHERE application_id = p_application_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'APPLICATION_STATUS_UPDATED', 'APPLICATION', p_application_id, 'ALLOW',
    'Chuyển trạng thái ' || v_app.status || ' -> ' || p_to_status);

  RETURN jsonb_build_object('ok', true, 'application_id', p_application_id, 'application_status', p_to_status,
    'appointment_id', v_appt_id, 'offer_id', v_offer_id);
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Rubric Non-Negative Weight Validation (Item 8)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_update_rubric(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role       TEXT := auth_nevanta_role();
  v_user_id    TEXT := auth_nevanta_user_id();
  v_act        TEXT := upper(p_action);
  v_rubric_id  TEXT := p_payload ->> 'rubric_id';
  v_w_skill    NUMERIC;
  v_w_eff      NUMERIC;
  v_w_resp     NUMERIC;
  v_w_cond     NUMERIC;
  v_w_sum      NUMERIC;
  v_app_id     TEXT;
  v_jv_id      TEXT;
BEGIN
  IF v_act IN ('CREATE', 'UPDATE_WEIGHTS', 'SANDBOX_TEST', 'SCORE_JOB') AND v_role NOT IN ('ACT-03', 'ACT-12') THEN
    RETURN _fn_deny_and_log('RUBRIC_UPDATE', 'JOB_RUBRIC', COALESCE(v_rubric_id, 'NEW'), 'Chỉ ACT-03 hoặc ACT-12 được tạo/sửa Rubric.');
  END IF;
  IF v_act = 'APPROVE' AND v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('RUBRIC_APPROVE', 'JOB_RUBRIC', v_rubric_id, 'Chỉ Trưởng dự án (ACT-12) được phê duyệt kích hoạt Rubric (UC-14).');
  END IF;

  IF v_act = 'CREATE' THEN
    v_w_skill := COALESCE((p_payload ->> 'skill_weight')::numeric, 25);
    v_w_eff   := COALESCE((p_payload ->> 'effort_weight')::numeric, 25);
    v_w_resp  := COALESCE((p_payload ->> 'responsibility_weight')::numeric, 25);
    v_w_cond  := COALESCE((p_payload ->> 'condition_weight')::numeric, 25);

    IF v_w_skill < 0 OR v_w_eff < 0 OR v_w_resp < 0 OR v_w_cond < 0 THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_WEIGHTS', 'message', 'Trọng số mỗi yếu tố Rubric phải >= 0.');
    END IF;

    v_w_sum := v_w_skill + v_w_eff + v_w_resp + v_w_cond;
    IF v_w_sum <> 100 THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_WEIGHTS', 'message', 'Tổng 4 trọng số Rubric phải bằng 100 (hiện tại: ' || v_w_sum || ').');
    END IF;

    v_rubric_id := COALESCE(NULLIF(v_rubric_id, ''), _fn_gen_id('RUB'));
    INSERT INTO job_rubrics (
      rubric_id, name, version, criteria, job_catalog_code, occupation_group, version_no,
      skill_weight, effort_weight, responsibility_weight, condition_weight,
      skill_score, effort_score, responsibility_score, condition_score, total_score,
      status, effective_from, effective_to
    ) VALUES (
      v_rubric_id, COALESCE(p_payload ->> 'name', 'Rubric 4 yếu tố'), COALESCE(p_payload ->> 'version', 'v1.0'),
      COALESCE(p_payload -> 'criteria', '{}'::jsonb), p_payload ->> 'job_catalog_code',
      COALESCE(p_payload ->> 'occupation_group', 'PRODUCTION'), COALESCE((p_payload ->> 'version_no')::int, 1),
      v_w_skill, v_w_eff, v_w_resp, v_w_cond,
      COALESCE((p_payload ->> 'skill_score')::numeric, 25), COALESCE((p_payload ->> 'effort_score')::numeric, 25),
      COALESCE((p_payload ->> 'responsibility_score')::numeric, 25), COALESCE((p_payload ->> 'condition_score')::numeric, 25),
      COALESCE((p_payload ->> 'total_score')::numeric, 100), 'DRAFT',
      COALESCE((p_payload ->> 'effective_from')::date, CURRENT_DATE), (p_payload ->> 'effective_to')::date
    );
  ELSIF v_act = 'UPDATE_WEIGHTS' THEN
    v_w_skill := (p_payload ->> 'skill_weight')::numeric;
    v_w_eff   := (p_payload ->> 'effort_weight')::numeric;
    v_w_resp  := (p_payload ->> 'responsibility_weight')::numeric;
    v_w_cond  := (p_payload ->> 'condition_weight')::numeric;

    IF v_w_skill IS NULL OR v_w_eff IS NULL OR v_w_resp IS NULL OR v_w_cond IS NULL
       OR v_w_skill < 0 OR v_w_eff < 0 OR v_w_resp < 0 OR v_w_cond < 0 THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_WEIGHTS', 'message', 'Trọng số mỗi yếu tố Rubric phải >= 0.');
    END IF;

    v_w_sum := v_w_skill + v_w_eff + v_w_resp + v_w_cond;
    IF v_w_sum <> 100 THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_WEIGHTS', 'message', 'Tổng trọng số 4 yếu tố phải bằng đúng 100.');
    END IF;

    UPDATE job_rubrics
       SET skill_weight = v_w_skill,
           effort_weight = v_w_eff,
           responsibility_weight = v_w_resp,
           condition_weight = v_w_cond,
           updated_at = NOW()
     WHERE rubric_id = v_rubric_id;
  ELSIF v_act = 'SANDBOX_TEST' THEN
    UPDATE job_rubrics SET status = 'SANDBOX_TESTED', updated_at = NOW() WHERE rubric_id = v_rubric_id;
  ELSIF v_act = 'APPROVE' THEN
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'JOB_RUBRIC', v_rubric_id, 'usr-ops-huu', 'APPROVED', 'Kích hoạt Rubric 4 yếu tố', NOW());
    INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
    VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', 'Duyệt Rubric', NOW());
    UPDATE job_rubrics SET status = 'ACTIVE', approved_by = v_user_id, approval_id = v_app_id, updated_at = NOW() WHERE rubric_id = v_rubric_id;
  ELSIF v_act = 'SCORE_JOB' THEN
    v_jv_id := _fn_gen_id('JVS');
    INSERT INTO job_value_scores (job_value_id, job_id, rubric_id, skill_score, effort_score, responsibility_score, condition_score, total_score)
    VALUES (
      v_jv_id, p_payload ->> 'job_id', v_rubric_id,
      COALESCE((p_payload ->> 'skill_score')::int, 25), COALESCE((p_payload ->> 'effort_score')::int, 25),
      COALESCE((p_payload ->> 'responsibility_score')::int, 25), COALESCE((p_payload ->> 'condition_score')::int, 25),
      COALESCE((p_payload ->> 'skill_score')::int, 25) + COALESCE((p_payload ->> 'effort_score')::int, 25)
      + COALESCE((p_payload ->> 'responsibility_score')::int, 25) + COALESCE((p_payload ->> 'condition_score')::int, 25)
    );
  END IF;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'JOB_RUBRIC_' || v_act, 'JOB_RUBRIC', COALESCE(v_rubric_id, v_jv_id), 'ALLOW',
    'Thực thi ' || v_act || ' trên Rubric ' || COALESCE(v_rubric_id, ''));

  RETURN jsonb_build_object('ok', true, 'rubric_id', v_rubric_id, 'status', COALESCE((SELECT status FROM job_rubrics WHERE rubric_id = v_rubric_id), 'ACTIVE'), 'job_value_id', v_jv_id);
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. Cross-Customer Transfer K03A Isolation & Dual-Unverified K03A Fix (Items 5 & 6)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_transfer_placement(
  p_old_placement_id   TEXT,
  p_new_site_id        TEXT,
  p_new_requisition_id TEXT DEFAULT NULL,
  p_reason             TEXT DEFAULT 'Chuyển xưởng nội bộ'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role        TEXT := auth_nevanta_role();
  v_user_id     TEXT := auth_nevanta_user_id();
  v_old         placements%ROWTYPE;
  v_new_site    sites%ROWTYPE;
  v_new_plc_id  TEXT := _fn_gen_id('PLC');
  v_trans_id    TEXT := _fn_gen_id('TRN');
  v_app_id      TEXT := _fn_gen_id('APR');
  v_same_cust   BOOLEAN;
BEGIN
  IF v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('PLACEMENT_TRANSFER', 'PLACEMENT', p_old_placement_id, 'Chuyển việc nội bộ bắt buộc Trưởng dự án (ACT-12) phê duyệt (UC-16).');
  END IF;
  SELECT * INTO v_old FROM placements WHERE placement_id = p_old_placement_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy lần việc gốc.');
  END IF;
  SELECT * INTO v_new_site FROM sites WHERE site_id = p_new_site_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy nhà máy đích.');
  END IF;

  v_same_cust := (v_old.customer_id = v_new_site.customer_id);

  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'PLACEMENT_TRANSITION', p_old_placement_id, 'usr-ons-01', 'APPROVED', COALESCE(p_reason, 'Chuyển xưởng nội bộ'), NOW());
  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', COALESCE(p_reason, 'Duyệt chuyển việc'), NOW());

  UPDATE placements SET status = 'TRANSFERRED_INTERNAL', updated_at = NOW() WHERE placement_id = p_old_placement_id;

  INSERT INTO placements (
    placement_id, cohort_id, cohort_member_id, d1_proposal_id, application_id, person_id,
    customer_id, site_id, hub_id, requisition_id, old_placement_id, d1_date, status
  ) VALUES (
    v_new_plc_id, v_old.cohort_id, v_old.cohort_member_id, v_old.d1_proposal_id, v_old.application_id, v_old.person_id,
    v_new_site.customer_id, v_new_site.site_id, v_new_site.hub_id, COALESCE(p_new_requisition_id, v_old.requisition_id),
    p_old_placement_id, v_old.d1_date, 'ACTIVE'
  );

  INSERT INTO placement_transitions (transition_id, old_placement_id, new_placement_id, transition_reason, approval_id)
  VALUES (v_trans_id, p_old_placement_id, v_new_plc_id, COALESCE(p_reason, ''), v_app_id);

  -- A05-3: Update existing checkpoints in place; cross-customer transfer loses K03A eligibility (K03B only)
  UPDATE checkpoints
     SET placement_id = v_new_plc_id,
         customer_id = v_new_site.customer_id,
         hub_id = v_new_site.hub_id,
         k03a_eligible = CASE WHEN v_same_cust THEN k03a_eligible ELSE FALSE END,
         k03a_status = CASE WHEN v_same_cust THEN k03a_status ELSE 'NOT_ACHIEVED' END,
         updated_at = NOW()
   WHERE (v_old.cohort_member_id IS NOT NULL AND cohort_member_id = v_old.cohort_member_id)
      OR placement_id = p_old_placement_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PLACEMENT_TRANSFERRED_INTERNAL', 'PLACEMENT', v_new_plc_id, 'ALLOW',
    'Chuyển nội bộ ' || p_old_placement_id || ' -> ' || v_new_plc_id || ' (same_customer=' || v_same_cust::text || ', bảo toàn D1=' || v_old.d1_date::text || ').');

  RETURN jsonb_build_object('ok', true, 'transition_id', v_trans_id, 'new_placement_id', v_new_plc_id,
    'same_customer', v_same_cust, 'k03a_preserved', v_same_cust);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_record_checkpoint_observation(
  p_checkpoint_id                TEXT,
  p_observer_type                TEXT,
  p_working_at_original_customer BOOLEAN,
  p_working_anywhere             BOOLEAN,
  p_has_verified_evidence        BOOLEAN,
  p_on_behalf_of                 TEXT,
  p_intake_channel               TEXT,
  p_note                         TEXT DEFAULT '',
  p_evidence_id                  TEXT DEFAULT NULL,
  p_effective_date               DATE DEFAULT NULL,
  p_end_date                     DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role          TEXT := auth_nevanta_role();
  v_user_id       TEXT := auth_nevanta_user_id();
  v_cp            checkpoints%ROWTYPE;
  v_obs_id        TEXT := _fn_gen_id('OBS');
  v_side          TEXT;
  v_cust_obs      checkpoint_observations%ROWTYPE;
  v_work_obs      checkpoint_observations%ROWTYPE;
  v_has_cust      BOOLEAN := FALSE;
  v_has_work      BOOLEAN := FALSE;
  v_k03a          TEXT;
  v_k03b          TEXT;
  v_mode          TEXT := 'PENDING';
  v_cp_status     TEXT := 'OBSERVED';
  v_note          TEXT := 'Đang chờ đủ phản hồi hai phía.';
  v_conc_by       TEXT := NULL;
  v_k03a_eligible BOOLEAN := TRUE;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-02', 'ACT-03', 'ACT-05', 'ACT-12') THEN
    RETURN _fn_deny_and_log('DX_OBSERVATION', 'CHECKPOINT', p_checkpoint_id, 'Không có quyền ghi nhận quan sát mốc Dx.');
  END IF;
  SELECT * INTO v_cp FROM checkpoints WHERE checkpoint_id = p_checkpoint_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy mốc Dx.');
  END IF;
  IF NOT is_hub_allowed(v_cp.hub_id) THEN
    RETURN _fn_deny_and_log('DX_OBSERVATION', 'CHECKPOINT', p_checkpoint_id, 'Từ chối thao tác chéo Hub.');
  END IF;

  IF p_effective_date IS NOT NULL AND p_effective_date > v_cp.due_date THEN
    RETURN jsonb_build_object('ok', false, 'error_code', 'INVALID_EFFECTIVE_DATE',
      'message', 'Ngày hiệu lực việc làm (' || p_effective_date::text || ') lớn hơn ngày mốc (' || v_cp.due_date::text || ') — không đủ điều kiện tính tại Dx (TC-U06-03).');
  END IF;

  v_k03a_eligible := COALESCE(v_cp.k03a_eligible, TRUE)
    AND NOT EXISTS (
      SELECT 1
        FROM placement_transitions pt
        JOIN placements p_old ON p_old.placement_id = pt.old_placement_id
        JOIN placements p_new ON p_new.placement_id = pt.new_placement_id
       WHERE p_new.placement_id = v_cp.placement_id
         AND p_old.customer_id <> p_new.customer_id
    );

  v_side := CASE WHEN upper(p_observer_type) IN ('CUSTOMER', 'EMPLOYER') THEN 'EMPLOYER' ELSE 'WORKER' END;

  INSERT INTO checkpoint_observations (
    observation_id, checkpoint_id, person_id, side, observed_status, intake_channel,
    recorded_by, on_behalf_of, note, working_at_original_customer, working_anywhere,
    has_verified_evidence, evidence_id, employment_effective_date, employment_end_date,
    is_self_reported_unverified
  ) VALUES (
    v_obs_id, p_checkpoint_id, v_cp.person_id, v_side,
    CASE WHEN p_working_anywhere OR p_working_at_original_customer THEN 'WORKING' ELSE 'RESIGNED' END,
    p_intake_channel, v_user_id, p_on_behalf_of, COALESCE(p_note, ''),
    p_working_at_original_customer, p_working_anywhere, p_has_verified_evidence,
    NULLIF(p_evidence_id, ''), p_effective_date, p_end_date,
    (v_side = 'WORKER' AND p_working_anywhere AND NOT p_has_verified_evidence)
  );

  SELECT * INTO v_cust_obs FROM checkpoint_observations WHERE checkpoint_id = p_checkpoint_id AND side = 'EMPLOYER' ORDER BY recorded_at DESC LIMIT 1;
  v_has_cust := FOUND;
  SELECT * INTO v_work_obs FROM checkpoint_observations WHERE checkpoint_id = p_checkpoint_id AND side = 'WORKER' ORDER BY recorded_at DESC LIMIT 1;
  v_has_work := FOUND;

  v_k03a := v_cp.k03a_status;
  v_k03b := v_cp.k03b_status;

  IF v_has_cust AND v_has_work THEN
    IF v_cust_obs.working_at_original_customer AND v_work_obs.working_at_original_customer AND v_cust_obs.has_verified_evidence THEN
      v_k03a := CASE WHEN v_k03a_eligible THEN 'ACHIEVED' ELSE 'NOT_ACHIEVED' END;
      v_k03b := 'ACHIEVED';
      v_mode := 'AUTO_CONFIRMED';
      v_cp_status := 'CONCLUDED';
      v_conc_by := 'SYSTEM_AUTO';
      v_note := CASE
                  WHEN v_k03a_eligible THEN 'Hai phía khớp hoàn toàn -> Hệ thống tự xác nhận theo A05-4.'
                  ELSE 'Hai phía khớp tại khách hàng mới -> K03B Đạt, K03A Không đạt do chuyển khác khách hàng (A05-3).'
                END;
    ELSIF NOT v_cust_obs.working_at_original_customer AND NOT v_work_obs.working_anywhere THEN
      v_k03a := 'NOT_ACHIEVED';
      v_k03b := 'NOT_ACHIEVED';
      v_mode := 'AUTO_CONFIRMED';
      v_cp_status := 'CONCLUDED';
      v_conc_by := 'SYSTEM_AUTO';
      v_note := 'Hai phía khớp không còn làm việc -> Tự động chốt Không đạt.';
    ELSE
      -- Dual-unverified (working_at_original_customer = true without verified evidence) MUST NOT auto-achieve K03A
      v_k03a := CASE
                  WHEN NOT v_k03a_eligible THEN 'NOT_ACHIEVED'
                  WHEN v_cust_obs.working_at_original_customer AND v_work_obs.working_at_original_customer THEN 'PENDING_VERIFICATION'
                  WHEN NOT v_cust_obs.working_at_original_customer AND NOT v_work_obs.working_at_original_customer THEN 'NOT_ACHIEVED'
                  ELSE 'DISCREPANCY'
                END;
      v_k03b := CASE WHEN v_work_obs.working_anywhere THEN
                  (CASE WHEN v_work_obs.has_verified_evidence THEN 'ACHIEVED' ELSE 'PENDING_VERIFICATION' END)
                ELSE 'NOT_ACHIEVED' END;
      v_mode := 'EXCEPTION_QUEUE';
      v_cp_status := 'OBSERVED';
      v_note := CASE WHEN NOT v_work_obs.has_verified_evidence OR NOT v_cust_obs.has_verified_evidence
                     THEN 'Tự khai chưa đủ bằng chứng (I17) -> Hàng chờ ngoại lệ.'
                     ELSE 'Sai lệch hoặc việc làm ngoài -> Hàng chờ ngoại lệ ACT-03/ACT-12.' END;

      INSERT INTO exception_queue (exception_id, source, entity_type, object_id, hub_id, severity, error_code, message, owner_id, due_at, status)
      VALUES (_fn_gen_id('EXC'), 'K03_RECONCILIATION', 'CHECKPOINT', p_checkpoint_id, v_cp.hub_id, 'HIGH',
        CASE WHEN NOT v_work_obs.has_verified_evidence OR NOT v_cust_obs.has_verified_evidence THEN 'K03B_UNVERIFIED_I17' ELSE 'K03_DISCREPANCY' END,
        v_note, 'usr-ops-huu', NOW() + INTERVAL '5 days', 'OPEN')
      ON CONFLICT DO NOTHING;
    END IF;

    INSERT INTO checkpoint_conclusions (conclusion_id, checkpoint_id, entered_by, metric_code, conclusion_code, conclusion_status, conclusion_reason)
    VALUES
      (_fn_gen_id('CONC'), p_checkpoint_id, v_user_id, 'K03A', v_k03a,
        CASE WHEN v_mode = 'AUTO_CONFIRMED' THEN 'AUTO_CONFIRMED' ELSE 'PENDING_APPROVAL' END, v_note),
      (_fn_gen_id('CONC'), p_checkpoint_id, v_user_id, 'K03B', v_k03b,
        CASE WHEN v_mode = 'AUTO_CONFIRMED' THEN 'AUTO_CONFIRMED' ELSE 'PENDING_APPROVAL' END, v_note);
  END IF;

  UPDATE checkpoints
     SET k03a_eligible = v_k03a_eligible,
         k03a_status = v_k03a,
         k03b_status = v_k03b,
         reconciliation_mode = v_mode,
         checkpoint_status = v_cp_status,
         conclusion_note = v_note,
         concluded_by = v_conc_by,
         updated_at = NOW()
   WHERE checkpoint_id = p_checkpoint_id;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DX_OBSERVATION_RECORDED', 'CHECKPOINT', p_checkpoint_id, 'ALLOW',
    'Ghi nhận quan sát ' || v_side || ' trên ' || p_checkpoint_id || ' -> ' || v_mode || ' (K03A=' || v_k03a || ', K03B=' || v_k03b || ').');

  RETURN jsonb_build_object('ok', true, 'observation_id', v_obs_id, 'reconciliation_mode', v_mode, 'k03a_status', v_k03a, 'k03b_status', v_k03b);
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. Cost Allocation Zero-Denominator Handling (Item 10)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_allocate_costs(
  p_cost_id     TEXT,
  p_period_code TEXT DEFAULT 'Q1/2027'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_cost      cost_records%ROWTYPE;
  v_rule_id   TEXT;
  v_start_cnt INTEGER;
  v_ret_cnt   INTEGER;
  v_plc       RECORD;
  v_alloc_ids TEXT[] := ARRAY[]::TEXT[];
  v_aid       TEXT;
BEGIN
  IF v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12', 'ACT-15') THEN
    RETURN _fn_deny_and_log('COST_ALLOCATE', 'COST_RECORD', p_cost_id, 'Không có quyền phân bổ chi phí.');
  END IF;
  SELECT * INTO v_cost FROM cost_records WHERE cost_id = p_cost_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy khoản chi phí.');
  END IF;
  IF v_cost.evidence_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chi phí thiếu chứng từ (evidence_id) không được đưa vào phân bổ kỳ.');
  END IF;

  SELECT cost_rule_id INTO v_rule_id
    FROM cost_allocation_rules
   WHERE status = 'ACTIVE' AND (hub_id IS NULL OR hub_id = v_cost.hub_id)
   ORDER BY effective_from DESC LIMIT 1;
  IF v_rule_id IS NULL THEN
    v_rule_id := 'CAR-DEFAULT-V1';
    INSERT INTO cost_allocation_rules (cost_rule_id, hub_id, effective_from, status)
    VALUES (v_rule_id, NULL, TIMESTAMPTZ '2027-01-01 00:00:00+00', 'ACTIVE')
    ON CONFLICT DO NOTHING;
  END IF;

  SELECT COUNT(*) INTO v_start_cnt FROM placements WHERE hub_id = v_cost.hub_id AND (v_cost.customer_id IS NULL OR customer_id = v_cost.customer_id);
  SELECT COUNT(DISTINCT person_id) INTO v_ret_cnt FROM checkpoints WHERE hub_id = v_cost.hub_id AND (v_cost.customer_id IS NULL OR customer_id = v_cost.customer_id) AND k03a_status = 'ACHIEVED';

  IF v_start_cnt = 0 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'error_code', 'ZERO_DENOMINATOR',
      'message', 'Không có lượt nhận việc (START = 0) để phân bổ chi phí.',
      'start_denominator', 0,
      'retention_denominator', v_ret_cnt
    );
  END IF;

  DELETE FROM cost_allocations WHERE cost_id = p_cost_id;

  FOR v_plc IN
    SELECT placement_id, customer_id, hub_id FROM placements
     WHERE hub_id = v_cost.hub_id AND (v_cost.customer_id IS NULL OR customer_id = v_cost.customer_id)
  LOOP
    v_aid := _fn_gen_id('CAL');
    INSERT INTO cost_allocations (cost_allocation_id, cost_id, cost_rule_id, customer_id, hub_id, placement_id, allocated_amount, denominator_type, denominator_value, period_code)
    VALUES (v_aid, p_cost_id, v_rule_id, v_plc.customer_id, v_plc.hub_id, v_plc.placement_id, ROUND(v_cost.amount::numeric / v_start_cnt, 2), 'START', v_start_cnt, p_period_code);
    v_alloc_ids := v_alloc_ids || v_aid;

    v_aid := _fn_gen_id('CAL');
    INSERT INTO cost_allocations (cost_allocation_id, cost_id, cost_rule_id, customer_id, hub_id, placement_id, allocated_amount, denominator_type, denominator_value, period_code)
    VALUES (
      v_aid, p_cost_id, v_rule_id, v_plc.customer_id, v_plc.hub_id, v_plc.placement_id,
      CASE WHEN v_ret_cnt > 0 THEN ROUND(v_cost.amount::numeric / v_ret_cnt, 2) ELSE 0 END,
      'RETENTION', v_ret_cnt, p_period_code
    );
    v_alloc_ids := v_alloc_ids || v_aid;
  END LOOP;

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'COST_ALLOCATED', 'COST_RECORD', p_cost_id, 'ALLOW',
    'Phân bổ chi phí ' || p_cost_id || ' theo START (' || v_start_cnt || ') & RETENTION (' || v_ret_cnt || ').');

  RETURN jsonb_build_object('ok', true, 'allocation_ids', to_jsonb(v_alloc_ids), 'start_denominator', v_start_cnt, 'retention_denominator', v_ret_cnt);
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. Snapshot Adjustment Line Metric Sync & Outbox Routing (Item 7)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_create_snapshot_adjustment(
  p_parent_snapshot_id TEXT,
  p_reason             TEXT,
  p_metric_code        TEXT,
  p_new_value_label    TEXT,
  p_new_numeric_value  NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role       TEXT := auth_nevanta_role();
  v_user_id    TEXT := auth_nevanta_user_id();
  v_parent     period_snapshots%ROWTYPE;
  v_adj_cnt    INTEGER;
  v_new_id     TEXT;
  v_checksum   TEXT;
  v_app_id     TEXT := _fn_gen_id('APR');
  v_sadj_id    TEXT := _fn_gen_id('SADJ');
  v_target_ln  TEXT;
  r_line       RECORD;
  v_new_ln_id  TEXT;
  v_match      TEXT[];
  v_pend_match TEXT[];
  v_num        INTEGER;
  v_den        INTEGER;
  v_ach        INTEGER;
  v_not_ach    INTEGER;
  v_unv        INTEGER;
  v_outbox_ev  TEXT;
BEGIN
  IF v_role <> 'ACT-12' THEN
    RETURN _fn_deny_and_log('SNAPSHOT_ADJUST', 'PERIOD_SNAPSHOT', p_parent_snapshot_id, 'Điều chỉnh sau khóa kỳ bắt buộc Trưởng dự án (ACT-12) phê duyệt.');
  END IF;
  SELECT * INTO v_parent FROM period_snapshots WHERE snapshot_id = p_parent_snapshot_id;
  IF NOT FOUND OR v_parent.status <> 'LOCKED' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Chỉ tạo bản điều chỉnh từ bản chốt gốc đã LOCKED.');
  END IF;

  SELECT COUNT(*) INTO v_adj_cnt FROM period_snapshots WHERE parent_snapshot_id = p_parent_snapshot_id;
  v_new_id   := p_parent_snapshot_id || '-ADJ-' || (v_adj_cnt + 1);
  v_checksum := 'sha256:' || encode(extensions.digest(convert_to(v_new_id || '|' || v_parent.checksum || '|' || p_reason, 'UTF8'), 'sha256'), 'hex');

  INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
  VALUES (v_app_id, 'SNAPSHOT_ADJUSTMENT', v_new_id, COALESCE(v_parent.requested_by, 'usr-fin-01'), 'APPROVED', p_reason, NOW());
  INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
  VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', p_reason, NOW());

  -- Insert as DRAFT first, populate lines, then LOCK so trg_snapshot_lines_locked_immutable allows line creation
  INSERT INTO period_snapshots (
    snapshot_id, snapshot_type, period_code, as_of_date, status, checksum,
    customer_id, requested_by, parent_snapshot_id, adjustment_reason, rule_version_id, approval_id
  ) VALUES (
    v_new_id, v_parent.snapshot_type, v_parent.period_code, v_parent.as_of_date, 'DRAFT', v_checksum,
    v_parent.customer_id, COALESCE(v_parent.requested_by, 'usr-fin-01'), p_parent_snapshot_id, p_reason, v_parent.rule_version_id, v_app_id
  );

  FOR r_line IN SELECT * FROM snapshot_lines WHERE snapshot_id = p_parent_snapshot_id LOOP
    v_new_ln_id := _fn_gen_id('SL');
    v_num       := r_line.numerator;
    v_den       := r_line.denominator;
    v_ach       := r_line.achieved_count;
    v_not_ach   := r_line.not_achieved_count;
    v_unv       := r_line.unverified_count;

    IF r_line.metric_code = p_metric_code THEN
      v_match := regexp_match(COALESCE(p_new_value_label, ''), '(\d+)\s*/\s*(\d+)');
      IF v_match IS NOT NULL THEN
        v_num     := v_match[1]::int;
        v_den     := v_match[2]::int;
        v_ach     := v_num;
        v_not_ach := GREATEST(v_den - v_num, 0);
        v_pend_match := regexp_match(COALESCE(p_new_value_label, ''), '(\d+)\s*chờ');
        v_unv     := CASE WHEN v_pend_match IS NOT NULL THEN v_pend_match[1]::int ELSE 0 END;
      ELSIF v_parent.snapshot_type IN ('CUSTOMER_BILLING', 'COMMERCIAL') THEN
        v_num := NULL;
        v_den := NULL;
      END IF;
    END IF;

    INSERT INTO snapshot_lines (
      line_id, snapshot_id, dimension, metric_code, value_label, numeric_value, source_object_type, source_ids,
      numerator, denominator, not_mature_count, achieved_count, not_achieved_count, unverified_count,
      hub_id, customer_id, partner_id, campaign_id, cohort_id, rule_version_id, currency
    ) VALUES (
      v_new_ln_id, v_new_id, r_line.dimension, r_line.metric_code,
      CASE WHEN r_line.metric_code = p_metric_code THEN p_new_value_label ELSE r_line.value_label END,
      CASE WHEN r_line.metric_code = p_metric_code THEN p_new_numeric_value ELSE r_line.numeric_value END,
      r_line.source_object_type, r_line.source_ids,
      v_num, v_den, r_line.not_mature_count, v_ach, v_not_ach, v_unv,
      r_line.hub_id, r_line.customer_id, r_line.partner_id, r_line.campaign_id, r_line.cohort_id, r_line.rule_version_id, r_line.currency
    );

    IF r_line.metric_code = p_metric_code THEN
      v_target_ln := v_new_ln_id;
    END IF;
  END LOOP;

  UPDATE period_snapshots SET status = 'LOCKED', locked_by = v_user_id, locked_at = NOW(), updated_at = NOW() WHERE snapshot_id = v_new_id;

  INSERT INTO snapshot_adjustments (snapshot_adjustment_id, snapshot_id, snapshot_line_id, approval_id, adjustment_amount, adjustment_reason)
  VALUES (v_sadj_id, v_new_id, v_target_ln, v_app_id, p_new_numeric_value, p_reason);

  v_outbox_ev := _fn_emit_outbox(
    CASE WHEN v_parent.snapshot_type = 'QUARTERLY_KPI' THEN 'BI_KPI_INT04' ELSE 'FINANCE_ERP_INT04' END,
    CASE WHEN v_parent.snapshot_type = 'QUARTERLY_KPI' THEN 'SNAPSHOT_KPI_ADJUSTMENT_LOCKED' ELSE 'SNAPSHOT_COMMERCIAL_ADJUSTMENT_LOCKED' END,
    jsonb_build_object(
      'snapshot_id', v_new_id, 'parent_snapshot_id', p_parent_snapshot_id,
      'snapshot_type', v_parent.snapshot_type, 'checksum', v_checksum, 'reason', p_reason
    )
  );

  PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'PERIOD_SNAPSHOT_ADJUSTED', 'PERIOD_SNAPSHOT', v_new_id, 'ALLOW',
    'Tạo bản chốt điều chỉnh ' || v_new_id || ' trỏ parent_snapshot_id=' || p_parent_snapshot_id);

  RETURN jsonb_build_object('ok', true, 'snapshot_id', v_new_id, 'parent_snapshot_id', p_parent_snapshot_id, 'adjustment_id', v_sadj_id, 'outbox_event_id', v_outbox_ev);
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. RBAC EXPIRE_SCAN Role Guard & Export RUN_EXPORT Guard (Item 1)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_manage_role_assignment(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role       TEXT := auth_nevanta_role();
  v_user_id    TEXT := auth_nevanta_user_id();
  v_act        TEXT := upper(p_action);
  v_app_id     TEXT := p_payload ->> 'approval_id';
  v_ra_id      TEXT := p_payload ->> 'role_assignment_id';
  v_sg_id      TEXT := p_payload ->> 'scope_grant_id';
  v_target_uid TEXT := p_payload ->> 'user_id';
  v_app_status TEXT;
BEGIN
  IF v_act = 'REQUEST' THEN
    IF v_role NOT IN ('ACT-14', 'ACT-12', 'ACT-03') THEN
      RETURN _fn_deny_and_log('RBAC_REQUEST', 'ROLE_ASSIGNMENT', COALESCE(v_target_uid, 'N/A'), 'Không có quyền đề xuất phân quyền.');
    END IF;
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose)
    VALUES (v_app_id, 'ROLE_ASSIGNMENT', COALESCE(v_target_uid, 'USER'), v_user_id, 'PENDING',
      COALESCE(p_payload ->> 'justification', 'Yêu cầu cấp/đổi quyền (UC-38)'));
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'RBAC_ASSIGNMENT_REQUESTED', 'APPROVAL', v_app_id, 'ALLOW',
      'Gửi yêu cầu phân quyền cho ' || COALESCE(v_target_uid, 'N/A'));
    RETURN jsonb_build_object('ok', true, 'approval_id', v_app_id, 'role_assignment_id', NULL, 'scope_grant_id', NULL);

  ELSIF v_act = 'APPROVE' THEN
    IF v_role <> 'ACT-12' THEN
      RETURN _fn_deny_and_log('RBAC_APPROVE', 'APPROVAL', v_app_id, 'Theo UC-38, chỉ Trưởng dự án (ACT-12) được phê duyệt cấp/kiêm nhiệm quyền.');
    END IF;
    INSERT INTO approval_steps (approval_step_id, approval_id, step_order, approver_id, decision, decision_reason, decided_at)
    VALUES (_fn_gen_id('APRS'), v_app_id, 1, v_user_id, 'APPROVED', COALESCE(p_payload ->> 'reason', 'ACT-12 phê duyệt phân quyền'), NOW());
    UPDATE approvals SET approval_status = 'APPROVED', completed_at = NOW(), updated_at = NOW() WHERE approval_id = v_app_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'RBAC_ASSIGNMENT_APPROVED', 'APPROVAL', v_app_id, 'ALLOW',
      'ACT-12 phê duyệt phân quyền ' || v_app_id);
    RETURN jsonb_build_object('ok', true, 'approval_id', v_app_id, 'role_assignment_id', NULL, 'scope_grant_id', NULL);

  ELSIF v_act = 'EXECUTE' THEN
    IF v_role NOT IN ('ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('RBAC_EXECUTE', 'ROLE_ASSIGNMENT', COALESCE(v_target_uid, 'N/A'), 'Chỉ IT Admin (ACT-14) hoặc ACT-12 được thực thi phân quyền.');
    END IF;
    SELECT approval_status INTO v_app_status FROM approvals WHERE approval_id = v_app_id;
    IF v_app_status IS DISTINCT FROM 'APPROVED' THEN
      RETURN _fn_deny_and_log('RBAC_EXECUTE_UNAPPROVED', 'APPROVAL', COALESCE(v_app_id, 'MISSING'),
        'Bị chặn: IT Admin (ACT-14) tuyệt đối không được tự cấp quyền khi chưa có APPROVAL = APPROVED từ ACT-12 (TC-U11-04).');
    END IF;

    IF p_payload ->> 'role_id' IS NOT NULL THEN
      v_ra_id := _fn_gen_id('RA');
      INSERT INTO role_assignments (
        role_assignment_id, user_id, role_id, effective_from, effective_to, assignment_status,
        is_concurrent, justification, approval_id
      ) VALUES (
        v_ra_id, v_target_uid, p_payload ->> 'role_id',
        COALESCE((p_payload ->> 'effective_from')::date, CURRENT_DATE),
        (p_payload ->> 'effective_to')::date, 'ACTIVE',
        COALESCE((p_payload ->> 'is_concurrent')::boolean, FALSE),
        p_payload ->> 'justification', v_app_id
      );
    END IF;
    IF p_payload ->> 'scope_id' IS NOT NULL THEN
      v_sg_id := _fn_gen_id('SG');
      INSERT INTO scope_grants (
        scope_grant_id, user_id, scope_type, scope_id, purpose, effective_from, effective_to, grant_status, approval_id
      ) VALUES (
        v_sg_id, v_target_uid, COALESCE(p_payload ->> 'scope_type', 'HUB'), p_payload ->> 'scope_id',
        COALESCE(p_payload ->> 'purpose', 'OPERATIONS'),
        COALESCE((p_payload ->> 'effective_from')::date, CURRENT_DATE),
        (p_payload ->> 'effective_to')::date, 'ACTIVE', v_app_id
      );
    END IF;

    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'RBAC_ASSIGNMENT_EXECUTED', 'ROLE_ASSIGNMENT', COALESCE(v_ra_id, v_sg_id, v_app_id), 'ALLOW',
      'Thực thi phân quyền đã được ACT-12 duyệt (' || v_app_id || ').');
    RETURN jsonb_build_object('ok', true, 'approval_id', v_app_id, 'role_assignment_id', v_ra_id, 'scope_grant_id', v_sg_id);

  ELSIF v_act = 'REVOKE' THEN
    IF v_role NOT IN ('ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('RBAC_REVOKE', 'ROLE_ASSIGNMENT', COALESCE(v_target_uid, v_ra_id), 'Không có quyền thu hồi phân quyền.');
    END IF;
    IF v_ra_id IS NOT NULL THEN
      UPDATE role_assignments SET assignment_status = 'REVOKED', updated_at = NOW() WHERE role_assignment_id = v_ra_id;
    ELSIF v_target_uid IS NOT NULL THEN
      UPDATE role_assignments SET assignment_status = 'REVOKED', updated_at = NOW() WHERE user_id = v_target_uid AND assignment_status = 'ACTIVE';
      UPDATE scope_grants SET grant_status = 'REVOKED', updated_at = NOW() WHERE user_id = v_target_uid AND grant_status = 'ACTIVE';
    END IF;
    IF v_sg_id IS NOT NULL THEN
      UPDATE scope_grants SET grant_status = 'REVOKED', updated_at = NOW() WHERE scope_grant_id = v_sg_id;
    END IF;

    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'RBAC_REVOKED_IMMEDIATE', 'ROLE_ASSIGNMENT', COALESCE(v_ra_id, v_sg_id, v_target_uid), 'ALLOW',
      'Thu hồi quyền tức thì (TC-U11-05).');
    RETURN jsonb_build_object('ok', true, 'approval_id', NULL, 'role_assignment_id', v_ra_id, 'scope_grant_id', v_sg_id);

  ELSIF v_act = 'EXPIRE_SCAN' THEN
    IF v_role NOT IN ('ACT-14', 'ACT-12', 'ACT-15') THEN
      RETURN _fn_deny_and_log('RBAC_EXPIRE_SCAN', 'ROLE_ASSIGNMENT', 'BATCH', 'Không có quyền quét hết hạn phân quyền (chỉ ACT-14, ACT-12, ACT-15).');
    END IF;
    UPDATE role_assignments SET assignment_status = 'EXPIRED', updated_at = NOW()
     WHERE assignment_status = 'ACTIVE' AND effective_to IS NOT NULL AND effective_to < CURRENT_DATE;
    UPDATE scope_grants SET grant_status = 'EXPIRED', updated_at = NOW()
     WHERE grant_status = 'ACTIVE' AND effective_to IS NOT NULL AND effective_to < CURRENT_DATE;
    RETURN jsonb_build_object('ok', true, 'approval_id', NULL, 'role_assignment_id', NULL, 'scope_grant_id', NULL);
  END IF;

  RETURN jsonb_build_object('ok', false, 'message', 'Hành động RBAC không hợp lệ: ' || p_action);
END;
$$;

CREATE OR REPLACE FUNCTION rpc_request_and_decide_export(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_act       TEXT := upper(p_action);
  v_exp_id    TEXT := p_payload ->> 'export_id';
  v_exp       data_export_requests%ROWTYPE;
  v_app_id    TEXT;
  v_req_hubs  TEXT[];
  v_my_hubs   TEXT[] := auth_nevanta_hubs();
  v_rows      JSONB := '[]'::jsonb;
BEGIN
  IF v_act = 'REQUEST' THEN
    IF v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12', 'ACT-03') THEN
      RETURN _fn_deny_and_log('EXPORT_REQUEST', 'DATA_EXPORT', 'NEW', 'Không có quyền yêu cầu xuất dữ liệu (UC-37).');
    END IF;
    v_req_hubs := COALESCE(ARRAY(SELECT jsonb_array_elements_text(p_payload -> 'hub_scope')), v_my_hubs);
    IF NOT ('ALL' = ANY(v_my_hubs)) AND EXISTS (SELECT 1 FROM unnest(v_req_hubs) h WHERE h <> ALL(v_my_hubs)) THEN
      RETURN _fn_deny_and_log('EXPORT_OUT_OF_SCOPE', 'DATA_EXPORT', 'NEW', 'Từ chối yêu cầu xuất dữ liệu vượt phạm vi scope_grants (TC-U11-03).');
    END IF;

    v_exp_id := COALESCE(NULLIF(v_exp_id, ''), _fn_gen_id('EXP'));
    INSERT INTO data_export_requests (
      export_id, requested_by, requested_role, dataset, contains_pii, purpose, hub_scope, status
    ) VALUES (
      v_exp_id, v_user_id, v_role, p_payload ->> 'dataset',
      COALESCE((p_payload ->> 'contains_pii')::boolean, FALSE),
      COALESCE(p_payload ->> 'purpose', ''), v_req_hubs,
      CASE WHEN COALESCE((p_payload ->> 'contains_pii')::boolean, FALSE) THEN 'PENDING_ACT12' ELSE 'PENDING' END
    );
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_EXPORT_REQUESTED', 'DATA_EXPORT', v_exp_id, 'ALLOW',
      'Yêu cầu xuất dữ liệu ' || v_exp_id);
    RETURN jsonb_build_object('ok', true, 'export_id', v_exp_id, 'status',
      CASE WHEN COALESCE((p_payload ->> 'contains_pii')::boolean, FALSE) THEN 'PENDING_ACT12' ELSE 'PENDING' END, 'rows', NULL);

  ELSIF v_act IN ('APPROVE', 'REJECT') THEN
    IF v_role <> 'ACT-12' THEN
      RETURN _fn_deny_and_log('EXPORT_DECIDE', 'DATA_EXPORT', v_exp_id, 'Theo A02-3 / UC-37, chỉ Trưởng dự án (ACT-12) được duyệt xuất dữ liệu PII.');
    END IF;
    SELECT * INTO v_exp FROM data_export_requests WHERE export_id = v_exp_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy yêu cầu xuất dữ liệu.');
    END IF;
    v_app_id := _fn_gen_id('APR');
    INSERT INTO approvals (approval_id, object_type, object_id, requested_by, approval_status, approval_purpose, completed_at)
    VALUES (v_app_id, 'DATA_EXPORT', v_exp_id, v_exp.requested_by, CASE WHEN v_act = 'APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END, v_exp.purpose, NOW());

    UPDATE data_export_requests
       SET status = CASE WHEN v_act = 'APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END,
           approved_by = v_user_id, approval_id = v_app_id, updated_at = NOW()
     WHERE export_id = v_exp_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_EXPORT_DECIDED', 'DATA_EXPORT', v_exp_id, 'ALLOW',
      v_act || ' yêu cầu xuất dữ liệu ' || v_exp_id);
    RETURN jsonb_build_object('ok', true, 'export_id', v_exp_id, 'status', CASE WHEN v_act = 'APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END, 'rows', NULL);

  ELSIF v_act = 'RUN_EXPORT' THEN
    IF v_role NOT IN ('ACT-01', 'ACT-10', 'ACT-12', 'ACT-03', 'ACT-14') THEN
      RETURN _fn_deny_and_log('EXPORT_RUN', 'DATA_EXPORT', COALESCE(v_exp_id, 'N/A'), 'Không có quyền thực thi xuất dữ liệu (UC-37 / ACT-13 chỉ đọc).');
    END IF;
    SELECT * INTO v_exp FROM data_export_requests WHERE export_id = v_exp_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy yêu cầu xuất dữ liệu.');
    END IF;
    IF v_exp.status = 'REJECTED' THEN
      RETURN _fn_deny_and_log('EXPORT_REJECTED', 'DATA_EXPORT', v_exp_id, 'Yêu cầu xuất dữ liệu đã bị từ chối.');
    END IF;
    IF v_exp.contains_pii AND v_exp.status <> 'APPROVED' THEN
      RETURN _fn_deny_and_log('EXPORT_UNAPPROVED_PII', 'DATA_EXPORT', v_exp_id, 'Chặn xuất dữ liệu PII chưa có phê duyệt ACT-12 (TC-U11-03).');
    END IF;
    IF NOT v_exp.contains_pii AND v_exp.status <> 'APPROVED' AND v_exp.requested_by <> v_user_id AND v_role <> 'ACT-12' THEN
      RETURN _fn_deny_and_log('EXPORT_UNAPPROVED', 'DATA_EXPORT', v_exp_id, 'Chặn xuất dữ liệu chưa được phê duyệt bởi người yêu cầu khác.');
    END IF;
    IF v_my_hubs IS NULL OR cardinality(v_my_hubs) = 0
       OR (NOT ('ALL' = ANY(v_my_hubs)) AND EXISTS (SELECT 1 FROM unnest(v_exp.hub_scope) h WHERE h <> ALL(v_my_hubs))) THEN
      RETURN _fn_deny_and_log('EXPORT_OUT_OF_SCOPE', 'DATA_EXPORT', v_exp_id, 'Từ chối xuất dữ liệu vượt phạm vi scope_grants (TC-U11-03).');
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'person_id', p.person_id, 'code', p.code, 'full_name', p.full_name,
      'phone_masked', p.phone_masked, 'hub_id', p.hub_id
    )), '[]'::jsonb) INTO v_rows
      FROM persons p
     WHERE is_hub_allowed(p.hub_id)
       AND ('ALL' = ANY(v_exp.hub_scope) OR p.hub_id = ANY(v_exp.hub_scope));

    UPDATE data_export_requests SET row_count = jsonb_array_length(v_rows), updated_at = NOW() WHERE export_id = v_exp_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_EXPORT_EXECUTED', 'DATA_EXPORT', v_exp_id, 'ALLOW',
      'Xuất ' || jsonb_array_length(v_rows) || ' dòng dữ liệu (đã lọc scope_grants & che PII ngoài phạm vi).');
    RETURN jsonb_build_object('ok', true, 'export_id', v_exp_id, 'status', v_exp.status, 'rows', v_rows);
  END IF;

  RETURN jsonb_build_object('ok', false, 'message', 'Hành động xuất dữ liệu không hợp lệ: ' || p_action);
END;
$$;

-- ----------------------------------------------------------------------------
-- 11. UC-24 6th Store Fix: Purge CV & Support workspace_documents (Item 3)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_process_data_request(
  p_action  TEXT,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role      TEXT := auth_nevanta_role();
  v_user_id   TEXT := auth_nevanta_user_id();
  v_act       TEXT := upper(p_action);
  v_req_id    TEXT := p_payload ->> 'request_id';
  v_dr        data_requests%ROWTYPE;
  v_person_id TEXT := p_payload ->> 'person_id';
  v_stores    TEXT[] := ARRAY['person_pii', 'application_submissions.submitted_payload', 'checkpoint_observations.note', 'support_cases', 'workspace_documents', 'backups_purge_queue'];
BEGIN
  IF v_act = 'CREATE' THEN
    IF v_role NOT IN ('ACT-04', 'ACT-05', 'ACT-11', 'ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('DATA_REQUEST_CREATE', 'DATA_REQUEST', COALESCE(v_person_id, 'NEW'), 'Không có quyền tiếp nhận yêu cầu dữ liệu cá nhân I18.');
    END IF;
    v_req_id := COALESCE(NULLIF(v_req_id, ''), _fn_gen_id('DR'));
    INSERT INTO data_requests (
      request_id, person_id, request_type, status, intake_channel, recorded_by, on_behalf_of, due_at
    ) VALUES (
      v_req_id, v_person_id, COALESCE(p_payload ->> 'request_type', 'ERASE'), 'OPEN',
      COALESCE(p_payload ->> 'intake_channel', 'zalo'), v_user_id,
      COALESCE(p_payload ->> 'on_behalf_of', v_person_id),
      COALESCE((p_payload ->> 'due_at')::timestamptz, NOW() + INTERVAL '72 hours')
    );
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_REQUEST_CREATED', 'DATA_REQUEST', v_req_id, 'ALLOW',
      'Tiếp nhận yêu cầu I18 ' || v_req_id);
    RETURN jsonb_build_object('ok', true, 'request_id', v_req_id, 'status', 'OPEN', 'affected_stores', to_jsonb(ARRAY[]::TEXT[]));
  END IF;

  SELECT * INTO v_dr FROM data_requests WHERE request_id = v_req_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Không tìm thấy yêu cầu dữ liệu cá nhân.');
  END IF;

  IF v_act = 'VERIFY' THEN
    IF v_role NOT IN ('ACT-11', 'ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('DATA_REQUEST_VERIFY', 'DATA_REQUEST', v_req_id, 'Chỉ Pháp chế (ACT-11), IT (ACT-14) hoặc ACT-12 được xác minh yêu cầu I18.');
    END IF;
    UPDATE data_requests SET verification_status = 'VERIFIED', status = 'IN_PROGRESS', handled_by = v_user_id, updated_at = NOW() WHERE request_id = v_req_id;
    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_REQUEST_VERIFIED', 'DATA_REQUEST', v_req_id, 'ALLOW',
      'Xác minh danh tính hợp lệ cho yêu cầu I18 ' || v_req_id);
    RETURN jsonb_build_object('ok', true, 'request_id', v_req_id, 'status', 'IN_PROGRESS', 'affected_stores', to_jsonb(ARRAY[]::TEXT[]));

  ELSIF v_act IN ('EXECUTE', 'WITHDRAW_CONSENT') THEN
    IF v_role NOT IN ('ACT-11', 'ACT-14', 'ACT-12') THEN
      RETURN _fn_deny_and_log('DATA_REQUEST_EXECUTE', 'DATA_REQUEST', v_req_id, 'Chỉ ACT-11, ACT-14 hoặc ACT-12 được thực thi xóa/ẩn danh hóa I18.');
    END IF;
    IF v_dr.verification_status <> 'VERIFIED' AND v_act = 'EXECUTE' THEN
      RETURN jsonb_build_object('ok', false, 'error_code', 'IDENTITY_UNVERIFIED', 'message', 'Bắt buộc xác minh danh tính người yêu cầu trước khi xử lý xóa/sửa PII (UC-24).');
    END IF;

    IF v_act = 'WITHDRAW_CONSENT' OR v_dr.request_type IN ('REVOKE_CONSENT', 'WITHDRAW_CONSENT') THEN
      UPDATE consents SET consent_status = 'WITHDRAWN', withdrawn_at = NOW() WHERE person_id = v_dr.person_id;
    END IF;

    IF v_dr.request_type IN ('DELETE', 'ERASE', 'ERASURE', 'REVOKE_CONSENT', 'WITHDRAW_CONSENT') OR v_act = 'EXECUTE' THEN
      -- 1) person_pii + persons
      UPDATE persons
         SET full_name = 'ANONYMIZED-' || person_id,
             phone_masked = '***', phone_hash = 'ANON:' || person_id,
             national_id_masked = '***', national_id_hash = 'ANON:' || person_id,
             date_of_birth = NULL, is_anonymized = TRUE, updated_at = NOW()
       WHERE person_id = v_dr.person_id;

      UPDATE person_pii
         SET phone_encrypted = 'ANONYMIZED', national_id_enc = 'ANONYMIZED',
             address_enc = NULL, full_name_enc = 'ANONYMIZED', dob_enc = NULL, anonymized_at = NOW(), updated_at = NOW()
       WHERE person_id = v_dr.person_id;

      -- 2) application_submissions.submitted_payload
      UPDATE application_submissions
         SET full_name = 'ANONYMIZED', phone_masked = '***',
             submitted_payload = jsonb_build_object('anonymized', TRUE, 'purged_at', NOW()), updated_at = NOW()
       WHERE person_id = v_dr.person_id;

      -- 3) checkpoint_observations.note
      UPDATE checkpoint_observations
         SET note = '[ĐÃ CHE PII THEO I18]', on_behalf_of = 'ANONYMIZED'
       WHERE person_id = v_dr.person_id;

      -- 4) support_cases & case_events
      UPDATE support_cases
         SET summary = '[ĐÃ ẨN DANH THEO CHÍNH SÁCH I18]', on_behalf_of = 'ANONYMIZED', updated_at = NOW()
       WHERE person_id = v_dr.person_id;
      UPDATE case_events
         SET event_note = '[ĐÃ ẨN DANH THEO I18]'
       WHERE case_id IN (SELECT case_id FROM support_cases WHERE person_id = v_dr.person_id);

      -- 5) workspace_documents (evidences + public CV application_submissions + support_cases + direct person)
      UPDATE workspace_documents
         SET sync_status = 'REVOKED', title = '[I18 PURGED]', updated_at = NOW()
       WHERE object_ref_id IN (SELECT evidence_id FROM evidences WHERE person_id = v_dr.person_id)
          OR object_ref_id IN (SELECT submission_id FROM application_submissions WHERE person_id = v_dr.person_id)
          OR object_ref_id IN (SELECT case_id FROM support_cases WHERE person_id = v_dr.person_id)
          OR object_ref_id = v_dr.person_id;

      -- 6) Backups purge queue outbox record
      PERFORM _fn_emit_outbox('BACKUP_PURGE_QUEUE', 'I18_BACKUP_ERASURE_LOG', jsonb_build_object(
        'person_id', v_dr.person_id, 'request_id', v_req_id, 'disposal_method', 'ANONYMIZE_LOCKED_AND_PURGE'
      ));
    END IF;

    UPDATE data_requests SET status = 'RESOLVED', handled_by = v_user_id, completed_at = NOW(), updated_at = NOW() WHERE request_id = v_req_id;

    PERFORM _fn_append_audit('HUMAN', v_user_id, v_role, 'DATA_REQUEST_EXECUTED', 'DATA_REQUEST', v_req_id, 'ALLOW',
      'Hoàn tất xử lý yêu cầu I18 ' || v_req_id || ' trên đủ 6 vị trí lưu trữ PII.');
    RETURN jsonb_build_object('ok', true, 'request_id', v_req_id, 'status', 'RESOLVED', 'affected_stores', to_jsonb(v_stores));
  END IF;

  RETURN jsonb_build_object('ok', false, 'message', 'Hành động không hợp lệ: ' || p_action);
END;
$$;

-- ----------------------------------------------------------------------------
-- 12. Batch Ingest Aggregate Counts from integration_batch_lines (Item 9)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION rpc_ingest_batch(
  p_batch_id         TEXT,
  p_integration_code TEXT,
  p_rows             JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role     TEXT := auth_nevanta_role();
  v_user_id  TEXT := auth_nevanta_user_id();
  v_row      JSONB;
  v_line_no  INTEGER := 0;
  v_key      TEXT;
  v_status   TEXT;
  v_err_code TEXT;
  v_err_msg  TEXT;
  v_total    INTEGER := 0;
  v_ok_cnt   INTEGER := 0;
  v_fail_cnt INTEGER := 0;
  v_b_status TEXT;
  v_hub_id   TEXT;
BEGIN
  IF v_role NOT IN ('ACT-02', 'ACT-04', 'ACT-14', 'ACT-12', 'ACT-15', 'ACT-16') THEN
    RETURN _fn_deny_and_log('BATCH_INGEST', 'INTEGRATION_BATCH', p_batch_id, 'Không có quyền nhập lô tích hợp INT-03.');
  END IF;

  INSERT INTO integration_batches (batch_id, integration_code, batch_type, batch_status)
  VALUES (p_batch_id, p_integration_code, 'IMPORT', 'PROCESSING')
  ON CONFLICT (batch_id) DO UPDATE SET batch_status = 'PROCESSING', updated_at = NOW();

  FOR v_row IN SELECT * FROM jsonb_array_elements(p_rows) LOOP
    v_line_no := v_line_no + 1;
    v_key     := COALESCE(v_row ->> 'source_row_key', 'ROW-' || v_line_no);
    v_hub_id  := COALESCE(NULLIF(v_row ->> 'hub_id', ''), 'HUB-DHP');

    -- Idempotent skip if already SUCCESS on retry (TC-U13-02)
    IF EXISTS (SELECT 1 FROM integration_batch_lines WHERE batch_id = p_batch_id AND source_row_key = v_key AND line_status = 'SUCCESS') THEN
      CONTINUE;
    END IF;

    IF COALESCE((v_row ->> 'force_conflict')::boolean, FALSE) OR v_row ->> 'status' = 'CONFLICT' THEN
      v_status   := 'FAILED';
      v_err_code := 'ROW_CONFLICT';
      v_err_msg  := COALESCE(v_row ->> 'error_message', 'Xung đột dữ liệu dòng ' || v_key);
    ELSIF trim(COALESCE(v_row ->> 'full_name', '')) = '' OR trim(COALESCE(v_row ->> 'phone', '')) = '' OR v_row ->> 'status' = 'FORMAT_ERROR' THEN
      v_status   := 'FAILED';
      v_err_code := 'FORMAT_ERROR';
      v_err_msg  := COALESCE(v_row ->> 'error_message', 'Sai định dạng hoặc thiếu trường bắt buộc tại ' || v_key);
    ELSE
      v_status   := 'SUCCESS';
      v_err_code := NULL;
      v_err_msg  := NULL;
    END IF;

    INSERT INTO integration_batch_lines (batch_line_id, batch_id, line_no, source_row_key, line_status, error_code, error_message, entity_type, payload)
    VALUES (_fn_gen_id('BLN'), p_batch_id, v_line_no, v_key, v_status, v_err_code, v_err_msg, 'CANDIDATE', v_row)
    ON CONFLICT (batch_id, source_row_key) DO UPDATE SET
      line_status = EXCLUDED.line_status, error_code = EXCLUDED.error_code, error_message = EXCLUDED.error_message, payload = EXCLUDED.payload;

    IF v_status = 'FAILED' THEN
      INSERT INTO exception_queue (exception_id, batch_id, source, entity_type, object_id, hub_id, severity, error_code, message, owner_id, due_at, status)
      VALUES (_fn_gen_id('EXC'), p_batch_id, 'BATCH_IMPORT', 'BATCH_LINE', p_batch_id || ':' || v_key, v_hub_id,
        'MEDIUM', v_err_code, v_err_msg, 'usr-hub-dhp', NOW() + INTERVAL '3 days', 'OPEN');
    END IF;
  END LOOP;

  SELECT COUNT(*),
         COUNT(*) FILTER (WHERE line_status = 'SUCCESS'),
         COUNT(*) FILTER (WHERE line_status = 'FAILED')
    INTO v_total, v_ok_cnt, v_fail_cnt
    FROM integration_batch_lines
   WHERE batch_id = p_batch_id;

  v_b_status := CASE WHEN v_fail_cnt = 0 THEN 'COMPLETED' WHEN v_ok_cnt > 0 THEN 'PARTIAL_FAILED' ELSE 'FAILED' END;
  UPDATE integration_batches
     SET total_records = v_total, success_records = v_ok_cnt, failed_records = v_fail_cnt,
         batch_status = v_b_status, completed_at = NOW(), updated_at = NOW()
   WHERE batch_id = p_batch_id;

  PERFORM _fn_append_audit('SERVICE', v_user_id, v_role, 'INTEGRATION_BATCH_INGESTED', 'INTEGRATION_BATCH', p_batch_id, 'ALLOW',
    'Xử lý lô ' || p_batch_id || ': ' || v_ok_cnt || '/' || v_total || ' thành công, ' || v_fail_cnt || ' lỗi.');

  RETURN jsonb_build_object('ok', true, 'batch_id', p_batch_id, 'total_records', v_total,
    'success_records', v_ok_cnt, 'failed_records', v_fail_cnt, 'batch_status', v_b_status);
END;
$$;

-- ----------------------------------------------------------------------------
-- 13. Explicit Function Execute Permissions (Item 12)
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION fn_applications_guard_and_sync() FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION rpc_submit_public_application(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION rpc_submit_public_application(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;

REVOKE ALL ON FUNCTION rpc_verify_person_and_application(TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_verify_person_and_application(TEXT, TEXT, TEXT, TEXT, TEXT, DATE, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION rpc_advance_application(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_advance_application(TEXT, TEXT, TEXT, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION rpc_update_rubric(TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_update_rubric(TEXT, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION rpc_transfer_placement(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_transfer_placement(TEXT, TEXT, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION rpc_record_checkpoint_observation(TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, TEXT, TEXT, TEXT, DATE, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_record_checkpoint_observation(TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, TEXT, TEXT, TEXT, DATE, DATE) TO authenticated;

REVOKE ALL ON FUNCTION rpc_allocate_costs(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_allocate_costs(TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION rpc_create_snapshot_adjustment(TEXT, TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_create_snapshot_adjustment(TEXT, TEXT, TEXT, TEXT, NUMERIC) TO authenticated;

REVOKE ALL ON FUNCTION rpc_manage_role_assignment(TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_manage_role_assignment(TEXT, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION rpc_request_and_decide_export(TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_request_and_decide_export(TEXT, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION rpc_process_data_request(TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_process_data_request(TEXT, JSONB) TO authenticated;

REVOKE ALL ON FUNCTION rpc_ingest_batch(TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION rpc_ingest_batch(TEXT, TEXT, JSONB) TO authenticated;
