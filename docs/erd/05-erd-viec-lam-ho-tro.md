# ERD Nhóm E · Việc làm, Nhóm D1, Mốc Dx & Hỗ trợ Người lao động (`05-erd-viec-lam-ho-tro`)

**Phân hệ:** Nhóm E — Nhóm D1 (`cohorts`), Lần việc (`placements`), Mốc theo dõi `Dx`, Quan sát 2 phía, Kết luận `K03A`/`K03B`, Tác vụ & Vụ việc hỗ trợ  
**Thống kê mô hình:** **11 thực thể bản địa** · **35 quan hệ** (`30` gốc + `5` cạnh FK bổ sung theo `ERD-02`) · `10` thực thể biên tham chiếu (`External Stub`, không tính vào tổng thực thể Nhóm E)  
**Mã liên kết:** `VL-01..04`, `DL-01..02` · `UC-16..18`, `UC-30`, `UC-31` · **Tài liệu liên quan:** [Tổng quan ERD](./00-erd-tong-quan.md) · [SRS Việc làm & K03](../srs/06-viec-lam-k03-ho-tro.md) · [SAD Luồng Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [Ràng buộc DDL](./08-rang-buoc-csdl-ddl.md)

---

## 1. Sơ đồ ERD Chuẩn hóa (Mermaid `erDiagram`)

> **Lưu ý đọc sơ đồ:**
> - Nhóm **Native Entities** chứa đủ `11` thực thể Nhóm E với toàn bộ cột gốc từ `code-mermaid-diagram.md`.
> - Đã vẽ bổ sung đủ **`5` cạnh FK nghiệp vụ** (`ERD-02`): `checkpoint_observations` → `persons/evidences`, `support_cases` → `persons/evidences`, `employment_events` → `evidences`.
> - Nhóm **External Stubs** (`10` bảng từ Nhóm A, C, D, G) chỉ phục vụ nối khóa ngoại liên phân hệ, không tính vào số thực thể của Nhóm E.

```mermaid
erDiagram

    %% =====================================================
    %% E - EMPLOYMENT / PLACEMENT / CHECKPOINT / SUPPORT (11 NATIVE ENTITIES, 35 EDGES)
    %% =====================================================

    cohorts {
        uuid cohort_id PK "D1 cohort definition"
        uuid hub_id FK
        uuid requisition_id FK
        uuid rule_version_id FK
        string cohort_code UK
        string cohort_name
        date d1_window_start
        date d1_window_end
        string status
        datetime created_at
        datetime updated_at
    }

    cohort_members {
        uuid cohort_member_id PK
        uuid cohort_id FK
        uuid person_id FK
        uuid origin_placement_id FK
        date origin_d1_date
        string member_status
        datetime created_at
        datetime updated_at
    }

    placements {
        uuid placement_id PK
        uuid d1_proposal_id FK
        uuid application_id FK
        uuid person_id FK
        uuid site_id FK
        uuid cohort_id FK
        uuid requisition_id FK
        string placement_status
        string idempotency_key UK
        date start_date "VN date"
        date end_date "VN date"
        datetime created_at
        datetime updated_at
    }

    checkpoints {
        uuid checkpoint_id PK
        uuid cohort_member_id FK "UK(cohort_member_id, checkpoint_type, age_day)"
        uuid placement_id FK "nullable current placement ref"
        string checkpoint_type
        int age_day
        string checkpoint_status
        date due_date "VN date"
        datetime created_at
        datetime updated_at
    }

    checkpoint_observations {
        uuid observation_id PK
        uuid checkpoint_id FK
        uuid person_id FK
        uuid submitted_by FK
        string observer_type
        string observation_source
        string channel
        boolean employed_at_dx
        boolean is_original_customer
        date employment_effective_date
        date employment_end_date "nullable; NULL or >= due_date"
        boolean is_self_reported_unverified "I17"
        text observation_content
        uuid evidence_id FK
        datetime observed_at
        datetime received_at
        datetime created_at
        datetime updated_at
    }

    checkpoint_conclusions {
        uuid conclusion_id PK
        uuid checkpoint_id FK
        uuid rule_version_id FK
        uuid entered_by FK
        uuid approval_id FK "approver via approval_steps != entered_by"
        int conclusion_version
        string metric_code "K03A / K03B"
        string conclusion_code
        string conclusion_status
        string conclusion_reason
        datetime concluded_at
        datetime created_at
        datetime updated_at
    }

    tasks {
        uuid task_id PK
        uuid hub_id FK
        uuid placement_id FK
        uuid checkpoint_id FK
        uuid assigned_to FK
        string task_type
        string task_status
        datetime due_at
        datetime completed_at
        datetime created_at
        datetime updated_at
    }

    support_cases {
        uuid case_id PK
        uuid placement_id FK
        uuid person_id FK
        uuid checkpoint_id FK
        uuid evidence_id FK
        string case_type
        string severity
        string case_status
        string intake_channel "on_behalf_of channel"
        uuid recorded_by FK "staff entering on behalf"
        uuid owner_id FK
        datetime opened_at
        datetime closed_at
        datetime created_at
        datetime updated_at
    }

    case_events {
        uuid case_event_id PK
        uuid case_id FK
        uuid actor_id FK
        string event_type
        string old_status
        string new_status
        text event_note
        datetime occurred_at
    }

    employment_events {
        uuid event_id PK
        uuid placement_id FK
        uuid checkpoint_id FK
        uuid evidence_id FK
        string event_type
        string event_status
        datetime effective_at
        datetime received_at
        uuid recorded_by FK
        datetime created_at
        datetime updated_at
    }

    placement_transitions {
        uuid transition_id PK
        uuid old_placement_id FK
        uuid new_placement_id FK "internal transfer only"
        string transition_reason
        uuid approval_id FK "approver via approval_steps"
        datetime transitioned_at
    }

    %% External Stubs (Tham chiếu liên phân hệ - không tính vào 11 thực thể Nhóm E)
    hubs {
        uuid hub_id PK "External ref -> Nhóm A"
    }

    requisitions {
        uuid requisition_id PK "External ref -> Nhóm A"
    }

    sites {
        uuid site_id PK "External ref -> Nhóm A"
    }

    persons {
        uuid person_id PK "External ref -> Nhóm C"
    }

    applications {
        uuid application_id PK "External ref -> Nhóm C"
    }

    d1_proposals {
        uuid proposal_id PK "External ref -> Nhóm C"
    }

    evidences {
        uuid evidence_id PK "External ref -> Nhóm D"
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

    %% 30 Original Relationships
    hubs ||--o{ cohorts : manages
    requisitions ||--o{ cohorts : groups
    rule_versions ||--o{ cohorts : governs
    cohorts ||--o{ cohort_members : tracks
    persons ||--o{ cohort_members : enrolled_in
    placements ||--o{ cohort_members : originates
    cohorts ||--o{ placements : includes
    d1_proposals ||--o| placements : activates
    applications ||--o{ placements : converts
    persons ||--o{ placements : works
    sites ||--o{ placements : hosts
    requisitions ||--o{ placements : fulfills
    cohort_members ||--o{ checkpoints : monitors
    placements o|--o{ checkpoints : references
    checkpoints ||--o{ checkpoint_observations : receives
    checkpoints ||--o{ checkpoint_conclusions : concludes
    rule_versions ||--o{ checkpoint_conclusions : evaluates
    users ||--o{ checkpoint_conclusions : enters
    approvals o|--o{ checkpoint_conclusions : authorizes
    checkpoints ||--o{ tasks : generates
    placements ||--o{ tasks : requires
    hubs ||--o{ tasks : assigns
    placements ||--o{ support_cases : has
    checkpoints ||--o{ support_cases : triggers
    support_cases ||--o{ case_events : records
    placements ||--o{ employment_events : records
    checkpoints ||--o{ employment_events : relates
    placements ||--o{ placement_transitions : old_placement
    placements ||--o{ placement_transitions : new_placement
    approvals o|--o{ placement_transitions : authorizes

    %% 5 Supplemental Relationships (ERD-02)
    persons o|--o{ checkpoint_observations : subject_of
    evidences o|--o{ checkpoint_observations : substantiates
    persons ||--o{ support_cases : concerns
    evidences o|--o{ support_cases : documents
    evidences o|--o{ employment_events : substantiates
```

---

## 2. Đối soát 5 Cạnh Bổ sung (`ERD-02`), Ánh xạ `ERD-12`, Cột Audit `users` & Mục Chờ Chốt

### 2.1. Chi tiết 5 cạnh FK bổ sung từ `ERD-02`
| STT | Quan hệ bổ sung | Cột FK nguồn | Lý do nghiệp vụ |
| ---: | --- | --- | --- |
| 1 | `persons o\|--o{ checkpoint_observations` | `checkpoint_observations.person_id` | Gắn quan sát phản hồi tới đúng người lao động (cả khi phản hồi qua `on_behalf_of`) |
| 2 | `evidences o\|--o{ checkpoint_observations` | `checkpoint_observations.evidence_id` | Gắn chứng cứ điểm danh/bảng lương/HĐLĐ chứng minh cho quan sát tại mốc Dx |
| 3 | `persons \|\|--o{ support_cases` | `support_cases.person_id` | Gắn vụ việc hỗ trợ/khiếu nại trực tiếp tới người lao động |
| 4 | `evidences o\|--o{ support_cases` | `support_cases.evidence_id` | Gắn bằng chứng vụ việc (phân loại `allowed_use = 'SUPPORT_ONLY'` hoặc `'RESTRICTED'`) |
| 5 | `evidences o\|--o{ employment_events` | `employment_events.evidence_id` | Gắn bằng chứng sự kiện việc làm (đơn xin nghỉ phép có xác nhận, quyết định nghỉ việc, HĐLĐ mới) |

### 2.2. Đối soát ánh xạ nhập hộ `on_behalf_of` trên `checkpoint_observations` (`ERD-12`)
Trong `Use Case 0.3` (Mục 1, `UC-17`) và `PTTK` (`FN-VL-01`), luồng thu thập phản hồi mốc Dx yêu cầu đủ 3 thông tin nhập hộ `on_behalf_of`, `recorded_by`, `intake_channel`. Trong `code-mermaid-diagram.md`, bảng `checkpoint_observations` lưu các thông tin này theo ánh xạ sau:

| Khái niệm trong `UC 0.3` / `PTTK` | Cột hiện có trên `checkpoint_observations` | Đề xuất chuẩn hóa DDL (`08-rang-buoc-csdl-ddl.md`) |
| --- | --- | --- |
| `recorded_by` (nhân viên nhập hộ) | `submitted_by` (`uuid FK -> users`) | Giữ `submitted_by` và bổ sung `COMMENT ON COLUMN` hoặc alias view `recorded_by` (tương đồng `d1_proposals.recorded_by` & `support_cases.recorded_by`) |
| `intake_channel` (kênh tiếp nhận) | `channel` (`string`) | Chuẩn hóa ngữ nghĩa tương đương `intake_channel` (VD: `PHONE_CALL`, `ZALO_OA`, `ONSITE_VISIT`, `EMAIL`, `PARTNER_PORTAL_IMPORT`) |
| `on_behalf_of` (nhập thay cho NLĐ/Khách) | `observer_type` + `person_id` (`uuid FK`) + `observation_source` | `observer_type` phân biệt `WORKER` / `CUSTOMER`; `person_id` chỉ rõ người lao động được nhập thay (`is_on_behalf_of = true` khi `submitted_by` khác chủ thể) |

### 2.3. Cột khóa ngoại kiểm toán trỏ `users` (`ERD-03`)
Ngoài cạnh `users ||--o{ checkpoint_conclusions : enters` (`checkpoint_conclusions.entered_by`) đã có trong sơ đồ gốc, `6` cột nhân sự thao tác trên `5` bảng sau trỏ `users(user_id)` trong DDL và được lược nét nối trên sơ đồ Mermaid:

| Bảng | Cột FK | Tham chiếu | Ý nghĩa nghiệp vụ |
| --- | --- | --- | --- |
| `checkpoint_observations` | `submitted_by` | `users.user_id` | Nhân viên nhập quan sát (trường hợp `on_behalf_of` = `recorded_by`) |
| `tasks` | `assigned_to` | `users.user_id` | Nhân sự điều phối được giao nhiệm vụ xử lý mốc Dx |
| `support_cases` | `recorded_by` | `users.user_id` | Nhân viên tiếp nhận và nhập hộ vụ việc hỗ trợ (`on_behalf_of`) |
| `support_cases` | `owner_id` | `users.user_id` | Đầu mối chịu trách nhiệm xử lý chính vụ việc |
| `case_events` | `actor_id` | `users.user_id` | Người thực hiện cập nhật/đóng/mở lại vụ việc |
| `employment_events` | `recorded_by` | `users.user_id` | Nhân sự ghi nhận sự kiện việc làm |

### 2.4. Quy tắc nghiệp vụ cốt lõi & Điểm `[CHỜ XÁC NHẬN]`
- **Công thức ngày mốc `Dx` (`VL-01`):** `checkpoints.due_date = cohort_members.origin_d1_date + (age_day - 1)` theo ngày lịch Việt Nam (`DATE`). VD: `D1 = 01/03/2027` → `D30 = 30/03/2027`.
- **Điều kiện hiệu lực quan sát (`FN-VL-01`):** Đạt tại mốc `Dx` khi `employment_effective_date <= due_date` VÀ (`employment_end_date IS NULL OR employment_end_date >= due_date`).
- **Tách riêng `K03A` và `K03B` (`VL-02`, `VL-03`):** `checkpoint_conclusions` ghi hai dòng kết luận tách biệt theo `metric_code` (`K03A` và `K03B`). Việc tự tìm chưa xác minh (`is_self_reported_unverified = true`, `I17`) cho `K03A = NOT_ACHIEVED` và `K03B = PENDING_VERIFICATION` (chờ bằng chứng).

> **[ĐÃ CHỐT (11/12/2026) — A05-1 / GAP-04] Quy tắc định nghĩa Nhóm D1 (`cohorts`):**
> - **Tạm dùng cho UAT (`U05–U06`):** Gom theo `(hub_id, requisition_id, tháng/đợt D1)`. Cần `ACT-03` & `SPD` chốt quy tắc gom chính thức trước khi khóa báo cáo thật.
>
> **[ĐÃ CHỐT (11/12/2026) — A05-2] Bằng chứng tự tìm đạt `K03B` (`I17`):**
> - Tệp tự khai chưa xác thực không được tính đạt `K03B`; cần chốt danh mục bằng chứng hợp lệ (HĐLĐ có dấu, BHXH, xác nhận NSDLĐ mới).
>
> **[ĐÃ CHỐT (09/12/2026) — A05-3 / GAP-03] Chuyển nhà máy (`site_id`) cùng khách hàng (`customer_id`):**
> - Theo định hướng `SPEC.md` / `A05-3`: Chuyển sang khách hàng khác chắc chắn mất `K03A`; chuyển sang `site_id` khác trong cùng `customer_id` xử lý theo quy tắc `transfer_rule` (cần chốt dứt điểm `Phương án A` giữ `K03A` hay `Phương án B` mất `K03A`).
>
> **[ĐÃ CHỐT (09/12/2026) — A05-4 / GAP-02] Tự xác nhận `K03A`/`K03B` khi hai phía khớp:**
> - Theo `UC 0.3` / `PTTK`, hai phía khớp hoàn toàn thì tự xác nhận theo quy tắc (kèm hậu kiểm mẫu); chỉ ngoại lệ/sai lệch/K03B tự tìm mới đẩy Maker-checker (`approval_steps.approver_id <> entered_by`).
>
> **[ĐÃ CHỐT (11/12/2026) — A05-5 & A06-3] Cửa sổ thu phản hồi mốc `Dx` & SLA mức `severity` vụ việc `support_cases`.**

---

## 3. Từ điển Dữ liệu Chi tiết (11 Thực thể)

### 3.1. `cohorts`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `cohort_id` | `uuid` | `PK` | Định danh nhóm D1 (`[ĐÃ CHỐT (11/12/2026) — A05-1]`) |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` (Nhóm A) |
| `requisition_id` | `uuid` | `FK` | Tham chiếu `requisitions.requisition_id` (Nhóm A) |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `cohort_code` | `string` | `UK` | Mã nhóm D1 duy nhất |
| `cohort_name` | `string` | — | Tên nhóm D1 |
| `d1_window_start` | `date` | — | Ngày đầu cửa sổ gom nhóm D1 |
| `d1_window_end` | `date` | — | Ngày cuối cửa sổ gom nhóm D1 |
| `status` | `string` | — | Trạng thái nhóm |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.2. `cohort_members`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `cohort_member_id` | `uuid` | `PK` | Định danh thành viên nhóm D1 |
| `cohort_id` | `uuid` | `FK` | Tham chiếu `cohorts.cohort_id` · `UK(cohort_id, person_id)` |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (Nhóm C) |
| `origin_placement_id` | `uuid` | `FK` | Tham chiếu `placements.placement_id` (lần việc D1 gốc) |
| `origin_d1_date` | `date` | — | Ngày D1 gốc bất biến dùng tính `due_date = origin_d1_date + (x - 1)` |
| `member_status` | `string` | — | Trạng thái thành viên |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.3. `placements`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `placement_id` | `uuid` | `PK` | Định danh lần việc thực tế |
| `d1_proposal_id` | `uuid` | `FK` | Tham chiếu `d1_proposals.proposal_id` (Nhóm C — chỉ tạo sau khi đề xuất D1 được duyệt) |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` (Nhóm C) |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (Nhóm C) |
| `site_id` | `uuid` | `FK` | Tham chiếu `sites.site_id` (Nhóm A) |
| `cohort_id` | `uuid` | `FK` | Tham chiếu `cohorts.cohort_id` |
| `requisition_id` | `uuid` | `FK` | Tham chiếu `requisitions.requisition_id` (Nhóm A) |
| `placement_status` | `string` | — | `ACTIVE` / `ON_LEAVE` / `TRANSFERRED` / `ENDED` |
| `idempotency_key` | `string` | `UK` | Khóa chống tạo trùng lần việc khi phê duyệt lại D1 (`U02`) |
| `start_date` | `date` | — | Ngày bắt đầu làm việc (kiểu `DATE` tại VN) |
| `end_date` | `date` | — | Ngày kết thúc làm việc (nullable, kiểu `DATE` tại VN) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.4. `checkpoints`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `checkpoint_id` | `uuid` | `PK` | Định danh mốc theo dõi Dx |
| `cohort_member_id` | `uuid` | `FK` | Tham chiếu `cohort_members.cohort_member_id` · `UK(cohort_member_id, checkpoint_type, age_day)` |
| `placement_id` | `uuid` | `FK` | Tham chiếu `placements.placement_id` (nullable — lần việc hiện hành nếu chuyển việc) |
| `checkpoint_type` | `string` | — | Loại mốc (VD: `RETENTION_DX`) |
| `age_day` | `int` | — | Tuổi mốc (`7`, `30`, `60`, `90`) |
| `checkpoint_status` | `string` | — | `SCHEDULED` / `OPEN` / `NOT_MATURE` / `PENDING_VERIFICATION` / `CONCLUDED` |
| `due_date` | `date` | — | Ngày mốc theo lịch VN (`origin_d1_date + age_day - 1`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.5. `checkpoint_observations`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `observation_id` | `uuid` | `PK` | Định danh phản hồi quan sát tại mốc Dx |
| `checkpoint_id` | `uuid` | `FK` | Tham chiếu `checkpoints.checkpoint_id` |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (`ERD-02` + `ERD-12` `on_behalf_of`) |
| `submitted_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`, `ERD-12` = `recorded_by`) |
| `observer_type` | `string` | — | `WORKER` / `CUSTOMER` (`ERD-12` `on_behalf_of`) |
| `observation_source` | `string` | — | Nguồn quan sát (`WORKER_SELF` / `CUSTOMER_CONFIRMED` / `PARTNER`) |
| `channel` | `string` | — | Kênh tiếp nhận (`ERD-12` = `intake_channel`) |
| `employed_at_dx` | `boolean` | — | Có việc làm tại mốc Dx hay không |
| `is_original_customer` | `boolean` | — | Có còn làm tại khách hàng ban đầu hay không |
| `employment_effective_date` | `date` | — | Ngày bắt đầu hiệu lực làm việc (so với `due_date`) |
| `employment_end_date` | `date` | — | Ngày nghỉ việc (`nullable`; đạt khi `NULL` hoặc `>= due_date`) |
| `is_self_reported_unverified` | `boolean` | — | Cờ tự khai chưa xác thực (`I17`) |
| `observation_content` | `text` | — | Nội dung phản hồi (thuộc diện kiểm kê PII `I18`) |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (Nhóm D, `ERD-02`) |
| `observed_at` | `datetime` | — | Thời điểm phát sinh quan sát |
| `received_at` | `datetime` | — | Thời điểm hệ thống tiếp nhận |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.6. `checkpoint_conclusions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `conclusion_id` | `uuid` | `PK` | Định danh kết luận đối soát mốc Dx |
| `checkpoint_id` | `uuid` | `FK` | Tham chiếu `checkpoints.checkpoint_id` |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `entered_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (có cạnh nối trực tiếp; bắt buộc `<> approver_id`) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `conclusion_version` | `int` | — | Phiên bản kết luận (khi điều chỉnh kết luận cũ sinh phiên bản mới `DL-01`) |
| `metric_code` | `string` | — | `K03A` / `K03B` |
| `conclusion_code` | `string` | — | `ACHIEVED` / `NOT_ACHIEVED` / `PENDING_VERIFICATION` / `NOT_MATURE` |
| `conclusion_status` | `string` | — | `AUTO_CONFIRMED` / `PENDING_APPROVAL` / `APPROVED` / `SUPERSEDED` |
| `conclusion_reason` | `string` | — | Lý do kết luận hoặc điều chỉnh |
| `concluded_at` | `datetime` | — | Thời điểm chốt kết luận |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.7. `tasks`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `task_id` | `uuid` | `PK` | Định danh tác vụ theo dõi Dx |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` (Nhóm A) |
| `placement_id` | `uuid` | `FK` | Tham chiếu `placements.placement_id` |
| `checkpoint_id` | `uuid` | `FK` | Tham chiếu `checkpoints.checkpoint_id` |
| `assigned_to` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `task_type` | `string` | — | Loại tác vụ (`CHECKPOINT_FOLLOWUP` / `VERIFICATION`) |
| `task_status` | `string` | — | `OPEN` / `IN_PROGRESS` / `DONE` / `OVERDUE` |
| `due_at` | `datetime` | — | Hạn xử lý (quét cảnh báo bởi `UC-31`) |
| `completed_at` | `datetime` | — | Thời điểm hoàn tất |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.8. `support_cases`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `case_id` | `uuid` | `PK` | Định danh vụ việc hỗ trợ/khiếu nại NLĐ (`UC-18`, `UC-30`) |
| `placement_id` | `uuid` | `FK` | Tham chiếu `placements.placement_id` |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (Nhóm C, `ERD-02`) |
| `checkpoint_id` | `uuid` | `FK` | Tham chiếu `checkpoints.checkpoint_id` (nullable) |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (Nhóm D, `ERD-02`, `allowed_use = 'SUPPORT_ONLY'`) |
| `case_type` | `string` | — | Phân loại vụ việc |
| `severity` | `string` | — | Mức độ (`CRITICAL` / `HIGH` / `MEDIUM` / `LOW` — `[ĐÃ CHỐT (11/12/2026) — A06-3]`) |
| `case_status` | `string` | — | `OPEN` / `ASSIGNED` / `IN_PROGRESS` / `CLOSED` / `REOPENED` |
| `intake_channel` | `string` | — | Kênh tiếp nhận nhập hộ (`on_behalf_of`) |
| `recorded_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03` — nhân sự nhập hộ) |
| `owner_id` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03` — đầu mối xử lý vụ việc) |
| `opened_at` | `datetime` | — | Thời điểm mở vụ việc |
| `closed_at` | `datetime` | — | Thời điểm đóng vụ việc |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.9. `case_events`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `case_event_id` | `uuid` | `PK` | Định danh sự kiện nhật ký vụ việc |
| `case_id` | `uuid` | `FK` | Tham chiếu `support_cases.case_id` |
| `actor_id` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `event_type` | `string` | — | `OPEN` / `ASSIGN` / `COMMENT` / `CLOSE` / `REOPEN` |
| `old_status` | `string` | — | Trạng thái cũ |
| `new_status` | `string` | — | Trạng thái mới |
| `event_note` | `text` | — | Nội dung ghi chú xử lý (thuộc diện kiểm kê PII `I18`) |
| `occurred_at` | `datetime` | — | Thời điểm phát sinh |

### 3.10. `employment_events`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `event_id` | `uuid` | `PK` | Định danh sự kiện biến động việc làm |
| `placement_id` | `uuid` | `FK` | Tham chiếu `placements.placement_id` |
| `checkpoint_id` | `uuid` | `FK` | Tham chiếu `checkpoints.checkpoint_id` (nullable) |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (Nhóm D, `ERD-02`) |
| `event_type` | `string` | — | `CONFIRMED_LEAVE` / `RESIGNED` / `TERMINATED` / `EXTERNAL_EMPLOYMENT` |
| `event_status` | `string` | — | Trạng thái xác minh sự kiện |
| `effective_at` | `datetime` | — | Thời điểm hiệu lực nghiệp vụ |
| `received_at` | `datetime` | — | Thời điểm hệ thống nhận thông tin |
| `recorded_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.11. `placement_transitions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `transition_id` | `uuid` | `PK` | Định danh chuyển việc nội bộ trong L3 (`UC-16`) |
| `old_placement_id` | `uuid` | `FK` | Tham chiếu `placements.placement_id` (lần việc cũ) |
| `new_placement_id` | `uuid` | `FK` | Tham chiếu `placements.placement_id` (lần việc mới — chỉ nội bộ L3, giữ nguyên `cohort_member_id` gốc) |
| `transition_reason` | `string` | — | Lý do chuyển việc |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G — `ACT-12` phê duyệt) |
| `transitioned_at` | `datetime` | — | Thời điểm chuyển việc |
