# NEVANTA L3 — PROJECT IMPROVEMENT PLAN

*Kế hoạch nâng cấp bảo mật, hiệu năng và năng lực vận hành Production 2027.*

Dựa trên kết quả rà soát project NEVANTA hiện tại, em đề xuất triển khai một chương trình nâng cấp kéo dài **8 tuần**, chia thành các giai đoạn có tiêu chuẩn nghiệm thu độc lập.

Thay vì viết lại toàn bộ phần mềm, chúng ta sẽ giữ nguyên nền tảng React, TypeScript, Supabase và PostgreSQL; tập trung cải thiện kiến trúc nội bộ, bảo mật nhiều lớp, khả năng xử lý dữ liệu và chuẩn hóa hệ thống để sẵn sàng tích hợp với NEVANTIS CGDW Model 2027.

---

## 1. Mục tiêu nâng cấp

| Hạng mục | Hiện tại | Mục tiêu |
|---|---|---|
| Tổng thể | **6.5/10** (Development) | **9.0/10** (Production Ready) |
| Kiến trúc hệ thống | 8 | 9 |
| An toàn bảo mật | 5.5 | 9.5 |
| Bảo vệ dữ liệu cá nhân | 6 | 9.5 |
| Hiệu năng Frontend | 7 | 9 |
| Hiệu năng Backend | 5 | 9 |
| Khả năng mở rộng | 5.5 | 9 |
| Kiểm thử và tài liệu | 8.5 | 9.5 |

*Điểm số là thang đánh giá quản trị kỹ thuật nội bộ, không phải chứng nhận hay kết quả benchmark.*

| Hạng mục | Mục tiêu |
|---|---|
| An toàn bảo mật | Không còn lỗ hổng Critical/High đã xác nhận nhưng chưa xử lý |
| Hiệu năng | Giảm 80–90% request đối với luồng đang tải dữ liệu diện rộng |
| Nhân sự | Kiểm thử đến 200 người dùng đồng thời |
| Dữ liệu | Kiểm thử đến 500.000 hồ sơ người lao động |
| Tính sẵn sàng | Mục tiêu tham khảo 99,9% |
| Kiến trúc | Modular Architecture |
| Quản trị | Centralized Identity & Governance |
| Tích hợp | NEVANTIS Enterprise 2027 |
| Phát hành | Automated CI/CD & Security Gates |

---

## 2. Master Roadmap — 8 tuần

**NEVANTA Engineering Roadmap**

Các nhóm công việc có thể triển khai song song, nhưng việc phát hành phải phụ thuộc vào kết quả nghiệm thu.

| Giai đoạn | Thời gian | Kết quả bàn giao |
|---|---|---|
| Phase 01 | Tuần 1 | Technical Baseline |
| Phase 02 | Tuần 1–2 | Security Hardened Core |
| Phase 03 | Tuần 2–3 | Data Protection Layer |
| Phase 04 | Tuần 3–5 | Performance Optimization |
| Phase 05 | Tuần 4–6 | Modular Architecture |
| Phase 06 | Tuần 5–7 | DevSecOps & Infrastructure |
| Phase 07 | Tuần 6–7 | NEVANTIS Integration |
| Phase 08 | Tuần 7–8 | Production Readiness |

---

## 3. Kế hoạch triển khai chi tiết

### PHASE 01 — Technical Baseline & Audit

**Thời gian: Tuần 1 | Ưu tiên P0**

Mục tiêu là xác định chính xác trạng thái kỹ thuật trước khi thay đổi bất kỳ thành phần nào.

| ID | Công việc | Phụ trách |
|---|---|---|
| AUD-01 | Kiểm kê toàn bộ Database Schema, API, RPC | Backend |
| AUD-02 | Đối chiếu RBAC, RLS với ma trận phân quyền | Security |
| AUD-03 | Kiểm tra dependency và lỗ hổng thư viện | Security |
| AUD-04 | Xây dựng môi trường Staging độc lập | DevOps |
| AUD-05 | Chạy toàn bộ Unit, Integration, E2E Test | QA |
| AUD-06 | Đo hiệu năng hiện tại của Frontend và Backend | QA |
| AUD-07 | Rà soát SAD, SRS, ERD và mã nguồn | Tech Lead |

**Điều kiện nghiệm thu:** Có báo cáo đường cơ sở về độ trễ API, số request, tài nguyên hệ thống, kích thước bundle, kết quả kiểm thử và danh sách lỗi được xác nhận.

### PHASE 02 — Security Hardening

**Thời gian: Tuần 1–2 | Ưu tiên P0**

Đây là giai đoạn bắt buộc hoàn thành trước khi sử dụng dữ liệu thật.

| ID | Công việc | Ưu tiên |
|---|---|---|
| SEC-01 | Rà soát và chuẩn hóa toàn bộ `SECURITY DEFINER RPC` | P0 |
| SEC-02 | Hoàn thiện kiểm soát truy cập liên Hub | P0 |
| SEC-03 | Bắt buộc MFA cho tài khoản đặc quyền | P0 |
| SEC-04 | Loại bỏ UAT Switcher và thông tin xác thực thử nghiệm khỏi Production | P0 |
| SEC-05 | Kiểm tra quyền khi thay đổi vai trò và thu hồi tài khoản | P0 |
| SEC-06 | Xử lý xung đột phiên đăng nhập và cache | P1 |
| SEC-07 | Xây dựng API Rate Limiting | P1 |
| SEC-08 | Tích hợp WAF và Bot Protection | P1 |
| SEC-09 | Hoàn thiện Security Headers và CSP | P1 |
| SEC-10 | Quản trị Secret và vòng đời thông tin xác thực | P1 |

**Defense in Depth — Mô hình bảo mật đề xuất**

*(Sơ đồ các lớp bảo mật trong tài liệu gốc là hình ảnh, không có nội dung văn bản để chuyển sang đây.)*

Mỗi lớp bảo mật hoạt động độc lập, không phụ thuộc hoàn toàn vào lớp phía trước.

**Điều kiện nghiệm thu:** Tài khoản không được cấp quyền không thể đọc, chỉnh sửa, xuất hoặc giải mã dữ liệu ngoài phạm vi được phép, kể cả khi gửi yêu cầu trực tiếp đến API mà không thông qua giao diện.

### PHASE 03 — Data Protection & Integrity

**Thời gian: Tuần 2–3 | Ưu tiên P0–P1**

NEVANTA là hệ thống quản lý người lao động nên việc bảo vệ dữ liệu cá nhân phải được xem là yêu cầu cốt lõi.

| ID | Công việc |
|---|---|
| DAT-01 | Phân loại dữ liệu theo mức độ nhạy cảm |
| DAT-02 | Hoàn thiện PII Vault |
| DAT-03 | Áp dụng Data Masking theo vai trò |
| DAT-04 | Sử dụng HMAC có khóa bí mật để đối chiếu định danh |
| DAT-05 | Xây dựng quy trình quản trị và xoay vòng khóa mã hóa |
| DAT-06 | Hoàn thiện luồng lưu trữ số điện thoại ứng viên |
| DAT-07 | Kiểm soát quyền tải xuống và xuất dữ liệu |
| DAT-08 | Xây dựng hệ thống quét mã độc cho CV và tài liệu |
| DAT-09 | Chuẩn hóa cơ chế Idempotency |
| DAT-10 | Xây dựng chính sách lưu giữ, xóa và ẩn danh dữ liệu |
| DAT-11 | Lưu bản xác thực Audit Log tại hệ thống độc lập |

**Đề xuất phân loại dữ liệu:**

| Cấp độ | Phân loại | Ví dụ |
|---|---|---|
| L0 | Public | Thông tin tuyển dụng công khai |
| L1 | Internal | Thông tin vận hành thông thường |
| L2 | Confidential | Hợp đồng, dữ liệu khách hàng |
| L3 | Restricted | CCCD, điện thoại, địa chỉ cá nhân |
| L4 | Critical | Khóa mã hóa, thông tin xác thực |

Đối với dữ liệu L3 và L4, cần áp dụng cơ chế kiểm soát quyền đặc biệt, nhật ký truy cập, mã hóa phù hợp và hạn chế tối đa việc sao chép hoặc xuất dữ liệu.

### PHASE 04 — Performance Engineering

**Thời gian: Tuần 3–5 | Ưu tiên P1**

Đây là giai đoạn cải thiện lớn nhất về trải nghiệm sử dụng và chi phí vận hành hệ thống.

| ID | Công việc | Tác động dự kiến |
|---|---|---|
| PER-01 | Refactor `useNevantaStore.tsx` | Rất cao |
| PER-02 | Thay thế cơ chế `refreshAll()` diện rộng | Rất cao |
| PER-03 | Tích hợp TanStack Query hoặc giải pháp tương đương | Rất cao |
| PER-04 | Server-side Pagination | Rất cao |
| PER-05 | Server-side Filtering & Sorting | Cao |
| PER-06 | Tối ưu PostgreSQL Index | Cao |
| PER-07 | Phân tích SQL Execution Plan | Cao |
| PER-08 | Tối ưu RLS Policy | Cao |
| PER-09 | Chuyển tính toán KPI sang Backend | Cao |
| PER-10 | Virtualized Table cho danh sách lớn | Cao |
| PER-11 | Tối ưu Audit Log và Transaction Lock | Cao |
| PER-12 | Request Cancellation & Deduplication | Cao |
| PER-13 | Tối ưu Realtime Subscription | Trung bình |
| PER-14 | Kiểm soát Performance Budget | Trung bình |

**Mục tiêu thay đổi cơ chế truy vấn**

| Chỉ số | Giá trị |
|---|---|
| Kiến trúc hiện tại: vị trí gọi tải bảng trong `refreshAll()` | **78** |
| Mục tiêu mỗi thao tác thông thường: requests theo từng nghiệp vụ | **3–10** |

Các tệp cần tập trung xử lý đầu tiên:

- `web/src/store/useNevantaStore.tsx`
- `web/src/store/nevantaStoreTypes.ts`
- `supabase/config.toml`
- Các SQL migrations liên quan đến RLS, RPC, Audit Log.
- Các Dashboard và bảng danh sách nghiệp vụ.

Đặc biệt, phải xử lý tình trạng giới hạn 1.000 bản ghi bằng cơ chế phân trang, thay vì chỉ nâng giới hạn `max_rows` lên cao hơn.

### PHASE 05 — Modular Architecture Refactoring

**Thời gian: Tuần 4–6 | Ưu tiên P1**

Em đề xuất chuyển NEVANTA sang kiến trúc **Modular Monolith**, chưa cần chuyển sang Microservices vì sẽ làm tăng đáng kể độ phức tạp vận hành.

Kiến trúc phần mềm mục tiêu: độc lập theo phân hệ nhưng vẫn duy trì hạ tầng thống nhất.

Cấu trúc thư mục Frontend đề xuất:

```
web/src/
├── app/
│   ├── providers/
│   ├── router/
│   └── layouts/
├── modules/
│   ├── crm/
│   ├── ats/
│   ├── vms/
│   ├── careers/
│   ├── workforce/
│   ├── job-fit/
│   ├── commercial/
│   ├── reporting/
│   └── notification/
├── core/
│   ├── auth/
│   ├── permissions/
│   ├── security/
│   ├── api/
│   └── monitoring/
├── shared/
│   ├── components/
│   ├── hooks/
│   ├── types/
│   └── utils/
└── config/
```

Mỗi Module cần có các thành phần quản lý riêng như API, Queries, Mutations, Types, Components, Validation và Tests.

**Nguyên tắc:** Một thay đổi trong CRM không được làm tải lại toàn bộ ATS, VMS và Commercial nếu không có phụ thuộc nghiệp vụ thực sự.

### PHASE 06 — Infrastructure & DevSecOps

**Thời gian: Tuần 5–7 | Ưu tiên P1**

| ID | Công việc |
|---|---|
| OPS-01 | Tách Development, Staging, Production |
| OPS-02 | Chuẩn hóa CI/CD Pipeline |
| OPS-03 | Tích hợp Static Application Security Testing |
| OPS-04 | Tích hợp Software Composition Analysis |
| OPS-05 | Secret Scanning |
| OPS-06 | Automated Database Migration Testing |
| OPS-07 | Backup và Point-in-Time Recovery |
| OPS-08 | Centralized Logging |
| OPS-09 | Application Performance Monitoring |
| OPS-10 | Database Monitoring |
| OPS-11 | Kích hoạt và giám sát Scheduler |
| OPS-12 | Automated Alerting |
| OPS-13 | Incident Response Plan |
| OPS-14 | Deployment Rollback Strategy |

Project đã có GitHub Actions kiểm tra Unit Test, Build và Performance Budget. Chúng ta nên mở rộng Pipeline hiện tại thay vì xây dựng lại từ đầu.

**Automated Release Pipeline**

*(Sơ đồ quy trình phát hành trong tài liệu gốc là hình ảnh, không có nội dung văn bản để chuyển sang đây.)*

Nếu không vượt qua một cổng kiểm soát, phiên bản không được tự động phát hành lên Production.

### PHASE 07 — NEVANTIS CGDW Integration

**Thời gian: Tuần 6–7 | Ưu tiên P2**

Giai đoạn này giúp NEVANTA trở thành một hệ thống nghiệp vụ thành viên trong hệ sinh thái quản trị NEVANTIS.

| ID | Công việc |
|---|---|
| INT-01 | Chuẩn hóa định danh nhân sự toàn hệ sinh thái |
| INT-02 | Tích hợp Single Sign-On |
| INT-03 | Đồng bộ vai trò và vòng đời tài khoản |
| INT-04 | Tích hợp nhật ký an ninh tập trung |
| INT-05 | Chuẩn hóa API Contract |
| INT-06 | Xây dựng Event-driven Integration |
| INT-07 | Kết nối Dashboard giám sát vận hành |
| INT-08 | Thiết lập quyền truy cập liên hệ thống |

NEVANTIS quản trị định danh, nhân sự nội bộ và điều phối tập trung; NEVANTA tiếp tục quản trị dữ liệu và nghiệp vụ chuyên ngành của mình.

Việc tích hợp thực tế phụ thuộc vào mức độ hoàn thiện của NEVANTIS. Nếu hệ thống trung tâm chưa sẵn sàng, NEVANTA vẫn có thể nghiệm thu độc lập dựa trên API Contract đã thống nhất.

### PHASE 08 — Testing & Production Readiness

**Thời gian: Tuần 7–8 | Ưu tiên P0**

| ID | Hạng mục kiểm thử |
|---|---|
| QA-01 | Functional Testing |
| QA-02 | Regression Testing |
| QA-03 | RBAC & RLS Authorization Testing |
| QA-04 | Penetration Testing trên Staging được cấp phép |
| QA-05 | API Security Testing |
| QA-06 | Load Testing |
| QA-07 | Stress Testing |
| QA-08 | Endurance Testing |
| QA-09 | Backup & Recovery Testing |
| QA-10 | Disaster Recovery Drill |
| QA-11 | User Acceptance Testing |
| QA-12 | Production Release Review |

**Kịch bản kiểm thử hiệu năng**

| Kịch bản | Concurrent Users | Hồ sơ giả lập |
|---|---|---|
| Level 1 | 20 | 10.000 |
| Level 2 | 50 | 50.000 |
| Level 3 | 100 | 100.000 |
| Level 4 | 200 | 500.000 |
| Level 5 – mở rộng | 500 | 1.000.000 |

Trong đó Level 4 là mục tiêu stress test đề xuất. Không nên nhầm lẫn giữa 200 tài khoản nhân sự và 200 người sử dụng đồng thời.

---

## 4. Bộ KPI kỹ thuật sau nâng cấp

| Chỉ số | Mục tiêu đề xuất |
|---|---|
| System Availability | ≥ 99,9% |
| API Read P95 | ≤ 300 ms |
| API Write P95 | ≤ 800 ms |
| Dashboard Loading | ≤ 2 giây |
| Largest Contentful Paint | ≤ 2,5 giây |
| Interaction to Next Paint | ≤ 200 ms |
| Cumulative Layout Shift | ≤ 0,1 |
| API Error Rate | ≤ 0,1% |
| Critical/High Vulnerabilities chưa xử lý | 0 |
| Kiểm thử phân quyền trọng yếu đạt | 100% |
| MFA tài khoản đặc quyền | 100% |
| Test Coverage logic trọng yếu | ≥ 85% |
| RPO | ≤ 15 phút |
| RTO | ≤ 60 phút |

Các KPI về độ trễ, RPO và RTO cần được đo đường cơ sở và trình Trưởng dự án phê duyệt, đúng với yêu cầu A02-4 trong tài liệu SRS hiện tại của NEVANTA.

---

## 5. Kế hoạch tổ chức nhân sự

**NEVANTA Engineering Task Force**

*(Sơ đồ tổ chức trong tài liệu gốc là hình ảnh, không có nội dung văn bản để chuyển sang đây. Các vị trí trong sơ đồ gồm:)*

- **Project Director** — Strategic Decisions & Approval
- **Technical Lead** — Architecture & Engineering
- **Security Engineer** — Security & Data Protection
- **Backend Engineer** — PostgreSQL & RPC
- **Frontend Engineer** — React & Performance
- **DevOps Engineer** — Infrastructure & CI/CD
- **QA Engineer** — Testing & Acceptance
- **AI Engineering Agent** — Development Assistance

| Vị trí | Số lượng | Hình thức |
|---|---|---|
| Technical Lead | 1 | Full-time |
| Backend Engineer | 1 | Full-time |
| Frontend Engineer | 1 | Full-time |
| Security Engineer | 1 | Part-time |
| DevOps Engineer | 1 | Part-time |
| QA Engineer | 1 | Full-time hoặc Part-time |
| AI Engineering Agent | Linh hoạt | Hỗ trợ phát triển |

AI có thể hỗ trợ rà soát, refactor, viết test, cập nhật tài liệu và kiểm tra chéo. Tuy nhiên, các thay đổi liên quan đến quyền truy cập, mã hóa, Database Migration và phát hành Production vẫn cần được người chịu trách nhiệm kỹ thuật phê duyệt.

---

## 6. Cấu trúc quản trị dự án trên ClickUp

Em đề xuất tổ chức dự án thành một Folder gồm tám nhóm công việc, tương ứng với tám Phase ở trên.

```
NEVANTA — ENGINEERING IMPROVEMENT 2027
│
├── 01. Technical Baseline & Audit     [07]
├── 02. Security Hardening             [10]
├── 03. Data Protection                [11]
├── 04. Performance Engineering        [14]
├── 05. Architecture Refactoring       [06]
├── 06. Infrastructure & DevSecOps     [14]
├── 07. NEVANTIS Integration           [08]
└── 08. Testing & Production           [12]

TOTAL: 82 TASKS
```

Mỗi Task cần chứa các trường: Task ID, Priority, Assignee, Dependencies, Source Files, Acceptance Criteria, Test Evidence, Reviewer và Release Version.

Quy trình xử lý công việc:

*(Nội dung quy trình này không có trong tài liệu gốc; tiêu đề chỉ xuất hiện và phần sau đó trống.)*

---

## 7. Chiến lược quản lý phiên bản

| Phiên bản đề xuất | Nội dung |
|---|---|
| v1.0.0 | Phiên bản hiện tại |
| v1.1.0 | Security Hardening |
| v1.2.0 | Data Protection |
| v1.3.0 | Performance Optimization |
| v1.4.0 | Modular Architecture |
| v1.5.0 | Infrastructure & DevSecOps |
| v1.6.0 | NEVANTIS Integration |
| v2.0.0-rc.1 | Production Release Candidate |
| v2.0.0 | Enterprise Production Release |

Tên phiên bản trên là quy ước đề xuất. Mỗi lần phát hành cần có Changelog, kết quả kiểm thử và phương án Rollback tương ứng.

---

## 8. Checklist phê duyệt đưa vào Production

**Production Readiness Checklist: 0/14 (0%)**

- [ ] Hoàn thành toàn bộ Task P0
- [ ] Không còn lỗ hổng Critical/High chưa xử lý
- [ ] Hoàn thành kiểm thử phân quyền liên Hub
- [ ] MFA được thực thi cho tài khoản đặc quyền
- [ ] Hoàn thiện bảo vệ PII và tài liệu ứng viên
- [ ] Loại bỏ thông tin xác thực UAT khỏi Production
- [ ] Hoàn thành tối ưu truy vấn và phân trang
- [ ] Đạt mục tiêu Load Test đã phê duyệt
- [ ] CI/CD và Security Gates hoạt động
- [ ] Backup và Restore được kiểm thử thực tế
- [ ] Monitoring và Alerting hoạt động
- [ ] Hoàn thành Pentest và kiểm thử lại
- [ ] Cập nhật đầy đủ SAD, SRS, ERD
- [ ] Trưởng dự án phê duyệt phát hành

---

## 9. Tổng kết kế hoạch

| Hạng mục | Giá trị |
|---|---|
| Thời gian dự kiến | **8 tuần** |
| Nhóm công việc | **8 Phases** |
| Tổng công việc đề xuất | **82 Tasks** |
| Mục tiêu phiên bản | **v2.0.0** |
| Mục tiêu Stress Test | **200 Users** |
| Mục tiêu dữ liệu kiểm thử | **500K Records** |

**Định hướng chiến lược của em dành cho NEVANTA:**

Không tiếp tục mở rộng hàng loạt tính năng mới khi phần lõi chưa được tối ưu. Ưu tiên nguồn lực phát triển cho Security, Performance và Architecture trong chu kỳ nâng cấp này.

Mục tiêu cuối cùng không chỉ là hoàn thiện một phần mềm tuyển dụng, mà là xây dựng một nền tảng quản trị nguồn nhân lực có khả năng vận hành lâu dài, mở rộng quy mô và tích hợp an toàn vào NEVANTIS.

**Lưu ý về phạm vi:** Kế hoạch 8 tuần, cơ cấu nhân sự, kiến trúc mục tiêu, số lượng Task và các KPI là phương án em đề xuất, chưa phải cam kết tiến độ hoặc năng lực đã được kiểm chứng. Cần xác nhận lại bằng Technical Baseline ở tuần đầu tiên. Em chưa thay đổi mã nguồn hay tạo các Task trên ClickUp.
