# 01 · Tổng quan, Căn cứ Quyết định, Ranh giới & Thuật ngữ

**Nguồn hợp nhất:** `NEVANTA_DAC_TA_HE_THONG_L3.md` (Đầu đề, Mục 01, Mục 20) · `NEVANTA_DAC_TA_HE_THONG_L3_BAN_GIAO_IT_NECIMATECH_GROUP.docx` · `NEVANTA_USE_CASES_L3.md` (Mục 1 & Mục 2)  
**Tài liệu liên quan:** [README.md](./README.md) · [sad/01-kien-truc-tong-the.md](./sad/01-kien-truc-tong-the.md) · [use-cases/00-tong-quan-actors-raci-lifecycle.md](./use-cases/00-tong-quan-actors-raci-lifecycle.md) · [quan-tri/danh-muc-muc-cho-chot.md](./quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Mục đích, Kết quả Hệ thống & Cách dùng Hồ sơ

| Thông tin | Nội dung |
| --- | --- |
| **Phiên bản gốc** | Đặc tả `0.1` · Bản trình thẩm định · `06/12/2026` (Chuẩn hóa sang bộ mô-đun `docs_v1.0`) |
| **Căn cứ chính** | Kế hoạch dự án NEVANTA Giai đoạn 01 năm 2027, mục 3 và 9–16. Hồ sơ quyết định có ý kiến ngày `13/11/2026`. |
| **Hệ thống** | Webapp L3 phục vụ tuyển dụng theo kết quả, điều phối onsite và theo dõi việc làm tại **Đông Hải Phòng**, **Tây Hải Phòng** và **Quảng Yên**. |
| **Đơn vị tiếp nhận** | Bộ phận IT NECIMATECH GROUP. Phối hợp Trưởng dự án, Vận hành, Kinh doanh, Tài chính, Pháp chế, GMD, SPD và POD theo phần việc. |

### Kết quả hệ thống cần tạo ra
Một luồng nghiệp vụ có thể truy vết từ JD khách hàng, tin tuyển đã duyệt và ứng tuyển đến ngày thực tế đi làm (`D1`), kết quả `K03A`/`K03B` và bản chốt theo kỳ. Mỗi kết quả phải truy ngược được về phiên bản quy tắc (`rule_versions`), bằng chứng (`evidences`/`workspace_documents`) và người xác nhận (`approvals`/`approval_steps`).

### Cách dùng hồ sơ
- Các quyết định nguồn được ghi ở Mục 2 dưới đây (`01 Căn cứ quyết định và ranh giới`).
- Mã `CRM`, `ATS`, `VMS`, `HC`, `VL`, `TM`, `WEB`, `DL`, `SEC`, `INT`, `OPS` (`51` mã yêu cầu) và `U01–U16` là mã yêu cầu, kiểm thử của đặc tả này.
- Các mô hình trạng thái, giao diện và tiêu chí kỹ thuật được đưa ra để IT và nghiệp vụ thẩm định; chi tiết Use Case xem tại [use-cases/00-tong-quan-actors-raci-lifecycle.md](./use-cases/00-tong-quan-actors-raci-lifecycle.md), kiến trúc xem tại [sad/01-kien-truc-tong-the.md](./sad/01-kien-truc-tong-the.md), mô hình dữ liệu xem tại [erd/00-erd-tong-quan.md](./erd/00-erd-tong-quan.md).
- Các thông số chưa có căn cứ được gom tại [quan-tri/danh-muc-muc-cho-chot.md](./quan-tri/danh-muc-muc-cho-chot.md) (`A01–A08` và `TECH-01..02`) để chốt trước mốc tương ứng.

---

## 2. 01 · Căn cứ Quyết định và Ranh giới

| Căn cứ | Ràng buộc áp dụng vào L3 |
| --- | --- |
| **D06 · I15–I19** | Xây L3 ngay từ đầu, tham chiếu công nghệ NEVANTIS. Quyền theo cấp tài liệu, phòng ban và chức vụ. Google Workspace NEVANTA là nơi lưu đã chỉ định. IT phụ trách công nghệ và dự toán, Pháp chế phụ trách điều khoản dữ liệu cá nhân (`I18`). |
| **D09 · I20–I23** | Website Việt–Anh là mặt trước Webapp L3. GMD/POD bổ sung tài sản, cách thể hiện quan hệ Tập đoàn, chức năng và mức áp dụng chuẩn. |
| **D04 · D05 · I09 · I17 · I24** | Phí start và bonus theo phụ lục từng khách (`I09`, `I24`). Báo cáo chính thức theo quý, đầu mối Nguyễn Công Hữu theo `D05`. Tách hai kết quả việc làm (`K03A`, `K03B`) và đối soát thương mại. |
| **D07 · Q06 · Q10** | Bốn yếu tố giá trị công việc, tổng `100` điểm, trọng số theo nhóm nghề. Lưu bằng chứng đối tác. Job Fit là bộ lọc riêng theo JD. |
| **D08 · Q11 · Q13** | Hỗ trợ theo mô hình điều phối (đầu mối Nguyễn Công Hữu theo `D08`). VMS phục vụ nội bộ Giai đoạn 1. Đo tuyển và giữ việc, lưu bằng chứng năng lực đối tác (`Q13`). |
| **D10 · Q12** | Trưởng dự án (`ACT-12`) xác nhận và phê duyệt. Chủ tịch Tập đoàn (`ACT-13`) thực hiện kiểm tra độc lập theo quyền được cấp. Hồ sơ được trình với các dữ kiện hiện có. |

> **[ĐÃ CHỐT (11/12/2026) — A01-4 & A08-3]:** Theo `Use Case 0.3` Mục 1–2, `ACT-03` (Đầu mối nghiệp vụ — hiện gán ông Nguyễn Công Hữu theo `D05`/`D08`) bắt buộc chỉ định **ít nhất 01 người dự phòng chính thức** trước pilot (`A01-4`), và mọi cơ chế ủy quyền từ Trưởng dự án (`ACT-12`) cho `ACT-03`/`ACT-02`/`ACT-10` chỉ có hiệu lực khi có **Quyết định ủy quyền bằng văn bản** theo `D10` (`A08-3`).

### Biên triển khai Giai đoạn 1

- **Trong phạm vi Giai đoạn 1:** L3 phục vụ RPO tuyển số lượng lớn và onsite, hồ sơ nguồn tuyển (VMS nội bộ), kiến thức nghề có bằng chứng (Hộ chiếu Lao động, Giá trị công việc 4 yếu tố, Job Fit, Chất lượng tuyển dụng), công việc và theo dõi sau tuyển (`D7/D30/D60/D90`, `K03A/K03B`, vụ việc hỗ trợ), đối soát chi phí và kết quả thương mại/khóa kỳ, cùng Website Việt–Anh. Các đợt phát hành đều nằm trên kiến trúc L3.
- **Loại trừ khỏi phạm vi Giai đoạn 1:**
  - **Cho thuê lại lao động** bị loại khỏi dự án.
  - **MRS**, đào tạo trực tiếp từ đầu, dịch vụ song ngữ, outplacement, **VMS thương mại**, **MSP** và **payroll khách hàng** nằm ngoài phạm vi triển khai kỳ này.
  - **Website song ngữ** là phạm vi công bố nội dung và ứng tuyển công khai (`WEB-01..04`, `UC-04`, `UC-05`).

> **[ĐÃ CHỐT (09/12/2026) — A07-2]:** Đối với chức năng đăng nhập/tự cập nhật/theo dõi hồ sơ của ứng viên trên Website (`I22`), **Phương án đề xuất (Phương án A — theo `Use Case 0.3`)** là Giai đoạn 1 Website chỉ gồm công bố tin và biểu mẫu ứng tuyển công khai (`UC-05`), chưa mở cổng đăng nhập cho `ACT-07`/`ACT-08` và mọi thao tác sau tuyển do nhân viên nội bộ nhập hộ theo quy tắc `on_behalf_of`. Nếu chọn **Phương án B** (mở cổng đăng nhập ứng viên ngay Giai đoạn 1), phải bổ sung phạm vi xác thực trước khi khóa thiết kế `WEB`/`ATS`/`SEC`.

*Nguồn đối chiếu mục 01: S1 mục 2, 9–16 và 18; S2 `D04–D10`, `I09`, `I15–I24`; S3 `Q06`, `Q10–Q13` và `W19`.*

---

## 3. 20 · Nguồn Đối chiếu & Thuật ngữ

### 3.1. Bảng nguồn căn cứ (`S1..S5`)

| Nguồn | Vai trò khi lập đặc tả |
| --- | --- |
| **S1 · Kế hoạch dự án NEVANTA Giai đoạn 01 năm 2027** | Bản Word `HOAN_THIEN` đang có trong hồ sơ dự án. Mục 3–5, 7 và 9–18 dùng để thiết kế luồng, bảy nhóm phân hệ, dữ liệu, quyền và nghiệm thu. |
| **S2 · Bộ hồ sơ đầu vào trình quyết định NEVANTA 11/11/2026** | Bản người dùng điền có ý kiến ngày `13/11/2026`. Quyết định cụ thể tại `D04–D10` và `I09`, `I15–I24` được ưu tiên khi thay đổi phương án nêu trước đó. |
| **S3 · Ma trận dữ kiện và công việc cập nhật 11/11/2026** | Dùng mục 6 về dữ liệu/KPI, `W03–W18` và `Q06`, `Q10–Q13`. Các phương án cũ về cấp độ công nghệ được thay bằng `D06`. |
| **S4 · Kiến trúc và mô hình hệ thống hóa DLP đề xuất cho NEVANTIS** | Dùng để kiểm kê định danh, phân quyền theo ngữ cảnh, chính sách, bằng chứng, sự kiện và nhật ký. IT xác minh hiện trạng trước quyết định tái sử dụng. |
| **S5 · Rà soát và đầu vào kế hoạch tổng thể 06/12/2026** | Đối chiếu `I/D/R` với ma trận dự án, nhận diện dữ kiện còn thiếu và ranh giới giữa đề xuất với quyết định. |

### 3.2. Thuật ngữ dùng trong bộ tài liệu

| Thuật ngữ | Giải thích chuẩn |
| --- | --- |
| **L3** | Cấp độ Webapp tùy chỉnh đã chọn cho NEVANTA (xây L3 ngay từ đầu theo `D06`). |
| **RPO** | Dịch vụ tổ chức và vận hành tuyển dụng theo phạm vi thỏa thuận (Recruitment Process Outsourcing). |
| **CRM** | Phân hệ quản lý khách hàng, nhà máy, người liên hệ khách (`customer_contacts`), chiến dịch, đơn tuyển và phiên bản JD. |
| **ATS** | Phân hệ quản lý tiếp nhận hồ sơ, định danh, tiến trình tuyển dụng, phỏng vấn, offer và đề nghị `D1`. |
| **VMS** | Phân hệ quản lý đối tác/nguồn tuyển nội bộ, phân bổ đơn, lượt giới thiệu và tranh chấp nguồn trong Giai đoạn 1. |
| **D1** | Ngày đầu tiên người lao động thực sự làm việc (lưu chuẩn `DATE` theo ngày Việt Nam). |
| **Dx** | Mốc theo dõi ngày thứ `x` tính từ `D1` theo ngày lịch (`Dx = D1 + (x − 1)` ngày lịch; ví dụ `D7`, `D30`, `D60`, `D90`). |
| **JD** | Mô tả công việc (`jd_versions`), phân tách giữa bản gốc nội bộ có xác nhận và bản nháp/bản công khai trên Website. |
| **UAT** | Kiểm thử chấp nhận của người dùng nghiệp vụ (`U01–U16`). |
| **DLP** | Kiểm soát thất thoát dữ liệu (Data Loss Prevention), áp dụng xuyên suốt qua kiểm soát 5 chiều (`SEC-01`) và sổ kiểm soát kênh (`SEC-07`). |
