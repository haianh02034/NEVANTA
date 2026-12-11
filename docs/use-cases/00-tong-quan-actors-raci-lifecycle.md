# Tổng quan Use Case: Tác nhân, RACI, Vòng đời Trạng thái & Ma trận Phủ ngược

**Tài liệu nguồn chuẩn hóa:** `NEVANTA_USE_CASES_L3.md` (Bản 0.3) · **Đối soát ERD:** `code-mermaid-diagram.md`  
**Tài liệu liên quan:** [Chỉ mục trung tâm](../README.md) · [Tổng quan & Ranh giới](../01-tong-quan-va-ranh-gioi.md) · [Danh mục mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md) · [Ma trận truy vết](../traceability/ma-tran-truy-vet.md)

---

## 1. Danh mục Tác nhân (Actors)

> **Quy tắc nhập hộ (`on_behalf_of`) cho tác nhân không đăng nhập (`I22`):**
> Trong Giai đoạn 1, Khách hàng (`ACT-07`) và Người lao động (`ACT-08`) chưa có cổng đăng nhập tự phục vụ (ngoài biểu mẫu ứng tuyển công khai trên Website). Khi nhân viên nội bộ nhập hộ dữ liệu cho `ACT-07`/`ACT-08` (tại `UC-09`, `UC-17`, `UC-18`, `UC-24`), hệ thống bắt buộc ghi nhận đầy đủ 4 thông tin truy vết:
> - **Người nhập hộ (`recorded_by` / `submitted_by`):** Tài khoản nhân viên nội bộ trực tiếp nhập liệu.
> - **Nhập thay cho ai (`on_behalf_of`):** Mã người liên hệ khách hàng (`customer_contacts`) hoặc người lao động (`persons`).
> - **Kênh tiếp nhận (`intake_channel` / `channel`):** `email`, `zalo`, `phone`, `paper_timesheet`, `onsite_direct`, v.v.
> - **Bằng chứng đính kèm (`evidence_id`):** Liên kết tới chứng từ lưu trữ trên Google Workspace NEVANTA.

> **[ĐÃ CHỐT (09/12/2026) — A07-2 (`GAP-05`, Phạm vi I22 đăng nhập ứng viên)]:**
> - **Phương án A (đang áp dụng trong bộ Use Case 0.3):** Giai đoạn 1 Website chỉ công bố tin tuyển và nhận hồ sơ trực tuyến (`UC-05`); `ACT-07` và `ACT-08` chưa có tài khoản đăng nhập tự phục vụ, mọi tương tác sau tuyển dụng thực hiện qua cơ chế nhập hộ `on_behalf_of`.
> - **Phương án B (phạm vi mở rộng nếu được chốt):** Bổ sung cổng đăng nhập cho ứng viên/NLĐ tự tra cứu và cập nhật hồ sơ ngay trong Giai đoạn 1 (sẽ kéo theo thay đổi kiến trúc xác thực `WEB`, `ATS`, `SEC`).

> **[ĐÃ CHỐT (11/12/2026) — A01-4 (`GAP-14`, Nhân sự dự phòng cho `ACT-03`)]:**
> `ACT-03` (Đầu mối nghiệp vụ / Vận hành — hiện gán ông Nguyễn Công Hữu) là mắt xích trọng yếu tại `UC-02`, `UC-06`, `UC-08`, `UC-11`, `UC-14`, `UC-15`, `UC-17`, `UC-18`, `UC-22`, `UC-27`, `UC-28`, `UC-30`, `UC-32`, `UC-33`, `UC-35`, `UC-36`. Bắt buộc phải chỉ định **tối thiểu 01 tài khoản dự phòng chính thức** với cơ chế ủy quyền có thời hạn trong ma trận phân quyền trước khi vận hành pilot để tránh điểm nghẽn toàn hệ thống khi `ACT-03` vắng mặt.

| Mã | Vai trò (Tác nhân) | Phân loại | Trách nhiệm chính & Gán vai hiện tại |
| --- | --- | --- | --- |
| **ACT-01** | **Kinh doanh (BD / Sales)** | Nội bộ | Quản lý khách hàng, nhà máy, chiến dịch, JD đầu vào, phụ lục phí, đối soát hai phía K03A/K03B, đề nghị phí và chi phí. |
| **ACT-02** | **Điều phối Hub** | Nội bộ | Phân bổ đơn tuyển cho đối tác/nguồn, kiểm tra chéo (`Maker-checker`) xác nhận D1 lần đầu, tiếp nhận/xử lý ngoại lệ lô theo hub, giao việc mốc Dx và đối soát theo lô. |
| **ACT-03** | **Đầu mối nghiệp vụ / Vận hành** | Nội bộ | Thẩm định/xác nhận JD, đầu mối xác minh K03A/K03B (`D05`), điều phối vụ việc hỗ trợ (`D08`), thẩm định quy tắc/danh mục và đối soát ngoại lệ. *(Gán vai hiện tại: ông Nguyễn Công Hữu; `[ĐÃ CHỐT (11/12/2026) — A01-4]` bắt buộc chỉ định người dự phòng khi vắng mặt)*. |
| **ACT-04** | **Tuyển dụng (Recruiter)** | Nội bộ | Tiếp nhận, xác minh/đề nghị gộp hoặc tách hồ sơ, sàng lọc, hẹn phỏng vấn, ghi kết quả, offer, Hộ chiếu, Job Fit và xử lý ngoại lệ hồ sơ. |
| **ACT-05** | **Onsite** | Nội bộ | Phối hợp phỏng vấn tại nhà máy, lập đề nghị D1 (đơn lẻ/theo lô) kèm xác nhận khách, mở vụ việc hỗ trợ và đề nghị chi dịch vụ tại hiện trường. |
| **ACT-06** | **Quản trị nguồn (VMS)** | Nội bộ | Quản lý đối tác, năng lực, điều khoản phí, xử lý tranh chấp trùng nguồn và chuyển kết quả quy nguồn sang Thương mại. |
| **ACT-07** | **Khách hàng / NSDLĐ** | Ngoài (không đăng nhập) | Cung cấp JD, xác nhận D1 thực tế và tình trạng làm việc tại mốc Dx *(qua email/biên bản; chỉ người thuộc danh sách `customer_contacts` mới hợp lệ)*. |
| **ACT-08** | **Người lao động / Ứng viên** | Ngoài (cổng ứng tuyển / không đăng nhập sau tuyển) | Xem tin và nộp hồ sơ trên Website (`UC-05`); phản hồi mốc Dx, gửi yêu cầu hỗ trợ hoặc yêu cầu dữ liệu cá nhân *(qua kênh liên hệ; nhân viên nhập hộ — xem `A07-2`)*. |
| **ACT-09** | **GMD & Biên tập** | Nội bộ | Soạn thảo, quản lý tài sản nội dung, trình duyệt và xuất bản/thu hồi tin tuyển và trang nội dung Việt–Anh. |
| **ACT-10** | **Tài chính** | Nội bộ | Kiểm tra chứng từ, hóa đơn, lệnh chi, công nợ, ghi nhận/phân bổ chi phí, lập và trình khóa kỳ thương mại/KPI. |
| **ACT-11** | **Pháp chế** | Nội bộ | Rà soát nội dung công bố (khi có điều khoản pháp lý), phê duyệt chính sách bảo vệ dữ liệu cá nhân (`I18`) và xác nhận thời hạn xử lý dữ liệu. |
| **ACT-12** | **Trưởng dự án** | Nội bộ | Phê duyệt tối cao theo `D10` (JD/tin công khai, rubric, Job Fit, chất lượng, gộp/tách người, chuyển JD, sửa D1, chuyển việc, tranh chấp, khóa kỳ, xuất dữ liệu, cấp quyền). |
| **ACT-13** | **Kiểm tra độc lập** | Nội bộ (`Read-only`) | Tài khoản chỉ đọc theo phạm vi được cấp (Chủ tịch Tập đoàn / kiểm toán nội bộ) để truy vết ngược từ bản chốt về quyết định duyệt, dữ liệu nguồn và bằng chứng (`D10`, `Q12`). |
| **ACT-14** | **Quản trị IT (IT Admin)** | Nội bộ (Kỹ thuật) | Quản trị hạ tầng, tài khoản dịch vụ, thực thi cấp/thu hồi quyền sau khi được duyệt, đồng bộ Workspace, sao lưu/khôi phục và phát hành (tách biệt với duyệt nghiệp vụ). |
| **ACT-15** | **Scheduler (kích hoạt theo thời gian)** | Tác nhân kích hoạt | Tác nhân kích hoạt theo lịch cho các tác vụ định kỳ: sinh mốc Dx, nhắc việc đến hạn, quét hết hạn bằng chứng/tài sản, đồng bộ Workspace, phân bổ chi phí và xử lý lô. |
| **ACT-16** | **Hệ thống ngoài** | Tác nhân phụ | Website công khai, Google Workspace NEVANTA, hệ thống/API khách hàng hoặc đối tác gửi dữ liệu lô/sự kiện. |
| **ACT-17** | **SPD (Dữ liệu & Chỉ tiêu)** | Nội bộ | Cung cấp dữ liệu nền (`baseline`) và chỉ tiêu KPI theo kỳ (`TM-04`, `UC-36`, `UC-22`, `A05`). |

---

## 2. Ma trận Phê duyệt (RACI), Ủy quyền & Maker-Checker

> **Nguyên tắc Maker-Checker & Phân quyền (`D10`, ĐÃ CHỐT `A08-3` & `A01-4` ngày 11/12/2026):**
> 1. Tại mọi bước có đối soát hoặc phê duyệt, **người tạo/nhập liệu (`entered_by` / `requested_by` / `recorded_by`) và người phê duyệt (`approval_steps.approver_id`) bắt buộc phải là hai tài khoản khác nhau** (cưỡng chế ở tầng CSDL).
> 2. **Căn cứ ban hành (`A08-3` · Phương án B):** Lấy trực tiếp **bảng phân quyền phê duyệt (RACI)** dưới đây trong hồ sơ dự án làm căn cứ áp dụng chính thức, không cần ban hành văn bản ủy quyền riêng.
> 3. **Cơ chế thay thế khi vắng mặt (`A01-4` · Phương án B):** Khi `ACT-03` (anh Hữu) vắng mặt, hệ thống **đẩy thẳng yêu cầu phê duyệt lên Trưởng dự án (`ACT-12`) duyệt thay**, không cần lập tài khoản dự phòng riêng.

| Nghiệp vụ cần phê duyệt | Người lập (`R`) | Kiểm tra / Thẩm định | Người duyệt cuối (`A`) | Quy tắc ủy quyền / Ngoại lệ & Mục chờ chốt |
| --- | --- | --- | --- | --- |
| **Xác nhận JD (`UC-02`)** | Kinh doanh (`ACT-01`) | — | Đầu mối nghiệp vụ — Anh Hữu (`ACT-03`) | **ĐÃ CHỐT (`A01-3` · Phương án B, 09/12/2026):** Anh Hữu (`ACT-03`) xác nhận/duyệt JD trực tiếp không cần qua Trưởng dự án (`ACT-12`), khớp `CRM-02`. |
| **Xuất bản / Thu hồi tin Web (`UC-04`)** | GMD & Biên tập (`ACT-09`) | Pháp chế (`ACT-11`, nếu có điều khoản) | Trưởng dự án (`ACT-12`) | — |
| **Gộp / Tách hồ sơ (`UC-06`) & Chuyển JD (`UC-08`)** | Tuyển dụng (`ACT-04`) | Điều phối Hub (`ACT-02`) | Trưởng dự án (`ACT-12`) *(hoặc ủy quyền `ACT-03`)* | Chuyển JD hàng loạt hoặc gộp/tách ảnh hưởng mốc Dx/phí bắt buộc `ACT-12`. Cần văn bản ủy quyền (`A08-3`). |
| **Xác nhận D1 lần đầu (`UC-09`)** | Onsite (`ACT-05`, nhập hộ xác nhận khách) | Điều phối Hub (`ACT-02`, Maker-checker nội bộ) | Điều phối Hub (`ACT-02` theo ủy quyền) / Trưởng dự án (`ACT-12`) | **Bắt buộc 2 người nội bộ** (`Onsite` nhập ≠ `Điều phối Hub` duyệt; có thể duyệt theo lô kèm kiểm tra mẫu). Sửa D1 hoặc thiếu chứng cứ tối thiểu bắt buộc `ACT-12`. SLA chờ chốt tại `A01-5`. |
| **Tranh chấp nguồn (`UC-11`)** | Quản trị nguồn VMS (`ACT-06`) | Đầu mối nghiệp vụ — Anh Hữu (`ACT-03`) | Trưởng dự án (`ACT-12`) | **ĐÃ CHỐT (`A04-4`, 09/12/2026):** Anh Hữu (`ACT-03`) thẩm định tranh chấp nguồn; hạn xử lý **`5–7` ngày**; chi phí liên quan do Anh Hữu (`ACT-03`) tự duyệt và có phiếu báo cáo. |
| **Danh mục nền (`UC-27`) & Chỉ tiêu KPI (`UC-36`)** | IT Admin (`ACT-14`) / SPD (`ACT-17`) | Đầu mối nghiệp vụ (`ACT-03`) | Trưởng dự án (`ACT-12`) | Chỉ tiêu KPI bắt buộc `ACT-12` duyệt trước khi đưa vào báo cáo chính thức (`A05-6`). |
| **Rubric / Giá trị CV (`UC-14`), Job Fit (`UC-35`), Chất lượng (`UC-28`)** | Đầu mối nghiệp vụ (`ACT-03`) | Kinh doanh (`ACT-01`) / Tuyển dụng (`ACT-04`) | Trưởng dự án (`ACT-12`) | Duyệt theo phiên bản quy tắc; chạy thử giả lập trước khi kích hoạt (`A06-1`, `A06-2`). |
| **Chuyển việc nội bộ (`UC-16`)** | Onsite (`ACT-05`) | Điều phối Hub (`ACT-02`) | Trưởng dự án (`ACT-12`) | Chuyển sang khách/nhà máy khác trong hệ thống tạo `placement` mới và giữ D1 gốc. **ĐÃ CHỐT (`A05-3` · Phương án A, 09/12/2026):** Giữ `K03A = Đạt` khi chuyển sang `site_id` khác trong cùng `customer_id`. |
| **Chốt kết luận K03A/K03B (`UC-17`)** | Điều phối Hub (`ACT-02`) / Kinh doanh (`ACT-01`) | Đầu mối nghiệp vụ (`ACT-03`) | Tự động theo ngoại lệ / Trưởng dự án (`ACT-12`) | **ĐÃ CHỐT (`A05-4` · Phương án A, 09/12/2026):** Duyệt theo ngoại lệ — hai phía khớp hoàn toàn thì hệ thống tự xác nhận kèm hậu kiểm mẫu; sai lệch/thiếu chứng cứ/K03B tự tìm đẩy lên `ACT-03`/`ACT-12`. |
| **Phụ lục phí & Đề nghị phí (`UC-19`, `UC-20`)** | Kinh doanh (`ACT-01`) | Tài chính (`ACT-10`) | Trưởng dự án (`ACT-12`) *(chi phí: Anh Hữu `ACT-03` tự duyệt + phiếu báo cáo)* | **ĐÃ CHỐT (`A04-4`, 09/12/2026):** Chi phí do Anh Hữu (`ACT-03`) tự duyệt kèm phiếu báo cáo; phụ lục hợp đồng khách (`UC-19`) do `ACT-12` duyệt. |
| **Đề nghị mua dịch vụ hỗ trợ (`UC-30`)** | Onsite (`ACT-05`) / Đầu mối VH (`ACT-03`) | Tài chính (`ACT-10`) | Đầu mối VH (`ACT-03` tự duyệt + phiếu báo cáo) / Trưởng dự án (`ACT-12` nếu vượt hạn mức) | **ĐÃ CHỐT (`A08-1` · Phương án A, 11/12/2026):** Anh Hữu (`ACT-03`) tự duyệt kèm phiếu báo cáo (đồng bộ `A04-4`); khoản vượt hạn mức trình Trưởng dự án (`ACT-12`). |
| **Khóa kỳ KPI & Thương mại (`UC-22`)** | Tài chính (`ACT-10`) / SPD (`ACT-17`) / `ACT-03` | Kinh doanh (`ACT-01`) + Tài chính (`ACT-10`) | Trưởng dự án (`ACT-12`) | **ĐÃ CHỐT (`A04-5` · Phương án A, 09/12/2026):** Khóa riêng 2 luồng `QUARTERLY_KPI` (theo Quý) và `CUSTOMER_BILLING` / `COMMERCIAL` (theo kỳ thanh toán từng khách); điều chỉnh sau khóa bắt buộc `ACT-12`. |
| **Cấp/đổi/thu hồi quyền (`UC-38`), Ngoại lệ (`UC-23`) & Xuất dữ liệu (`UC-37`)** | Quản lý bộ phận / Người yêu cầu | IT Admin (`ACT-14`, kỹ thuật) | Trưởng dự án (`ACT-12`) | Quyền kiêm nhiệm (`SEC-02`), ngoại lệ có hạn (`SEC-07`) và xuất dữ liệu nhạy cảm/PII bắt buộc `ACT-12` duyệt (`A02-3`). |

---

## 3. Bảng Vòng đời Trạng thái & Quy tắc biên

### 3.1. Bảng ánh xạ từ vựng trạng thái

| Mã hệ thống | Nhãn tiếng Việt (Giao diện) | Nhóm hiển thị trên Báo cáo |
| --- | --- | --- |
| `NOT_MATURE` | Chưa đủ tuổi mốc | Báo riêng (ngoài mẫu số) |
| `PENDING_VERIFICATION` / `PENDING_DATA` | Chờ xác minh / Chờ dữ liệu | Chưa xác minh (thuộc mẫu số đủ tuổi) |
| `DISCREPANCY` | Hai phía bất đồng / Sai lệch | Chưa xác minh (thuộc mẫu số đủ tuổi) |
| `ACHIEVED` | Xác nhận đạt | Đạt (tử số & mẫu số) |
| `NOT_ACHIEVED` | Xác nhận không đạt | Không đạt (chỉ mẫu số) |
| `NOT_APPLICABLE` | Không áp dụng (mẫu số = 0) | Không áp dụng |

### 3.2. Chuyển trạng thái Ứng tuyển (`applications.application_status`)

| Từ trạng thái | Sự kiện kích hoạt | Điều kiện bắt buộc | Sang trạng thái |
| --- | --- | --- | --- |
| *(Mới tạo)* | Tiếp nhận lượt nộp (`UC-06`) | Người lao động chưa xác minh danh tính | `PENDING_VERIFICATION` |
| `PENDING_VERIFICATION` | Xác minh người thành công (`UC-06`) | Đã liên kết `person_id` hợp lệ | `RECEIVED` |
| `RECEIVED` | Thực hiện sàng lọc (`UC-07`) | Ghi kết quả sàng lọc + `jd_version_id` | `SCREENING` (hoặc `REJECTED`) |
| `SCREENING` | Đạt sàng lọc & đặt lịch (`UC-07`) | Có `interview_appointments` | `INTERVIEWING` |
| `INTERVIEWING` | Ứng viên vắng mặt | Quá giờ hẹn không có mặt | `NO_SHOW` (có thể hẹn lại → `INTERVIEWING`) |
| `INTERVIEWING` | Đạt phỏng vấn & gửi Offer | Có `offers` phát hành | `OFFERED` |
| `OFFERED` | Ứng viên đồng ý / từ chối / quá hạn | Ghi `offer_responses` hoặc quá `expires_at` | `OFFER_ACCEPTED` / `WITHDRAWN` / `OFFER_EXPIRED` |
| `OFFER_ACCEPTED` | Xác nhận D1 thực tế (`UC-09`) | Có `d1_proposals` được duyệt + bằng chứng khách | `D1_CONFIRMED` |
| *(Trạng thái đang mở bất kỳ)* | Gộp hồ sơ trùng (`UC-06`) | `approvals` gộp người được duyệt | `MERGED` *(không bao giờ chuyển sang D1)* |

> **Ràng buộc chặn:** Các trạng thái kết thúc (`REJECTED`, `WITHDRAWN`, `OFFER_EXPIRED`, `NO_SHOW` chưa hẹn lại, `MERGED`) **tuyệt đối không thể chuyển thẳng sang `D1_CONFIRMED`**.

### 3.3. Vòng đời các đối tượng nghiệp vụ khác

| Đối tượng | Luồng trạng thái chuẩn | Quy tắc biên bắt buộc |
| --- | --- | --- |
| **Phiên bản JD** (`jd_versions.lifecycle_status`) | `DRAFT` → `PENDING_CONFIRMATION` → `CONFIRMED` → `SUPERSEDED` / `EXPIRED` | Chỉ luồng duyệt (`approvals`) được phép cập nhật trạng thái; bản cũ chỉ sang `SUPERSEDED` khi bản mới đã `CONFIRMED` (`ERD-07`). |
| **Đơn tuyển** (`requisitions.status`) | `OPEN` ↔ `PAUSED` → `CLOSED` | Khi `PAUSED`/`CLOSED`: tự động thu hồi tin công khai (`UC-04`), đóng phân đơn VMS (`UC-10`) và đẩy lượt giới thiệu đến sau vào hàng chờ xử lý ngoại lệ (`UC-26`). |
| **Tin công khai** (`web_publications.publication_status`) | `DRAFT` → `IN_REVIEW` → `APPROVED` → `PUBLISHED` → `SUPERSEDED` / `REVOKED` / `EXPIRED` *(hoặc `PUBLISH_FAILED`)* | Khi `PUBLISH_FAILED`: giữ nguyên bản `PUBLISHED` gần nhất còn hợp lệ. |
| **Đề nghị D1** (`d1_proposals.proposal_status`) | `DRAFT` → `CUSTOMER_CONFIRMED` → `PENDING_CHECK` → `APPROVED` / `REJECTED` | Lần đầu hợp lệ qua `Maker-checker` (Onsite + Điều phối Hub); sửa D1/ngoại lệ qua `ACT-12`. |
| **Đề nghị Offer** (`offers.offer_status`) | `DRAFT` → `ISSUED` → `ACCEPTED` / `REJECTED` / `EXPIRED` / `WITHDRAWN` | Quá `expires_at` tự động chuyển `EXPIRED`. |
| **Tranh chấp nguồn** (`source_disputes.dispute_status`) | `OPENED` → `PENDING_EVIDENCE` → `DECIDED` ↔ `REOPENED` | Khi `OPENED`/`PENDING_EVIDENCE`, mọi `charges` liên quan phải chuyển `ON_HOLD`. |
| **Mốc Dx** (`checkpoints.checkpoint_status`) | `SCHEDULED` → `DUE` → `OBSERVED` → `CONCLUDED` *(hoặc `OVERDUE`, `NOT_APPLICABLE`)* | Nhóm chưa đủ tuổi tại ngày cắt `as_of` báo `NOT_MATURE`; mẫu số 0 báo `NOT_APPLICABLE`. |
| **Vụ việc hỗ trợ** (`support_cases.case_status`) | `NEW` → `ASSIGNED` → `IN_PROGRESS` → `PENDING_FEEDBACK` → `CLOSED` ↔ `REOPENED` | Đóng có xác nhận; mở lại bắt buộc lý do. |
| **Đề nghị phí** (`charges.charge_status`) | `DRAFT` → `ON_HOLD` / `DOCUMENT_REVIEW` → `APPROVED` → (`INVOICED` [thu] / `PAYMENT_ORDERED` [trả]) → `SETTLED` / `CANCELLED` | `INVOICED` chỉ áp dụng cho `RECEIVABLE_CUSTOMER`; `PAYABLE_PARTNER` dùng `PAYMENT_ORDERED` (`ERD-06`). `ON_HOLD` khi có tranh chấp nguồn. |
| **Bản chốt kỳ** (`period_snapshots.snapshot_status`) | `DRAFT` → `LOCKED` *(bất biến)* | Không sửa trạng thái bản `LOCKED`; bản điều chỉnh tạo bản ghi mới trỏ `parent_snapshot_id` về bản gốc. Xem `snapshot_type` tại Mục 3.4 (`A04-5`). |
| **Phê duyệt** (`approvals.approval_status`) | `PENDING` → `APPROVED` / `REJECTED` / `CANCELLED` | Bắt buộc `approval_steps.approver_id <> requested_by` và `<> entered_by` / `recorded_by`. |
| **Phiên bản quy tắc** (`rule_versions`, `job_rubrics`, `job_fit_rule_sets`, `partner_terms`, `fee_rules`, `quality_rule_sets`, `cost_allocation_rules`) | `DRAFT` → `SANDBOX_TESTED` → `PENDING_APPROVAL` → `ACTIVE` → `SUPERSEDED` / `EXPIRED` | Không chồng khoảng hiệu lực `[effective_from, effective_to)` (Exclusion Constraint). |
| **Yêu cầu dữ liệu & Hàng chờ** (`data_requests`, `exception_queue`) | `OPEN` → `IN_PROGRESS` → `RESOLVED` / `REJECTED` *(hoặc `OVERDUE`)* | Tự động cảnh báo trước và khi quá `due_at` (`UC-31`). |

### 3.4. Quy tắc biên cho K03A/K03B, Nhóm D1 và Khóa kỳ

- **Định nghĩa tạm nhóm D1 (`[ĐÃ CHỐT (11/12/2026) — A05-1]`):** Để chạy kiểm thử `U05` và `U06` trước khi chốt chính thức `A05-1`, một nhóm D1 (`cohorts`) được gom tạm theo `(hub_id, requisition_id, tháng/đợt D1)` với ngày D1 gốc của từng thành viên (`origin_d1_date`). Cần chốt quy tắc gom nhóm chính thức (theo tháng D1, đợt D1 hay chiến dịch) trước khi khóa báo cáo thật.
- **Ngày cắt `as_of` & Cửa sổ thu phản hồi (`[ĐÃ CHỐT (11/12/2026) — A05-5]`):** Tại ngày chốt `as_of`, mốc có `due_date > as_of` thuộc nhóm `Chưa đủ tuổi` (`NOT_MATURE`); mốc có `due_date <= as_of` thuộc mẫu số đủ tuổi (nếu hết cửa sổ thu phản hồi mà chưa đủ bằng chứng thì giữ trạng thái `Chờ xác minh` trong mẫu số).
- **Kỳ báo cáo quý (`D05`) vs Kỳ thanh toán khách (`TM-01`) (`[ĐÃ CHỐT (09/12/2026) — A04-5 / ERD-08]`):** `period_snapshots.snapshot_type` tách riêng luồng chốt KPI và Thương mại:
  - Luồng KPI: `QUARTERLY_KPI` (dùng `period_code` theo quý cho báo cáo chính thức `D05`).
  - Luồng Thương mại: đề xuất chuẩn hóa là `COMMERCIAL` (hoặc tách thêm `CUSTOMER_BILLING` nếu nghiệp vụ cần phân biệt kỳ hóa đơn riêng từng khách hàng với kỳ báo cáo thương mại quý).

---

## 4. Sơ đồ Use Case Tổng quan (Mermaid)

> **Đồng bộ kỹ thuật (`GAP-11`):** Sơ đồ dưới đây đã khắc phục toàn bộ **7 Use Case lệch tác nhân** giữa sơ đồ gốc và đặc tả chi tiết Mục 6 / RACI Mục 2: `UC-02` (bổ sung `ACT-12`), `UC-06` (bổ sung `ACT-02`), `UC-22` (bổ sung `ACT-01`), `UC-26` (bổ sung `ACT-02`, `ACT-04`), `UC-31` (bổ sung `ACT-14`), `UC-34` (bổ sung `ACT-11`, `ACT-16`, `ACT-17`) và `UC-35` (bổ sung `ACT-01`, `ACT-04`).

```mermaid
flowchart LR
    subgraph Actors["Danh mục Tác nhân (ACT-01..17)"]
        A_BD["ACT-01 Kinh doanh"]
        A_HUB["ACT-02 Điều phối Hub"]
        A_OPS["ACT-03 Đầu mối VH"]
        A_REC["ACT-04 Tuyển dụng"]
        A_ONS["ACT-05 Onsite"]
        A_VMS["ACT-06 Quản trị VMS"]
        A_CUST["ACT-07 Khách hàng"]
        A_WKR["ACT-08 NLĐ / Ứng viên"]
        A_GMD["ACT-09 GMD / Biên tập"]
        A_FIN["ACT-10 Tài chính"]
        A_LEG["ACT-11 Pháp chế"]
        A_PM["ACT-12 Trưởng dự án"]
        A_AUD["ACT-13 Kiểm tra ĐL"]
        A_IT["ACT-14 IT Admin"]
        A_SCH["ACT-15 Scheduler"]
        A_EXT["ACT-16 Hệ thống ngoài"]
        A_SPD["ACT-17 SPD"]
    end

    subgraph G1["1. CRM & Danh mục"]
        UC01(["UC-01 Khách & Chiến dịch"])
        UC02(["UC-02 JD & Đóng/Tạm dừng"])
        UC03(["UC-03 Tách bản công bố"])
        UC27(["UC-27 Danh mục nền IT"])
        UC36(["UC-36 Chỉ tiêu KPI SPD"])
    end

    subgraph G2["2. Website VN-EN"]
        UC04(["UC-04 Duyệt & Xuất bản Web"])
        UC05(["UC-05 Ứng tuyển trực tuyến"])
    end

    subgraph G3["3. ATS & Onsite"]
        UC06(["UC-06 Tiếp nhận, Gộp & Tách"])
        UC07(["UC-07 Sàng lọc, PV & Offer"])
        UC08(["UC-08 Chuyển đổi JD"])
        UC09(["UC-09 Đề nghị & Chốt D1"])
    end

    subgraph G4["4. VMS Nguồn tuyển"]
        UC10(["UC-10 Đối tác & Phân đơn"])
        UC11(["UC-11 Tranh chấp N bên"])
        UC12(["UC-12 Chuyển quyền phí nguồn"])
    end

    subgraph G5["5. Hộ chiếu, Job Fit & CL"]
        UC13(["UC-13 Hộ chiếu Lao động"])
        UC14(["UC-14 Rubric & Giá trị CV"])
        UC35(["UC-35 Quy tắc Job Fit"])
        UC15(["UC-15 Chấm & Xét lại Job Fit"])
        UC28(["UC-28 Chất lượng tuyển dụng"])
    end

    subgraph G6["6. Việc làm & Hỗ trợ"]
        UC16(["UC-16 Lịch Dx & Chuyển việc"])
        UC17(["UC-17 Quan sát & Chốt K03A/B"])
        UC18(["UC-18 Vụ việc hỗ trợ/KN"])
        UC30(["UC-30 Duyệt chi dịch vụ riêng"])
    end

    subgraph G7["7. Thương mại & Kiểm tra"]
        UC19(["UC-19 Phụ lục & Quy tắc phí"])
        UC20(["UC-20 Đề nghị & Hoàn phí"])
        UC21(["UC-21 Ghi & Phân bổ chi phí"])
        UC22(["UC-22 Khóa kỳ KPI & TM"])
        UC29(["UC-29 Kiểm tra độc lập"])
    end

    subgraph G8["8. Bảo mật, Tích hợp & VH"]
        UC38(["UC-38 Vòng đời phân quyền"])
        UC23(["UC-23 Kiểm soát & Ngoại lệ SEC"])
        UC37(["UC-37 Xuất dữ liệu có duyệt"])
        UC24(["UC-24 Dữ liệu cá nhân I18"])
        UC25(["UC-25 Đồng bộ Workspace"])
        UC26(["UC-26 Batch, Event & Hàng chờ"])
        UC31(["UC-31 Thông báo & Nhắc hạn"])
        UC32(["UC-32 Chuyển dữ liệu thật"])
        UC33(["UC-33 Vận hành, DR & Phát hành"])
    end

    subgraph G9["9. Xuyên suốt U16"]
        UC34(["UC-34 Kịch bản E2E U16a/U16b"])
    end

    A_BD --> UC01 & UC02 & UC03 & UC10 & UC11 & UC17 & UC19 & UC20 & UC21 & UC22 & UC34 & UC35 & UC37
    A_HUB --> UC01 & UC06 & UC08 & UC09 & UC10 & UC16 & UC17 & UC26 & UC34
    A_OPS --> UC02 & UC06 & UC08 & UC11 & UC14 & UC15 & UC17 & UC18 & UC22 & UC27 & UC28 & UC30 & UC32 & UC33 & UC34 & UC35 & UC36
    A_REC --> UC06 & UC07 & UC08 & UC13 & UC15 & UC18 & UC26 & UC28 & UC34 & UC35
    A_ONS --> UC07 & UC09 & UC16 & UC18 & UC30 & UC34
    A_VMS --> UC10 & UC11 & UC12 & UC13 & UC34
    A_CUST --> UC02 & UC09 & UC17 & UC34
    A_WKR --> UC05 & UC17 & UC18 & UC24 & UC34
    A_GMD --> UC03 & UC04 & UC33 & UC34
    A_FIN --> UC19 & UC20 & UC21 & UC22 & UC30 & UC34 & UC37
    A_LEG --> UC04 & UC24 & UC32 & UC34
    A_PM --> UC02 & UC04 & UC06 & UC08 & UC09 & UC11 & UC14 & UC16 & UC17 & UC19 & UC20 & UC22 & UC23 & UC27 & UC28 & UC30 & UC32 & UC33 & UC34 & UC35 & UC36 & UC37 & UC38
    A_AUD --> UC29 & UC34
    A_IT --> UC23 & UC24 & UC25 & UC26 & UC27 & UC31 & UC32 & UC33 & UC38
    A_SCH --> UC16 & UC20 & UC21 & UC25 & UC26 & UC31
    A_EXT --> UC05 & UC25 & UC26 & UC34
    A_SPD --> UC22 & UC34 & UC36

    UC02 -.->|"khi đổi JD"| UC08
    UC02 -.->|"đóng/tạm dừng"| UC04
    UC02 -.->|"đóng/tạm dừng"| UC10
    UC06 -.->|"gộp gây trùng nguồn"| UC11
    UC08 -.->|"chạy lại tham khảo"| UC15
    UC09 -->|"kích hoạt"| UC16
    UC12 -.->|"include"| UC20
    UC16 -.->|"nghỉ trong bảo hành"| UC20
    UC17 -.->|"đạt K03A / sửa sau hóa đơn"| UC20
    UC18 -.->|"cần mua dịch vụ"| UC30
    UC30 -.->|"ghi nhận chi phí"| UC21
    UC22 -.->|"truy vết ngược"| UC29
    UC25 -.->|"mất quyền tệp"| UC31
```

---

## 5. Ma trận Phủ ngược (Yêu cầu đặc tả & UAT → Use Case)

> **Đồng bộ kỹ thuật (`GAP-12`):** Bổ sung dòng phủ riêng cho `UC-34` (chuỗi xuyên hệ thống `E2E U16a/U16b` tại [05-kich-ban-e2e-u16.md](./05-kich-ban-e2e-u16.md)) và đồng bộ `DL-03` (`UC-26`) tham gia đầy đủ nhóm kiểm thử `U12, U13, U15` để khớp `U12 (SEC-04–06, DL-01–04)`.

| Mã yêu cầu / UAT | Use Case phủ | Tài liệu Use Case chi tiết |
| --- | --- | --- |
| **CRM-01** | `UC-01` | [01-nhom-crm-web.md](./01-nhom-crm-web.md) |
| **CRM-02** | `UC-02` | [01-nhom-crm-web.md](./01-nhom-crm-web.md) |
| **CRM-03** | `UC-03` | [01-nhom-crm-web.md](./01-nhom-crm-web.md) |
| **CRM-04** | `UC-02`, `UC-04`, `UC-08`, `UC-10` | [01-nhom-crm-web.md](./01-nhom-crm-web.md) · [02-nhom-ats-vms.md](./02-nhom-ats-vms.md) |
| **WEB-01, WEB-02, WEB-04** | `UC-04` | [01-nhom-crm-web.md](./01-nhom-crm-web.md) |
| **WEB-03** | `UC-05` | [01-nhom-crm-web.md](./01-nhom-crm-web.md) |
| **ATS-01, ATS-02** | `UC-06` | [02-nhom-ats-vms.md](./02-nhom-ats-vms.md) |
| **ATS-03** | `UC-07` | [02-nhom-ats-vms.md](./02-nhom-ats-vms.md) |
| **ATS-04** | `UC-09` | [02-nhom-ats-vms.md](./02-nhom-ats-vms.md) |
| **VMS-01** | `UC-10` | [02-nhom-ats-vms.md](./02-nhom-ats-vms.md) |
| **VMS-02, VMS-03** | `UC-06`, `UC-11` | [02-nhom-ats-vms.md](./02-nhom-ats-vms.md) |
| **VMS-04** | `UC-12`, `UC-20` | [02-nhom-ats-vms.md](./02-nhom-ats-vms.md) · [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **HC-01** | `UC-13`, `UC-27` | [03-nhom-ho-chieu-viec-lam.md](./03-nhom-ho-chieu-viec-lam.md) · [01-nhom-crm-web.md](./01-nhom-crm-web.md) |
| **HC-02** | `UC-14`, `UC-27` | [03-nhom-ho-chieu-viec-lam.md](./03-nhom-ho-chieu-viec-lam.md) · [01-nhom-crm-web.md](./01-nhom-crm-web.md) |
| **HC-03** | `UC-15`, `UC-35` | [03-nhom-ho-chieu-viec-lam.md](./03-nhom-ho-chieu-viec-lam.md) |
| **HC-04** | `UC-15`, `UC-28` | [03-nhom-ho-chieu-viec-lam.md](./03-nhom-ho-chieu-viec-lam.md) |
| **VL-01** | `UC-16` | [03-nhom-ho-chieu-viec-lam.md](./03-nhom-ho-chieu-viec-lam.md) |
| **VL-02, VL-03** | `UC-17` | [03-nhom-ho-chieu-viec-lam.md](./03-nhom-ho-chieu-viec-lam.md) |
| **VL-04** | `UC-18`, `UC-30` | [03-nhom-ho-chieu-viec-lam.md](./03-nhom-ho-chieu-viec-lam.md) |
| **TM-01** | `UC-19` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **TM-02** | `UC-12`, `UC-20` | [02-nhom-ats-vms.md](./02-nhom-ats-vms.md) · [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **TM-03** | `UC-21` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **TM-04, TM-05** | `UC-22`, `UC-29`, `UC-36` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) · [01-nhom-crm-web.md](./01-nhom-crm-web.md) |
| **DL-01** | `UC-06` | [02-nhom-ats-vms.md](./02-nhom-ats-vms.md) |
| **DL-02** | `UC-02`, `UC-07`, `UC-16`, `UC-17`, `UC-22`, `UC-24`, `UC-25` *(tiêu chí chung `U12`)* | Các nhóm `01..04` |
| **DL-03** | `UC-26` *(kiểm thử tại `U12`, `U13`, `U15`)* | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **DL-04** | `UC-32` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **SEC-01, SEC-02** | `UC-37`, `UC-38`, `UC-23` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **SEC-03, SEC-05, SEC-07** | `UC-23` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **SEC-04** | `UC-23`, `UC-33` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **SEC-06** | `UC-05`, `UC-24` | [01-nhom-crm-web.md](./01-nhom-crm-web.md) · [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **INT-01** | `UC-05` | [01-nhom-crm-web.md](./01-nhom-crm-web.md) |
| **INT-02** | `UC-25` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **INT-03, INT-05** | `UC-26` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **INT-04** | `UC-22` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **OPS-01, OPS-02, OPS-03, OPS-05, OPS-06** | `UC-33` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **OPS-04** | `UC-31`, `UC-33` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **D10, Q12** | `UC-29` | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./04-nhom-thuong-mai-bao-mat-tich-hop.md) |
| **Xuyên suốt E2E (`CRM → WEB/VMS → ATS/HC → VL → TM → SEC/DL`)** | **`UC-34`** *(chuỗi `U16a` & `U16b`)* | [05-kich-ban-e2e-u16.md](./05-kich-ban-e2e-u16.md) |
| **U01–U08** | `U01` (`UC-01, 02, 03, 08`), `U02` (`UC-06, 07, 09`), `U03` (`UC-10, 11, 12`), `U04` (`UC-13, 14, 15, 27, 28, 35`), `U05` (`UC-09, 16`), `U06` (`UC-17`), `U07` (`UC-18, 30`), `U08` (`UC-12, 19, 20, 21`) | Nhóm `01..04` & [Bộ test case nghiệm thu](../traceability/bo-test-case-nghiem-thu.md) |
| **U09–U16** | `U09` (`UC-21, 22, 27, 30, 36`), `U10` (`UC-03, 04, 05`), `U11` (`UC-18, 23, 29, 37, 38`), `U12` (`UC-06, 23, 24, 26, 32`), `U13` (`UC-05, 25, 26`), `U14` (`UC-31, 33`), `U15` (`UC-26, 33`), `U16` (`UC-22, 29, 34`) | Nhóm `01..05` & [Bộ test case nghiệm thu](../traceability/bo-test-case-nghiem-thu.md) |
