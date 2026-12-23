# Bằng chứng `PLAN-SEC-01`, `PLAN-SEC-02`, `PLAN-SEC-03` & `PLAN-DAT-02`

- **Ngày thực hiện:** `2026-12-23`
- **Branch:** `task/PLAN-SEC-04-09`
- **File đã tạo:** [202612230011_phase02_sec_hardening.sql](file:///e:/NEVANTA/supabase/migrations/202612230011_phase02_sec_hardening.sql)
- **Trạng thái:** **STAGED FOR HUMAN REVIEW** (chưa áp dụng lên DB Staging/Production — tuân thủ Red Line #16)

## 1. Lỗ hổng P0 đã xác minh trực tiếp trên SQL gốc
1. **`[P0] 01` (`PLAN-SEC-02`)** trong `202612110007_gate2_fixes.sql` (`rpc_verify_person_and_application`):
   - Dòng 247: `is_hub_allowed(COALESCE(p_hub_id, v_req.hub_id))` tin tưởng `p_hub_id` từ Client.
   - Dòng 268–290: không xác minh tồn tại và quyền Hub khi Client truyền sẵn `p_person_id`.
   - Dòng 281: ghi `COALESCE(p_hub_id, v_req.hub_id)` vào bảng `persons`.
2. **`[P0] 02` (`PLAN-SEC-03` & `PLAN-DAT-02`)** trong `202612110006_rbac_rls_and_rpcs.sql` (`rpc_reveal_person_pii`):
   - Thiếu kiểm tra mức xác thực MFA thật (`auth.jwt() ->> 'aal' = 'aal2'`).
   - Dòng 1009–1021: **Fail-Open** (`EXCEPTION WHEN OTHERS THEN v_phone := v_row.phone_encrypted`), vi phạm `RULE-DAT-12`.

## 2. Khắc phục trong migration `202612230011_phase02_sec_hardening.sql`
- **`rpc_reveal_person_pii`**:
  - Kiểm tra bắt buộc `COALESCE(auth.jwt() ->> 'aal', 'aal1') = 'aal2'`.
  - Chuyển sang **Fail-Closed** tuyệt đối khi giải mã lỗi (ghi audit `DENY` với `SQLSTATE` và trả `error_code: 'DECRYPTION_FAILED'`).
  - `REVOKE EXECUTE ... FROM PUBLIC, anon` và `GRANT EXECUTE ... TO authenticated`.
- **`rpc_verify_person_and_application`**:
  - Bỏ qua `p_hub_id` từ Client; luôn kiểm tra và lưu `v_req.hub_id`.
  - Xác minh `persons` tồn tại và thuộc Hub được phép khi Client truyền `p_person_id` hoặc khi tự động khớp trùng `v_matched_pid`.
  - `REVOKE EXECUTE ... FROM PUBLIC, anon` và `GRANT EXECUTE ... TO authenticated`.

## 3. Khắc phục lỗi Vitest `v5.1.2`
- Thêm `pool: 'threads'` vào `web/vitest.config.ts` → **`npm run test:unit` PASS 9/9 tests (2/2 suites, `715 ms`).**
