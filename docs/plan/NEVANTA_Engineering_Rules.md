# NEVANTA — ENGINEERING RULES & DEVELOPMENT STANDARDS

*Bộ quy tắc phát triển, bảo mật, hiệu năng và quản trị mã nguồn.*

Đối với NEVANTA, em đề xuất xây dựng một bộ **Engineering Rules** áp dụng bắt buộc cho toàn bộ Developer, Technical Lead và AI Coding Agent khi tham gia phát triển project.

Bộ quy tắc được xây dựng dựa trên các vấn đề đã ghi nhận trong báo cáo đánh giá NEVANTA L3, đồng thời hướng tới việc chuẩn hóa phần mềm để tích hợp với NEVANTIS CGDW Model 2027.

Quy định sử dụng ba mức độ:

| Mức độ | Ý nghĩa |
|---|---|
| **MUST** | Bắt buộc tuân thủ |
| **MUST NOT** | Tuyệt đối không được thực hiện |
| **SHOULD** | Khuyến nghị áp dụng; nếu không áp dụng phải có lý do kỹ thuật |

Vi phạm quy tắc MUST hoặc MUST NOT phải được xử lý trước khi Merge hoặc Release.

---

## 1. Architecture Rules — Kiến trúc hệ thống

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| ARC-01 | Phân tách mã nguồn theo Business Module | Tập trung toàn bộ logic vào một tệp hoặc Global Store |
| ARC-02 | Phân tách UI, Business Logic và Data Access | Viết toàn bộ nghiệp vụ trực tiếp trong Component |
| ARC-03 | Sử dụng API Contract rõ ràng giữa các phân hệ | Truy cập tùy tiện dữ liệu nội bộ của Module khác |
| ARC-04 | Tái sử dụng Shared Services | Sao chép cùng một logic vào nhiều phân hệ |
| ARC-05 | Kiểm soát Dependency Direction | Tạo Circular Dependencies |
| ARC-06 | Đánh giá ảnh hưởng trước khi thay đổi kiến trúc | Refactor toàn bộ hệ thống không có kế hoạch |
| ARC-07 | Duy trì Single Source of Truth | Tạo nhiều nguồn dữ liệu có cùng chức năng |
| ARC-08 | Ghi lại quyết định kiến trúc quan trọng bằng ADR | Thay đổi công nghệ nền tảng không có phê duyệt |
| ARC-09 | Duy trì tính tương thích hoặc có kế hoạch migration | Phá vỡ nghiệp vụ hiện tại khi nâng cấp |

**Nguyên tắc cốt lõi:** High Cohesion, Low Coupling — mỗi phân hệ có trách nhiệm rõ ràng và hạn chế phụ thuộc vào các phân hệ khác.

Kiến trúc phân lớp và phân hệ bắt buộc hướng tới.

---

## 2. Security Rules — An toàn bảo mật

Đây là nhóm quy tắc có mức độ ưu tiên cao nhất.

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| SEC-01 | Áp dụng Deny by Default | Mặc định cấp quyền khi chưa xác định quyền |
| SEC-02 | Áp dụng Least Privilege | Cấp quyền rộng hơn nhu cầu nghiệp vụ |
| SEC-03 | Xác thực và phân quyền tại Backend/Database | Chỉ kiểm tra quyền trên Frontend |
| SEC-04 | Kiểm tra quyền sở hữu và phạm vi Hub của đối tượng tại Database | Tin tưởng quyền hoặc Hub do Client tự khai báo |
| SEC-05 | Bắt buộc MFA với tài khoản đặc quyền | Sử dụng trạng thái Boolean thay cho xác minh MFA thực tế |
| SEC-06 | Quản lý thông tin xác thực bằng Secret Manager | Hardcode mật khẩu, API Secret hoặc khóa mã hóa |
| SEC-07 | Kiểm tra quyền với mọi RPC đặc quyền | Cho phép `SECURITY DEFINER` không có kiểm soát |
| SEC-08 | Áp dụng Input Validation tại Server | Tin tưởng dữ liệu từ trình duyệt |
| SEC-09 | Sử dụng truy vấn tham số hóa | Ghép trực tiếp dữ liệu người dùng vào câu lệnh SQL |
| SEC-10 | Áp dụng Rate Limiting cho API công khai và nhạy cảm | Để Public API hoạt động không giới hạn |
| SEC-11 | Kiểm soát thời hạn và vòng đời Session | Duy trì phiên đăng nhập vô thời hạn |
| SEC-12 | Xóa Cache nhạy cảm khi Logout hoặc đổi quyền | Giữ dữ liệu của phiên đăng nhập trước |
| SEC-13 | Kiểm soát nguồn truy cập và cấu hình CORS phù hợp | Cấu hình CORS tùy tiện cho API nhạy cảm |
| SEC-14 | Áp dụng Security Headers và CSP | Tắt cơ chế bảo vệ trình duyệt để xử lý lỗi tạm thời |
| SEC-15 | Thực hiện Security Review trước Release | Phát hành khi còn lỗi bảo mật Critical/High đã xác nhận |
| SEC-16 | Cô lập tài khoản và công cụ UAT | Đưa tài khoản thử nghiệm vào Production |

**Quy tắc bất biến:** Frontend không phải là Security Boundary. Việc ẩn nút bấm hoặc trang chức năng không đồng nghĩa với việc người dùng đã bị thu hồi quyền truy cập API.

---

## 3. Database Rules — Cơ sở dữ liệu

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| DB-01 | Bật RLS cho các bảng nghiệp vụ được truy cập qua Data API | Công khai bảng nhạy cảm không có Policy |
| DB-02 | Kiểm tra RLS theo từng hành động SELECT, INSERT, UPDATE, DELETE | Sử dụng Policy cấp quyền quá rộng |
| DB-03 | Sử dụng Migration có version | Thay đổi Database Schema Production thủ công ngoài quy trình |
| DB-04 | Kiểm thử Migration tại Staging | Thử Migration lần đầu trên Production |
| DB-05 | Tạo Index dựa trên truy vấn thực tế | Tạo Index hàng loạt không có đánh giá |
| DB-06 | Sử dụng Transaction cho nghiệp vụ cần tính nguyên tử | Ghi dữ liệu nhiều bước nhưng không kiểm soát tính nhất quán |
| DB-07 | Sử dụng Foreign Key, Unique và Check Constraints phù hợp | Phụ thuộc hoàn toàn vào Frontend Validation |
| DB-08 | Áp dụng Pagination đối với tập dữ liệu lớn | Tải toàn bộ bảng về Client |
| DB-09 | Chỉ truy vấn các trường cần thiết | Sử dụng `SELECT *` mặc định cho API nghiệp vụ |
| DB-10 | Kiểm soát truy vấn bằng Execution Plan | Đưa truy vấn nặng vào Production mà chưa kiểm thử |
| DB-11 | Áp dụng Idempotency cho nghiệp vụ quan trọng | Tạo giao dịch trùng khi người dùng gửi lại yêu cầu |
| DB-12 | Kiểm soát Transaction Lock | Duy trì khóa toàn cục kéo dài không cần thiết |
| DB-13 | Có chính sách lưu giữ và xóa dữ liệu | Xóa dữ liệu nghiệp vụ quan trọng ngoài quy trình |
| DB-14 | Tách tài khoản quản trị khỏi tài khoản ứng dụng | Sử dụng chung tài khoản Database đặc quyền |
| DB-15 | Chuẩn bị phương án phục hồi trước Migration | Thực hiện thay đổi phá hủy dữ liệu không có bản sao lưu |

Đặc biệt đối với NEVANTA, không được vô hiệu hóa RLS chỉ để xử lý vấn đề về hiệu năng hoặc lỗi phân quyền.

---

## 4. Data Protection Rules — Bảo vệ dữ liệu cá nhân

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| DAT-01 | Phân loại dữ liệu theo mức độ nhạy cảm | Đối xử với mọi loại dữ liệu như dữ liệu công khai |
| DAT-02 | Mã hóa dữ liệu định danh nhạy cảm phù hợp | Lưu CCCD, thông tin xác thực dưới dạng văn bản thuần không cần thiết |
| DAT-03 | Áp dụng Data Masking theo quyền | Hiển thị toàn bộ PII cho mọi nhân viên |
| DAT-04 | Kiểm soát và ghi log hành vi giải mã | Giải mã dữ liệu hàng loạt không có mục đích nghiệp vụ |
| DAT-05 | Quản lý và xoay vòng khóa mã hóa | Sử dụng khóa cố định vĩnh viễn |
| DAT-06 | Sử dụng HMAC có khóa khi cần đối chiếu định danh | Dùng SHA-256 không khóa cho định danh dễ suy đoán |
| DAT-07 | Áp dụng nguyên tắc Data Minimization | Thu thập dữ liệu không phục vụ nghiệp vụ |
| DAT-08 | Sử dụng dữ liệu giả lập hoặc đã ẩn danh trong Development | Sao chép dữ liệu người lao động thật sang môi trường thử nghiệm |
| DAT-09 | Kiểm soát quyền Export và Download | Cho phép tải toàn bộ danh sách ứng viên không giới hạn |
| DAT-10 | Quét mã độc và cách ly tài liệu tải lên | Tin tưởng phần mở rộng hoặc metadata của tệp |
| DAT-11 | Bảo vệ dữ liệu trong Audit Log | Ghi mật khẩu, Token, CCCD đầy đủ vào Log |
| DAT-12 | Áp dụng nguyên tắc Fail-Closed | Trả về dữ liệu gốc khi giải mã hoặc kiểm tra quyền thất bại |

### NEVANTA Data Classification

| Mức | Phân loại | Nội dung |
|---|---|---|
| L4 | Critical | Encryption Keys · Secrets · Credentials |
| L3 | Restricted | CCCD · Phone · Address · Sensitive PII |
| L2 | Confidential | Contracts · Commercial · Client Data |
| L1 | Internal | Internal Operations · Workflow |
| L0 | Public | Approved Jobs · Published Content |

*(Sơ đồ phân loại dữ liệu trong tài liệu gốc là hình ảnh; bảng trên giữ lại toàn bộ nội dung chữ có trong sơ đồ.)*

Mức phân loại càng cao thì phạm vi truy cập và khả năng xuất dữ liệu càng phải được giới hạn.

---

## 5. Performance Rules — Hiệu năng hệ thống

Đây là nhóm quy tắc cần áp dụng đặc biệt nghiêm ngặt để khắc phục kiến trúc tải dữ liệu hiện tại của NEVANTA.

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| PER-01 | Tải dữ liệu theo từng Module | Gọi `refreshAll()` sau mọi thao tác |
| PER-02 | Sử dụng Cache Invalidation có phạm vi | Xóa và tải lại toàn bộ Cache không cần thiết |
| PER-03 | Áp dụng Server-side Pagination | Tải hàng nghìn bản ghi cùng lúc về trình duyệt |
| PER-04 | Lọc và sắp xếp dữ liệu lớn tại Backend | Xử lý toàn bộ dữ liệu lớn trên Frontend |
| PER-05 | Áp dụng Lazy Loading | Tải toàn bộ phân hệ ngay khi đăng nhập |
| PER-06 | Request Deduplication | Gửi nhiều request giống nhau đồng thời |
| PER-07 | Hủy Request không còn cần thiết | Để Request từ phiên cũ cập nhật phiên mới |
| PER-08 | Kiểm soát Component Re-render | Render lại toàn bộ ứng dụng khi một dữ liệu thay đổi |
| PER-09 | Virtualization cho danh sách lớn | Render hàng nghìn DOM Element không cần thiết |
| PER-10 | Tối ưu hình ảnh và tài nguyên tĩnh | Sử dụng ảnh dung lượng lớn không nén |
| PER-11 | Tính toán KPI lớn tại Backend | Tải toàn bộ dữ liệu nghiệp vụ chỉ để tính KPI |
| PER-12 | Kiểm soát Realtime Subscription | Đăng ký theo dõi toàn bộ Database không cần thiết |
| PER-13 | Sử dụng Queue cho tác vụ nền phù hợp | Chặn giao diện vì tác vụ xử lý dài |
| PER-14 | Đo Benchmark trước và sau tối ưu | Tuyên bố cải thiện hiệu năng khi chưa có số liệu |
| PER-15 | Tuân thủ Performance Budget | Thêm thư viện nặng khi không có lý do chính đáng |

### Mô hình tải dữ liệu bắt buộc hướng tới

- **MUST NOT:** Tải lại nhiều phân hệ không liên quan.
- **MUST:** Chỉ cập nhật dữ liệu và phân hệ bị ảnh hưởng.

### Performance Budget

| Chỉ số | Ngưỡng đề xuất |
|---|---|
| API Request mỗi thao tác thông thường | 3–10 |
| API Read P95 | ≤ 300 ms |
| API Write P95 | ≤ 800 ms |
| Dashboard Loading | ≤ 2 giây |
| Initial JS Gzip | ≤ 170 KB |
| Initial JS Brotli | ≤ 140 KB |
| Lazy JS Chunk Gzip | ≤ 60 KB |
| CSS Gzip | ≤ 20 KB |
| LCP | ≤ 2,5 giây |
| INP | ≤ 200 ms |
| CLS | ≤ 0,1 |

Bốn ngưỡng Bundle Budget được kế thừa từ cấu hình project đã rà soát. Các ngưỡng còn lại là mục tiêu đề xuất, cần xác nhận thông qua Benchmark và phê duyệt kỹ thuật.

---

## 6. API & Integration Rules — Kết nối hệ thống

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| API-01 | Chuẩn hóa API Request và Response | Mỗi API sử dụng một cấu trúc phản hồi tùy ý |
| API-02 | Sử dụng Typed API Contract | Truyền dữ liệu không có kiểu hoặc đặc tả |
| API-03 | Kiểm tra Authentication và Authorization | Chỉ xác minh người dùng đã đăng nhập |
| API-04 | Kiểm soát trường dữ liệu được phép cập nhật | Cho phép Client cập nhật tùy ý mọi trường |
| API-05 | Áp dụng API Versioning khi có thay đổi không tương thích | Thay đổi API làm hỏng hệ thống đang sử dụng |
| API-06 | Thiết lập Timeout | Để Request chờ vô thời hạn |
| API-07 | Retry có giới hạn và Backoff | Retry vô hạn hoặc lặp giao dịch không an toàn |
| API-08 | Sử dụng Correlation ID | Không thể truy vết một giao dịch liên hệ thống |
| API-09 | Chuẩn hóa Error Handling | Trả Stack Trace hoặc cấu trúc Database cho Client |
| API-10 | Sử dụng Service Identity riêng | Dùng chung tài khoản quản trị giữa các CMS |
| API-11 | Xác minh nguồn và tính hợp lệ của Webhook | Tin tưởng mọi Webhook gửi đến |
| API-12 | Đồng bộ qua API hoặc Event Contract được phê duyệt | Cho phép CMS khác ghi trực tiếp vào bảng nghiệp vụ NEVANTA |

Khi tích hợp NEVANTIS, mỗi công ty thành viên cần có phạm vi dữ liệu và định danh dịch vụ riêng biệt. Quyền quản trị tập trung không đồng nghĩa với việc mọi CMS được phép truy cập toàn bộ dữ liệu của nhau.

---

## 7. Code Quality Rules — Chất lượng mã nguồn

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| COD-01 | Sử dụng TypeScript Strict Mode | Tắt kiểm tra kiểu để xử lý lỗi tạm thời |
| COD-02 | Khai báo kiểu dữ liệu rõ ràng | Lạm dụng `any` hoặc ép kiểu thiếu căn cứ |
| COD-03 | Mỗi Function có trách nhiệm rõ ràng | Tạo God Function chứa quá nhiều nghiệp vụ |
| COD-04 | Đặt tên biến, hàm và tệp có ý nghĩa | Sử dụng tên mơ hồ, khó bảo trì |
| COD-05 | Tách các giá trị cấu hình | Hardcode Business Rules ở nhiều vị trí |
| COD-06 | Áp dụng DRY có chọn lọc | Sao chép logic nghiệp vụ |
| COD-07 | Xử lý Exception rõ ràng | Nuốt lỗi bằng `catch` rỗng |
| COD-08 | Loại bỏ mã không còn sử dụng sau khi xác minh | Tích lũy Dead Code |
| COD-09 | Sử dụng ESLint và Formatter thống nhất | Mỗi Developer sử dụng một Coding Style |
| COD-10 | Viết Comment giải thích quyết định phức tạp | Viết Comment sai lệch với mã nguồn |
| COD-11 | Kiểm soát Dependency và Lockfile | Cài đặt thư viện tùy tiện |
| COD-12 | Giữ phạm vi thay đổi phù hợp với Task | Sửa hàng loạt tệp không liên quan đến nhiệm vụ |

### Ngưỡng kiểm soát độ phức tạp đề xuất

| Chỉ số | Ngưỡng cảnh báo |
|---|---|
| Function Length | 50 dòng |
| React Component Length | 250 dòng |
| Source File Length | 500 dòng |
| Cyclomatic Complexity | 10 |
| Nesting Depth | 4 cấp |
| Số tham số của Function | 5 |

Đây là các ngưỡng SHOULD để kích hoạt việc xem xét và Refactor, không phải giới hạn tuyệt đối. Những trường hợp như generated code, SQL migration hoặc cấu hình phức tạp có thể cần ngoại lệ hợp lý.

---

## 8. Business Logic Rules — Toàn vẹn nghiệp vụ

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| BUS-01 | Xác định Business Rules tại tầng nghiệp vụ đáng tin cậy | Để Frontend tự quyết định kết quả nghiệp vụ |
| BUS-02 | Kiểm tra State Transition hợp lệ | Cho phép thay đổi trạng thái tùy ý |
| BUS-03 | Áp dụng Maker–Checker cho nghiệp vụ nhạy cảm | Cho phép tự tạo và tự phê duyệt giao dịch cần kiểm soát |
| BUS-04 | Kiểm soát chính xác dữ liệu tiền tệ | Sử dụng kiểu số dấu phẩy động thiếu kiểm soát trong tính toán tài chính |
| BUS-05 | Lưu lịch sử thay đổi quan trọng | Ghi đè làm mất lịch sử nghiệp vụ |
| BUS-06 | Chuẩn hóa thời gian và múi giờ | So sánh ngày giờ từ nhiều múi giờ không nhất quán |
| BUS-07 | Kiểm soát xử lý đồng thời | Cho phép ghi đè dữ liệu do Race Condition |
| BUS-08 | Xác định nguồn dữ liệu chính thức | Tính cùng một KPI theo nhiều công thức khác nhau |
| BUS-09 | Phân biệt dữ liệu giả lập và dữ liệu thực | Hiển thị dữ liệu Mock như kết quả thật |
| BUS-10 | Chỉ xác nhận thành công khi nghiệp vụ hoàn tất | Trả trạng thái thành công khi mới xử lý một phần |

---

## 9. Testing Rules — Kiểm thử và nghiệm thu

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| TST-01 | Viết Test cho Business Logic mới | Phát triển chức năng quan trọng không có Test |
| TST-02 | Thực hiện Regression Testing khi sửa lỗi | Chỉ kiểm tra trường hợp vừa sửa |
| TST-03 | Kiểm thử cả Positive và Negative Cases | Chỉ kiểm tra Happy Path |
| TST-04 | Kiểm thử ma trận RBAC và RLS | Chỉ kiểm thử bằng tài khoản Admin |
| TST-05 | Kiểm thử phân quyền liên Hub | Bỏ qua tình huống truy cập ngoài phạm vi |
| TST-06 | Chạy Integration Test cho RPC | Chỉ kiểm thử giao diện |
| TST-07 | Kiểm thử Race Condition và Idempotency | Giả định mọi giao dịch diễn ra tuần tự |
| TST-08 | Load Test tại Staging hoặc môi trường được cấp phép | Tự ý Stress Test Production |
| TST-09 | Kiểm thử Backup và Restore thực tế | Chỉ xác nhận hệ thống đã tạo bản Backup |
| TST-10 | Lưu Test Evidence | Đánh dấu PASS khi chưa thực hiện Test |
| TST-11 | Điều tra các Test thất bại | Xóa Test hoặc sửa Assertion chỉ để CI vượt qua |
| TST-12 | Security Retest sau khi sửa lỗ hổng | Đóng lỗi bảo mật khi chưa xác nhận bản sửa |

### Testing Pyramid

- Coverage logic nghiệp vụ trọng yếu: **≥ 85%**
- Critical Authorization Tests: **100% PASS**
- Critical Business Flow Tests: **100% PASS**
- Critical/High Security Findings chưa xử lý: **0**

*Ngưỡng nghiệm thu đề xuất. Coverage cao không thay thế cho chất lượng kiểm thử.*

---

## 10. Git & DevSecOps Rules — Quản trị phát triển

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| OPS-01 | Sử dụng Branch riêng cho mỗi nhiệm vụ | Commit trực tiếp lên Main |
| OPS-02 | Thực hiện Pull Request và Code Review | Tự Merge mã nguồn nhạy cảm không qua kiểm tra |
| OPS-03 | Bảo vệ Main Branch | Force Push lên Branch được bảo vệ |
| OPS-04 | Kiểm tra SAST, SCA và Secret Scanning | Bỏ qua cảnh báo bảo mật để Release |
| OPS-05 | Duy trì Dependency Lockfile | Build Production với phiên bản Dependency không xác định |
| OPS-06 | Tách Development, Staging và Production | Dùng chung Database giữa ba môi trường |
| OPS-07 | Quản lý cấu hình theo môi trường | Hardcode thông tin môi trường Production |
| OPS-08 | Versioning và Changelog | Phát hành phiên bản không có lịch sử thay đổi |
| OPS-09 | Có Rollback hoặc Recovery Plan | Deploy thay đổi không có phương án phục hồi |
| OPS-10 | Theo dõi Metrics, Logs và Alerts | Vận hành Production không có giám sát |
| OPS-11 | Backup theo chính sách được phê duyệt | Lưu bản Backup duy nhất cùng nơi với dữ liệu gốc |
| OPS-12 | Ghi nhận và xử lý Security Incident | Che giấu hoặc xóa bằng chứng sự cố |
| OPS-13 | Tự động hóa Release Gates | Bỏ qua CI/CD bằng phương thức Deploy thủ công trái quy trình |
| OPS-14 | Kiểm soát quyền Production | Cấp quyền Production mặc định cho mọi Developer |

---

## 11. AI Agent Rules — Quy tắc dành cho AI phát triển mã nguồn

Đây là nhóm quy tắc em đặc biệt đề xuất áp dụng khi sử dụng Codex, Claude hoặc các AI Engineering Agent tham gia phát triển NEVANTA.

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| AI-01 | Đọc tài liệu kiến trúc và đặc tả trước khi viết code | Tự suy diễn nghiệp vụ khi chưa có căn cứ |
| AI-02 | Kiểm tra mã nguồn hiện tại trước khi chỉnh sửa | Viết lại chức năng mà chưa hiểu cơ chế đang hoạt động |
| AI-03 | Lập Implementation Plan cho thay đổi phức tạp | Thay đổi kiến trúc một cách tự phát |
| AI-04 | Giữ nguyên phạm vi nhiệm vụ được giao | Tự ý phát triển thêm tính năng ngoài yêu cầu |
| AI-05 | Kiểm tra API, Schema và Function thực tế | Bịa đặt API, Function hoặc cấu trúc dữ liệu |
| AI-06 | Tái sử dụng Component và Service hiện có | Tạo cấu trúc trùng lặp không cần thiết |
| AI-07 | Xin phê duyệt trước khi thêm Dependency có ảnh hưởng lớn | Tự động cài đặt hàng loạt thư viện |
| AI-08 | Bảo toàn cơ chế kiểm soát bảo mật | Tắt RLS, MFA hoặc Validation để sửa lỗi |
| AI-09 | Đánh giá tác động trước khi thay đổi Database | Tự ý DROP, TRUNCATE hoặc xóa dữ liệu |
| AI-10 | Thực hiện Test sau khi chỉnh sửa | Tuyên bố đã hoàn thành khi chưa xác minh |
| AI-11 | Báo cáo lỗi và giới hạn còn tồn tại | Che giấu lỗi hoặc tạo kết quả Test giả |
| AI-12 | Ghi rõ danh sách tệp đã thay đổi | Chỉnh sửa mã nguồn không có khả năng truy vết |
| AI-13 | Cập nhật tài liệu khi thay đổi nghiệp vụ | Để tài liệu và mã nguồn không đồng nhất |
| AI-14 | Yêu cầu người có thẩm quyền duyệt Release | Tự ý Deploy lên Production |
| AI-15 | Bảo vệ dữ liệu và Secret trong quá trình xử lý | Gửi dữ liệu nhạy cảm đến dịch vụ ngoài chưa được phê duyệt |
| AI-16 | Dừng thao tác rủi ro khi thiếu thông tin hoặc thẩm quyền | Đánh đổi an toàn để hoàn thành Task bằng mọi giá |

### Quy trình làm việc bắt buộc của AI Agent

*(Nội dung quy trình này trong tài liệu gốc là sơ đồ hình ảnh, không có văn bản để chuyển sang đây.)*

---

## 12. Documentation Rules — Quản trị tài liệu

| ID | Bắt buộc thực hiện | Tuyệt đối tránh |
|---|---|---|
| DOC-01 | Duy trì tài liệu SRS, SAD, ERD | Phát triển dài hạn chỉ dựa vào mã nguồn |
| DOC-02 | Cập nhật API Specification | Thay đổi API nhưng không cập nhật đặc tả |
| DOC-03 | Duy trì Permission Matrix | Phân quyền không có tài liệu chính thức |
| DOC-04 | Ghi Architecture Decision Records | Thay đổi kiến trúc không lưu lý do |
| DOC-05 | Duy trì Changelog và Release Notes | Không ghi nhận thay đổi giữa các phiên bản |
| DOC-06 | Duy trì Security & Incident Runbook | Xử lý sự cố không có quy trình |
| DOC-07 | Kiểm soát phiên bản tài liệu | Sử dụng nhiều tài liệu mâu thuẫn không xác định bản chính thức |
| DOC-08 | Liên kết Task với Code và Test Evidence | Không truy vết được yêu cầu từ tài liệu đến mã nguồn |

---

## 13. Absolute Red Lines — Các giới hạn tuyệt đối không được vi phạm

Trong toàn bộ bộ quy tắc trên, em đề xuất đưa 15 quy tắc sau vào nhóm **Non-Negotiable Rules**. Developer và AI Agent không có quyền tự ý tạo ngoại lệ.

1. Không vô hiệu hóa RLS hoặc Authorization để xử lý lỗi.
2. Không đưa Service Role Key, mật khẩu hoặc Secret vào Frontend.
3. Không tin tưởng quyền truy cập do Client tự khai báo.
4. Không đưa dữ liệu cá nhân thật vào môi trường Development.
5. Không tự ý xóa, phá hủy hoặc ghi đè dữ liệu Production.
6. Không triển khai Production khi chưa có phê duyệt.
7. Không bỏ qua Security Gate hoặc CI/CD Gate.
8. Không xóa Test hoặc giả mạo kết quả kiểm thử.
9. Không sử dụng Global Refresh mặc định cho mọi thao tác nghiệp vụ.
10. Không tải toàn bộ bảng dữ liệu lớn về Client.
11. Không cho phép truy cập PII ngoài phạm vi được cấp quyền.
12. Không tự ý thay đổi Business Rules đã được phê duyệt.
13. Không cho phép các CMS sử dụng chung tài khoản Database đặc quyền.
14. Không phát hành khi còn lỗ hổng Critical/High đã xác nhận chưa xử lý.
15. Không đánh đổi tính bảo mật và toàn vẹn dữ liệu để lấy hiệu năng hoặc tiến độ.

---

## 14. Cơ chế thực thi quy tắc

Bộ quy tắc chỉ có giá trị khi được thực thi bằng công cụ, quy trình và các cổng kiểm soát kỹ thuật, thay vì chỉ tồn tại dưới dạng tài liệu.

| Công cụ/cơ chế | Trách nhiệm |
|---|---|
| `AGENTS.md` | Chỉ dẫn bắt buộc dành cho AI Coding Agent |
| TypeScript Compiler | Kiểm soát Type Safety |
| ESLint | Kiểm soát Coding Standards |
| Prettier | Chuẩn hóa định dạng mã nguồn |
| PostgreSQL RLS | Kiểm soát truy cập dữ liệu |
| Database Constraints | Bảo vệ toàn vẹn dữ liệu |
| Vitest | Unit Testing |
| Playwright | E2E Testing |
| pgTAP hoặc bộ kiểm thử SQL tương đương | Database Testing |
| Gitleaks | Secret Scanning |
| Semgrep | Static Security Analysis |
| Dependabot / OSV-Scanner | Dependency Security |
| k6 | Performance & Load Testing |
| GitHub Actions | Tự động hóa Engineering Gates |
| Branch Protection | Bảo vệ mã nguồn chính thức |
| ClickUp | Quản trị công việc và nghiệm thu |

Đây là danh sách công cụ đề xuất, không phải xác nhận tất cả đã được tích hợp vào NEVANTA.

---

## 15. Definition of Done — Điều kiện hoàn thành một nhiệm vụ

**Task Acceptance Checklist: 0/12 (Incomplete)**

- [ ] Đúng phạm vi yêu cầu và Acceptance Criteria
- [ ] Không vi phạm Engineering Rules
- [ ] Không làm suy yếu cơ chế bảo mật hiện tại
- [ ] Không phát sinh lỗi TypeScript hoặc ESLint
- [ ] Đã kiểm tra ảnh hưởng tới các phân hệ liên quan
- [ ] Đã viết hoặc cập nhật Test cần thiết
- [ ] Unit Test và Integration Test liên quan đạt yêu cầu
- [ ] Build thành công
- [ ] Không phát sinh Secret trong mã nguồn
- [ ] Không làm vượt Performance Budget đã phê duyệt
- [ ] Đã cập nhật tài liệu liên quan
- [ ] Có Code Review hoặc phê duyệt theo mức độ rủi ro

---

## 16. Cấu trúc lưu trữ bộ quy tắc trong Project

Em đề xuất chuẩn hóa các quy tắc thành một hệ thống tài liệu ngay trong Repository để cả Developer và AI Agent đều sử dụng được.

```
NEVANTA/
├── AGENTS.md                      # Chỉ dẫn bắt buộc dành cho AI Agent
├── ENGINEERING_RULES.md           # Bộ quy tắc phát triển tổng thể
├── CONTRIBUTING.md                # Quy trình đóng góp và quản trị mã nguồn
└── docs/standards/
    ├── ARCHITECTURE_RULES.md
    ├── SECURITY_RULES.md
    ├── DATABASE_RULES.md
    ├── DATA_PROTECTION_RULES.md
    ├── PERFORMANCE_RULES.md
    ├── API_INTEGRATION_RULES.md
    ├── CODING_STANDARDS.md
    ├── BUSINESS_LOGIC_RULES.md
    ├── TESTING_STANDARDS.md
    ├── DEVSECOPS_RULES.md
    ├── AI_AGENT_RULES.md
    ├── DOCUMENTATION_RULES.md
    ├── DEFINITION_OF_DONE.md
    └── PRODUCTION_RELEASE_GATE.md
```

---

## 17. Tổng kết bộ quy tắc

| Chỉ số | Giá trị |
|---|---|
| Nhóm quy tắc chuyên môn | **12** |
| Quy tắc kỹ thuật | **151** |
| Absolute Red Lines | **15** |
| Task Acceptance Criteria | **12** |

**Phân bổ quy tắc theo lĩnh vực**

| Lĩnh vực | Số quy tắc |
|---|---|
| Security | 16 |
| AI Agent | 16 |
| Database | 15 |
| Performance | 15 |
| DevSecOps | 14 |
| Data Protection | 12 |
| API Integration | 12 |
| Code Quality | 12 |
| Testing | 12 |
| Business Logic | 10 |
| Architecture | 9 |
| Documentation | 8 |

### Engineering Core Principles

- **Security by Design:** Bảo mật ngay từ thiết kế.
- **Privacy by Default:** Bảo vệ dữ liệu cá nhân theo mặc định.
- **Performance by Design:** Hiệu năng được tính đến từ kiến trúc.
- **Modularity by Design:** Các phân hệ có trách nhiệm và ranh giới rõ ràng.
- **Quality by Verification:** Chất lượng phải được chứng minh bằng kiểm thử.
- **Observability by Default:** Mọi hoạt động quan trọng phải có khả năng giám sát.
- **Zero Trust Architecture:** Không mặc định tin tưởng bất kỳ chủ thể truy cập nào.
- **Human Accountability:** Con người chịu trách nhiệm cuối cùng đối với các quyết định quan trọng.

Theo em, bộ quy tắc này nên trở thành **NEVANTA Engineering Constitution v1.0** — bộ tiêu chuẩn nền tảng chi phối toàn bộ quá trình phát triển, nâng cấp và vận hành project.

Sau khi được phê duyệt, chúng ta có thể chuẩn hóa thành một bộ tiêu chuẩn chung mang tên **NECIMATECH Group Software Engineering Standard**, áp dụng thống nhất cho NEVANTA, NEVANTIS và các CMS của toàn bộ công ty thành viên.

**Phạm vi hiện tại:** Đây là bộ quy tắc đề xuất dựa trên báo cáo rà soát và kế hoạch nâng cấp trước đó. Em chưa chỉnh sửa Repository, chưa triển khai các cổng kiểm soát tự động và chưa xác nhận mức độ tuân thủ thực tế của từng quy tắc trong mã nguồn.
