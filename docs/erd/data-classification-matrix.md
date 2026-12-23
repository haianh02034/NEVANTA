# Ma trận Phân loại Dữ liệu (`L0–L4`) — NEVANTA L3 (`PLAN-DAT-01`)

- **Phiên bản:** `v1.0` · **Ngày:** `2026-12-23`
- **Quy tắc liên quan:** `RULE-DAT-01`, `RULE-DAT-02..09`, `RULE-DAT-11..12`, `SRS-SEC-06`

| Cấp độ | Phân loại | Nhóm bảng / trường tiêu biểu | Quyền đọc & giải mã | Mã hóa / Che dấu | Chính sách xuất (`UC-37`) |
|---|---|---|---|---|---|
| **L4** | **Critical** | `private_secrets.app_keys`, `person_pii_sym_key`, `person_pii_hmac_key`, `SERVICE_ROLE_KEY`, `JWT_SECRET`, API tokens | **Chỉ DB internal `SECURITY DEFINER` / Secret Manager** — tuyệt đối cấm Client | Lưu tách biệt, có `key_version` (`0014`), xoay vòng định kỳ | **Cấm xuất** |
| **L3** | **Restricted (PII)** | `person_pii` (`phone_encrypted`, `national_id_enc`, `address_enc`), `application_submissions.submitted_payload.phone_encrypted`, CV/tài liệu ứng viên (`QUARANTINED`), `data_requests` | Chỉ `ACT-04` / `ACT-12` trong đúng Hub; giải mã **bắt buộc MFA `aal2`** + ghi audit (`0011`) | `pgp_sym_encrypt` + `HMAC-SHA256` (`0012`) + **Fail-Closed** (`RULE-DAT-12`) | **Bắt buộc duyệt `ACT-12`** + giới hạn dòng + audit |
| **L2** | **Confidential** | `persons` (masked view `v_persons_masked`), `contract_policies`, `contract_appendices`, `fee_rules`, `charges`, `charge_documents`, `costs`, `period_snapshots`, `partner_terms`, `source_disputes`, `support_cases` | Theo ma trận RBAC 5 chiều + RLS Hub (`0008`, `0014`) | Không chứa hash PII thô trong `v_persons_masked` | Có kiểm soát hạn mức & audit |
| **L1** | **Internal** | `hubs`, `requisitions`, `jd_versions`, `applications`, `interviews`, `placements`, `cohorts`, `checkpoints`, `tasks`, `notifications` | Tài khoản nội bộ đã xác thực đúng Hub | Phân quyền theo `role_assignments` & `scope_grants` | Cho phép theo vai trò & phạm vi Hub |
| **L0** | **Public** | `web_publications` (`PUBLISHED`, chưa thu hồi, trong hạn theo giờ VN), `web_contents` (liên kết tin công khai) | `anon` chỉ đọc đúng cột công khai được `GRANT` (`0010`) | Không chứa `draft_id`, `revoked_at`, thông tin nội bộ | Công khai |
