# Hợp đồng Tích hợp Hướng Sự kiện (`event_inbox` / `event_outbox`) — NEVANTIS (`PLAN-INT-06`)

- **Phiên bản:** `v1.0.0` (Draft Contract) · **Ngày:** `2026-12-23`
- **Quy tắc liên quan:** `RULE-API-11`, `RULE-API-12`, `RULE-DB-11`, `SRS-INT-04`, `SRS-INT-05`

## 1. Luồng vào — `event_inbox` (NEVANTIS / Đối tác → NEVANTA)
Mọi sự kiện gửi vào phải kèm header `X-Signature-Hmac-Sha256` và `X-Correlation-Id`.

```json
{
  "eventId": "evt_01J...",
  "sourceSystem": "NEVANTIS_HR",
  "schemaVersion": "1.0",
  "eventType": "STAFF_ROLE_REVOKED",
  "effectiveAt": "2026-12-23T11:00:00Z",
  "payloadHash": "sha256:...",
  "payload": {}
}
```

### Quy tắc Idempotency & Xung đột
1. **Khóa duy nhất:** `UK(source_system, event_id)`.
2. **Cùng `(source_system, event_id)` + cùng `payload_hash`:** trả về trạng thái đã xử lý cũ (`duplicate: true`, **không tạo dữ liệu trùng**).
3. **Cùng `(source_system, event_id)` + khác `payload_hash`:** từ chối ghi đè và đẩy thẳng vào `exception_queue` (`error_code: 'PAYLOAD_HASH_CONFLICT'`).
4. **Lỗi tạm thời:** retry có giới hạn với exponential backoff (`retry_count`).

## 2. Luồng ra — `event_outbox` (NEVANTA → Báo cáo / Tài chính / NEVANTIS)
- **Tách biệt tuyệt đối 2 feed (`SRS-INT-04`):**
  1. `QUARTERLY_KPI` — chỉ phát hành sau khi `period_snapshots.snapshot_status = 'LOCKED'`.
  2. `COMMERCIAL` / `CUSTOMER_BILLING` — đối soát thương mại độc lập theo kỳ thanh toán.
- Mọi sự kiện `event_outbox` **không chứa PII L3/L4 thô**, bắt buộc kèm `period_code`, `snapshot_id`, `rule_version_id`, `checksum`, và `correlation_id`.
