# ERD Nhóm D · Hộ chiếu Lao động, Giá trị Công việc, Job Fit & Bằng chứng (`04-erd-ho-chieu-job-fit`)

**Phân hệ:** Nhóm D — Danh mục Kỹ năng/Nghề, Hộ chiếu Lao động, Rubric 4 yếu tố 100 điểm, Job Fit whitelist, Chất lượng & Bằng chứng  
**Thống kê mô hình:** **14 thực thể bản địa** · **29 quan hệ** (`28` gốc + `1` cạnh FK bổ sung theo `ERD-02`) · `7` thực thể biên tham chiếu (`External Stub`, không tính vào tổng thực thể Nhóm D)  
**Mã liên kết:** `HC-01..04`, `DL-02` · `UC-13..15`, `UC-27`, `UC-28`, `UC-35` · **Tài liệu liên quan:** [Tổng quan ERD](./00-erd-tong-quan.md) · [SRS Hộ chiếu & Job Fit](../srs/05-ho-chieu-job-fit.md) · [SAD Luồng Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [Ràng buộc DDL](./08-rang-buoc-csdl-ddl.md)

---

## 1. Sơ đồ ERD Chuẩn hóa (Mermaid `erDiagram`)

> **Lưu ý đọc sơ đồ:**
> - Nhóm **Native Entities** chứa đủ `14` thực thể Nhóm D với toàn bộ cột gốc từ `code-mermaid-diagram.md`.
> - Đã vẽ bổ sung **`1` cạnh FK nghiệp vụ** (`ERD-02`): `jd_versions ||--o{ job_fit_results : evaluates_against`.
> - Nhóm **External Stubs** (`7` bảng từ Nhóm A, C, G) chỉ phục vụ nối khóa ngoại liên phân hệ, không tính vào số thực thể của Nhóm D.

```mermaid
erDiagram

    %% =====================================================
    %% D - WORKER PASSPORT / JOB VALUE / JOB FIT / QUALITY (14 NATIVE ENTITIES, 29 EDGES)
    %% =====================================================

    skills_catalog {
        uuid skill_id PK
        string skill_code UK
        string skill_name
        string skill_category
        string status
        datetime created_at
        datetime updated_at
    }

    worker_passports {
        uuid passport_id PK
        uuid person_id FK
        int passport_version
        string passport_status
        datetime issued_at
        datetime expires_at
        datetime created_at
        datetime updated_at
    }

    passport_skills {
        uuid passport_skill_id PK
        uuid passport_id FK
        uuid skill_id FK
        uuid evidence_id FK
        uuid verified_by FK
        string proficiency_level
        string verification_status
        datetime verified_at
        datetime expires_at
        datetime created_at
        datetime updated_at
    }

    job_catalog {
        uuid job_id PK
        string job_code UK
        string job_name
        string occupation_group
        string service_line
        string status
        datetime created_at
        datetime updated_at
    }

    job_rubrics {
        uuid rubric_id PK
        string occupation_group
        int version_no
        decimal weight_skill
        decimal weight_effort
        decimal weight_responsibility
        decimal weight_condition
        uuid rule_version_id FK
        uuid approval_id FK
        string status
        date effective_from
        date effective_to
        datetime created_at
        datetime updated_at
    }

    job_value_scores {
        uuid job_value_id PK
        uuid job_id FK
        uuid rubric_id FK
        int version_no
        int skill_score
        int effort_score "replaces complexity_score"
        int responsibility_score "includes autonomy and problem solving"
        int condition_score
        decimal total_score
        json weighting_rules
        uuid approval_id FK "approver via approval_steps"
        datetime effective_at
        datetime created_at
        datetime updated_at
    }

    job_fit_rule_sets {
        uuid rule_set_id PK
        uuid jd_version_id FK
        uuid rule_version_id FK
        uuid approval_id FK
        int version_no
        json matching_rules
        json exclusion_rules
        string status
        datetime effective_at
        datetime created_at
        datetime updated_at
    }

    job_fit_results {
        uuid fit_id PK
        uuid application_id FK
        uuid jd_version_id FK
        uuid rule_set_id FK
        uuid rule_version_id FK
        uuid passport_id FK
        decimal fit_score
        string fit_result
        datetime calculated_at
        datetime created_at
        datetime updated_at
    }

    job_fit_result_items {
        uuid fit_item_id PK
        uuid fit_id FK
        uuid evidence_id FK
        string criterion_type "MANDATORY / PREFERRED / MISSING_EVIDENCE"
        string criterion_code
        string criterion_label
        boolean is_met
        boolean missing_evidence
        decimal score_delta
        text explanation
        datetime created_at
    }

    job_fit_reviews {
        uuid review_id PK
        uuid fit_id FK
        uuid reviewer_id FK
        string review_result
        string review_reason
        int review_version
        datetime reviewed_at
        datetime created_at
    }

    quality_rule_sets {
        uuid quality_rule_id PK
        uuid job_id FK
        uuid rule_version_id FK
        uuid approval_id FK
        int version_no
        json quality_criteria
        datetime effective_at
        string status
        datetime created_at
        datetime updated_at
    }

    quality_results {
        uuid quality_result_id PK
        uuid application_id FK
        uuid quality_rule_id FK
        uuid rule_version_id FK
        decimal quality_score
        string quality_status
        datetime assessed_at
        datetime created_at
        datetime updated_at
    }

    evidences {
        uuid evidence_id PK
        uuid workspace_document_id FK
        string evidence_type
        string allowed_use "default UNCLASSIFIED; JOB_FIT_ELIGIBLE / SUPPORT_ONLY / RESTRICTED"
        string classification
        string object_ref
        string verification_status
        uuid verified_by FK
        datetime verified_at
        datetime valid_from
        datetime valid_to
        datetime received_at
        datetime created_at
        datetime updated_at
    }

    evidence_links {
        uuid evidence_link_id PK
        uuid evidence_id FK
        string object_type "person / partner / referral / charge_doc / case"
        uuid object_id
        string role
        datetime created_at
    }

    %% External Stubs (Tham chiếu liên phân hệ - không tính vào 14 thực thể Nhóm D)
    jd_versions {
        uuid jd_version_id PK "External ref -> Nhóm A"
    }

    persons {
        uuid person_id PK "External ref -> Nhóm C"
    }

    applications {
        uuid application_id PK "External ref -> Nhóm C"
    }

    users {
        uuid user_id PK "External ref -> Nhóm G"
    }

    approvals {
        uuid approval_id PK "External ref -> Nhóm G"
    }

    rule_versions {
        uuid rule_version_id PK "External ref -> Nhóm G"
    }

    workspace_documents {
        uuid workspace_document_id PK "External ref -> Nhóm G"
    }

    %% 28 Original Relationships
    persons ||--o{ worker_passports : owns
    worker_passports ||--o{ passport_skills : contains
    skills_catalog ||--o{ passport_skills : classifies
    evidences o|--o{ passport_skills : substantiates
    users o|--o{ passport_skills : verifies
    job_catalog ||--o{ job_value_scores : evaluated_by
    job_rubrics ||--o{ job_value_scores : scores_with
    rule_versions ||--o{ job_rubrics : registers
    approvals o|--o{ job_rubrics : authorizes
    approvals o|--o{ job_value_scores : authorizes
    jd_versions ||--o{ job_fit_rule_sets : configures
    rule_versions ||--o{ job_fit_rule_sets : registers
    approvals o|--o{ job_fit_rule_sets : authorizes
    applications ||--o{ job_fit_results : evaluated
    job_fit_rule_sets ||--o{ job_fit_results : applies
    rule_versions ||--o{ job_fit_results : uses
    worker_passports ||--o{ job_fit_results : supplies
    job_fit_results ||--o{ job_fit_result_items : details
    evidences o|--o{ job_fit_result_items : supports
    job_fit_results ||--o{ job_fit_reviews : reviewed
    job_catalog ||--o{ quality_rule_sets : defines
    rule_versions ||--o{ quality_rule_sets : registers
    approvals o|--o{ quality_rule_sets : authorizes
    applications ||--o{ quality_results : assessed
    quality_rule_sets ||--o{ quality_results : governs
    rule_versions ||--o{ quality_results : uses
    workspace_documents o|--o{ evidences : indexes
    evidences ||--o{ evidence_links : links_to

    %% 1 Supplemental Relationship (ERD-02)
    jd_versions ||--o{ job_fit_results : evaluates_against
```

---

## 2. Đối soát Cạnh Bổ sung (`ERD-02`), Cột Audit `users`, View Whitelist (`HC-04`) & Mục Chờ Chốt

### 2.1. Chi tiết 1 cạnh FK bổ sung từ `ERD-02`
| STT | Quan hệ bổ sung | Cột FK nguồn | Lý do nghiệp vụ |
| ---: | --- | --- | --- |
| 1 | `jd_versions \|\|--o{ job_fit_results` | `job_fit_results.jd_version_id` | Lưu phiên bản JD được chấm Job Fit (đặc biệt khi đổi JD tại `UC-08`, giữ lịch sử đối chiếu) |

### 2.2. Cột khóa ngoại kiểm toán trỏ `users` (`ERD-03`)
Ngoài cạnh `users o|--o{ passport_skills : verifies` (`passport_skills.verified_by`) đã vẽ sẵn trong sơ đồ gốc, `2` cột nhân sự thao tác dưới đây trỏ `users(user_id)` trong DDL và được lược nét nối trên sơ đồ Mermaid:

| Bảng | Cột FK | Tham chiếu | Ý nghĩa nghiệp vụ |
| --- | --- | --- | --- |
| `job_fit_reviews` | `reviewer_id` | `users.user_id` | Người rà soát/xem xét lại kết quả Job Fit khi có khiếu nại (`UC-15`) |
| `evidences` | `verified_by` | `users.user_id` | Người xác minh tính hợp lệ của bằng chứng |

### 2.3. Nguyên tắc View Whitelist `HC-04` & Tách bạch Job Fit vs. Quality
- **View Whitelist Job Fit (`HC-04`):** Bảng `evidences` mặc định gán `allowed_use = 'UNCLASSIFIED'`. Bộ chấm điểm Job Fit (`UC-15`) **chỉ đọc qua View Whitelist** lọc `allowed_use = 'JOB_FIT_ELIGIBLE'` và còn hiệu lực (`valid_to IS NULL OR valid_to >= current_date`), loại bỏ tuyệt đối dữ liệu khiếu nại/vụ việc (`SUPPORT_ONLY`) hoặc hồ sơ nhạy cảm (`RESTRICTED`).
- **Tách bạch 3 nhóm dữ liệu (`HC-04`, `UC-28`):** `job_fit_rule_sets` / `job_fit_results` (phù hợp vị trí), `quality_rule_sets` / `quality_results` (chất lượng tuyển dụng) và `support_cases` (hỗ trợ NLĐ ở Nhóm E) nằm ở các bảng độc lập hoàn toàn.

> **[ĐÃ CHỐT (11/12/2026) — A06-1] Danh mục nghề, trọng số 4 yếu tố & Rubric (`job_rubrics`):**
> - Bộ trọng số `25/25/25/25` chỉ dùng làm dữ liệu mô phỏng UAT (`U04`). Nghiệp vụ & Anh Hữu (`ACT-03`) cần trình danh mục nhóm nghề chuẩn, trọng số 4 yếu tố (`weight_skill + weight_effort + weight_responsibility + weight_condition = 100`) và cách quy đổi lương tham chiếu để `ACT-12` phê duyệt trước khi bật cấu hình thật.
>
> **[ĐÃ CHỐT (11/12/2026) — A06-2] Quy tắc Job Fit, Quality & Chuẩn bằng chứng kỹ năng (`UC-13`, `UC-15`, `UC-28`, `UC-35`):**
> - Cần chốt bộ tiêu chí bắt buộc/ưu tiên/thiếu bằng chứng cho Job Fit, bộ tiêu chí Chất lượng tuyển dụng và danh mục bằng chứng hợp lệ của Hộ chiếu trước khi kích hoạt thật.

---

## 3. Từ điển Dữ liệu Chi tiết (14 Thực thể)

### 3.1. `skills_catalog`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `skill_id` | `uuid` | `PK` | Định danh kỹ năng chuẩn |
| `skill_code` | `string` | `UK` | Mã kỹ năng duy nhất |
| `skill_name` | `string` | — | Tên kỹ năng |
| `skill_category` | `string` | — | Nhóm kỹ năng |
| `status` | `string` | — | Trạng thái (`ACTIVE` / `DEPRECATED` — không xóa lịch sử `UC-27`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.2. `worker_passports`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `passport_id` | `uuid` | `PK` | Định danh Hộ chiếu lao động |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (Nhóm C) |
| `passport_version` | `int` | — | Phiên bản Hộ chiếu (`UC-13`) |
| `passport_status` | `string` | — | `DRAFT` / `ACTIVE` / `SUPERSEDED` / `EXPIRED` |
| `issued_at` | `datetime` | — | Thời điểm cấp phiên bản Hộ chiếu |
| `expires_at` | `datetime` | — | Thời điểm hết hạn tổng thể (nếu có) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.3. `passport_skills`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `passport_skill_id` | `uuid` | `PK` | Định danh dòng kỹ năng trong Hộ chiếu |
| `passport_id` | `uuid` | `FK` | Tham chiếu `worker_passports.passport_id` |
| `skill_id` | `uuid` | `FK` | Tham chiếu `skills_catalog.skill_id` |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (bằng chứng xác minh kỹ năng) |
| `verified_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (Nhóm G — có cạnh nối trực tiếp) |
| `proficiency_level` | `string` | — | Mức độ thành thạo |
| `verification_status` | `string` | — | `UNVERIFIED` / `VERIFIED` / `EXPIRED` / `REJECTED` |
| `verified_at` | `datetime` | — | Thời điểm xác minh |
| `expires_at` | `datetime` | — | Hạn hiệu lực kỹ năng/chứng chỉ (quét cảnh báo bởi `UC-31`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.4. `job_catalog`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `job_id` | `uuid` | `PK` | Định danh nghề trong danh mục chuẩn |
| `job_code` | `string` | `UK` | Mã nghề duy nhất |
| `job_name` | `string` | — | Tên nghề nghiệp |
| `occupation_group` | `string` | — | Nhóm nghề (liên kết logic tới `job_rubrics.occupation_group`) |
| `service_line` | `string` | — | Dòng dịch vụ RPO |
| `status` | `string` | — | `ACTIVE` / `DEPRECATED` |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.5. `job_rubrics`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `rubric_id` | `uuid` | `PK` | Định danh phiên bản Rubric 4 yếu tố |
| `occupation_group` | `string` | — | Nhóm nghề áp dụng |
| `version_no` | `int` | — | Phiên bản Rubric |
| `weight_skill` | `decimal` | — | Trọng số Kỹ năng (`A06-1` — bộ `25/25/25/25` chỉ dùng UAT) |
| `weight_effort` | `decimal` | — | Trọng số Nỗ lực |
| `weight_responsibility` | `decimal` | — | Trọng số Trách nhiệm |
| `weight_condition` | `decimal` | — | Trọng số Điều kiện làm việc |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `status` | `string` | — | Trạng thái (`DRAFT` / `APPROVED` / `SUPERSEDED`) |
| `effective_from` | `date` | — | Ngày bắt đầu hiệu lực (dùng cho `EXCLUDE USING gist`) |
| `effective_to` | `date` | — | Ngày kết thúc hiệu lực |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.6. `job_value_scores`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `job_value_id` | `uuid` | `PK` | Định danh bảng điểm giá trị công việc (`UC-14`) |
| `job_id` | `uuid` | `FK` | Tham chiếu `job_catalog.job_id` |
| `rubric_id` | `uuid` | `FK` | Tham chiếu `job_rubrics.rubric_id` |
| `version_no` | `int` | — | Phiên bản đánh giá |
| `skill_score` | `int` | — | Điểm yếu tố Kỹ năng |
| `effort_score` | `int` | — | Điểm yếu tố Nỗ lực (thay tên `complexity_score` cũ) |
| `responsibility_score` | `int` | — | Điểm yếu tố Trách nhiệm (bao gồm tự chủ và giải quyết vấn đề) |
| `condition_score` | `int` | — | Điểm yếu tố Điều kiện làm việc |
| `total_score` | `decimal` | — | Tổng điểm quy đổi trên thang 100 |
| `weighting_rules` | `json` | — | Ảnh chụp trọng số và quy tắc quy đổi lúc tính |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (người duyệt lấy từ `approval_steps`) |
| `effective_at` | `datetime` | — | Thời điểm hiệu lực |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.7. `job_fit_rule_sets`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `rule_set_id` | `uuid` | `PK` | Định danh bộ quy tắc Job Fit gắn JD (`UC-35`) |
| `jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (Nhóm A) |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `version_no` | `int` | — | Phiên bản bộ quy tắc |
| `matching_rules` | `json` | — | Tiêu chí bắt buộc và ưu tiên |
| `exclusion_rules` | `json` | — | Tiêu chí loại trừ |
| `status` | `string` | — | `DRAFT` / `SANDBOX_TESTED` / `PENDING_APPROVAL` / `ACTIVE` / `SUPERSEDED` |
| `effective_at` | `datetime` | — | Thời điểm hiệu lực |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.8. `job_fit_results`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `fit_id` | `uuid` | `PK` | Định danh kết quả chấm Job Fit (`UC-15`) |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` (Nhóm C) |
| `jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (`ERD-02` — Nhóm A) |
| `rule_set_id` | `uuid` | `FK` | Tham chiếu `job_fit_rule_sets.rule_set_id` |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `passport_id` | `uuid` | `FK` | Tham chiếu `worker_passports.passport_id` |
| `fit_score` | `decimal` | — | Điểm phù hợp tổng hợp |
| `fit_result` | `string` | — | Kết quả (`FIT` / `CONDITIONAL` / `NOT_FIT` / `INSUFFICIENT_EVIDENCE`) |
| `calculated_at` | `datetime` | — | Thời điểm chấm điểm |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.9. `job_fit_result_items`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `fit_item_id` | `uuid` | `PK` | Định danh dòng giải thích từng tiêu chí Job Fit |
| `fit_id` | `uuid` | `FK` | Tham chiếu `job_fit_results.fit_id` |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (chỉ từ View Whitelist `JOB_FIT_ELIGIBLE`) |
| `criterion_type` | `string` | — | `MANDATORY` / `PREFERRED` / `MISSING_EVIDENCE` |
| `criterion_code` | `string` | — | Mã tiêu chí |
| `criterion_label` | `string` | — | Tên tiêu chí hiển thị giải thích |
| `is_met` | `boolean` | — | Đạt hay không đạt |
| `missing_evidence` | `boolean` | — | Cờ đánh dấu thiếu bằng chứng |
| `score_delta` | `decimal` | — | Điểm cộng/trừ của tiêu chí |
| `explanation` | `text` | — | Giải thích chi tiết kết quả chấm |
| `created_at` | `datetime` | — | Thời điểm tạo |

### 3.10. `job_fit_reviews`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `review_id` | `uuid` | `PK` | Định danh lượt rà soát/xem xét lại kết quả Job Fit |
| `fit_id` | `uuid` | `FK` | Tham chiếu `job_fit_results.fit_id` |
| `reviewer_id` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `review_result` | `string` | — | Kết luận rà soát (`CONFIRMED` / `OVERRIDDEN` / `RECALCULATED`) |
| `review_reason` | `string` | — | Lý do xem xét lại |
| `review_version` | `int` | — | Số lần rà soát |
| `reviewed_at` | `datetime` | — | Thời điểm rà soát |
| `created_at` | `datetime` | — | Thời điểm tạo |

### 3.11. `quality_rule_sets`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `quality_rule_id` | `uuid` | `PK` | Định danh bộ quy tắc đánh giá chất lượng tuyển (`UC-28`) |
| `job_id` | `uuid` | `FK` | Tham chiếu `job_catalog.job_id` |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `version_no` | `int` | — | Phiên bản bộ tiêu chí chất lượng |
| `quality_criteria` | `json` | — | Định nghĩa tiêu chí đánh giá chất lượng |
| `effective_at` | `datetime` | — | Thời điểm hiệu lực |
| `status` | `string` | — | Trạng thái |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.12. `quality_results`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `quality_result_id` | `uuid` | `PK` | Định danh kết quả đánh giá chất lượng ứng viên |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` (Nhóm C) |
| `quality_rule_id` | `uuid` | `FK` | Tham chiếu `quality_rule_sets.quality_rule_id` |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `quality_score` | `decimal` | — | Điểm chất lượng |
| `quality_status` | `string` | — | Trạng thái đánh giá |
| `assessed_at` | `datetime` | — | Thời điểm đánh giá |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.13. `evidences`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `evidence_id` | `uuid` | `PK` | Định danh bằng chứng nghiệp vụ |
| `workspace_document_id` | `uuid` | `FK` | Tham chiếu `workspace_documents.workspace_document_id` (Nhóm G, nullable) |
| `evidence_type` | `string` | — | Loại bằng chứng (CV, chứng chỉ, bảng điểm danh D1, email, chứng từ chi phí, ...) |
| `allowed_use` | `string` | — | Mặc định `UNCLASSIFIED`; `JOB_FIT_ELIGIBLE` / `SUPPORT_ONLY` / `RESTRICTED` (`HC-04`) |
| `classification` | `string` | — | Cấp độ bảo mật |
| `object_ref` | `string` | — | Mã tham chiếu đối tượng nguồn |
| `verification_status` | `string` | — | `PENDING` / `VERIFIED` / `EXPIRED` / `REVOKED` |
| `verified_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `verified_at` | `datetime` | — | Thời điểm xác minh |
| `valid_from` | `datetime` | — | Hiệu lực từ |
| `valid_to` | `datetime` | — | Hạn hiệu lực (quét cảnh báo bởi `UC-31`) |
| `received_at` | `datetime` | — | Thời điểm tiếp nhận |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.14. `evidence_links`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `evidence_link_id` | `uuid` | `PK` | Định danh liên kết đa hình của bằng chứng |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` |
| `object_type` | `string` | — | Loại đối tượng (`person` / `partner` / `referral` / `charge_doc` / `case` / ...) |
| `object_id` | `uuid` | — | PK của đối tượng được đính kèm bằng chứng |
| `role` | `string` | — | Vai trò của bằng chứng đối với đối tượng |
| `created_at` | `datetime` | — | Thời điểm liên kết |
