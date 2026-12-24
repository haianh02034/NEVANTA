# NEVANTIS Service Access Policy (`PLAN-INT-08`)

## 1. Mục đích & Phạm vi
Tài liệu này quy định chính sách phân quyền truy cập dịch vụ (Service Access Policy) cho các API clients tích hợp liên hệ thống (`account_type = SERVICE`). Đảm bảo nguyên tắc đặc quyền tối thiểu (Principle of Least Privilege), cách ly tài khoản cơ sở dữ liệu đặc quyền (`RULE-DB-01`, Red Line #13) và ghi nhật ký kiểm toán toàn diện.

## 2. Quản lý Tài khoản Dịch vụ (`api_clients`)
- **Định danh:** Mỗi hệ thống đối tác hoặc dịch vụ tích hợp bên ngoài (như NEVANTIS Gateway, Hệ thống Báo cáo Tập đoàn) được cấp một bản ghi trong bảng `api_clients` với:
  - `client_id`: UUID định danh duy nhất.
  - `account_type`: Bắt buộc là `SERVICE`.
  - `status`: `ACTIVE` hoặc `REVOKED`.
- **Cấm dùng chung DB Account:** Các service clients **không bao giờ** được kết nối trực tiếp đến PostgreSQL bằng tài khoản `postgres` hay `service_role` đặc quyền. Mọi truy vấn phải thông qua các API Gateway được kiểm soát RLS và phân quyền chặt chẽ.

## 3. Ma trận Phạm vi Quyền hạn (`allowed_scopes`)
Mỗi `client_id` được gán tập hợp `allowed_scopes` cụ thể:

| Client ID / Dịch vụ | Allowed Scopes | Mục đích Nghiệp vụ |
| :--- | :--- | :--- |
| `srv-nevantis-sync` | `staff:sync`, `hub:read` | Đồng bộ vòng đời nhân sự và tra cứu Hub |
| `srv-corp-reporting` | `reports:read`, `analytics:aggregate` | Lấy dữ liệu tổng hợp KPI vận hành (không PII) |
| `srv-audit-collector` | `audit:read`, `telemetry:read` | Thu thập log kiểm toán và chỉ số sức khỏe L0/L1 |

## 4. Quản lý Khóa & Xoay vòng (Key Rotation)
- **Phương thức xác thực:** Sử dụng cặp khóa API Key dài hạn (được mã hóa trong Vault) kết hợp với JWT ký HMAC hoặc OAuth2 Client Credentials Grant.
- **Chu kỳ xoay vòng khóa:** Khóa dịch vụ bắt buộc phải được xoay vòng (Rotate) định kỳ **90 ngày / lần**.
- **Thu hồi khẩn cấp:** Khi phát hiện rò rỉ khóa, quản trị viên thực hiện cập nhật `status = 'REVOKED'` lập tức trên bảng `api_clients`, hiệu lực có tác dụng ngay lập tức trong bộ nhớ đệm Gateway.

## 5. Kiểm toán & Giám sát Truy cập
- Mọi request từ Service Client đều phải ghi nhận vào bảng `audit_logs` với đầy đủ các trường: `client_id`, `endpoint`, `ip_address`, `timestamp`, `response_status`.
- Các bất thường về tần suất gọi API (Rate limit exceeded) hoặc gọi sai scope sẽ tự động kích hoạt cảnh báo bảo mật mức P1.
