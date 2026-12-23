# Hợp đồng Xuất Nhật ký An ninh SIEM — NEVANTIS (`PLAN-INT-04`)

- **Phiên bản:** `v1.0.0` (Draft Contract) · **Ngày:** `2026-12-23`
- **Quy tắc liên quan:** `RULE-API-01..02`, `RULE-API-08`, `RULE-DAT-11`, `SRS-SEC-05`

## 1. Payload Sự kiện An ninh Chuẩn (0 PII L3/L4)
```json
{
  "schemaVersion": "1.0",
  "sourceSystem": "NEVANTA_L3",
  "logId": "AUD-...",
  "seq": 1024,
  "occurredAt": "2026-12-23T11:30:00Z",
  "correlationId": "uuid-v4",
  "actorType": "HUMAN | SYSTEM",
  "actorUserId": "USR-...",
  "actorRole": "ACT-04",
  "eventType": "PII_VAULT_REVEALED | PII_VAULT_DECRYPT_ERROR | ATS_VERIFY | ROLE_REVOKED",
  "objectType": "PERSON_PII | APPLICATION | ROLE_ASSIGNMENT",
  "objectId": "PER-...",
  "result": "ALLOW | DENY",
  "prevHash": "sha256:...",
  "recordHash": "sha256:..."
}
```

## 2. Giới hạn Bắt buộc
- **Tuyệt đối cấm** đưa mật khẩu, JWT, CCCD, SĐT gốc, địa chỉ hay nội dung CV vào luồng SIEM.
- Cho phép đối chiếu tính toàn vẹn chuỗi băm độc lập thông qua cặp `prevHash` / `recordHash`.
