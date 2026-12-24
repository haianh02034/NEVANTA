# PRD-06 — Static Audit MFA & RLS (`supabase/migrations/*.sql`)

- **Ngày kiểm kê:** 24/12/2026
- **Nguồn:** Kiểm tra tĩnh trực tiếp trên 14 file SQL migration trong `supabase/migrations/`.

## Tổng quan số liệu

| Chỉ số | Số lượng |
|---|---:|
| Tổng số file migration (`.sql`) | 14 |
| Dòng khớp `aal2` / `aal` / `mfa_enabled` | 10 |
| Câu lệnh `ENABLE ROW LEVEL SECURITY` | 15 |
| Dòng khớp `SECURITY DEFINER` | 117 |

## Kết luận & bước tiếp theo

- Đã có các bản vá bảo mật (`202612230011_phase02_sec_hardening.sql`, `202612230012_phase02_03_public_ratelimit_hmac.sql`, `202612230014_phase04_kpi_rpc_and_data_masking.sql`), tuy nhiên **bắt buộc kiểm thử động trên database thực tế** (Staging/local) với JWT `aal1` vs `aal2` và tài khoản chéo Hub trước khi Go-live.
