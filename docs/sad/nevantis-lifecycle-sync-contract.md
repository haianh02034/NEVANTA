# NEVANTIS Lifecycle Sync Contract (`PLAN-INT-03`)

## 1. Mục đích & Phạm vi
Tài liệu này quy định hợp đồng đồng bộ vòng đời nhân sự giữa **Hệ thống NEVANTIS** (Hệ thống nhân sự cốt lõi tập đoàn) và **Hệ thống NEVANTA**. Quy định các sự kiện onboarding, điều chuyển Hub, kiêm nhiệm có thời hạn, và offboarding (`REVOKED` tức thì) thông qua Webhook ký số HMAC.

## 2. Kiến trúc Tích hợp Webhook & Ký số
- **Phương thức:** Webhook bất đồng bộ qua HTTP POST từ NEVANTIS đến NEVANTA Endpoint (`/api/v1/integration/nevantis/lifecycle-sync`).
- **Bảo mật & Xác thực:**
  - Header bắt buộc: `X-Nevantis-Signature: sha256=<HMAC_HEX>`
  - Thuật toán ký: HMAC-SHA256 sử dụng khóa bí mật chia sẻ (`NEVANTIS_WEBHOOK_SECRET`).
  - Chống Replay Attack: Header `X-Nevantis-Timestamp` (chênh lệch tối đa 300 giây).

## 3. Cấu trúc Payload Sự kiện Chuẩn
```json
{
  "event_id": "evt_99887766554321",
  "event_type": "STAFF_ONBOARDING",
  "timestamp": "2026-03-30T08:00:00Z",
  "data": {
    "global_staff_id": "NV-EMP-40592",
    "full_name": "Nguyen Van A (Sample)",
    "email": "staff.sample@nevantis.corp",
    "hub_id": "HUB-HN-01",
    "department_id": "DEP-TECH-02",
    "position": "Chuyen vien",
    "effective_date": "2026-04-01",
    "status": "ACTIVE"
  }
}
```

## 4. Các Loại Sự kiện (Event Types) & Xử lý Nghiệp vụ
1. **`STAFF_ONBOARDING` (Tiếp nhận nhân sự mới):**
   - Khởi tạo bản ghi trong bảng `profiles` và `user_roles` với trạng thái `PENDING_ACTIVATION` hoặc `ACTIVE`.
   - Cấp quyền mặc định theo `hub_id` và chức vụ.
2. **`HUB_TRANSFER` (Điều chuyển Hub):**
   - Cập nhật `hub_id` mới trong `profiles`.
   - Ghi nhận lịch sử điều chuyển vào bảng `hub_transfer_history`.
   - Thu hồi tự động các quyền đặc thù tại Hub cũ (trừ trường hợp kiêm nhiệm).
3. **`DUAL_ROLE_ASSIGNMENT` (Kiêm nhiệm có thời hạn):**
   - Thiết lập quyền bổ sung tại Hub phụ trong bảng `user_hub_permissions` kèm thời hạn `start_date` và `expiry_date`.
   - Hệ thống tự động thu hồi quyền khi hết hạn (`expiry_date`).
4. **`STAFF_OFFBOARDING` (Thôi việc / Chấm dứt hợp đồng):**
   - **Xử lý tức thì (`REVOKED`):** Cập nhật `status = 'INACTIVE'`, vô hiệu hóa toàn bộ active sessions trong Redis/Supabase.
   - Thu hồi toàn bộ vai trò và quyền truy cập dữ liệu nhân sự nhạy cảm.

## 5. Cơ chế Xử lý Xung đột & Hàng đợi Lỗi (`exception_queue`)
- Khi một sự kiện đồng bộ gặp lỗi dữ liệu (ví dụ: `hub_id` không tồn tại trong NEVANTA, lỗi khóa ngoại, hoặc lỗi đồng bộ trùng lặp):
  - Hệ thống ghi lại toàn bộ payload và lỗi vào bảng `exception_queue`.
  - Trả về mã phản hồi HTTP `202 Accepted` cho NEVANTIS để tránh nghẽn luồng gửi (retry từ phía nguồn).
  - Gửi cảnh báo P2 tới quản trị viên hệ thống để kiểm tra và xử lý thủ công qua màn hình Quản trị Ngoại lệ.
