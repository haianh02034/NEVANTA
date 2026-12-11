# SRS 05 · Hộ chiếu Lao động, Giá trị Công việc, Job Fit & Chất lượng (`HC-01..04`)

**Nguồn hợp nhất:** `NEVANTA_DAC_TA_HE_THONG_L3.md` (Mục 07) · `NEVANTA_USE_CASES_L3.md` (`UC-13`, `UC-14`, `UC-15`, `UC-27`, `UC-28`, `UC-35`) · `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (Mục 2.1, 3.5)  
**Tài liệu liên quan:** [Use Case Nhóm Hộ chiếu & Việc làm](../use-cases/03-nhom-ho-chieu-viec-lam.md) · [SAD Luồng Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Nhóm D (Hộ chiếu & Job Fit)](../erd/04-erd-ho-chieu-job-fit.md) · [Ma trận Truy vết](../traceability/ma-tran-truy-vet.md) · [Danh mục Mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phạm vi & Nguyên tắc Kiến trúc Dữ liệu

- **Tách bạch 3 nhóm dữ liệu độc lập (`HC-04`, `D07`, `Q06`, `Q10`):**
  1. **Giá trị công việc (`job_value_scores` / `job_rubrics`):** Chấm theo nhóm nghề gồm 4 yếu tố, tổng tối đa `100` điểm (`UC-14`).
  2. **So khớp Job Fit (`job_fit_results` / `job_fit_rule_sets`):** Bộ lọc riêng theo từng phiên bản JD, giải thích được từng tiêu chí và cho phép xét lại (`UC-35`, `UC-15`).
  3. **Chất lượng tuyển dụng (`quality_results` / `quality_rule_sets`):** Đánh giá chất lượng hồ sơ/quy trình tuyển độc lập (`UC-28`).
- **Cơ chế Whitelist cách ly dữ liệu nhạy cảm (`HC-04`):** Mọi bằng chứng (`evidences`) mặc định khởi tạo với `allowed_use = UNCLASSIFIED`. View Whitelist đầu vào cho Job Fit **chỉ đọc các bản ghi có `allowed_use = 'JOB_FIT_ELIGIBLE'` và còn hiệu lực (`valid_to IS NULL OR valid_to >= current_date`)**. Toàn bộ dữ liệu khiếu nại, vụ việc hỗ trợ (`SUPPORT_ONLY` / `RESTRICTED`) và hoàn cảnh gia đình bị loại hoàn toàn khỏi tập đầu vào Job Fit.

---

## 2. Đặc tả Yêu cầu Chức năng (`HC-01..04`)

| Mã | Hành vi hệ thống cần có | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **HC-01** | Hộ chiếu Lao động (`worker_passports`, `passport_skills`) liên kết mã người (`person_id`) với kỹ năng (`skills_catalog`), lịch sử việc làm và bằng chứng đối tác (`evidences`, `evidence_links`). Ghi rõ loại, nguồn, người xác nhận (`verified_by`), ngày hiệu lực/hết hạn (`valid_to`) và trạng thái (`Tự khai` / `Chờ` / `Đã xác minh` / `Hết hiệu lực`). Khi bằng chứng hết hạn, hệ thống tự động đánh dấu `Hết hiệu lực` (`UC-31`) và loại khỏi tập bằng chứng hợp lệ trong Job Fit. Hiển thị theo phân quyền và giữ lịch sử thay đổi. | `UC-13`, `UC-27` | `U04` |
| **HC-02** | Lưu mã nghề (`job_catalog`) và phiên bản Rubric công việc (`job_rubrics`), gồm 4 yếu tố: **Kỹ năng**, **Nỗ lực (`effort_score`)**, **Trách nhiệm** *(tự chủ và giải quyết vấn đề thuộc trách nhiệm)* và **Điều kiện làm việc**. Tổng tối đa `100` điểm, trọng số theo nhóm nghề. Mỗi lần chấm (`job_value_scores`) gắn `rubric_id` (phiên bản quy tắc `rule_version_id`), ngày hiệu lực và người duyệt (`approval_id`). Trọng số và áp dụng tham chiếu lương chỉ kích hoạt sau khi được Trưởng dự án (`ACT-12`) phê duyệt. | `UC-14`, `UC-27` | `U04` |
| **HC-03** | Job Fit dùng bộ quy tắc độc lập (`job_fit_rule_sets`) theo phiên bản JD (`jd_versions`). Tách riêng 3 nhóm kết quả chi tiết (`job_fit_result_items`): **điều kiện bắt buộc (`MANDATORY`)**, **tiêu chí ưu tiên (`PREFERRED`)** và **điểm thiếu bằng chứng (`MISSING_EVIDENCE`)**. Hiển thị lý do (`explanation`) giải thích được từng dòng và cho phép người có quyền (`ACT-03`) xét lại (`job_fit_reviews`), ghi lý do và kết luận mới. | `UC-15`, `UC-35` | `U04` |
| **HC-04** | Giữ kết quả so khớp Job Fit, Giá trị công việc và Chất lượng tuyển dụng (`UC-28`) thành **ba nhóm dữ liệu riêng**. Dữ liệu khiếu nại, vụ việc hỗ trợ và hoàn cảnh gia đình bị loại hoàn toàn khỏi tập đầu vào Job Fit thông qua phân loại `evidences.allowed_use` và View Whitelist CSDL. | `UC-15`, `UC-28` | `U04`, `U07` |

---

## 3. Mô hình Chấm, Cập nhật & Đầu vào Mở

1. **Vòng đời quy tắc (`job_rubrics`, `job_fit_rule_sets`, `quality_rule_sets`):**  
   `DRAFT` *(Nháp)* → `SANDBOX_TESTED` *(Chạy thử trên dữ liệu giả lập)* → `PENDING_APPROVAL` *(Trình duyệt)* → `ACTIVE` *(Có hiệu lực)* → `SUPERSEDED` / `EXPIRED` *(Thay thế / Hết hiệu lực)*.
   - Không chồng khoảng hiệu lực `[effective_from, effective_to)` giữa các phiên bản quy tắc cùng phạm vi (`Exclusion Constraint`).
   - Kết quả đã chấm trước đó luôn giữ nguyên tham chiếu `rule_version_id` / `rubric_id` cũ đã dùng khi sửa hoặc nâng phiên bản quy tắc.
2. **Dữ liệu mô phỏng UAT:** Bộ trọng số `25 / 25 / 25 / 25` chỉ dùng làm dữ liệu mô phỏng phục vụ kiểm thử `U04`; không phải bộ trọng số vận hành thật.

> **[ĐÃ CHỐT (11/12/2026) — A06-1 & A06-2]:**
> - `A06-1`: Đầu mối nghiệp vụ (`ACT-03`) trình danh mục nhóm nghề chuẩn, trọng số 4 yếu tố (Kỹ năng, Nỗ lực, Trách nhiệm, Điều kiện làm việc = `100` điểm) và cách quy đổi tham chiếu lương để Trưởng dự án (`ACT-12`) duyệt trước khi bật cấu hình thật (`UC-14`).
> - `A06-2`: Nghiệp vụ xác định bộ tiêu chí bắt buộc/ưu tiên/thiếu bằng chứng cho Job Fit (`UC-35`), bộ tiêu chí Chất lượng tuyển dụng (`UC-28`) và danh mục bằng chứng hợp lệ cho Hộ chiếu (`UC-13`) trước khi kích hoạt thật.

---

## 4. Màn hình & Bằng chứng Bàn giao

- **Màn hình đề xuất:** Hồ sơ Hộ chiếu Lao động (`worker_passports`, `passport_skills`), danh mục kỹ năng và nguồn bằng chứng (`evidences`), màn hình quản trị phiên bản công việc/rubric 4 yếu tố (`job_rubrics`), cấu hình bộ quy tắc Job Fit & Chất lượng, màn hình kiểm tra chi tiết từng tiêu chí Job Fit và xét lại kết quả (`job_fit_reviews`).
- **Bằng chứng nghiệm thu (`U04`):** Thử bằng chứng hết hạn bị loại khỏi đầu vào Job Fit, đổi phiên bản rubric mới vẫn giữ nguyên lịch sử kết quả cũ, bộ lọc giải thích rõ tiêu chí thiếu chứng cứ thay vì đánh rớt mơ hồ, và xác nhận hồ sơ có khiếu nại hỗ trợ (`SUPPORT_ONLY` / `RESTRICTED`) hoàn toàn không lọt vào tập đầu vào Job Fit.

*Nguồn đối chiếu gốc: S1 mục 11–12; S2 `D07` và `I11/I12`; S3 `Q06/Q10`, `W08/W10/W14`.*
