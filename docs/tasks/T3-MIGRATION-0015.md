# T3 Migration 0015

Phạm vi được duyệt: tạo migration mới 0015, tệp kiểm thử hồi quy local cho migration và ghi quy tắc thực hiện vào AGENTS.md. Không chỉnh migration cũ, RLS, tệp môi trường hoặc workflow hiện có.

- Tuần tự hóa duyệt D1, chỉ tạo một placement gốc mỗi hồ sơ và giữ placement chuyển việc.
- Tuần tự hóa kết luận K03, giữ lịch sử và cho phép điều chỉnh hợp lệ.
- Chuẩn hóa khóa phí và backfill theo SRS 07 §3.1.
- Chặn ghi chi phí vào kỳ thương mại đã khóa. Cách xác định kỳ phí thuộc 0016.

Nghiệm thu: chạy `python supabase/tests/t3_migration_0015.py nevanta_t3_before` trước khi viết migration và chạy lại trên cơ sở dữ liệu local dùng một lần `nevanta_t3_after` đã áp dụng 0015. Dừng báo cáo sau bước này.
