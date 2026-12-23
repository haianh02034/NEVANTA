# BÁO CÁO ĐÁNH GIÁ KỸ THUẬT — NEVANTA L3

*Security, Architecture & Performance Review | 22/12/2026*

Em đã giải nén và rà soát trực tiếp project `NEVANTA-dev.zip`, bao gồm mã nguồn Frontend, Database, API RPC, cơ chế xác thực, phân quyền, tài liệu đặc tả và các bộ kiểm thử.

**Nhận định tổng quan:** NEVANTA L3 có nền tảng kiến trúc và tư duy quản trị dữ liệu tương đối tốt. Tuy nhiên, phiên bản hiện tại chưa nên đưa vào Production với dữ liệu thật của người lao động trên quy mô lớn. Một số vấn đề về kiểm soát quyền ở tầng API, xác thực và cơ chế tải dữ liệu cần được xử lý trước.

---

## 1. Tổng quan kết quả đánh giá

**Điểm đánh giá tổng thể: 6.5/10**

Đánh giá sơ bộ từ mã nguồn

Chưa đạt Production Ready

| Hạng mục | Điểm |
|---|---|
| Kiến trúc hệ thống | 8/10 |
| Thiết kế cơ sở dữ liệu | 8/10 |
| Xác thực tài khoản | 5.5/10 |
| Phân quyền và kiểm soát truy cập | 6/10 |
| Bảo vệ dữ liệu cá nhân | 6/10 |
| An toàn API và RPC | 5.5/10 |
| Hiệu năng Frontend | 7/10 |
| Hiệu năng Backend | 5/10 |
| Khả năng mở rộng | 5.5/10 |
| Kiểm thử và tài liệu kỹ thuật | 8.5/10 |

Điểm trên là đánh giá kỹ thuật định tính do em xây dựng dựa trên mã nguồn, không phải kết quả chứng nhận bảo mật, pentest hay benchmark thực tế.

---

## 2. Quy mô và kiến trúc hiện tại

| Chỉ số | Giá trị |
|---|---|
| Dung lượng mã nguồn giải nén | **5.76 MB** |
| Tổng số tệp | **205** |
| Database migrations | **9** |
| Số dòng SQL migration | **11.336** |
| Tài liệu Markdown | **44** |
| Test case UAT theo đặc tả | **73** |

| Thành phần | Công nghệ |
|---|---|
| Frontend | React 18, TypeScript |
| Build system | Vite 6 |
| UI Framework | Tailwind CSS |
| Backend | Supabase |
| Database | PostgreSQL 15 |
| Authentication | Supabase Auth |
| Authorization | RBAC, Row-Level Security |
| Business Logic | PostgreSQL RPC Functions |
| Encryption | pgcrypto |
| Realtime | Supabase Realtime |
| Deployment config | Vercel |
| Testing | Vitest, Playwright |
| CI/CD | GitHub Actions |

### Sơ đồ kiến trúc hiện tại

*(Sơ đồ kiến trúc logic trong báo cáo gốc là hình ảnh, không có nội dung văn bản để chuyển sang đây.)*

Kiến trúc logic được tổng hợp từ mã nguồn NEVANTA L3.

Kiến trúc này giúp giảm chi phí phát triển ban đầu, hạn chế phải duy trì một Backend riêng và phù hợp với giai đoạn xây dựng MVP. Điểm hạn chế là Supabase và PostgreSQL đang đảm nhiệm đồng thời quá nhiều chức năng.

---

## 3. Đánh giá an toàn và bảo mật

### 3.1. Những điểm hệ thống đã làm tốt

| Cơ chế bảo mật | Đánh giá |
|---|---|
| Role-Based Access Control | Tốt |
| Row-Level Security | Tốt về thiết kế |
| Phân vùng dữ liệu theo Hub | Đã triển khai |
| PII Vault | Đã triển khai |
| Mã hóa dữ liệu bằng pgcrypto | Đã triển khai |
| Audit Log dạng chuỗi hash | Đã triển khai |
| Maker–Checker | Đã triển khai |
| Thu hồi quyền tại Database | Đã triển khai |
| Kiểm soát trùng lặp giao dịch | Đã triển khai một phần |
| MFA bắt buộc | Chưa thấy thực thi |
| Chống Bot và Rate Limiting | Chưa xác nhận |
| Quản trị vòng đời khóa mã hóa | Chưa đầy đủ |

Điểm đáng ghi nhận là migration `0006` đã thay thế các chính sách phân quyền tương đối lỏng lẻo trong migration `0004`. Migration `0008` tiếp tục siết quyền đọc đối với 32 bảng nhạy cảm.

Điều này cho thấy project đã trải qua quá trình cải tiến bảo mật thực sự, thay vì chỉ xây dựng cơ chế bảo mật trên giao diện.

### 3.2. Các vấn đề bảo mật cần khắc phục

**[P0] 01. Nguy cơ sai phạm vi phân quyền tại RPC**

Trong hàm `rpc_verify_person_and_application` thuộc migration `0007`, việc kiểm tra Hub có sử dụng tham số Hub được truyền từ phía client, thay vì luôn xác định phạm vi từ đối tượng nghiệp vụ thực tế. Việc kiểm tra hồ sơ người đã tồn tại cũng chưa đầy đủ.

Các hàm `SECURITY DEFINER` cần được kiểm tra đặc biệt vì chúng có thể thực hiện thao tác vượt qua RLS thông thường.

**Khắc phục:** Xác định Hub từ dữ liệu nguồn tại Database, kiểm tra quyền đối với từng đối tượng liên quan trước khi thực hiện nghiệp vụ.

**[P0] 02. MFA chưa được thực thi đầy đủ**

Hệ thống có trường `mfa_enabled` và thông tin phương thức TOTP, nhưng em chưa tìm thấy quy trình xác thực yếu tố thứ hai hoặc kiểm tra mức xác thực AAL2 tại các RPC nhạy cảm.

Một trường Boolean trong Database không đồng nghĩa với tài khoản đã xác thực MFA.

**Khắc phục:** Bắt buộc MFA đối với tài khoản quản trị, tài chính, lãnh đạo và tài khoản có quyền giải mã PII hoặc xuất dữ liệu.

**[P0] 03. Cơ chế UAT có nguy cơ làm lộ mật khẩu khi build Production**

Tệp `web/src/lib/supabase.ts` sử dụng biến `VITE_UAT_PASSWORD`, đồng thời hệ thống có chức năng chuyển đổi nhanh giữa các tài khoản kiểm thử.

Các biến môi trường có tiền tố `VITE_` được sử dụng trong Frontend có thể được đóng gói vào JavaScript phía trình duyệt.

**Khắc phục:** Loại bỏ hoàn toàn UAT Switcher và mật khẩu UAT khỏi bản build Production. Tách riêng môi trường và tài khoản kiểm thử.

Chưa phát hiện mật khẩu UAT thực tế trong tệp `.env.example` được cung cấp.

**[P1] 04. Dữ liệu cá nhân chưa được cô lập triệt để**

Số điện thoại, CCCD và địa chỉ có cơ chế mã hóa tại PII Vault. Tuy nhiên, họ tên, ngày sinh, giới tính và các giá trị hash định danh vẫn xuất hiện trong bảng `persons`.

Chính sách đọc bảng này chủ yếu dựa trên Hub. SHA-256 không khóa bí mật đối với số điện thoại và CCCD cũng không đủ để chống suy đoán dữ liệu định danh.

**Khắc phục:** Áp dụng phân quyền cấp trường dữ liệu, Data Masking và HMAC có khóa bí mật cho chức năng đối chiếu định danh.

**[P1] 05. Public API chưa có đầy đủ cơ chế chống lạm dụng**

Hàm `rpc_submit_public_application` cho phép khách truy cập công khai gửi hồ sơ. Trong mã nguồn chưa thấy cơ chế CAPTCHA, giới hạn tần suất riêng cho nghiệp vụ hoặc hạn mức tiếp nhận hồ sơ.

Điều này có thể dẫn đến spam tuyển dụng, tăng dung lượng Database và chi phí hạ tầng.

**Khắc phục:** Bổ sung API Gateway hoặc Edge Function kết hợp WAF, Rate Limiting, Bot Protection và xác thực dữ liệu đầu vào.

**[P1] 06. Cơ chế kiểm tra mã độc của CV chưa hoàn chỉnh**

Mã nguồn đang kiểm tra phần mở rộng, dung lượng và chuỗi kiểm thử EICAR thông qua metadata. Đây không phải hệ thống quét mã độc thực tế. RPC hiện còn có thể ghi trạng thái tài liệu `SYNCED` khi mới tạo metadata.

**Khắc phục:** Xây dựng vùng lưu trữ cách ly, xác minh MIME thực tế, quét mã độc, kiểm tra quyền truy cập và chỉ xác nhận đồng bộ khi tệp đã được lưu thành công.

**[P1] 07. Nguy cơ tồn dư dữ liệu khi chuyển đổi phiên đăng nhập**

`refreshAll()` có thể chạy nhiều lần đồng thời. Chưa thấy cơ chế hủy toàn bộ yêu cầu đang chạy khi người dùng đăng xuất hoặc đổi tài khoản.

Phản hồi từ phiên cũ có nguy cơ cập nhật lại Global Store của phiên mới.

**Khắc phục:** Hủy request, xác minh phiên trước khi cập nhật state, xóa toàn bộ cache nhạy cảm khi đăng xuất hoặc thay đổi quyền.

**[P1] 08. Public Data API cần giới hạn trường dữ liệu trả về**

RLS đối với `web_publications` kiểm soát dòng dữ liệu nhưng không tự giới hạn cột. Ngoài ra, điều kiện ngày bắt đầu hiệu lực trên Frontend chưa được áp dụng đầy đủ tại policy Database.

**Khắc phục:** Tạo public view hoặc RPC chuyên biệt, chỉ trả về các trường thực sự được duyệt công khai.

**[P2] 09. Security Headers chưa đầy đủ trong cấu hình Vercel**

Tệp `web/vercel.json` đã cấu hình Cache-Control nhưng chưa khai báo đầy đủ CSP, chống nhúng trang trái phép, Referrer-Policy và Permissions-Policy.

Cần kiểm tra thêm các header do hạ tầng thực tế cung cấp.

**[P2] 10. Quản trị khóa mã hóa và thông tin môi trường**

Khóa PII được tạo ngẫu nhiên và lưu trong schema riêng của Database, đây là điểm tốt. Tuy nhiên chưa thấy đầy đủ cơ chế xoay vòng khóa, quản lý phiên bản khóa và tách khóa khỏi phạm vi sao lưu Database.

Project ZIP còn chứa thư mục `supabase/.temp` với metadata kết nối môi trường. Nên loại khỏi Git và các gói phân phối mã nguồn.

### Phân bố 10 nhóm vấn đề bảo mật được ghi nhận

| Mức độ | Số lượng |
|---|---|
| P0 – Chặn phát hành | 3 |
| P1 – Ưu tiên cao | 5 |
| P2 – Cải thiện | 2 |

*Phân loại ưu tiên xử lý, không phải điểm CVSS hay số lỗ hổng đã được khai thác thành công.*

---

## 4. Đánh giá hiệu năng hệ thống

Đây là phần em cho rằng cần đầu tư cải thiện nhiều nhất về mặt kiến trúc.

### 4.1. Vấn đề Global Store và cơ chế tải dữ liệu

Tệp có ảnh hưởng lớn nhất: `web/src/store/useNevantaStore.tsx`

Hiện tại hàm `refreshAll()` chứa **78 lời gọi tải bảng**, được tổ chức thông qua `Promise.all()`. Ma trận phân quyền phía Frontend sẽ loại bỏ một số truy vấn không cần thiết tùy vai trò, nhưng cơ chế chung vẫn tải dữ liệu rất rộng.

Sau nhiều thao tác RPC thành công, hệ thống tiếp tục gọi `refreshAll()` để đồng bộ lại dữ liệu.

**Luồng tải dữ liệu hiện tại:** Một thay đổi nhỏ có thể kéo theo việc tải lại nhiều phân hệ không liên quan.

**Luồng tối ưu đề xuất:** Em đề xuất thay thế cơ chế tải toàn bộ bằng TanStack Query hoặc một lớp quản trị Server State tương đương, kết hợp Cache Invalidation theo từng phân hệ.

### 4.2. Mô phỏng tải API theo số lượng nhân sự

Giả sử một người thực hiện một lượt đồng bộ toàn bộ với số truy vấn được điều chỉnh theo quyền truy cập.

**Mô hình ước tính tải hệ thống — API Request Simulator**

| Thông số | Giá trị |
|---|---|
| Số người dùng hoạt động (các mức lựa chọn) | 50 / 100 / 200 / 500 |
| Số truy vấn mỗi lượt đồng bộ | 50 |
| Số lượt đồng bộ/người/ngày | 10 |
| Requests mỗi lượt đồng bộ toàn hệ thống | **10,000** |
| Requests mỗi ngày | **100,000** |

**So sánh với giả định tối ưu còn 5 truy vấn/lượt**

| Trạng thái | Requests mỗi ngày |
|---|---|
| Hiện tại | 100,000 |
| Sau tối ưu | 10,000 |
| Kết quả | **Giảm 90.0% số truy vấn** |

Đây là mô phỏng lý thuyết, không phải kết quả load test. Chưa bao gồm Auth, RPC nghiệp vụ và Realtime.

Với mục tiêu 200 nhân sự của mô hình NEVANTIS Enterprise 2027, cơ chế tải dữ liệu này cần được tối ưu trước khi NEVANTA mở rộng vận hành và tích hợp với hệ thống quản trị chung.

### 4.3. Nguy cơ thiếu dữ liệu khi vượt 1.000 bản ghi

Trong `supabase/config.toml`:

```toml
[api]
max_rows = 1000
```

Trong khi đó hàm `safeSelect()` tại `nevantaStoreTypes.ts` sử dụng `select('*')` và không thực hiện phân trang.

Nếu môi trường triển khai cũng áp dụng giới hạn 1.000 dòng, hệ thống có thể chỉ nhận được một phần dữ liệu khi quy mô tăng lên. Đây không chỉ là vấn đề hiệu năng mà còn ảnh hưởng đến tính chính xác của Dashboard, KPI và báo cáo quản trị.

**Giải pháp:** Phân trang phía Server, sử dụng Keyset Pagination cho bảng lớn và tính toán KPI tại Database.

### 4.4. Các điểm nghẽn hiệu năng khác

| Vấn đề | Tác động | Ưu tiên |
|---|---|---|
| Truy vấn `SELECT *` diện rộng | Tăng băng thông và RAM | Cao |
| Global React Context quá lớn | Render lại nhiều component | Cao |
| Tải lại dữ liệu sau RPC | Tăng số lượng API request | Cao |
| Lọc các mảng con lặp lại trong mapper | Tăng CPU khi dữ liệu lớn | Cao |
| RLS gọi nhiều hàm kiểm tra quyền | Tăng chi phí xử lý SQL | Cao |
| Thiếu phân trang tại các bảng nghiệp vụ | Chậm và thiếu dữ liệu | Cao |
| Audit Log sử dụng khóa giao dịch chung | Các tác vụ ghi có thể phải chờ nhau | Cao |
| Scheduler chưa được kích hoạt mặc định | Nguy cơ bỏ lỡ cảnh báo SLA | Trung bình |

Đặc biệt, `_fn_append_audit()` đang sử dụng một Advisory Lock chung để bảo vệ thứ tự chuỗi hash. Cách này tốt cho tính nhất quán nhưng có khả năng trở thành điểm nghẽn khi nhiều giao dịch nghiệp vụ diễn ra đồng thời.

### 4.5. Những tối ưu Frontend đã được triển khai tốt

**Performance Budget hiện có trong source code**

| Chỉ số | Giá trị ngưỡng |
|---|---|
| Initial JS – Gzip | 170 KB |
| Initial JS – Brotli | 140 KB |
| Lazy JS Chunk – Gzip | 60 KB |
| CSS – Gzip | 20 KB |

*Các con số là ngưỡng giới hạn được lập trình trong `check-perf-budget.mjs`, chưa phải kích thước bundle đo được.*

Ngoài ra, project đã có Lazy Loading, Code Splitting, Vendor Chunks, chuyển đổi hình ảnh sang WebP và AVIF, Cache-Control và cơ chế ghi nhận Web Vitals.

**Hiệu quả tối ưu hình ảnh từ các tệp thực tế**

So sánh JPG gốc với AVIF kích thước 1024px:

| Hình ảnh | JPG | AVIF |
|---|---|---|
| Hero Factory | 713.2 KiB | 40.5 KiB |
| About Team | 676.7 KiB | 51.6 KiB |
| Onsite Process | 623.8 KiB | 44.2 KiB |

**Kết quả: ~93% giảm dung lượng.** Đối với ba ảnh được so sánh, có thay đổi cả định dạng và kích thước ảnh.

---

## 5. Đánh giá tính toàn vẹn dữ liệu và nghiệp vụ

Ngoài bảo mật và hiệu năng, em phát hiện một số điểm cần chú ý trước khi nghiệm thu hệ thống tuyển dụng.

| Phát hiện | Rủi ro nghiệp vụ |
|---|---|
| Hồ sơ ứng tuyển công khai chỉ lưu số điện thoại đã che trong luồng hiện tại | Nhân viên tuyển dụng có thể không lấy lại được số điện thoại đầy đủ để liên hệ ứng viên |
| Khóa idempotency mặc định dựa một phần vào số điện thoại | Có khả năng nhận diện nhầm hai lượt ứng tuyển khác nhau |
| RPC giải mã PII có cơ chế trả về giá trị gốc khi giải mã thất bại | Không đảm bảo nguyên tắc fail-closed |
| Notification Scheduler chưa được bật mặc định | Cảnh báo quá hạn có thể không tự động thực thi |
| Giới hạn dòng dữ liệu nhưng không phân trang | Sai lệch KPI, báo cáo vận hành và tài chính |
| Chuỗi Audit Log chưa có cơ chế lưu bản xác thực độc lập bên ngoài Database | Khả năng chứng minh tính toàn vẹn trước tài khoản đặc quyền còn hạn chế |

Trong số này, **việc mất khả năng truy xuất số điện thoại ứng viên** cần được kiểm tra và sửa sớm, bởi nó tác động trực tiếp tới nghiệp vụ cốt lõi của NEVANTA.

---

## 6. Kiến trúc đề xuất cho phiên bản Production

Không cần viết lại toàn bộ project hoặc chuyển ngay sang Microservices. Em đề xuất tiếp tục giữ React, PostgreSQL và Supabase, nhưng bổ sung các lớp bảo vệ, phân tách truy vấn và xử lý tác vụ nền.

*Kiến trúc mục tiêu đề xuất, không phải các thành phần đã được triển khai.* *(Sơ đồ kiến trúc mục tiêu trong báo cáo gốc là hình ảnh, không có nội dung văn bản để chuyển sang đây.)*

Khi tích hợp với NEVANTIS, NEVANTA nên tiếp tục chịu trách nhiệm độc lập về dữ liệu và nghiệp vụ tuyển dụng. NEVANTIS đảm nhiệm định danh tập trung, điều phối nhân sự, giám sát an ninh và quản trị liên hệ thống. Không nên để các CMS khác truy cập trực tiếp Database của NEVANTA bằng tài khoản đặc quyền dùng chung.

---

## 7. Khả năng mở rộng và tiêu chuẩn nghiệm thu

Em đề xuất kiểm thử hệ thống theo các kịch bản sau thay vì chỉ đánh giá dựa trên tổng số nhân sự.

| Kịch bản | Người dùng đồng thời | Hồ sơ ứng viên giả lập |
|---|---|---|
| MVP | 20 | 10.000 |
| Vận hành ban đầu | 50 | 50.000 |
| Enterprise | 100 | 100.000 |
| Stress Test | 200 | 500.000 |
| Expansion Test | 500 | 1.000.000 |

*Các mức này là kịch bản kiểm thử đề xuất, không phải năng lực đã được xác nhận của hệ thống hiện tại.*

### Bộ chỉ số mục tiêu đề xuất

| Chỉ số | Mục tiêu tham khảo |
|---|---|
| Availability | ≥ 99.9% |
| API đọc dữ liệu P95 | ≤ 300 ms |
| API ghi dữ liệu P95 | ≤ 800 ms |
| Dashboard Load | ≤ 2 giây |
| Largest Contentful Paint | ≤ 2,5 giây |
| Interaction to Next Paint | ≤ 200 ms |
| Cumulative Layout Shift | ≤ 0,1 |
| API Error Rate | ≤ 0,1% |
| RPO | ≤ 15 phút |
| RTO | ≤ 60 phút |
| Lỗ hổng Critical/High chưa xử lý | 0 |

Các chỉ số cần được đo kiểm và phê duyệt chính thức. Tài liệu SRS hiện tại của NEVANTA cũng quy định không tự chốt RTO, RPO và ngưỡng độ trễ trước khi có kết quả đo đường cơ sở.

---

## 8. Lộ trình nâng cấp đề xuất

*Ước tính kế hoạch triển khai trong 30 ngày, phụ thuộc nguồn lực kỹ thuật.*

| Giai đoạn | Thời gian | Nội dung |
|---|---|---|
| GĐ 1 — Security Hardening | Ngày 1–7 | Xử lý kiểm soát Hub tại RPC, MFA, loại bỏ UAT khỏi Production, rà soát dữ liệu nhạy cảm và quyền truy cập. |
| GĐ 2 — Data & API Security | Ngày 4–14 | API Gateway, Rate Limiting, Data Masking, quản trị khóa mã hóa, kiểm soát tệp và Security Headers. |
| GĐ 3 — Performance Engineering | Ngày 8–21 | Refactor Global Store, phân trang, tối ưu truy vấn SQL, Index, Cache và giảm tải API. |
| GĐ 4 — Infrastructure Hardening | Ngày 15–25 | Giám sát hệ thống, Backup, Disaster Recovery, Scheduler và cảnh báo bảo mật. |
| GĐ 5 — Production Readiness | Ngày 22–30 | Pentest được cấp phép, Load Test, Stress Test, kiểm thử ma trận phân quyền, khôi phục dữ liệu và nghiệm thu. |

---

## 9. Tiêu chuẩn bảo mật nên áp dụng

| Tiêu chuẩn | Phạm vi áp dụng |
|---|---|
| OWASP ASVS Level 2 | Tiêu chuẩn nghiệm thu bảo mật ứng dụng |
| OWASP Top 10 | Rủi ro bảo mật Web Application |
| OWASP API Security Top 10 | Bảo mật API và RPC |
| CIS PostgreSQL Benchmark | Cấu hình an toàn Database |
| ISO/IEC 27001 | Quản trị an toàn thông tin |
| ISO/IEC 27701 | Quản trị dữ liệu cá nhân |

*Đây là các khung tham chiếu đề xuất, không phải tuyên bố NEVANTA đã tuân thủ hoặc được chứng nhận.*

---

## 10. Kết luận dành cho lãnh đạo dự án

**Trạng thái phát hành đề xuất: Conditional NO-GO**

| Môi trường / Mục tiêu | Đánh giá |
|---|---|
| Development | Phù hợp |
| Internal UAT – dữ liệu giả lập | Phù hợp |
| Staging | Có điều kiện |
| Production – dữ liệu thật | Chưa đề xuất |
| Enterprise quy mô 200 nhân sự | Cần tối ưu |
| Tích hợp NEVANTIS 2027 | Cần hoàn thiện |

| Điểm | Giá trị |
|---|---|
| Điểm hiện tại | **6.5/10** |
| Mục tiêu sau nâng cấp | **9.0/10** |

Theo đánh giá của em, NEVANTA L3 có tư duy thiết kế ở cấp độ Enterprise, đặc biệt ở hệ thống tài liệu, cấu trúc dữ liệu và cơ chế kiểm soát nghiệp vụ. Không cần phá bỏ nền tảng hiện tại để xây dựng lại.

Tuy nhiên, có ba ưu tiên chiến lược mà đội ngũ phát triển cần tập trung:

- **Security First:** Hoàn thiện xác thực, phân quyền cấp Database và bảo vệ dữ liệu người lao động.
- **Performance First:** Thay đổi cơ chế tải toàn bộ dữ liệu sang quản trị truy vấn theo từng phân hệ.
- **Production Readiness:** Xây dựng đầy đủ quy trình kiểm thử, giám sát, sao lưu, phục hồi và nghiệm thu an toàn.

**Giới hạn của báo cáo:** Em đã thực hiện Static Code Review trực tiếp trên ZIP, chưa kết nối tới Supabase Production, chưa chạy build, bộ integration test, kiểm tra CVE của dependency hay thực hiện pentest và benchmark thực tế. Vì vậy, các đánh giá về khả năng khai thác, độ trễ và sức chịu tải vẫn cần được xác nhận trong môi trường Staging. Em không thay đổi mã nguồn hoặc dữ liệu của project trong quá trình kiểm tra.
