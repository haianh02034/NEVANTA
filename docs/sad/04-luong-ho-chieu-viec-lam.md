# Thiết kế 4 Lớp Luồng: Phân hệ 5 (Hộ chiếu & Job Fit) – Phân hệ 6 (Việc làm, Dx & Hỗ trợ)

**Phiên bản:** 1.0 · **Giai đoạn 1 · NECIMATECH GROUP**  
**Tài liệu liên quan:**
- Kiến trúc tổng thể SAD: [01-kien-truc-tong-the.md](./01-kien-truc-tong-the.md)
- Đặc tả SRS Hộ chiếu & Việc làm: [05-ho-chieu-job-fit.md](../srs/05-ho-chieu-job-fit.md), [06-viec-lam-k03-ho-tro.md](../srs/06-viec-lam-k03-ho-tro.md)
- Đặc tả Use Case nhóm Hộ chiếu & Việc làm: [03-nhom-ho-chieu-viec-lam.md](../use-cases/03-nhom-ho-chieu-viec-lam.md)
- Mô hình dữ liệu ERD Nhóm D & E: [04-erd-ho-chieu-job-fit.md](../erd/04-erd-ho-chieu-job-fit.md), [05-erd-viec-lam-ho-tro.md](../erd/05-erd-viec-lam-ho-tro.md)
- Danh mục đầu vào chờ chốt: [danh-muc-muc-cho-chot.md](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phân hệ 5 · Hộ chiếu Lao động, Giá trị công việc & Job Fit (`UC-13`, `UC-14`, `UC-15`, `UC-28`, `UC-35`)

### A. Module User Flow (Luồng người dùng)

```mermaid
flowchart LR
    H1["Đầu mối VH lập Rubric 4 yếu tố nháp (UC-14)"] --> H2["Chạy thử mô phỏng (25/25/25/25)"]
    H2 --> H3["Trình ACT-12 duyệt Rubric hiệu lực"]
    H3 --> H4["Chấm điểm Giá trị công việc theo nhóm nghề"]

    J1["Đầu mối VH tạo Bộ quy tắc Job Fit / Chất lượng (UC-35, UC-28)"] --> J2["Chạy thử trên tập giả lập"]
    J2 --> J3["Trình ACT-12 duyệt ACTIVE"]

    P1["Tuyển dụng / VMS cập nhật Hộ chiếu Lao động (UC-13)"] --> P2["Xác minh bằng chứng kỹ năng (valid_to)"]
    P2 --> P3["Chấm Job Fit qua View Whitelist (UC-15)"]
    P3 --> P4["Xem giải thích MANDATORY / PREFERRED / MISSING_EVIDENCE"]
    P4 --> P5{"Cần xét lại đặc thù?"}
    P5 -->|"Có"| P6["ACT-03 xét lại và ghi lý do (job_fit_reviews)"]
    P5 -->|"Không"| P7["Lưu kết quả hỗ trợ sàng lọc ATS"]
```

### B. Module Workflow (Luồng nghiệp vụ)

- **Tách biệt 3 nhóm dữ liệu (`HC-04`):** Hệ thống lưu trữ và hiển thị hoàn toàn tách biệt 3 nhóm dữ liệu độc lập:
  1. **Giá trị công việc (`job_value_scores`, `UC-14`):** Chấm theo 4 yếu tố trên `job_rubrics` (Kỹ năng `skill_score`, Nỗ lực `effort_score`, Trách nhiệm `responsibility_score` [bao gồm tự chủ và giải quyết vấn đề], Điều kiện làm việc `condition_score` — tổng tối đa 100 điểm, trọng số theo `occupation_group`).
  2. **Job Fit (`job_fit_results`, `UC-15`, `UC-35`):** So khớp hồ sơ năng lực với bộ quy tắc độc lập theo từng `jd_version_id`.
  3. **Chất lượng tuyển dụng (`quality_results`, `UC-28`):** Đánh giá chất lượng hồ sơ/quy trình tuyển theo `quality_rule_sets` và `rule_version_id` hiệu lực, không trộn vào Job Fit hay Giá trị công việc.
- **Cách ly dữ liệu khiếu nại và hỗ trợ (`HC-04`):** Mọi bản ghi `evidences` khởi tạo mặc định có `allowed_use = 'UNCLASSIFIED'`. Hệ thống sử dụng **View Whitelist Job Fit** ở tầng CSDL chỉ cho phép đọc các bằng chứng thỏa `evidences.allowed_use = 'JOB_FIT_ELIGIBLE'` và còn hiệu lực (`valid_to IS NULL OR valid_to >= current_date`). Toàn bộ bằng chứng `UNCLASSIFIED`, `SUPPORT_ONLY` (hỗ trợ/khiếu nại/hoàn cảnh gia đình) và `RESTRICTED` bị loại hoàn toàn khỏi đầu vào Job Fit.
- **Vòng đời phiên bản quy tắc (`UC-14`, `UC-35`, `UC-28`):** `job_rubrics`, `job_fit_rule_sets` và `quality_rule_sets` tuân theo vòng đời `DRAFT` → `SANDBOX_TESTED` → `PENDING_APPROVAL` → `ACTIVE` → `SUPERSEDED` / `EXPIRED`, đăng ký tại `rule_versions` và khóa chống chồng lấn `[effective_from, effective_to)` bằng Exclusion Constraint. Kết quả chấm cũ luôn giữ nguyên tham chiếu `rule_version_id` đã dùng tại thời điểm chấm.

> **[ĐÃ CHỐT (11/12/2026) — A06-1 & A06-2]** *(Mức: Chặn)*  
> - **`A06-1` (Danh mục nghề, trọng số 4 yếu tố & Rubric):** Bộ trọng số `25/25/25/25` chỉ dùng làm dữ liệu mô phỏng UAT (`U04`). Đầu mối nghiệp vụ (`ACT-03`) phải trình danh mục nhóm nghề chuẩn, trọng số 4 yếu tố theo nhóm nghề và cách quy đổi sang tham chiếu lương để Trưởng dự án (`ACT-12`) duyệt trước khi kích hoạt cấu hình thật.  
> - **`A06-2` (Quy tắc Job Fit, Chất lượng & Chuẩn bằng chứng kỹ năng):** Nghiệp vụ (`ACT-03`), Tuyển dụng (`ACT-04`) và Trưởng dự án (`ACT-12`) chốt bộ tiêu chí bắt buộc/ưu tiên/thiếu bằng chứng (`UC-35`), bộ tiêu chí Chất lượng tuyển dụng (`UC-28`) và danh mục bằng chứng hợp lệ cho Hộ chiếu (`UC-13`) trước khi kích hoạt thật.

### C. Functional Flow (Luồng thực thi chức năng chính)

#### `FN-HC-01` — Quản lý Hộ chiếu Lao động, Xác minh bằng chứng & Chấm Job Fit giải thích được (`UC-13`, `UC-15`) *(Kế thừa từ PTTK)*
- **Input:**
  - Nhánh Hộ chiếu (`UC-13`): `person_id`, `skill_id`, `proficiency_level`, `evidence_id` (từ `workspace_documents`), `valid_from`, `valid_to`, `verified_by`.
  - Nhánh Chấm Job Fit (`UC-15`): `application_id`, `jd_version_id`, `passport_id` (hoặc yêu cầu xét lại `fit_id`, `review_result`, `review_reason`, `reviewer_id`).
- **Validate:**
  - Kiểm tra `evidences.valid_to`: nếu đã hết hạn (`valid_to < current_date`), Scheduler/hệ thống chuyển trạng thái hết hiệu lực (`UC-31`) và loại khỏi tập đầu vào hợp lệ.
  - Kiểm tra tồn tại `job_fit_rule_sets` trạng thái `ACTIVE` cho `jd_version_id` (gắn `rule_version_id`).
  - Kiểm tra quyền `SEC-01` khi xem Hộ chiếu và khi xét lại kết quả (`ACT-03` hoặc người có thẩm quyền).
- **Rules / Constraints:**
  - Truy vấn `passport_skills` và `evidences` **duy nhất qua View Whitelist Job Fit** (`evidences.allowed_use = 'JOB_FIT_ELIGIBLE'` và chưa hết hạn); bỏ qua hoàn toàn `UNCLASSIFIED`, `SUPPORT_ONLY`, `RESTRICTED`.
  - Đối chiếu từng tiêu chí của `job_fit_rule_sets`, tách rõ từng dòng `job_fit_result_items` theo `criterion_type` (`MANDATORY`, `PREFERRED`, `MISSING_EVIDENCE`) kèm `is_met`, `missing_evidence`, `score_delta` và `explanation` dễ hiểu. Nếu thiếu bằng chứng ở tiêu chí bắt buộc phải ghi rõ nguyên nhân thiếu bằng chứng thay vì đánh rớt mơ hồ.
  - Nếu có yếu tố đặc thù: cho phép ghi `job_fit_reviews` (`review_version`, `review_result`, `review_reason`, `reviewer_id`) mà không xóa kết quả chấm tự động gốc.
- **Output:** Cập nhật `worker_passports`/`passport_skills`, ghi `job_fit_results`, `job_fit_result_items`, `job_fit_reviews` và `audit_logs`.

#### `FN-HC-02` — Cấu hình Rubric 4 yếu tố, Chấm điểm Giá trị công việc & Phê duyệt (`UC-14`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:** `occupation_group`, 4 trọng số (`weight_skill`, `weight_effort`, `weight_responsibility`, `weight_condition`), khoảng hiệu lực `[effective_from, effective_to)`, điểm chấm cho từng nghề `job_id` (`skill_score`, `effort_score`, `responsibility_score`, `condition_score`, `weighting_rules`).
- **Validate:**
  - Tổng điểm quy đổi tối đa `100`; tổng 4 trọng số theo nhóm nghề hợp lệ.
  - Kiểm tra khoảng hiệu lực `[effective_from, effective_to)` không chồng lấn với `job_rubrics` đang `ACTIVE` của cùng `occupation_group` (Exclusion Constraint).
  - Bắt buộc chạy bước thử nghiệm mô phỏng (`SANDBOX_TESTED`) trước khi trình `approvals` (`ACT-03` lập ≠ `ACT-12` duyệt).
- **Rules / Constraints:**
  - Chỉ sau khi `approvals = APPROVED` mới đăng ký `rule_versions` ở trạng thái `ACTIVE` và cho phép dùng điểm giá trị công việc (`job_value_scores`) vào tham chiếu lương.
  - Khi ban hành `version_no` mới: chuyển bản cũ sang `SUPERSEDED`; mọi bản ghi `job_value_scores` lịch sử vẫn giữ nguyên `rubric_id` và `version_no` cũ.
- **Output:** Trả về `rubric_id`, `job_value_id`, `rule_version_id` và lưu vết `approvals` + `audit_logs`.

#### `FN-HC-03` — Quản lý Bộ quy tắc Job Fit & Đánh giá Chất lượng tuyển dụng độc lập (`UC-35`, `UC-28`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:**
  - Nhánh Bộ quy tắc Job Fit (`UC-35`): `jd_version_id`, `matching_rules` (nhóm bắt buộc/ưu tiên/yêu cầu bằng chứng), `exclusion_rules`.
  - Nhánh Chất lượng tuyển dụng (`UC-28`): cấu hình `quality_rule_sets` theo `job_id` (`quality_criteria`, `effective_at`) và đầu vào đánh giá cho `application_id`.
- **Validate:**
  - Cả `job_fit_rule_sets` và `quality_rule_sets` đều phải đi qua vòng đời `DRAFT` → `SANDBOX_TESTED` → `PENDING_APPROVAL` → `ACTIVE` qua `approvals` (`ACT-03` lập, `ACT-01`/`ACT-04` thẩm định, `ACT-12` duyệt).
  - Bộ quy tắc ở trạng thái `DRAFT`/`SANDBOX_TESTED` chỉ được chạy thử trên tập giả lập, bị chặn ghi vào kết quả/báo cáo chính thức.
- **Rules / Constraints:**
  - Chấm `quality_results` phải tách biệt hoàn toàn với `job_fit_results` và `job_value_scores` (`HC-04`), luôn gắn `quality_rule_id` và `rule_version_id` hiệu lực tại thời điểm đánh giá.
- **Output:** Trả về `rule_set_id`, `quality_rule_id` (khi duyệt cấu hình) hoặc `quality_result_id` (khi đánh giá); ghi `audit_logs`.

### D. System Interaction Flow (Tương tác hệ thống)

#### Luồng 1 · Chấm Job Fit qua View Whitelist & Xét lại (`UC-15` — `FN-HC-01`)
```mermaid
sequenceDiagram
    actor REC as Tuyển dụng - ACT-04
    actor OPS as Đầu mối VH - ACT-03
    participant FE as Workbench UI
    participant BE as Passport và Job Fit Service
    participant VIEW as View Whitelist Job Fit
    participant DB as PostgreSQL

    REC->>FE: Mở hồ sơ ứng tuyển và Bấm Chấm Job Fit
    FE->>BE: POST /applications/job-fit (application_id, jd_version_id)
    BE->>VIEW: SELECT skills và evidences WHERE allowed_use = JOB_FIT_ELIGIBLE và còn hạn
    VIEW->>DB: Truy vấn bỏ qua toàn bộ chứng cứ UNCLASSIFIED / SUPPORT_ONLY / RESTRICTED
    DB-->>BE: Tập bằng chứng hợp lệ
    BE->>DB: Lấy job_fit_rule_sets (ACTIVE, rule_version_id)
    BE->>BE: Đối chiếu tiêu chí MANDATORY / PREFERRED / MISSING_EVIDENCE
    BE->>DB: INSERT job_fit_results và job_fit_result_items (kèm explanation)
    BE-->>FE: Trả điểm tổng và giải thích chi tiết từng dòng

    opt Có yếu tố đặc thù cần xét lại
        OPS->>FE: Nhập review_result và review_reason
        FE->>BE: POST /job-fit-results/review
        BE->>DB: INSERT job_fit_reviews và audit_logs
    end
```

#### Luồng 2 · Cấu hình, chạy thử & duyệt Rubric / Bộ quy tắc Job Fit & Chất lượng (`UC-14`, `UC-35`, `UC-28`)
```mermaid
sequenceDiagram
    actor OPS as Đầu mối VH - ACT-03
    actor PM as Trưởng dự án - ACT-12
    participant BE as Rule Governance Service
    participant DB as PostgreSQL

    OPS->>BE: Tạo Rubric / Job Fit Rule Set / Quality Rule Set (DRAFT)
    BE->>DB: Kiểm tra không chồng khoảng [effective_from, effective_to)
    OPS->>BE: Chạy thử trên tập giả lập (25/25/25/25)
    BE->>DB: UPDATE status = SANDBOX_TESTED
    OPS->>BE: Trình phê duyệt ban hành
    BE->>DB: UPDATE status = PENDING_APPROVAL và INSERT approvals (PENDING)
    PM->>BE: POST /approvals/decide (APPROVED)
    BE->>DB: Check Maker-Checker (approver_id != requested_by)
    BE->>DB: Đăng ký rule_versions = ACTIVE và SUPERSEDED bản cũ
```

---

## 2. Phân hệ 6 · Việc làm, Mốc Dx (K03A/K03B) & Hỗ trợ (`UC-16`, `UC-17`, `UC-18`, `UC-30`)

### A. Module User Flow (Luồng người dùng)

```mermaid
flowchart LR
    V1["Lần việc D1 đã kích hoạt (UC-09)"] --> V2["Scheduler sinh lịch mốc D7/D30/D60/D90 (UC-16)"]
    V2 --> V3["Danh sách nhiệm vụ đến hạn theo Hub (tasks)"]
    V3 --> V4["Thu nhập hộ quan sát 2 phía đơn lẻ / theo lô (UC-17)"]
    V4 --> V5{"Hai phía khớp quy tắc?"}
    V5 -->|"Khớp hoàn toàn"| V6["Kết luận theo cơ chế A05-4"]
    V5 -->|"Sai lệch / Thiếu chứng cứ / K03B tự tìm"| V7["Đẩy ngoại lệ lên ACT-03 / ACT-12 duyệt"]
    V6 --> V8["Nếu K03A đạt hoặc sửa sau hóa đơn -> UC-20"]
    V7 --> V8

    V1 --> E1["Ghi nhận sự kiện việc làm / Chuyển việc nội bộ (UC-16)"]
    E1 -->|"Nghỉ trong bảo hành"| V8

    V2 --> S1["Hộp Vụ việc hỗ trợ / khiếu nại (UC-18)"]
    S1 --> S2["Phân công xử lý và Cách ly chứng cứ SUPPORT_ONLY"]
    S2 --> S3{"Cần mua dịch vụ riêng?"}
    S3 -->|"Có"| S4["Đề nghị chi UC-30 -> Tài chính / ACT-12 duyệt -> UC-21"]
    S3 -->|"Không"| S5["Đóng vụ việc / Mở lại có lý do"]
```

### B. Module Workflow (Luồng nghiệp vụ)

- **Lịch mốc Dx (`VL-01`, `UC-16`):**
  - Công thức chuẩn: **`Dx = D1 + (x − 1)`** theo ngày lịch Việt Nam (`DATE`, ví dụ D1 = `01/03/2027` → D30 = `30/03/2027`). Ngày nghỉ và nghỉ phép có xác nhận không làm dịch lịch và vẫn duy trì quan hệ việc làm. Hệ thống tiếp tục giao việc theo mốc cá nhân sau ngày dự án thứ `180` nếu còn lịch mở.
  - Ràng buộc duy nhất `UK(cohort_member_id, checkpoint_type, age_day)` chặn tuyệt đối việc tạo trùng mốc cho cùng một thành viên nhóm D1.
  - **Sự kiện việc làm & Chuyển việc:** Nghỉ, phép, gián đoạn, kết thúc hoặc sang làm tại doanh nghiệp bên ngoài chỉ ghi `employment_events` (không tạo `placement` mới). Nếu nghỉ trong thời gian bảo hành → tự động kích hoạt hoàn/điều chỉnh phí tại `UC-20`. Chuyển sang khách hàng hoặc nhà máy khác trong hệ thống L3 → lập `placement_transitions` trình Trưởng dự án (`ACT-12`) duyệt để tạo `placement` mới nhưng **giữ nguyên `cohort_member_id` và `origin_d1_date`**, không sinh trùng lịch Dx.
- **Thu thập quan sát & Đối soát K03A/K03B (`VL-02`, `VL-03`, `UC-17`):**
  - Tách bạch hoàn toàn hai chỉ số: `K03A` (giữ việc tại khách hàng ban đầu) và `K03B` (có việc tại Dx với bằng chứng đạt chuẩn, kể cả tự tìm).
  - Quy tắc hiệu lực tại `due_date`: `employment_effective_date <= due_date` VÀ (`employment_end_date IS NULL OR employment_end_date >= due_date`).
  - Việc tự tìm chỉ có tệp tự khai đính kèm chưa xác minh (`is_self_reported_unverified = true`) mang trạng thái *"không cam kết xác thực"* (`I17`): `K03A = NOT_ACHIEVED`, `K03B = PENDING_VERIFICATION`.
  - Thiếu chứng cứ (`PENDING_VERIFICATION`) hoặc hai phía bất đồng (`DISCREPANCY`) vẫn tính vào **mẫu số đủ tuổi** tại ngày cắt `as_of`; mốc có `due_date > as_of` báo riêng là `NOT_MATURE`; mẫu số bằng `0` hiển thị `NOT_APPLICABLE`.
  - Sửa kết luận `K03A` sau khi đã xuất hóa đơn tự động kích hoạt luồng điều chỉnh phí tại `UC-20`.
- **Ánh xạ kỹ thuật `ERD-12` trên bảng `checkpoint_observations`:**
  - Theo `UC 0.3` (Mục 1 & `UC-17`) và `PTTK` (`FN-VL-01`), thao tác nhập hộ lưu đủ thông tin `on_behalf_of`, `recorded_by`, `intake_channel`. Trong `code-mermaid-diagram.md`, bảng `checkpoint_observations` hiện dùng các cột tương ứng: `submitted_by` (ánh xạ **`recorded_by`** — nhân viên nhập hộ), `channel` (ánh xạ **`intake_channel`** — kênh thu thập), và cặp `observer_type` + `person_id` (ánh xạ **`on_behalf_of`** — nhập thay cho NLĐ hay đầu mối khách hàng). Bổ sung đề xuất chuẩn hóa tên cột tường minh được ghi nhận tại [08-rang-buoc-csdl-ddl.md](../erd/08-rang-buoc-csdl-ddl.md).
- **Vụ việc hỗ trợ/khiếu nại & Mua dịch vụ riêng (`VL-04`, `UC-18`, `UC-30`):**
  - Phân loại vụ việc: đi lại, nhà ở, hồ sơ, thông tin, khiếu nại; ghi rõ `severity`, hạn xử lý, thông tin nhập hộ (`intake_channel`, `recorded_by`) và chứng cứ (`evidences.allowed_use = SUPPORT_ONLY` hoặc `RESTRICTED` để cách ly khỏi Job Fit và chặn tài khoản ngoài nhiệm vụ).
  - Vòng đời `support_cases.case_status`: `NEW` → `ASSIGNED` → `IN_PROGRESS` → `PENDING_FEEDBACK` → `CLOSED` ↔ `REOPENED` (mở lại bắt buộc lý do trong `case_events`).
  - NEVANTA điều phối và theo dõi (`D08` — đầu mối `ACT-03`); NSDLĐ chịu trách nhiệm ký, trả tiền, an toàn và chất lượng đối với phúc lợi của họ. Đề nghị mua dịch vụ riêng ngoài phúc lợi khách (`UC-30`) bắt buộc gắn `case_id`, qua Tài chính (`ACT-10`) thẩm định và Trưởng dự án (`ACT-12`) duyệt chi trước khi ghi nhận vào `costs (borne_by = 'NEVANTA')` tại `UC-21`.

> **[ĐÃ CHỐT (09/12/2026) — A05-1, A05-2, A05-3, A05-4, A05-5, A06-3, A08-1]** *(Mức: Chặn)*  
> - **`A05-1` (`GAP-04` — Định nghĩa Nhóm D1 `cohorts`):** Tạm dùng gom theo `(hub_id, requisition_id, tháng/đợt D1)` cho UAT; cần `ACT-03`, SPD (`ACT-17`) và `ACT-12` chốt quy tắc chính thức trước khóa báo cáo thật.  
> - **`A05-3` (`GAP-03` — Chuyển nhà máy cùng khách hàng có giữ `K03A`?):**  
>   - *Phương án A:* Giữ `K03A = ACHIEVED` nếu vẫn thuộc cùng `customer_id` (đúng chữ *"tại khách hàng ban đầu"*).  
>   - *Phương án B:* Mất `K03A` nếu đổi `site_id` khác hợp đồng/đơn tuyển ban đầu (phụ thuộc `transfer_rule`).  
> - **`A05-4` (`GAP-02` — Cơ chế tự xác nhận `K03A`/`K03B` khi hai phía khớp):**  
>   - *Phương án A (theo `UC-17`):* Hai phía khớp hoàn toàn thì hệ thống tự xác nhận kết luận `ACHIEVED`/`NOT_ACHIEVED` kèm hậu kiểm mẫu; chỉ đẩy sai lệch/thiếu chứng cứ/K03B tự tìm lên `ACT-03`/`ACT-12`.  
>   - *Phương án B (theo `VL-03`):* Bắt buộc người thứ 2 xác nhận thủ công theo lô (`ACT-03` hoặc người dự phòng).  
> - **`A05-2`:** Chốt danh mục bằng chứng được chấp nhận đưa vào tử số `K03B` cho việc tự tìm (`I17`).  
> - **`A05-5`:** Chốt cửa sổ mở thu phản hồi trước/sau `due_date` và SLA hoàn tất đối soát trước ngày chốt quý (`D05`).  
> - **`A06-3` & `A08-1`:** Chốt SLA vụ việc hỗ trợ theo `severity`, ngưỡng phản hồi mốc Dx (`UC-31`) và hạn mức tiền duyệt chi dịch vụ hỗ trợ (`UC-30`).

### C. Functional Flow (Luồng thực thi chức năng chính)

#### `FN-VL-01` — Sinh lịch Dx, Sự kiện việc làm, Chuyển việc & Kiểm tra hiệu lực quan sát (`UC-16`, `UC-17`) *(Kế thừa từ PTTK)*
- **Input:**
  - Nhánh sinh lịch & sự kiện (`UC-16`): `cohort_member_id`, `placement_id`, `origin_d1_date`, `event_type` (nghỉ/phép/gián đoạn/kết thúc/ngoài hệ thống/chuyển việc nội bộ), `effective_at`, `evidence_id`, `new_site_id` (nếu chuyển nội bộ).
  - Nhánh kiểm tra hiệu lực quan sát (`UC-17`, kế thừa `PTTK`): `checkpoint_id`, tập `checkpoint_observations` (`employed_at_dx`, `is_original_customer`, `employment_effective_date`, `employment_end_date`, `is_self_reported_unverified`, `submitted_by`/`recorded_by`, `channel`/`intake_channel`, `observer_type` + `person_id`).
- **Validate:**
  - Kiểm tra duy nhất `UK(cohort_member_id, checkpoint_type, age_day)` khi sinh lịch `D7`, `D30`, `D60`, `D90`.
  - Chuyển việc nội bộ bắt buộc có `approvals` của Trưởng dự án (`ACT-12`).
  - Quan sát nhập hộ bắt buộc có `submitted_by`, `channel`, `evidence_id` (trừ trường hợp ghi nhận thiếu chứng cứ).
- **Rules / Constraints:**
  - Tính `due_date = origin_d1_date + (x - 1)` ngày lịch Việt Nam; không dịch lịch do nghỉ/phép; tiếp tục giao việc `tasks` sau ngày dự án `180`.
  - Chuyển việc nội bộ tạo `placements` mới + `placement_transitions`, **giữ nguyên `cohort_member_id` và `origin_d1_date`**, cập nhật `checkpoints.placement_id` hiện hành mà không tạo mốc trùng.
  - Nghỉ việc trong `warranty_days` (theo `fee_rules`) tự động gọi `FN-TM-02` (`UC-20`) lập đề nghị hoàn/điều chỉnh phí.
  - Hiệu lực quan sát tại `due_date`: đạt khi `employment_effective_date <= due_date` VÀ (`employment_end_date IS NULL OR employment_end_date >= due_date`). Việc tự tìm chưa xác minh (`is_self_reported_unverified = true`) → `K03A = NOT_ACHIEVED`, `K03B = PENDING_VERIFICATION`.
- **Output:** Sinh `checkpoints` + `tasks`, lưu `employment_events` / `placement_transitions` / `checkpoint_observations`, ghi `audit_logs`.

#### `FN-VL-02` — Đối soát hai phía, Xử lý ngoại lệ & Phê duyệt kết luận K03A/K03B (`UC-17`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:** `checkpoint_id`, danh sách `checkpoint_observations` từ phía Khách hàng (`customer_contacts`) và phía NLĐ (`ACT-08` nhập hộ) — đơn lẻ hoặc theo lô, `rule_version_id`, `entered_by`.
- **Validate:**
  - Kiểm tra tồn tại `checkpoint_observations` trong cửa sổ thu phản hồi (`A05-5`).
  - Nếu đi nhánh duyệt thủ công/ngoại lệ: kiểm tra `Maker-checker` (`approval_steps.approver_id <> checkpoint_conclusions.entered_by`).
- **Rules / Constraints:**
  - Tách riêng hai bản ghi kết luận độc lập cho `metric_code = 'K03A'` và `metric_code = 'K03B'` tại `checkpoint_conclusions` (có `conclusion_version`, `rule_version_id`).
  - Đối soát theo quy tắc cấu hình (`A05-4`):
    - *Hai phía khớp hoàn toàn theo quy tắc chuẩn (trừ `K03B` tự tìm chưa xác minh):* xử lý theo phương án đã chốt tại `A05-4` (tự xác nhận kèm hậu kiểm hoặc đẩy duyệt lô `ACT-03`).
    - *Sai lệch (`DISCREPANCY`), thiếu chứng cứ (`PENDING_VERIFICATION`) hoặc `K03B` tự tìm:* khóa ở trạng thái chờ/ngoại lệ, giao `tasks` xác minh và bắt buộc qua duyệt `approvals` của `ACT-03` / `ACT-12` (chuyển sang `site_id` khác cùng khách chờ quy tắc `A05-3`).
  - Khi kết luận `K03A = ACHIEVED` (theo quy tắc hợp đồng) hoặc có cập nhật `K03A` sau khi đã xuất hóa đơn: phát tín hiệu gọi `FN-TM-01`/`FN-TM-02` (`UC-20`) tạo bonus hoặc điều chỉnh phí; **cấm `K03B` tự động tạo phí tại khách cũ**.
- **Output:** Lưu `checkpoint_conclusions` (`K03A`, `K03B`), `approvals` (nếu qua duyệt), cập nhật `checkpoints.checkpoint_status = CONCLUDED` và ghi `audit_logs`.

#### `FN-VL-03` — Tiếp nhận, Xử lý Vụ việc hỗ trợ/khiếu nại & Duyệt chi dịch vụ riêng (`UC-18`, `UC-30`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:**
  - Nhánh Vụ việc (`UC-18`): `placement_id` (hoặc `person_id`, `checkpoint_id`), `case_type`, `severity`, `intake_channel`, `recorded_by`, `evidence_id`, thao tác phân công/đóng/mở lại (`event_note`).
  - Nhánh Dịch vụ riêng (`UC-30`): `case_id`, `amount`, `currency`, `cost_type`, lý do và chứng từ dự toán (`evidence_id`).
- **Validate:**
  - Kiểm tra quyền nhiệm vụ vụ việc (`SEC-01`): nhân sự Tuyển dụng (`ACT-04`) hoặc người ngoài phạm vi vụ việc không được đọc bằng chứng khiếu nại.
  - Mở lại vụ việc từ `CLOSED` → `REOPENED` bắt buộc nhập `event_note` lý do.
  - Đề nghị chi dịch vụ riêng (`UC-30`) bắt buộc gắn `case_id` hợp lệ và qua thẩm định Tài chính (`ACT-10`) + duyệt Trưởng dự án (`ACT-12`) hoặc theo hạn mức `A08-1` (`Maker-checker`).
- **Rules / Constraints:**
  - Tự động gán `evidences.allowed_use = 'SUPPORT_ONLY'` hoặc `'RESTRICTED'` cho toàn bộ chứng cứ gắn vào `support_cases` để cách ly tuyệt đối khỏi View Whitelist Job Fit (`HC-04`).
  - Khi đề nghị chi `UC-30` được `APPROVED`: chuyển thông tin sang `FN-TM-03` (`UC-21`) ghi nhận khoản chi thực tế vào `costs` với `borne_by = 'NEVANTA'` (tách biệt phúc lợi do khách chi trả).
- **Output:** Lưu `support_cases`, `case_events`, `approvals`, `costs` (qua `UC-21`) và `audit_logs`.

### D. System Interaction Flow (Tương tác hệ thống)

#### Luồng 1 · Sinh mốc Dx, Thu thập quan sát hai phía & Chốt K03A/K03B (`UC-16`, `UC-17`)
```mermaid
sequenceDiagram
    actor SCH as Scheduler - ACT-15
    actor BD as Kinh doanh / Hub - ACT-01/02
    actor OPS as Đầu mối VH - ACT-03
    participant BE as Employment Service
    participant TM as Commercial Service - UC-20
    participant DB as PostgreSQL

    SCH->>BE: Kích hoạt quét D1 + (x-1) ngày lịch VN
    BE->>DB: INSERT checkpoints (UK cohort_member_id, type, age_day) và tasks
    BD->>BE: Nhập hộ quan sát 2 phía (submitted_by, channel, observer_type, evidence_id)
    BE->>DB: INSERT checkpoint_observations
    BE->>BE: Kiểm tra effective_date <= due_date và end_date hợp lệ
    alt Hai phía khớp quy tắc chuẩn và không phải K03B tự tìm
        BE->>DB: Ghi kết luận K03A/K03B theo cơ chế chốt A05-4
    else Sai lệch / Thiếu chứng cứ / K03B tự tìm
        BD->>BE: Đề xuất kết luận (entered_by=BD)
        BE->>DB: INSERT checkpoint_conclusions (K03A và K03B riêng) và approvals (PENDING)
        OPS->>BE: Kiểm tra chứng cứ và Phê duyệt kết luận
        BE->>DB: Check approver_id != entered_by -> UPDATE APPROVED
    end
    opt K03A đạt hoặc sửa sau hóa đơn
        BE->>TM: Kích hoạt đối soát thưởng / điều chỉnh phí (UC-20)
    end
```

#### Luồng 2 · Tiếp nhận Vụ việc hỗ trợ & Duyệt chi dịch vụ riêng (`UC-18`, `UC-30`)
```mermaid
sequenceDiagram
    actor ONS as Onsite / Đầu mối VH - ACT-05/03
    actor FIN as Tài chính - ACT-10
    actor PM as Trưởng dự án - ACT-12
    participant BE as Support và Cost Service
    participant DB as PostgreSQL

    ONS->>BE: Lập vụ việc hỗ trợ/khiếu nại (intake_channel, recorded_by, evidence_id)
    BE->>DB: INSERT support_cases, case_events và gắn evidences.allowed_use = SUPPORT_ONLY
    Note over DB: Chứng cứ bị loại khỏi View Whitelist Job Fit và chặn vai trò ngoài nhiệm vụ

    opt Cần mua dịch vụ riêng ngoài phúc lợi khách
        ONS->>BE: Lập đề nghị chi dịch vụ gắn case_id và dự toán (UC-30)
        BE->>DB: INSERT approvals (PENDING)
        FIN->>BE: Thẩm định ngân sách và chứng từ dự kiến
        PM->>BE: Phê duyệt chi (Maker-Checker)
        BE->>DB: Ghi nhận chi phí vào costs (borne_by = NEVANTA, UC-21)
    end
```
