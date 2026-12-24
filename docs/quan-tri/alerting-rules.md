# Quy tắc Cảnh báo & Vận hành Hệ thống NEVANTA (`PLAN-OPS-12`)

## 1. Mục đích
Tài liệu này thiết lập ngưỡng cảnh báo, mức độ ưu tiên sự cố (P0 / P1 / P2), cấu trúc payload mẫu và quy trình leo thang sự cố vận hành cho hệ thống NEVANTA.

## 2. Ngưỡng Cảnh báo & Mức độ Sự cố

| Chỉ số / Sự kiện | Ngưỡng Cảnh báo | Mức độ | Hành động Tự động / Khẩn cấp |
| :--- | :--- | :--- | :--- |
| **API Error Rate (5xx)** | > 0.1% trong 5 phút | P0 (Khẩn cấp) | Gửi alert qua PagerDuty/Webhook tới On-call Engineer, kích hoạt circuit breaker nếu cần. |
| **P95 Read Latency** | > 300ms liên tục 10 phút | P1 (Cao) | Kiểm tra `pg_stat_statements`, phân tích index thiếu. |
| **P95 Write Latency** | > 800ms liên tục 10 phút | P1 (Cao) | Kiểm tra tranh chấp khóa DB, tải I/O ổ đĩa. |
| **Giải mã PII Thất bại** | Bất kỳ lỗi giải mã nào (`> 0`) | P0 (Bảo mật) | Khóa tạm thời phiên liên quan, ghi log an ninh, báo động SOC lập tức. |
| **Scheduler Bỏ nhịp** | > 1 chu kỳ Cron job | P2 (Trung bình)| Gửi cảnh báo tới kênh Slack Ops, khởi động lại worker. |
| **Exception Queue Quá hạn** | > 50 bản ghi tồn đọng > 24h| P1 (Cao) | Thông báo nhóm tích hợp xử lý ngoại lệ. |
| **Backup Lỗi / Trễ** | Không có backup mới trong 24h| P0 (Khẩn cấp) | Cảnh báo đội ngũ hạ tầng kiểm tra dịch vụ lưu trữ. |

## 3. Cấu trúc Payload Cảnh báo (Mẫu - Không PII)
Các cảnh báo gửi tới hệ thống chat/pagerduty tuân thủ tuyệt đối quy tắc không chứa PII:
```json
{
  "alert_id": "ALT-20260330-001",
  "severity": "P0",
  "metric": "api_error_rate_5xx",
  "current_value": "0.45%",
  "threshold": "0.10%",
  "service": "nevanta-api-gateway",
  "timestamp": "2026-03-30T11:15:00Z",
  "message": "High error rate detected on API Gateway. Immediate investigation required."
}
```

## 4. Quy trình Leo thang Sự cố (Incident Escalation Workflow)
1. **Bước 1 (0 - 15 phút):** Hệ thống giám sát phát hiện ngưỡng P0/P1, gửi cảnh báo tự động tới On-call Engineer.
2. **Bước 2 (15 - 30 phút):** Nếu On-call Engineer không phản hồi hoặc chưa xác định được nguyên nhân, hệ thống tự động leo thang tới Technical Lead / Tech Manager.
3. **Bước 3 (30+ phút / Sự cố P0):** Triệu tập Khẩn cấp Incident Response Team, lập bridge hội nghị sự cố, thông báo các bên liên quan theo quy chế ứng phó sự cố an toàn thông tin.
