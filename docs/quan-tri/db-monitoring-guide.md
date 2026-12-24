# Hướng dẫn Giám sát Cơ sở Dữ liệu NEVANTA (`PLAN-OPS-10`)

## 1. Mục đích
Tài liệu này hướng dẫn quản trị viên vận hành hệ thống cơ sở dữ liệu PostgreSQL / Supabase của NEVANTA, sử dụng tập lệnh kiểm tra sức khỏe tự động (`supabase/scripts/db-health-check.sql`) và theo dõi các chỉ số cốt lõi nhằm đảm bảo hiệu năng và tính toàn vẹn dữ liệu.

## 2. Sử dụng Tập lệnh Kiểm tra Sức khỏe
Tập lệnh định kỳ được lưu tại: `supabase/scripts/db-health-check.sql`.
Cách thực hiện kiểm tra thủ công qua Supabase CLI hoặc psql:
```bash
psql -h <db_host> -U postgres -d postgres -f supabase/scripts/db-health-check.sql
```

## 3. Các Chỉ số Cốt lõi Cần Theo dõi
1. **Tài nguyên Hệ thống (CPU / RAM / Disk I/O):**
   - Đảm bảo CPU utilization < 80% trong giờ cao điểm.
   - Dung lượng ổ đĩa trống tối thiểu 30% cho việc ghi WAL (Write-Ahead Logging) và vacuum.
2. **Connection Pool:**
   - Theo dõi số lượng kết nối đang hoạt động (`pg_stat_activity`).
   - Tránh hiện tượng cạn kiệt kết nối bằng cách sử dụng Supavisor Pooling.
3. **Truy vấn Chậm (`pg_stat_statements`):**
   - Định kỳ kiểm tra các câu lệnh SQL có thời gian thực thi trung bình cao (`mean_exec_time`).
   - Đảm bảo các bảng lớn có đánh Index đầy đủ (`idx_scan` > `seq_scan`).
4. **Lock Wait & Deadlocks:**
   - Theo dõi `pg_locks` để phát hiện các giao dịch bị nghẽn do tranh chấp khóa bảng/hàng (`lock wait > 5s`).
   - Kiểm tra log để phát hiện deadlocks và tối ưu thứ tự khóa trong transaction.
5. **Kích thước Bảng Kiểm toán (`audit_logs`):**
   - Định kỳ kiểm tra dung lượng bảng `audit_logs` và phân vùng (Partitioning) theo tháng để duy trì tốc độ ghi nhận log kiểm toán (hash chain).
6. **Trạng thái RLS (Row Level Security):**
   - Đảm bảo 100% các bảng dữ liệu nghiệp vụ đều bật RLS (`relrowsecurity = true`). Không bao giờ tắt RLS để xử lý sự cố (`Red Line #1`).
