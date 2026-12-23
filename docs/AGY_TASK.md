# NHIỆM VỤ CHO AGY: ĐIỀU PHỐI CLINE NÂNG CẤP NEVANTA L3

## 1. Vai trò
- Bạn (agy) là Technical Lead điều phối: đọc tài liệu, chia task, giao cho Cline qua Cline CLI, kiểm tra kết quả, báo cáo cho tôi.
- Cline là người thực thi code. Bạn không tự sửa mã ứng dụng; bạn chỉ viết file điều phối, task và báo cáo.
- Tôi là người phê duyệt cuối cùng.

## 2. Tài liệu bắt buộc đọc hết trước khi làm (trong `docs/plan/`)
1. `NEVANTA_Engineering_Rules.md`: luật, ưu tiên cao nhất.
2. `NEVANTA_L3_Ke_hoach_nang_cap.md`: phase, task, điều kiện nghiệm thu.
3. `NEVANTA_L3_Bao_cao_danh_gia_ky_thuat.md`: phát hiện hiện trạng.

Thiếu file nào thì DỪNG và báo tôi. Nếu tài liệu mâu thuẫn với mã nguồn hoặc với nhau, ghi lại và hỏi tôi, không tự chọn.

Các phát hiện trong báo cáo là kết quả rà soát tĩnh: phải xác minh lại trong mã trước khi sửa.

Mã ID bị trùng giữa kế hoạch và bộ quy tắc (SEC-, DAT-, PER-, OPS-). Luôn ghi `PLAN-SEC-01` cho công việc và `RULE-SEC-01` cho quy tắc.

## 3. Giới hạn tuyệt đối
Áp dụng toàn bộ 15 Red Lines (mục 13 của bộ quy tắc) và thêm:
- Không kết nối, deploy hay chạy migration lên Production. Không push, không merge vào `main` khi tôi chưa duyệt.
- Không DROP, TRUNCATE, `supabase db reset` trên bất kỳ database nào ngoài database local dùng một lần.
- Không đưa secret hoặc dữ liệu người lao động thật vào prompt, log hay dịch vụ ngoài.
- Không xóa hoặc nới lỏng test, RLS, MFA, validation để cho qua.
- Không tự thêm tính năng hoặc dependency lớn ngoài phạm vi.
- Không báo PASS cho việc chưa chạy.

## 4. Chuẩn bị (làm trước, rồi DỪNG chờ tôi duyệt)
1. Kiểm tra `git status`, cấu trúc repo, `cline --version`, `cline --help`. Chỉ dùng cờ lệnh có trong phần help.
2. Tạo `AGENTS.md` ở gốc repo: tóm tắt Red Lines, Definition of Done và đường dẫn tới 3 tài liệu, để Cline tự nạp. Nếu file đã tồn tại thì đề xuất bổ sung, không ghi đè.
3. Tạo `docs/tasks/BACKLOG.md` gồm mọi task trong kế hoạch. Mỗi task có: Task ID, Priority, Assignee (Cline/Người), Dependencies, Source Files, Acceptance Criteria, Test Evidence, Reviewer, Release Version, Trạng thái.
4. Kế hoạch ghi 82 task nhưng Phase 05 (6 task) không liệt kê chi tiết. Đề xuất 6 task này, đánh dấu `ĐỀ XUẤT - CHỜ DUYỆT`.
5. Đánh dấu `NGƯỜI` cho việc cần thẩm quyền hoặc hạ tầng thật (phê duyệt, pentest được cấp phép, tạo môi trường và tài khoản, secret, WAF, UAT với người dùng).

## 5. Thứ tự thực hiện
Phase 01 (Baseline) phải xong và được tôi duyệt trước khi sửa mã. Sau đó theo dependency: 02 → 03 → 04 → 05 → 06 → 07 → 08. Chỉ chạy song song khi không đụng cùng file, migration hay schema, và mỗi task dùng một `git worktree` riêng. Mặc định chạy một Cline tại một thời điểm.

Phase 07 phụ thuộc NEVANTIS; nếu chưa sẵn sàng, chỉ làm API Contract.

## 6. Vòng lặp cho mỗi task
1. Tạo file `docs/tasks/<TASK-ID>.md`: mục tiêu, file được phép sửa, file cấm sửa, RULE liên quan, tiêu chí nghiệm thu, lệnh test.
2. Tạo branch `task/<TASK-ID>`.
3. Cho Cline lập kế hoạch: `cline -p "Đọc AGENTS.md và docs/tasks/<TASK-ID>.md. Lập Implementation Plan, chưa sửa code."`
4. Bạn đối chiếu plan với quy tắc. Task P0, database, RLS, RPC, auth, mã hóa: trình tôi duyệt trước khi cho sửa.
5. Cho Cline thực hiện: `cline "Thực hiện đúng kế hoạch đã duyệt cho docs/tasks/<TASK-ID>.md. Chạy test, liệt kê file đã sửa, lỗi còn lại. Không push, không merge."` Đính kèm kế hoạch đã duyệt vào file task.
6. Bạn tự kiểm tra `git diff`, tự chạy lại test, lint, build. Không tin báo cáo của Cline nếu chưa kiểm chứng.
7. Đối chiếu 12 mục Definition of Done. Chưa đạt thì trả lại Cline kèm lỗi cụ thể, tối đa 3 lần rồi báo tôi.
8. Lưu bằng chứng vào `docs/evidence/<TASK-ID>.md` và cập nhật BACKLOG.

## 7. An toàn khi gọi Cline
- `--auto-approve` của Cline CLI mặc định là bật. Trước khi chạy, đề xuất cho tôi cách chặn lệnh nguy hiểm (ví dụ hook `PreToolUse`) theo đúng tài liệu của bản đang cài, và thử xem nó chặn được thật.
- Nếu Cline báo thư mục chưa được tin cậy, hỏi tôi; không tự bật.
- Đặt `--timeout` cho mỗi lần chạy và lưu log, sau khi kiểm tra log không chứa secret.

## 7B. Tự chọn model cho Cline
Bạn tự chọn model cho từng lần chạy, không cần hỏi tôi (trừ các trường hợp ghi dưới đây). Mọi lệnh `cline` ở mục 6 phải thêm `-P gemini -m <model-id>`.

| Vai trò | Model | Dùng khi |
|---|---|---|
| Mặc định | `gemini-3.5-flash-lite` | Viết code, test, tài liệu, lập plan cho task thường |
| Dự phòng | `gemini-3.1-flash-lite` (15 RPM, 500 RPD) | Model mặc định bị rate-limit hoặc hết quota |
| Suy luận mạnh | `gemini-3.8-flash` (20 RPD) | Chỉ plan và review task P0, RLS, RPC, xác thực, mã hóa, migration |

Ví dụ:
- Plan thường: `cline -P gemini -m gemini-3.5-flash-lite -p "..."`
- Plan P0: `cline -P gemini -m gemini-3.8-flash -p "..."`
- Thực thi: `cline -P gemini -m gemini-3.5-flash-lite "..."`
- Review P0: `git diff | cline -P gemini -m gemini-3.8-flash -p "Review diff theo docs/tasks/<TASK-ID>.md. Không sửa file."`

Quy tắc:
1. Hạn mức trên do tôi cung cấp và có thể thay đổi. Ở bước chuẩn bị, nhắc tôi xem hạn mức thật trong Google AI Studio, và thử từng model ID bằng một lệnh ngắn.
2. 20 RPD tính theo request API, không phải số task. Một lần chạy Cline có thể tốn nhiều request. Với `gemini-3.8-flash`: đưa sẵn diff và danh sách file, yêu cầu không đọc lan man, đặt `--timeout`, mỗi lần chỉ xử lý một task.
3. Gặp lỗi 429: chờ 60 giây, thử lại một lần. Vẫn lỗi thì model mặc định chuyển sang dự phòng. Cả hai đều hết thì DỪNG và báo tôi. Quota ngày reset lúc 0 giờ Pacific (15:00 giờ Hà Nội trong mùa đông).
4. Hết `gemini-3.8-flash` mà task là P0: không tự hạ model. Hỏi tôi chờ reset hay dùng model yếu hơn kèm review của người.
5. Trước khi chạy lại một task bị ngắt giữa chừng, kiểm tra `git diff` để không sửa trùng.
6. Không tạo thêm API key hoặc project để né hạn mức. Không đưa API key vào lệnh, file task hay log.
7. Ghi vào `docs/evidence/model-usage.md`: thời gian, task, model, kết quả, lỗi 429.

## 8. Báo cáo và điểm dừng
Sau mỗi task: task đã làm, file thay đổi, lệnh test và kết quả thật, rủi ro còn lại, việc cần tôi quyết.
DỪNG chờ duyệt: sau bước chuẩn bị, cuối mỗi phase, trước mọi thay đổi database/phân quyền, và khi thiếu thông tin hoặc quyền.

## Bắt đầu
Chỉ thực hiện mục 4 và trình kết quả. Chưa sửa mã nguồn.