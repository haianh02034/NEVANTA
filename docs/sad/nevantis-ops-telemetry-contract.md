# NEVANTIS Ops Telemetry & Monitoring Contract (`PLAN-INT-07`)

## 1. Mục đích & Phạm vi
Tài liệu này quy định hợp đồng chia sẻ dữ liệu viễn trù (Telemetry) và chỉ số sức khỏe hệ thống vận hành giữa NEVANTA và trung tâm giám sát NEVANTIS. Đảm bảo giám sát tập trung toàn bộ các dịch vụ mà không vi phạm quy định bảo mật PII (`RULE-DAT-11`).

## 2. Phân loại Cấp độ Dữ liệu Viễn trù (L0 / L1 / L2)
- **L0 (Infrastructure Metrics - Public/Internal):** Trạng thái CPU, RAM, Disk I/O, Network Bandwidth của cụm máy chủ Supabase & API Gateway.
- **L1 (Application Operational Metrics):** Tỷ lệ khả dụng (Availability), thời gian phản hồi (P50/P95 read/write), tỷ lệ lỗi HTTP (Error Rate), độ sâu hàng đợi (`queue_age`), trạng thái khóa kỳ (`period_lock_status`).
- **L2 (Audit & Security Events):** Nhật ký kiểm toán bảo mật (Audit hash chain verification status, failed login attempts, privilege escalation attempts). *Tuyệt đối không chứa PII nhân sự (tên, email, số điện thoại, lương).*

## 3. Cấu trúc Payload Sức khỏe Vận hành Tổng hợp
Trung tâm giám sát NEVANTIS định kỳ (mỗi 60 giây) gọi Endpoint `/api/v1/telemetry/health-summary` của NEVANTA (hoặc NEVANTA chủ động đẩy push metrics qua mTLS). Cấu trúc JSON chuẩn:
```json
{
  "timestamp": "2026-03-30T10:00:00Z",
  "environment": "production",
  "node_id": "nevanta-app-cluster-01",
  "uptime_seconds": 1254300,
  "metrics": {
    "availability_percentage": 99.99,
    "p50_read_latency_ms": 45,
    "p95_read_latency_ms": 180,
    "p50_write_latency_ms": 95,
    "p95_write_latency_ms": 420,
    "error_rate_5xx_percentage": 0.01,
    "exception_queue_depth": 3,
    "period_lock_status": "LOCKED_PERIOD_2026_03"
  },
  "security_status": {
    "audit_hash_chain_valid": true,
    "unresolved_security_alerts_count": 0
  }
}
```

## 4. Bảo mật & Quy tắc An toàn Dữ liệu
- **Giao tiếp bảo mật:** Bắt buộc sử dụng HTTPS với TLS 1.3 và xác thực hai chiều (mTLS) giữa NEVANTA và hệ thống giám sát NEVANTIS.
- **Tuân thủ Quyền riêng tư (`RULE-DAT-11`):** Cấm tuyệt đối việc đưa tên nhân sự, mã số nhân viên định danh cá nhân, mức lương, hoặc dữ liệu nhạy cảm vào các chuỗi log viễn trù hoặc message cảnh báo gửi ra ngoài mạng lưới nội bộ được cấp phép.
