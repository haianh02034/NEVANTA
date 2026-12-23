# Hợp đồng Định danh Nhân sự Liên hệ thống — NEVANTIS (`PLAN-INT-01`)

- **Phiên bản:** `v1.0.0` (Draft Contract) · **Ngày:** `2026-12-23`
- **Quy tắc liên quan:** `RULE-API-02`, `RULE-API-10`, `SRS-DL-01`, `SRS-SEC-02..03`

## 1. Bảng ánh xạ định danh
| Trường NEVANTIS | Trường NEVANTA | Ghi chú bảo mật |
|---|---|---|
| `global_staff_id` (`UUID`) | `users.user_id` (`external_identity`) | Không dùng email/SĐT làm khóa chính |
| `company_code` | Ranh giới tenant / tổ chức | Không cho phép truy cập chéo công ty thành viên |
| `hub_codes[]` | `scope_grants.hub_id` | Chỉ nhận giá trị thuộc danh mục `hubs` hợp lệ |
| `role_codes[]` | `role_assignments.role_id` (`ACT-01..17`) | Kiểm tra hiệu lực `effective_from..effective_to` |
| `employment_status` (`ACTIVE`/`TERMINATED`) | `role_assignments.assignment_status` | Khi `TERMINATED` → chuyển `REVOKED` tức thì |
| `mfa_amr` / `acr` | JWT `aal` (`aal2`) | Bắt buộc `aal2` với quyền đặc quyền & giải mã PII (`0011`) |
