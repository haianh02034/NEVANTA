# Security & Incident Response Runbook — NEVANTA L3 (`PLAN-OPS-13`)

- **Phiên bản:** `v1.0` · **Ngày ban hành dự thảo:** `2026-12-23`
- **Quy tắc liên quan:** `RULE-OPS-12`, `RULE-DOC-06`, `RULE-SEC-06`, `RULE-DAT-11`, `SRS-SEC-05`
- **Trạng thái:** Dự thảo kỹ thuật chờ Trưởng dự án (`ACT-12`) và Pháp chế (`ACT-11`) phê duyệt đầu mối liên hệ.

## 1. Phân loại Mức độ Sự cố

| Mức | Tiêu chí | Thời gian phản hồi mục tiêu | Đầu mối leo thang |
|---|---|---|---|
| **SEV-1 (Critical)** | Rò rỉ PII L3/L4, lộ khóa mã hóa/Service Role Key, vượt quyền RLS/Hub chéo trên Production, sập hệ thống diện rộng | `≤ 15 phút` | `ACT-12` (Trưởng dự án), `ACT-14` (IT Admin), `ACT-11` (Pháp chế) |
| **SEV-2 (High)** | Lỗi MFA/RBAC ở một phân hệ, tỷ lệ lỗi API > 5%, spam/tấn công cổng `/careers`, lỗi backup/PITR | `≤ 60 phút` | `ACT-14`, Technical Lead |
| **SEV-3 (Medium)** | Lỗi hiển thị, chậm truy vấn đơn lẻ, trễ Scheduler không làm mất dữ liệu | `≤ 4 giờ` | `ACT-14` / Developer trực |

## 2. Quy trình 5 Bước Ứng phó

1. **Phát hiện & Ghi nhận:** Tạo mã sự cố, gắn `correlation_id`, **tuyệt đối không ghi secret/PII thô** vào kênh chat hoặc log.
2. **Cô lập tức thì (Containment):**
   - Thu hồi tài khoản/phiên nghi ngờ qua `role_assignments` (`REVOKED` — có hiệu lực tức thì ở RLS/RPC).
   - Xoay vòng ngay secret/API key nghi lộ trên Vercel / Supabase Secret Manager.
   - Bật chế độ bảo trì hoặc chặn IP/rule trên WAF/Vercel Firewall nếu bị tấn công cổng công khai.
3. **Bảo toàn bằng chứng:** Xuất snapshot `audit_logs` kèm `prev_hash`/`record_hash` sang kho lưu trữ chỉ đọc độc lập. **Tuyệt đối không xóa log** (`RULE-OPS-12`).
4. **Khắc phục & Xác minh:** Phát hành bản vá qua nhánh `fix/` + CI Security Gates (`ci-release-gates.yml`), kiểm thử hồi quy bảo mật (`RULE-TST-12`).
5. **Hậu kiểm (Post-mortem):** Hoàn tất báo cáo nguyên nhân gốc, tác động PII (nếu có thông báo Pháp chế theo `I18`), hành động phòng ngừa và cập nhật test regression trong vòng `48 giờ`.
