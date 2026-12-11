# Đặc tả Use Case: Nhóm 5 (Hộ chiếu, Job Fit & Chất lượng) & Nhóm 6 (Việc làm & Hỗ trợ)

**Phạm vi:** `UC-13`, `UC-14`, `UC-35`, `UC-15`, `UC-28`, `UC-16`, `UC-17`, `UC-18`, `UC-30`  
**Tài liệu liên quan:** [Tổng quan Actors & RACI](./00-tong-quan-actors-raci-lifecycle.md) · [SRS Hộ chiếu & Job Fit](../srs/05-ho-chieu-job-fit.md) · [SRS Việc làm & Hỗ trợ](../srs/06-viec-lam-k03-ho-tro.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Hộ chiếu](../erd/04-erd-ho-chieu-job-fit.md) · [ERD Việc làm](../erd/05-erd-viec-lam-ho-tro.md)

---

## Nhóm 5 · Hộ chiếu Lao động, Giá trị công việc, Job Fit & Chất lượng

### UC-13: Quản lý Hộ chiếu Lao động & xác minh bằng chứng kỹ năng
- **Mã liên kết:** `HC-01` · **UAT:** `U04` · **Đầu vào mở:** `A06-2` (danh mục kỹ năng & chuẩn bằng chứng)
- **Tác nhân:** Chính: Tuyển dụng (`ACT-04`), Quản trị nguồn VMS (`ACT-06`)
- **Tiền điều kiện:** Đã có hồ sơ người lao động (`persons`) và danh mục kỹ năng (`skills_catalog`, `UC-27`).
- **Luồng chính:**
  1. Khởi tạo hoặc cập nhật Hộ chiếu Lao động (`worker_passports`) cho người lao động.
  2. Ghi nhận kỹ năng (`passport_skills`) từ tự khai hoặc từ chứng chỉ/bằng chứng do đối tác cung cấp (kèm loại `evidence_type`, nguồn, thời hạn hiệu lực `valid_from` / `valid_to`).
  3. Người có quyền xác minh kiểm tra bằng chứng gốc (`evidences`), chuyển trạng thái kỹ năng sang `Đã xác minh`, ghi người xác nhận (`verified_by`) và ngày hết hạn (`expires_at`).
- **Luồng ngoại lệ:** Bằng chứng hết hạn hiệu lực (`valid_to < now()`) → hệ thống tự động đánh dấu `Hết hiệu lực` (`UC-31`) và loại khỏi tập bằng chứng hợp lệ trong Job Fit.
- **Quy tắc nghiệp vụ:** Hiển thị thông tin Hộ chiếu theo phân quyền; giữ lịch sử thay đổi (`passport_version`).
- **Kết quả mong đợi:** Bằng chứng hết hạn bị loại khỏi tập bằng chứng hợp lệ khi chấm Job Fit.
- **Hậu điều kiện:** Hộ chiếu sẵn sàng làm đầu vào cho Job Fit (`UC-15`).
- **Liên kết thiết kế & dữ liệu:** [SRS Hộ chiếu & Job Fit](../srs/05-ho-chieu-job-fit.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Hộ chiếu](../erd/04-erd-ho-chieu-job-fit.md)

### UC-14: Quản lý Rubric & chấm điểm Giá trị công việc 4 yếu tố
- **Mã liên kết:** `HC-02` · **UAT:** `U04` · **Đầu vào mở:** `A06-1` (trọng số nhóm nghề & cách quy đổi tham chiếu lương)
- **Tác nhân:** Chính: Đầu mối nghiệp vụ (`ACT-03`) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Có danh mục nghề chuẩn (`job_catalog`, `UC-27`).

> **[ĐÃ CHỐT (11/12/2026) — A06-1 (Danh mục nghề, trọng số 4 yếu tố & Rubric thật)]:**
> Bộ trọng số `25/25/25/25` chỉ dùng làm dữ liệu mô phỏng cho ca kiểm thử `U04`. Trước khi kích hoạt cấu hình thật, nghiệp vụ và `ACT-03` phải trình danh mục nhóm nghề chuẩn, trọng số 4 yếu tố (`weight_skill`, `weight_effort`, `weight_responsibility`, `weight_condition` = 100 điểm) và quy tắc quy đổi tham chiếu lương để `ACT-12` phê duyệt.

- **Luồng chính:**
  1. Đầu mối nghiệp vụ lập Rubric nháp (`job_rubrics`) theo nhóm nghề gồm 4 yếu tố: Kỹ năng (`skill`), Nỗ lực (`effort`), Trách nhiệm (`responsibility`, bao gồm tự chủ và giải quyết vấn đề), Điều kiện làm việc (`condition`) — tổng tối đa 100 điểm.
  2. Chạy thử mô phỏng trên dữ liệu giả lập (ví dụ bộ `25/25/25/25`) để kiểm chứng (`SANDBOX_TESTED`).
  3. Trình Trưởng dự án phê duyệt ban hành phiên bản quy tắc hiệu lực (`rule_versions`, `approvals` — không chồng lấn thời gian với rubric cũ).
  4. Chấm điểm giá trị công việc (`job_value_scores`) cho từng nghề theo rubric hiệu lực và trình duyệt.
- **Luồng ngoại lệ:** Sửa rubric khi đã có kết quả chấm cũ → kết quả cũ giữ nguyên tham chiếu `rubric_id` và phiên bản đã dùng.
- **Quy tắc nghiệp vụ:** Trọng số và áp dụng tham chiếu lương chỉ kích hoạt sau khi được Trưởng dự án phê duyệt.
- **Kết quả mong đợi:** Điểm giá trị công việc tách biệt với kết quả Job Fit và chất lượng tuyển dụng.
- **Hậu điều kiện:** Có bảng điểm giá trị công việc chuẩn hóa theo nhóm nghề.
- **Liên kết thiết kế & dữ liệu:** [SRS Hộ chiếu & Job Fit](../srs/05-ho-chieu-job-fit.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Hộ chiếu](../erd/04-erd-ho-chieu-job-fit.md) · [Danh mục chờ chốt (`A06-1`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-35: Tạo, thử nghiệm & duyệt bộ quy tắc Job Fit
- **Mã liên kết:** `HC-03` · **UAT:** `U04` · **Đầu vào mở:** `A06-2` (bộ tiêu chí Job Fit)
- **Tác nhân:** Chính: Đầu mối nghiệp vụ (`ACT-03`) · Thẩm định: Kinh doanh / Tuyển dụng (`ACT-01` / `ACT-04`) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Đã có phiên bản JD (`jd_versions`, `UC-02`) hoặc nhóm nghề chuẩn.
- **Luồng chính:**
  1. Đầu mối nghiệp vụ tạo bộ quy tắc Job Fit (`job_fit_rule_sets`) ở trạng thái `DRAFT` gắn với `jd_version_id`, tách rõ nhóm điều kiện bắt buộc (`MANDATORY`), nhóm tiêu chí ưu tiên (`PREFERRED`) và danh sách bằng chứng yêu cầu.
  2. Chạy thử trên tập hồ sơ giả lập (`SANDBOX_TESTED`) để kiểm tra tính giải thích được của bộ quy tắc; Kinh doanh/Tuyển dụng thẩm định tính phù hợp thực tế.
  3. Trình Trưởng dự án phê duyệt (`approvals`) chuyển sang trạng thái `ACTIVE` (không chồng khoảng hiệu lực).
- **Luồng ngoại lệ:** Bộ quy tắc chưa duyệt chỉ dùng chạy thử nghiệm, không được áp dụng cho hồ sơ thật.
- **Quy tắc nghiệp vụ:** Tuân thủ vòng đời chuẩn: `DRAFT → SANDBOX_TESTED → PENDING_APPROVAL → ACTIVE → SUPERSEDED / EXPIRED`.
- **Kết quả mong đợi:** Mỗi phiên bản JD có bộ quy tắc Job Fit được duyệt riêng trước khi mở chấm điểm tự động.
- **Hậu điều kiện:** Sẵn sàng phục vụ `UC-15` và `UC-08`.
- **Liên kết thiết kế & dữ liệu:** [SRS Hộ chiếu & Job Fit](../srs/05-ho-chieu-job-fit.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Hộ chiếu](../erd/04-erd-ho-chieu-job-fit.md)

### UC-15: Chấm Job Fit độc lập, giải thích tiêu chí & xét lại kết quả
- **Mã liên kết:** `HC-03`, `HC-04` · **UAT:** `U04` · **Đầu vào mở:** `A06-2` (quy tắc Job Fit)
- **Tác nhân:** Chính: Tuyển dụng (`ACT-04`) · Xét lại: Đầu mối nghiệp vụ (`ACT-03`)
- **Tiền điều kiện:** Có hồ sơ ứng tuyển (`applications`), Hộ chiếu Lao động (`worker_passports`) và bộ quy tắc Job Fit đã duyệt (`UC-35`).
- **Luồng chính:**
  1. Hệ thống lọc đầu vào qua cơ chế **View Whitelist**: chỉ đọc các bằng chứng được phân loại `evidences.allowed_use = 'JOB_FIT_ELIGIBLE'`. Bằng chứng chưa phân loại (`UNCLASSIFIED`) hoặc thuộc nhóm khiếu nại/hỗ trợ/hoàn cảnh gia đình (`SUPPORT_ONLY`, `RESTRICTED`) bị loại hoàn toàn.
  2. Chạy đối chiếu theo bộ quy tắc độc lập của phiên bản JD (`job_fit_results`), ghi điểm tổng (`fit_score`) và tách riêng từng dòng kết quả chi tiết (`job_fit_result_items`): điều kiện bắt buộc (`MANDATORY`), tiêu chí ưu tiên (`PREFERRED`), điểm thiếu bằng chứng (`MISSING_EVIDENCE`) kèm giải thích lý do (`explanation`).
  3. Trường hợp có yếu tố đặc thù, người có quyền (`ACT-03`) thực hiện xét lại kết quả (`job_fit_reviews`), ghi rõ lý do và kết luận mới.
- **Luồng ngoại lệ:** Hồ sơ thiếu bằng chứng ở tiêu chí bắt buộc → đánh dấu rõ nguyên nhân `missing_evidence = true` thay vì đánh rớt mơ hồ.
- **Quy tắc nghiệp vụ:** Job Fit tách biệt với Giá trị công việc (`UC-14`) và Chất lượng tuyển dụng (`UC-28`).
- **Kết quả mong đợi:** Khi hồ sơ có khiếu nại hỗ trợ, dữ liệu khiếu nại không xuất hiện và không ảnh hưởng tới kết quả Job Fit; lý do đạt/thiếu giải thích được từng dòng.
- **Hậu điều kiện:** Kết quả so khớp hỗ trợ sàng lọc và phỏng vấn minh bạch.
- **Liên kết thiết kế & dữ liệu:** [SRS Hộ chiếu & Job Fit](../srs/05-ho-chieu-job-fit.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Hộ chiếu](../erd/04-erd-ho-chieu-job-fit.md)

### UC-28: Đánh giá chất lượng tuyển dụng độc lập
- **Mã liên kết:** `HC-04` · **UAT:** `U04` · **Đầu vào mở:** `A06-2` (tiêu chí chất lượng tuyển dụng)
- **Tác nhân:** Chính: Tuyển dụng (`ACT-04`), Đầu mối nghiệp vụ (`ACT-03`) · Duyệt quy tắc: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Có danh mục nghề (`job_catalog`) và bộ quy tắc chất lượng (`quality_rule_sets`) đã được phê duyệt.
- **Luồng chính:**
  1. Thiết lập bộ quy tắc đánh giá chất lượng tuyển dụng (`quality_rule_sets`) theo nhóm nghề và trình Trưởng dự án phê duyệt (`approvals`).
  2. Đánh giá chất lượng hồ sơ/quy trình tuyển (`quality_results`) gắn với phiên bản quy tắc chất lượng hiệu lực (`rule_version_id`), tách riêng khỏi điểm Job Fit và Giá trị công việc.
- **Luồng ngoại lệ:** Quy tắc chưa được duyệt chỉ được phép chạy thử nghiệm, không ghi nhận vào báo cáo chính thức.
- **Quy tắc nghiệp vụ:** Dữ liệu chất lượng tuyển dụng, Job Fit và Giá trị công việc là ba nhóm dữ liệu độc lập (`HC-04`).
- **Kết quả mong đợi:** Báo cáo chất lượng tuyển dụng truy vết được bộ tiêu chí và phiên bản quy tắc đã dùng.
- **Hậu điều kiện:** Hoàn thiện đủ 3 nhóm dữ liệu theo yêu cầu `HC-04`.
- **Liên kết thiết kế & dữ liệu:** [SRS Hộ chiếu & Job Fit](../srs/05-ho-chieu-job-fit.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Hộ chiếu](../erd/04-erd-ho-chieu-job-fit.md)

---

## Nhóm 6 · Việc làm, Mốc Dx (K03A/K03B) & Hỗ trợ

### UC-16: Sinh lịch theo dõi D7/D30/D60/D90, sự kiện việc làm & chuyển việc nội bộ
- **Mã liên kết:** `VL-01`, `DL-02` · **UAT:** `U05` · **Đầu vào mở:** `A05-1` (quy tắc nhóm D1), `A05-3` (chốt `K03A` khi chuyển nhà máy cùng khách hàng)
- **Tác nhân:** Chính: Scheduler (`ACT-15` — kích hoạt theo lịch), Onsite (`ACT-05`), Điều phối Hub (`ACT-02`) · Duyệt chuyển việc: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Đã có lần việc (`placements`) và thành viên nhóm D1 (`cohort_members`) từ `UC-09`.

> **[ĐÃ CHỐT (09/12/2026) — A05-3 (`GAP-03`, Chuyển nhà máy `site_id` trong cùng `customer_id` có giữ `K03A`?)]:**
> - **Chuyển sang khách hàng khác (`customer_id` khác):** Chắc chắn mất `K03A` (chỉ có thể xét `K03B`).
> - **Chuyển sang nhà máy (`site_id`) khác thuộc cùng `customer_id`:**
>   - **Phương án A:** Giữ `K03A = Đạt` nếu vẫn thuộc cùng `customer_id` (đúng chữ *"tại khách hàng ban đầu"* tại Mục 08 Đặc tả 0.1).
>   - **Phương án B:** Mất `K03A` nếu đổi `site_id` khác hợp đồng/đơn tuyển ban đầu (phụ thuộc điều khoản `transfer_rule` trong `fee_rules`).

- **Luồng chính:**
  1. Scheduler tính ngày mốc theo công thức `Dx = D1 + (x − 1)` ngày lịch Việt Nam (ví dụ D1 = `01/03/2027` → D30 = `30/03/2027`), tạo duy nhất một mốc (`checkpoints`) cho mỗi bộ `(cohort_member_id, checkpoint_type, age_day)`. Ngày nghỉ và nghỉ phép không làm dịch lịch.
  2. Giao việc (`tasks`) kiểm tra đến hạn theo hub (tiếp tục giao việc sau ngày dự án thứ 180 nếu còn lịch theo dõi mở).
  3. Khi phát sinh nghỉ, phép, gián đoạn, kết thúc hoặc làm việc tại doanh nghiệp bên ngoài: chỉ ghi nhận **sự kiện việc làm (`employment_events`)** kèm ngày hiệu lực và bằng chứng (không tạo `placement` mới). Nếu nghỉ việc xảy ra trong thời gian bảo hành, hệ thống tự động kích hoạt luồng hoàn/điều chỉnh phí tại `UC-20`.
  4. **Chuyển việc nội bộ (sang khách hàng hoặc nhà máy khác trong hệ thống L3):** Lập đề nghị chuyển việc (`placement_transitions`) trình Trưởng dự án duyệt (`approvals`); tạo `placement` mới liên kết với `old_placement_id` nhưng **giữ nguyên ngày D1 gốc (`origin_d1_date`) và chuỗi mốc Dx của thành viên nhóm D1**, không sinh trùng mốc Dx. Áp dụng quy tắc giữ/mất `K03A` theo kết quả chốt `A05-3` / `transfer_rule`.
- **Luồng ngoại lệ:** Cố gắng tạo thêm mốc D30 thứ hai cho cùng một người thuộc cùng nhóm D1 → hệ thống chặn ở mức ràng buộc duy nhất `UK(cohort_member_id, checkpoint_type, age_day)`.
- **Quy tắc nghiệp vụ:** Nghỉ phép có xác nhận vẫn duy trì quan hệ việc làm; chuyển sang doanh nghiệp bên ngoài chỉ dùng làm căn cứ quan sát `K03B` tại `UC-17`, không tạo `placement` mới.
- **Kết quả mong đợi:** Chuyển việc trong kỳ D30 vẫn chỉ tồn tại 1 mốc D30 duy nhất cho người đó với ngày D1 gốc được bảo toàn; nghỉ trong bảo hành kích hoạt điều chỉnh phí ở `UC-20`.
- **Hậu điều kiện:** Lịch mốc Dx sẵn sàng cho bước thu thập quan sát (`UC-17`).
- **Liên kết thiết kế & dữ liệu:** [SRS Việc làm & Hỗ trợ](../srs/06-viec-lam-k03-ho-tro.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Việc làm](../erd/05-erd-viec-lam-ho-tro.md) · [Danh mục chờ chốt (`A05-1`, `A05-3`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-17: Thu thập quan sát hai phía & đối soát kết luận K03A/K03B (đơn lẻ & theo lô)
- **Mã liên kết:** `VL-02`, `VL-03`, `DL-02` · **UAT:** `U06` · **Đầu vào mở:** `A05-2` (bằng chứng tự tìm `K03B`), `A05-4` (tự xác nhận theo ngoại lệ), `A05-5` (cửa sổ thu phản hồi), `A06-3` (ngưỡng tỷ lệ phản hồi)
- **Tác nhân:** Chính: Điều phối Hub (`ACT-02`), Kinh doanh (`ACT-01`), Đầu mối nghiệp vụ (`ACT-03` hoặc người dự phòng `A01-4`) · Duyệt ngoại lệ: Trưởng dự án (`ACT-12`) · Nguồn phản hồi (không đăng nhập): Khách hàng (`ACT-07`), Người lao động (`ACT-08`) — *nhân viên nhập hộ ghi rõ `on_behalf_of`, kênh và bằng chứng*
- **Tiền điều kiện:** Đã đến hạn mốc Dx (`checkpoints`) và có nhiệm vụ theo dõi (`tasks`) trong cửa sổ thu phản hồi.

> **[ĐÃ CHỐT (09/12/2026) — A05-4 (`GAP-02`, Cơ chế tự xác nhận `K03A/K03B` khi hai phía khớp)]:**
> - **Phương án A (theo `UC 0.3` & `PTTK`):** Áp dụng duyệt theo ngoại lệ — khi phản hồi hai phía (khách hàng + NLĐ) khớp hoàn toàn theo bộ quy tắc hiệu lực, hệ thống **tự xác nhận** kết luận `ACHIEVED` / `NOT_ACHIEVED` kèm cơ chế hậu kiểm mẫu; chỉ đẩy các dòng sai lệch, thiếu chứng cứ hoặc `K03B` tự tìm lên `ACT-03`/`ACT-12`.
> - **Phương án B (theo tinh thần `VL-03` Đặc tả 0.1):** Mọi kết luận `K03A`/`K03B` bắt buộc có người thứ hai xác nhận thủ công theo lô (`ACT-03` hoặc người dự phòng, `approver_id <> entered_by`).

- **Luồng chính:**
  1. **Thu thập đơn lẻ hoặc nhập theo lô:** Nhân viên thu phản hồi từ người lao động (kênh đã dùng/điện thoại/email) và xác nhận từ người liên hệ khách hàng (`customer_contacts`), nhập vào hệ thống (`checkpoint_observations`) hoặc tải lên danh sách đối soát theo lô từ khách hàng.
  2. Mỗi quan sát ghi rõ cấu trúc (ánh xạ cột `ERD-12` trên `checkpoint_observations`): có đang làm việc tại Dx hay không (`employed_at_dx`), có phải khách hàng ban đầu hay không (`is_original_customer`), ngày bắt đầu hiệu lực (`employment_effective_date`), ngày kết thúc nếu có (`employment_end_date`), kênh thu (`channel` = `intake_channel`), thông tin nhập hộ (`submitted_by` = `recorded_by`; `observer_type` + `person_id` = `on_behalf_of`) và cờ tự khai chưa xác thực (`is_self_reported_unverified` — `I17`).
  3. **Đối soát & kết luận (`checkpoint_conclusions`):**
     - *Trường hợp hai phía khớp hoàn toàn theo quy tắc:* Xử lý theo phương án được chốt tại `A05-4` (tự xác nhận theo ngoại lệ nếu chọn Phương án A, hoặc đẩy xác nhận lô Maker-checker nếu chọn Phương án B).
     - *Trường hợp sai lệch, thiếu chứng cứ hoặc `K03B` tự tìm:* Kinh doanh/Điều phối nhập đề xuất kết luận (`entered_by`); Đầu mối nghiệp vụ (`ACT-03` hoặc người dự phòng — **bắt buộc khác tài khoản `entered_by`**) kiểm tra và trình duyệt kết luận riêng cho `K03A` và `K03B`.
- **Luồng ngoại lệ:**
  - Việc tự tìm chỉ có tệp đính kèm chưa xác minh → đánh dấu `Không cam kết xác thực` (`I17`), `K03A = NOT_ACHIEVED`, `K03B = PENDING_VERIFICATION` (`Chờ xác minh`).
  - Dữ liệu thu sau ngày Dx muốn được tính đạt tại Dx phải thỏa mãn đồng thời: `employment_effective_date <= due_date` **và** (`employment_end_date IS NULL` hoặc `employment_end_date >= due_date`).
  - Thiếu chứng cứ hoặc hai phía bất đồng (`DISCREPANCY`) → giữ ở trạng thái chờ/sai lệch, **vẫn tính vào mẫu số đủ tuổi**. Nhóm chưa đủ tuổi (`due_date > as_of`) báo riêng (`NOT_MATURE`); mẫu số = 0 hiển thị `NOT_APPLICABLE`.
  - **Sửa kết luận `K03A` sau khi đã xuất hóa đơn:** Tự động kích hoạt luồng điều chỉnh phí tại `UC-20`.
- **Quy tắc nghiệp vụ:** Tách bạch hoàn toàn hai chỉ số `K03A` (giữ việc tại khách cũ) và `K03B` (có việc nói chung); người nhập và người xác nhận không được trùng nhau.
- **Kết quả mong đợi:** Chạy kịch bản A/B/C tại D30 (`U06`): A còn làm ở khách cũ, B chuyển sang công ty khác đã xác nhận, C tự khai chưa xác minh → `K03A = 1/3`, `K03B = 2/3` và báo thêm `1 trường hợp chờ xác minh` ở `K03B`.
- **Hậu điều kiện:** Kết luận `K03A` đạt đủ điều kiện kích hoạt đối soát thưởng theo hợp đồng (`UC-20`).
- **Liên kết thiết kế & dữ liệu:** [SRS Việc làm & Hỗ trợ](../srs/06-viec-lam-k03-ho-tro.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Việc làm](../erd/05-erd-viec-lam-ho-tro.md) · [Phụ lục ERD (`ERD-12`)](./06-phu-luc-pii-sla.md) · [Danh mục chờ chốt (`A05-2`, `A05-4`, `A05-5`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-18: Tiếp nhận, phân công, xử lý & đóng/mở lại vụ việc hỗ trợ/khiếu nại
- **Mã liên kết:** `VL-04` · **UAT:** `U07`, `U11` · **Đầu vào mở:** `A06-3` (phân loại `severity` & SLA xử lý vụ việc)
- **Tác nhân:** Chính: Onsite (`ACT-05`), Tuyển dụng (`ACT-04`), Đầu mối nghiệp vụ (`ACT-03`) · Nguồn yêu cầu (không đăng nhập): Người lao động (`ACT-08`) — *nhân viên nhập hộ ghi rõ `recorded_by`, `on_behalf_of`, `intake_channel` và `evidence_id`*
- **Tiền điều kiện:** Có phát sinh vấn đề đi lại, nhà ở, hồ sơ, thông tin hoặc khiếu nại từ người lao động.
- **Luồng chính:**
  1. Nhân viên tiếp nhận lập vụ việc (`support_cases`) theo đúng phân loại (`case_type`), mức độ nghiêm trọng (`severity`), hạn xử lý (`A06-3`), ghi thông tin nhập hộ (`intake_channel`, `recorded_by`) và đính kèm chứng cứ (`evidences.allowed_use = 'SUPPORT_ONLY'` hoặc `'RESTRICTED'` để cách ly khỏi Job Fit).
  2. Đầu mối nghiệp vụ (`D08`) phân công người/đơn vị xử lý (`owner_id` — NEVANTA điều phối; NSDLĐ chịu trách nhiệm ký, trả tiền, an toàn và chất lượng đối với phúc lợi của họ).
  3. Cập nhật tiến trình xử lý (`case_events`), phản hồi các bên, xác nhận đóng vụ việc (`CLOSED`) khi hoàn tất.
  4. Nếu phát sinh lại vấn đề sau khi đóng: mở lại vụ việc (`REOPENED`) kèm lý do bắt buộc (`event_note`).
- **Luồng ngoại lệ:**
  - Tuyển dụng hoặc nhân sự không thuộc nhiệm vụ vụ việc cố truy cập chứng cứ khiếu nại → hệ thống từ chối (`DENY`) và ghi nhật ký truy cập trái phép (`audit_logs`).
  - Cần mua dịch vụ hỗ trợ riêng phát sinh chi phí → chuyển sang `UC-30` để duyệt chi.
- **Quy tắc nghiệp vụ:** Dữ liệu khiếu nại/hỗ trợ bị cách ly theo quyền nhiệm vụ và loại hoàn toàn khỏi đầu vào Job Fit (`HC-04`).
- **Kết quả mong đợi:** Tạo khiếu nại, đóng rồi mở lại có lý do; tài khoản tuyển dụng ngoài nhiệm vụ không đọc được bằng chứng vụ việc.
- **Hậu điều kiện:** Mọi vụ việc và bằng chứng hỗ trợ được lưu vết đầy đủ.
- **Liên kết thiết kế & dữ liệu:** [SRS Việc làm & Hỗ trợ](../srs/06-viec-lam-k03-ho-tro.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Việc làm](../erd/05-erd-viec-lam-ho-tro.md) · [Danh mục chờ chốt (`A06-3`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-30: Đề nghị mua dịch vụ riêng cho người lao động & duyệt chi
- **Mã liên kết:** `VL-04`, `TM-03` · **UAT:** `U07`, `U09` · **Đầu vào mở:** `A06-3`, `A08-1` (hạn mức chi phí dịch vụ hỗ trợ)
- **Tác nhân:** Chính: Onsite (`ACT-05`), Đầu mối nghiệp vụ (`ACT-03`) · Thẩm định: Tài chính (`ACT-10`) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Có vụ việc hỗ trợ (`support_cases`, `UC-18`) phát sinh nhu cầu mua dịch vụ ngoài phạm vi phúc lợi do khách hàng chi trả.

> **[ĐÃ CHỐT (11/12/2026) — A08-1 (Hạn mức phê duyệt chi phí dịch vụ hỗ trợ `UC-30`)]:**
> Cần quy định rõ hạn mức tiền (VNĐ/vụ việc hoặc theo tháng) mà Onsite / `ACT-03` / Tài chính được phép duyệt chi, và ngưỡng vượt mức bắt buộc trình Trưởng dự án (`ACT-12`).

- **Luồng chính:**
  1. Onsite/Đầu mối nghiệp vụ lập đề nghị mua dịch vụ riêng gắn với mã vụ việc (`support_cases`), dự toán chi phí và lý do; trình duyệt qua `approvals` (`object_type = 'support_service_cost'`, `ERD-13`).
  2. Tài chính kiểm tra ngân sách/chứng từ dự kiến.
  3. Trưởng dự án phê duyệt chi (hoặc theo hạn mức ủy quyền tại `A08-1` & `A08-3`).
  4. Sau khi thực hiện, Tài chính ghi nhận khoản chi thực tế vào phân hệ chi phí (`costs` với `borne_by = 'NEVANTA'`, gắn `evidence_id` / `evidence_links` trỏ `case_id` theo `ERD-13`, `UC-21`) kèm chứng từ.
- **Luồng ngoại lệ:** Đề nghị chi không gắn mã vụ việc hoặc vượt hạn mức chưa có phê duyệt → chặn giải ngân.
- **Quy tắc nghiệp vụ:** Tách bạch chi phí hỗ trợ do NEVANTA chi (`borne_by = 'NEVANTA'`) với phúc lợi do khách hàng/NSDLĐ chi trả.
- **Kết quả mong đợi:** Khoản chi dịch vụ hỗ trợ được duyệt trước khi thực hiện và truy vết được tới đúng vụ việc.
- **Hậu điều kiện:** Khoản chi hợp lệ được phản ánh trong báo cáo chi phí kỳ (`UC-21`, `UC-22`).
- **Liên kết thiết kế & dữ liệu:** [SRS Việc làm & Hỗ trợ](../srs/06-viec-lam-k03-ho-tro.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Việc làm](../erd/05-erd-viec-lam-ho-tro.md) · [ERD Thương mại](../erd/06-erd-thuong-mai-khoa-ky.md) · [Danh mục chờ chốt (`A08-1`)](../quan-tri/danh-muc-muc-cho-chot.md)
