# Hợp đồng Giao diện API Liên hệ thống NEVANTIS CGDW (`PLAN-INT-05`)

- **Phiên bản:** `v1.0.0` (Draft Contract — độc lập khi NEVANTIS chưa sẵn sàng theo `docs/AGY_TASK.md` Mục 5)
- **Ngày:** `2026-12-23`
- **Quy tắc liên quan:** `RULE-API-01..12`, `RULE-DOC-02`, `SRS-INT-01..05`, Red Line #13

## 1. Nguyên tắc Tích hợp Bắt buộc
1. **Không chia sẻ tài khoản DB đặc quyền:** NEVANTIS và mọi CMS thành viên tuyệt đối không ghi trực tiếp vào bảng nghiệp vụ NEVANTA (`RULE-API-12`).
2. **Định danh dịch vụ riêng (`api_clients`):** mỗi kênh tích hợp dùng `account_type = SERVICE` với `allowed_scopes` tối thiểu (`RULE-API-10`).
3. **Versioning:** mọi endpoint công khai/liên hệ thống bắt đầu bằng `/api/v1/`.

## 2. Cấu trúc Request / Response / Error Chuẩn (`RULE-API-01`, `RULE-API-09`)

### Request Headers Bắt buộc
- `Authorization: Bearer <scoped-service-jwt>`
- `X-Correlation-Id: <uuid-v4>` (bắt buộc để truy vết xuyên hệ thống — `RULE-API-08`)
- `X-Idempotency-Key: <unique-key>` (bắt buộc cho mọi `POST` / `PUT` ghi dữ liệu — `RULE-DB-11`)
- `X-Signature-Hmac-Sha256: <hex>` (bắt buộc cho webhook vào `event_inbox` — `RULE-API-11`)

### Response Chuẩn (Success)
```json
{
  "ok": true,
  "correlationId": "uuid-v4",
  "data": {},
  "meta": {
    "version": "v1",
    "timestamp": "2026-12-23T11:30:00Z"
  }
}
```

### Response Chuẩn (Error — không lộ stack trace hay cấu trúc DB)
```json
{
  "ok": false,
  "correlationId": "uuid-v4",
  "error": {
    "code": "FORBIDDEN | VALIDATION_ERROR | RATE_LIMITED | CONFLICT | INTERNAL_ERROR",
    "message": "Thông điệp tiếng Việt/Anh thân thiện, không chứa PII hay chi tiết nội bộ."
  }
}
```

## 3. Các Nhóm Hợp đồng Chính
- **Identity & SSO (`PLAN-INT-01..03`):** ánh xạ `global_staff_id` ↔ `users.user_id`, kiểm tra mức xác thực `aal2` MFA, đồng bộ thu hồi quyền tức thì (`REVOKED`).
- **SIEM / Audit Feed (`PLAN-INT-04`):** xuất sự kiện `audit_logs` chỉ gồm mã tham chiếu + `record_hash`, **0 PII L3/L4**.
- **Event Bus (`PLAN-INT-06`):** `event_inbox` khóa duy nhất `(source_system, event_id)` + `payload_hash`; `event_outbox` tách riêng `QUARTERLY_KPI` và `COMMERCIAL`.
- **Ops Telemetry (`PLAN-INT-07`):** chỉ số sức khỏe dịch vụ và KPI tổng hợp ẩn danh.
