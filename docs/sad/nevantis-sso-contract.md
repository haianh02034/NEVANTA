# NEVANTIS SSO & OIDC/SAML Contract (`PLAN-INT-02`)

## 1. Mục đích & Phạm vi
Tài liệu này quy định hợp đồng tích hợp định danh (SSO) giữa **Hệ thống Quản trị Nội bộ NEVANTA** và **Nền tảng Tích hợp Tập đoàn NEVANTIS**. Vì NEVANTIS hiện chưa kết nối trực tiếp (hoạt động ở mức Hợp đồng kỹ thuật / chuẩn bị hạ tầng), tài liệu này thiết lập giao thức OIDC/SAML, các claims bắt buộc, cơ chế ánh xạ phiên, chính sách thu hồi (revocation) và quy trình xử lý lỗi Fail-Closed.

## 2. Giao thức Xác thực & Chuẩn kỹ thuật
- **Chuẩn giao tiếp:** OpenID Connect (OIDC) 1.0 trên nền OAuth 2.0 (hoặc SAML 2.0 cho các phân hệ doanh nghiệp kế thừa).
- **Endpoint tiêu chuẩn:**
  - Authorization Endpoint: `https://auth.nevantis.corp/oauth2/v1/authorize`
  - Token Endpoint: `https://auth.nevantis.corp/oauth2/v1/token`
  - UserInfo Endpoint: `https://auth.nevantis.corp/oauth2/v1/userinfo`
  - JWKS Endpoint: `https://auth.nevantis.corp/oauth2/v1/jwks`
- **Phương thức mã hóa:** JWT ký số bằng RS256 hoặc Ed2565, bắt buộc xác thực chữ ký qua JWKS công khai của NEVANTIS IdP.

## 3. Cấu trúc Claims Bắt buộc (OIDC Payload)
Token định danh (ID Token / Access Token) phát hành bởi NEVANTIS IdP phải bao gồm các claims chuẩn và mở rộng sau:
```json
{
  "sub": "usr_ext_987654321",
  "iss": "https://auth.nevantis.corp",
  "aud": "nevanta-core-prod",
  "exp": 1800000000,
  "iat": 1700000000,
  "global_staff_id": "NV-EMP-40592",
  "email": "staff.sample@nevantis.corp",
  "name": "Nguyen Van A (Sample)",
  "acr": "urn:nevantis:authentication:methods:mfa",
  "aal2": true,
  "amr": ["pwd", "totp"],
  "hub_id": "HUB-HN-01",
  "roles": ["nhan_su_hub", "bao_cao_vien"]
}
```
- `global_staff_id`: Mã định danh nhân sự toàn tập đoàn (không đổi khi điều chuyển).
- `acr` / `aal2` / `amr`: Mức độ xác thực đa yếu tố (MFA). NEVANTA yêu cầu tối thiểu `aal2` (MFA bắt buộc) cho mọi tài khoản có quyền quản trị hoặc truy cập dữ liệu nhạy cảm.

## 4. Ánh xạ Phiên (Session Mapping) & Quản trị Vòng đời
1. **Tiếp nhận Token:** NEVANTA API Gateway tiếp nhận JWT từ Header `Authorization: Bearer <token>`.
2. **Kiểm tra Chữ ký & Hạn sử dụng:** Xác thực token qua JWKS, kiểm tra `exp`, `iss`, `aud`.
3. **Tra cứu & Khởi tạo Phiên:**
   - Tra cứu bảng `auth.users` hoặc ánh xạ `global_staff_id` sang `profiles.staff_id`.
   - Nếu tài khoản tồn tại và trạng thái `ACTIVE`, cấp JWT phiên nội bộ NEVANTA với thời gian sống (TTL) ngắn (15 phút cho Access Token, 8 giờ cho Refresh Token).
4. **Kiểm tra Trạng thái Định kỳ:** Định kỳ mỗi 30 phút, NEVANTA kiểm tra tính hợp lệ của phiên với NEVANTIS IdP qua Backchannel Logout hoặc introspection endpoint.

## 5. Chính sách Thu hồi (Revocation) & Đăng xuất
- **Backchannel Logout:** NEVANTIS IdP gửi yêu cầu HTTP POST đến webhook `/api/v1/auth/nevantis-logout` của NEVANTA khi nhân sự nghỉ việc hoặc đổi mật khẩu.
- **Hành động tại NEVANTA:** Thu hồi tức thì toàn bộ refresh token, hủy active session trong Redis/Supabase, ghi sự kiện vào `audit_logs` (`action = 'SSO_REVOKED'`).

## 6. Chính sách Xử lý Lỗi & Fail-Closed
- **Mất kết nối IdP:** Nếu NEVANTIS IdP không phản hồi (timeout > 3 giây) hoặc trả về lỗi 5xx:
  - Áp dụng nguyên tắc **Fail-Closed**: Từ chối các yêu cầu xác thực mới (`HTTP 503 Service Unavailable`).
  - Các phiên hiện tại còn hạn tiếp tục hoạt động cho đến khi hết TTL ngắn, sau đó yêu cầu xác thực lại.
- **Lỗi ánh xạ dữ liệu (`global_staff_id` không khớp):** Chặn truy cập, ghi log cảnh báo bảo mật (`SECURITY_ALERT_IDP_MISMATCH`), chuyển phiên về trạng thái tạm khóa chờ quản trị viên xử lý.
