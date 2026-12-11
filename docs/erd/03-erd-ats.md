# ERD Nhóm C · ATS, Định danh Con người & Tuyển dụng (`03-erd-ats`)

**Phân hệ:** Nhóm C — Định danh Con người, PII tách lớp, Gộp/Tách hồ sơ, Tiếp nhận, Ứng tuyển, Phỏng vấn, Offer & Đề xuất D1  
**Thống kê mô hình:** **16 thực thể bản địa** · **36 quan hệ** (`31` gốc + `5` cạnh FK bổ sung theo `ERD-02`) · `8` thực thể biên tham chiếu (`External Stub`, không tính vào tổng thực thể Nhóm C)  
**Mã liên kết:** `ATS-01..04`, `WEB-03`, `DL-01` · `UC-05..09` · **Tài liệu liên quan:** [Tổng quan ERD](./00-erd-tong-quan.md) · [SRS ATS](../srs/03-ats-onsite.md) · [SAD Luồng ATS & VMS](../sad/03-luong-ats-vms.md) · [Ràng buộc DDL](./08-rang-buoc-csdl-ddl.md)

---

## 1. Sơ đồ ERD Chuẩn hóa (Mermaid `erDiagram`)

> **Lưu ý đọc sơ đồ:**
> - Nhóm **Native Entities** chứa đủ `16` thực thể Nhóm C với toàn bộ cột gốc từ `code-mermaid-diagram.md`.
> - Đã vẽ bổ sung đủ **`5` cạnh FK nghiệp vụ** (`ERD-02`): `application_status_history` → `jd_versions`, `interview_appointments` → `jd_versions`, và `d1_proposals` → `persons/sites/requisitions`.
> - Nhóm **External Stubs** (`8` bảng từ Nhóm A, D, G) chỉ phục vụ nối khóa ngoại liên phân hệ, không tính vào số thực thể của Nhóm C.

```mermaid
erDiagram

    %% =====================================================
    %% C - ATS / PEOPLE / RECRUITMENT (16 NATIVE ENTITIES, 36 EDGES)
    %% =====================================================

    persons {
        uuid person_id PK
        string person_code UK
        string identity_status
        uuid merged_into_person_id FK "self-FK"
        string status
        datetime created_at
        datetime updated_at
    }

    person_pii {
        uuid pii_id PK
        uuid person_id FK "UK"
        string full_name
        date date_of_birth
        string phone_hash UK
        string national_id_hash UK
        string encrypted_phone
        string encrypted_national_id
        datetime created_at
        datetime updated_at
    }

    person_external_ids {
        uuid external_id PK
        uuid person_id FK
        string provider
        string external_value
        datetime verified_at
        datetime created_at
        datetime updated_at
    }

    person_merge_history {
        uuid merge_id PK
        uuid target_person_id FK
        uuid old_person_id FK
        uuid approval_id FK
        string merge_reason
        boolean is_reverted
        uuid reverted_by_approval_id FK
        datetime merged_at
        datetime reverted_at
    }

    person_merge_items {
        uuid merge_item_id PK
        uuid merge_id FK
        string entity_type
        uuid entity_id
        datetime moved_at
    }

    application_submissions {
        uuid submission_id PK
        uuid application_id FK "nullable before verification"
        uuid person_id FK "nullable before verification"
        uuid jd_version_id FK
        uuid publication_id FK
        uuid consent_id FK
        string receipt_id UK
        string receipt_idempotency_key UK
        string submission_token UK
        string notice_version
        string source_channel
        json submitted_payload
        string verification_status
        datetime submitted_at
        datetime created_at
        datetime updated_at
    }

    duplicate_candidates {
        uuid candidate_id PK
        uuid submission_id FK
        uuid matched_person_id FK
        decimal match_score
        string match_reason
        string resolution_status
        uuid resolved_by FK
        datetime resolved_at
        datetime created_at
        datetime updated_at
    }

    applications {
        uuid application_id PK
        uuid person_id FK
        uuid jd_version_id FK
        string application_status
        datetime applied_at
        datetime created_at
        datetime updated_at
    }

    application_jd_migrations {
        uuid migration_id PK
        uuid application_id FK
        uuid from_jd_version_id FK
        uuid to_jd_version_id FK
        uuid decided_by FK
        uuid approval_id FK
        string reason
        datetime migrated_at
    }

    application_screenings {
        uuid screening_id PK
        uuid application_id FK
        uuid screened_by FK
        string screening_result
        text notes
        datetime screened_at
        datetime created_at
        datetime updated_at
    }

    application_status_history {
        uuid status_history_id PK
        uuid application_id FK
        uuid jd_version_id FK "JD version at action time"
        string old_status
        string new_status
        uuid changed_by FK
        string reason
        datetime effective_at
    }

    interview_appointments {
        uuid appointment_id PK
        uuid application_id FK
        uuid jd_version_id FK "JD version at action time"
        uuid rescheduled_from_id FK "self-FK"
        int appointment_no
        datetime scheduled_at
        string location
        string appointment_status
        string attendance_status
        datetime attended_at
        uuid created_by FK
        datetime created_at
        datetime updated_at
    }

    interview_results {
        uuid interview_result_id PK
        uuid appointment_id FK
        string result
        text feedback
        uuid assessed_by FK
        datetime assessed_at
        datetime created_at
        datetime updated_at
    }

    offers {
        uuid offer_id PK
        uuid application_id FK
        int offer_version
        decimal offered_salary
        string offer_status
        datetime issued_at
        datetime expires_at
        datetime created_at
        datetime updated_at
    }

    offer_responses {
        uuid response_id PK
        uuid offer_id FK
        string response
        string rejection_reason
        datetime responded_at
    }

    d1_proposals {
        uuid proposal_id PK
        uuid application_id FK
        uuid person_id FK
        uuid site_id FK
        uuid requisition_id FK
        date d1_date
        string shift
        uuid evidence_id FK
        int proposal_version
        string proposal_status
        uuid customer_confirmed_by FK "customer_contacts"
        datetime customer_confirmed_at
        string intake_channel "on_behalf_of channel"
        uuid recorded_by FK "staff entering on behalf"
        uuid approval_id FK
        datetime approved_at
        datetime created_at
        datetime updated_at
    }

    %% External Stubs (Tham chiếu liên phân hệ - không tính vào 16 thực thể Nhóm C)
    jd_versions {
        uuid jd_version_id PK "External ref -> Nhóm A"
    }

    web_publications {
        uuid publication_id PK "External ref -> Nhóm A"
    }

    customer_contacts {
        uuid contact_id PK "External ref -> Nhóm A"
    }

    sites {
        uuid site_id PK "External ref -> Nhóm A"
    }

    requisitions {
        uuid requisition_id PK "External ref -> Nhóm A"
    }

    evidences {
        uuid evidence_id PK "External ref -> Nhóm D"
    }

    approvals {
        uuid approval_id PK "External ref -> Nhóm G"
    }

    consents {
        uuid consent_id PK "External ref -> Nhóm G"
    }

    %% 31 Original Relationships
    persons ||--o| person_pii : protects
    persons o|--o{ persons : merged_into
    persons ||--o{ person_external_ids : identifies
    persons ||--o{ applications : applies
    persons ||--o{ person_merge_history : target
    persons ||--o{ person_merge_history : merged_from
    approvals ||--o{ person_merge_history : authorizes
    person_merge_history ||--o{ person_merge_items : moves
    jd_versions ||--o{ application_submissions : receives_for
    web_publications o|--o{ application_submissions : generates
    consents o|--o{ application_submissions : records
    persons o|--o{ application_submissions : resolves_to
    applications o|--o{ application_submissions : linked_to
    application_submissions ||--o{ duplicate_candidates : flags
    persons ||--o{ duplicate_candidates : matches
    jd_versions ||--o{ applications : receives
    applications ||--o{ application_jd_migrations : migrates
    jd_versions ||--o{ application_jd_migrations : from_jd
    jd_versions ||--o{ application_jd_migrations : to_jd
    approvals ||--o{ application_jd_migrations : authorizes
    applications ||--o{ application_screenings : screened
    applications ||--o{ application_status_history : tracks
    applications ||--o{ interview_appointments : schedules
    interview_appointments o|--o| interview_appointments : rescheduled_from
    interview_appointments ||--o{ interview_results : produces
    applications ||--o{ offers : receives
    offers ||--o{ offer_responses : answered_by
    applications ||--o{ d1_proposals : proposes
    customer_contacts o|--o{ d1_proposals : confirms
    evidences o|--o{ d1_proposals : supports
    approvals o|--o{ d1_proposals : authorizes

    %% 5 Supplemental Relationships (ERD-02)
    jd_versions ||--o{ application_status_history : contextualizes_status
    jd_versions ||--o{ interview_appointments : contextualizes_interview
    persons ||--o{ d1_proposals : proposed_for
    sites ||--o{ d1_proposals : stationed_at
    requisitions ||--o{ d1_proposals : fulfills_requisition
```

---

## 2. Đối soát 5 Cạnh Bổ sung (`ERD-02`), Cột Audit `users` & Chuẩn hóa Kỹ thuật

### 2.1. Chi tiết 5 cạnh FK bổ sung từ `ERD-02`
| STT | Quan hệ bổ sung | Cột FK nguồn | Lý do nghiệp vụ |
| ---: | --- | --- | --- |
| 1 | `jd_versions \|\|--o{ application_status_history` | `application_status_history.jd_version_id` | Bảo toàn ngữ cảnh phiên bản JD tại thời điểm chuyển trạng thái (`UC-07`, `UC-08`) |
| 2 | `jd_versions \|\|--o{ interview_appointments` | `interview_appointments.jd_version_id` | Ghi nhận buổi phỏng vấn gắn với phiên bản JD nào trước/sau khi đổi JD (`UC-08`) |
| 3 | `persons \|\|--o{ d1_proposals` | `d1_proposals.person_id` | Kiểm tra người lao động đồng nhất với `applications.person_id` khi đề xuất D1 (`DL-01`) |
| 4 | `sites \|\|--o{ d1_proposals` | `d1_proposals.site_id` | Xác định nhà máy thực tế người lao động đi làm ngày D1 |
| 5 | `requisitions \|\|--o{ d1_proposals` | `d1_proposals.requisition_id` | Xác định đơn tuyển dụng hưởng chỉ tiêu D1 |

### 2.2. Cột khóa ngoại kiểm toán trỏ `users` (`ERD-03`)
7 cột nhân sự thao tác dưới đây trỏ `users(user_id)` trong PostgreSQL DDL và được lược nét nối trên sơ đồ Mermaid Nhóm C:

| Bảng | Cột FK | Tham chiếu | Ý nghĩa nghiệp vụ |
| --- | --- | --- | --- |
| `duplicate_candidates` | `resolved_by` | `users.user_id` | Nhân sự tuyển dụng xác minh gộp/tách hồ sơ trùng (`UC-06`) |
| `application_jd_migrations` | `decided_by` | `users.user_id` | Người đề xuất chuyển ứng tuyển sang phiên bản JD mới (`UC-08`) |
| `application_screenings` | `screened_by` | `users.user_id` | Nhân sự sàng lọc sơ bộ hồ sơ |
| `application_status_history` | `changed_by` | `users.user_id` | Người/hệ thống thực hiện chuyển trạng thái ứng tuyển |
| `interview_appointments` | `created_by` | `users.user_id` | Nhân sự tạo/hẹn lại lịch phỏng vấn |
| `interview_results` | `assessed_by` | `users.user_id` | Người ghi nhận kết quả đánh giá phỏng vấn |
| `d1_proposals` | `recorded_by` | `users.user_id` | Nhân sự onsite nhập hộ đề xuất D1 (`on_behalf_of` — bắt buộc khác `approval_steps.approver_id` theo Maker-checker) |

### 2.3. Chuẩn hóa tên cột & điểm `[CHỜ XÁC NHẬN]`
- **`ERD-05` (`applications.application_status`):** Tên cột chuẩn trong ERD và DDL là `application_status` (không dùng `applications.status`).
- **`ERD-10` (Tiếp nhận công khai `UC-05` trước khi xác minh `UC-06`):** `application_submissions.person_id`, `application_submissions.application_id` và `consents.person_id` (tại Nhóm G) đều là `nullable before verification`. Chỉ sau khi `UC-06` xác minh trùng/tạo `persons`, hệ thống mới gán `person_id` cho cả `application_submissions` và `consents`.
- **Tách PII (`DL-01`, `I18`, `UC-24`):** Bảng `persons` không chứa thông tin nhạy cảm thô; `person_pii` lưu trường mã hóa (`encrypted_phone`, `encrypted_national_id`) và giá trị băm (`phone_hash`, `national_id_hash`). `application_submissions.submitted_payload` nằm trong danh mục kiểm kê cần che/xóa PII sau khi hết hạn đối chiếu (`I18`).
- **Tách người trùng (`UC-06`):** Dùng `person_merge_history` (`is_reverted`, `reverted_by_approval_id`) và `person_merge_items` để hoàn tác chính xác các bản ghi con nếu gộp nhầm.

> **[ĐÃ CHỐT (11/12/2026) — A01-5 / SLA-01] SLA xác nhận D1 (`d1_proposals`) & chứng cứ tối thiểu:**
> - **Đề xuất:** Onsite gửi `d1_proposals` ≤ 24h (hoặc cuối ngày `D1+1`), Điều phối Hub duyệt chéo qua `approvals` ≤ 24h; chứng cứ `evidence_id` tối thiểu là Email xác nhận từ `customer_contacts` hoặc Bảng điểm danh có chữ ký/xác nhận của `customer_contacts`.

---

## 3. Từ điển Dữ liệu Chi tiết (16 Thực thể)

### 3.1. `persons`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `person_id` | `uuid` | `PK` | Mã định danh lõi bất biến; không dùng số điện thoại làm PK (`DL-01`) |
| `person_code` | `string` | `UK` | Mã người lao động nội bộ |
| `identity_status` | `string` | — | `PENDING` / `VERIFIED` / `MERGED` |
| `merged_into_person_id` | `uuid` | `FK` | Self-FK trỏ `persons.person_id` nếu đã gộp vào hồ sơ chính |
| `status` | `string` | — | Trạng thái hồ sơ người |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.2. `person_pii`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `pii_id` | `uuid` | `PK` | Định danh bản ghi PII |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (`UK` 1-1) |
| `full_name` | `string` | — | Họ và tên đầy đủ (PII) |
| `date_of_birth` | `date` | — | Ngày sinh (PII) |
| `phone_hash` | `string` | `UK` | Giá trị băm chuẩn hóa số điện thoại để phát hiện trùng không lộ SĐT thô |
| `national_id_hash` | `string` | `UK` | Giá trị băm số CCCD/CMND để kiểm tra trùng định danh |
| `encrypted_phone` | `string` | — | Số điện thoại mã hóa theo chính sách `SEC-04` |
| `encrypted_national_id` | `string` | — | Số CCCD/CMND mã hóa theo chính sách `SEC-04` |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.3. `person_external_ids`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `external_id` | `uuid` | `PK` | Định danh bản ghi ánh xạ mã ngoài |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` |
| `provider` | `string` | — | Hệ thống nguồn / nhà cung cấp mã ngoài (`DL-01`) |
| `external_value` | `string` | — | Giá trị mã tại hệ thống nguồn |
| `verified_at` | `datetime` | — | Thời điểm đối chiếu hợp lệ |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.4. `person_merge_history`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `merge_id` | `uuid` | `PK` | Định danh phiên gộp hồ sơ |
| `target_person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (hồ sơ chính giữ lại) |
| `old_person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (hồ sơ cũ bị gộp) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `merge_reason` | `string` | — | Lý do gộp hồ sơ |
| `is_reverted` | `boolean` | — | Cờ đánh dấu đã tách/hoàn tác gộp hay chưa |
| `reverted_by_approval_id` | `uuid` | — | ID phê duyệt hoàn tác tách hồ sơ (`UC-06`) |
| `merged_at` | `datetime` | — | Thời điểm gộp |
| `reverted_at` | `datetime` | — | Thời điểm hoàn tác (nếu có) |

### 3.5. `person_merge_items`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `merge_item_id` | `uuid` | `PK` | Định danh chi tiết mục đã chuyển khi gộp |
| `merge_id` | `uuid` | `FK` | Tham chiếu `person_merge_history.merge_id` |
| `entity_type` | `string` | — | Tên bảng con (`applications`, `referrals`, `worker_passports`, ...) |
| `entity_id` | `uuid` | — | PK của bản ghi con được chuyển sang `target_person_id` |
| `moved_at` | `datetime` | — | Thời điểm di chuyển tham chiếu |

### 3.6. `application_submissions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `submission_id` | `uuid` | `PK` | Định danh lượt nộp hồ sơ thô |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` (`nullable` trước xác minh) |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (`nullable` trước xác minh) |
| `jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (Nhóm A) |
| `publication_id` | `uuid` | `FK` | Tham chiếu `web_publications.publication_id` (Nhóm A, nullable nếu qua kênh nội bộ) |
| `consent_id` | `uuid` | `FK` | Tham chiếu `consents.consent_id` (Nhóm G) |
| `receipt_id` | `string` | `UK` | Mã biên nhận trả về cho Website/ứng viên (`INT-01`) |
| `receipt_idempotency_key` | `string` | `UK` | Khóa chống nộp trùng khi gửi lại cùng giao dịch (`WEB-03`) |
| `submission_token` | `string` | `UK` | Token tra cứu lượt nộp |
| `notice_version` | `string` | — | Phiên bản thông báo bảo vệ dữ liệu cá nhân (`I18`) lúc nộp |
| `source_channel` | `string` | — | Kênh nộp (`WEB_VI` / `WEB_EN` / `PARTNER_BATCH` / `ONSITE_ON_BEHALF`) |
| `submitted_payload` | `json` | — | Dữ liệu thô gửi lên (thuộc diện kiểm kê PII `I18`) |
| `verification_status` | `string` | — | `PENDING` / `VERIFIED` / `DUPLICATE_REVIEW` / `REJECTED` |
| `submitted_at` | `datetime` | — | Thời điểm nộp hồ sơ |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.7. `duplicate_candidates`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `candidate_id` | `uuid` | `PK` | Định danh ca nghi ngờ trùng hồ sơ |
| `submission_id` | `uuid` | `FK` | Tham chiếu `application_submissions.submission_id` |
| `matched_person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` nghi ngờ trùng |
| `match_score` | `decimal` | — | Điểm tương đồng định danh |
| `match_reason` | `string` | — | Tiêu chí khớp (SĐT, CCCD, họ tên + ngày sinh) |
| `resolution_status` | `string` | — | `PENDING` / `MERGED` / `DISTINCT_PERSON` |
| `resolved_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `resolved_at` | `datetime` | — | Thời điểm xử lý |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.8. `applications`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `application_id` | `uuid` | `PK` | Định danh hồ sơ ứng tuyển chính thức |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` |
| `jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (phiên bản JD hiện hành của ứng tuyển) |
| `application_status` | `string` | — | Tên cột chuẩn (`ERD-05`): `APPLIED` / `SCREENED` / `INTERVIEWING` / `OFFERED` / `OFFER_ACCEPTED` / `D1_PROPOSED` / `D1_CONFIRMED` / `REJECTED` / `WITHDRAWN` |
| `applied_at` | `datetime` | — | Thời điểm ứng tuyển |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.9. `application_jd_migrations`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `migration_id` | `uuid` | `PK` | Định danh sự kiện chuyển đổi phiên bản JD (`UC-08`) |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` |
| `from_jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (bản cũ) |
| `to_jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (bản mới) |
| `decided_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `reason` | `string` | — | Lý do chuyển hoặc giữ nguyên phiên bản JD |
| `migrated_at` | `datetime` | — | Thời điểm chuyển phiên bản |

### 3.10. `application_screenings`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `screening_id` | `uuid` | `PK` | Định danh lượt sàng lọc hồ sơ |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` |
| `screened_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `screening_result` | `string` | — | Kết quả sàng lọc (`PASS` / `FAIL` / `HOLD`) |
| `notes` | `text` | — | Ghi chú sàng lọc |
| `screened_at` | `datetime` | — | Thời điểm sàng lọc |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.11. `application_status_history`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `status_history_id` | `uuid` | `PK` | Định danh lịch sử chuyển trạng thái |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` |
| `jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (`ERD-02` — phiên bản JD tại thời điểm hành động) |
| `old_status` | `string` | — | Trạng thái trước |
| `new_status` | `string` | — | Trạng thái sau |
| `changed_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `reason` | `string` | — | Lý do chuyển trạng thái |
| `effective_at` | `datetime` | — | Thời điểm hiệu lực trạng thái mới |

### 3.12. `interview_appointments`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `appointment_id` | `uuid` | `PK` | Định danh lịch hẹn phỏng vấn |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` |
| `jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (`ERD-02` — phiên bản JD tại buổi hẹn) |
| `rescheduled_from_id` | `uuid` | `FK` | Self-FK trỏ `interview_appointments.appointment_id` khi hẹn lại |
| `appointment_no` | `int` | — | Số lần hẹn (`1, 2, ...`) |
| `scheduled_at` | `datetime` | — | Thời gian hẹn phỏng vấn |
| `location` | `string` | — | Địa điểm / hình thức phỏng vấn |
| `appointment_status` | `string` | — | `SCHEDULED` / `RESCHEDULED` / `COMPLETED` / `CANCELLED` |
| `attendance_status` | `string` | — | Trạng thái tham dự (`ATTENDED` / `NO_SHOW` / `PENDING`) |
| `attended_at` | `datetime` | — | Thời điểm có mặt thực tế |
| `created_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.13. `interview_results`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `interview_result_id` | `uuid` | `PK` | Định danh kết quả phỏng vấn |
| `appointment_id` | `uuid` | `FK` | Tham chiếu `interview_appointments.appointment_id` |
| `result` | `string` | — | Kết quả (`PASS` / `FAIL` / `PENDING`) |
| `feedback` | `text` | — | Nhận xét đánh giá |
| `assessed_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `assessed_at` | `datetime` | — | Thời điểm đánh giá |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.14. `offers`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `offer_id` | `uuid` | `PK` | Định danh thư mời nhận việc |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` |
| `offer_version` | `int` | — | Phiên bản offer |
| `offered_salary` | `decimal` | — | Mức lương đề nghị |
| `offer_status` | `string` | — | `ISSUED` / `ACCEPTED` / `REJECTED` / `EXPIRED` / `WITHDRAWN` |
| `issued_at` | `datetime` | — | Thời điểm phát hành |
| `expires_at` | `datetime` | — | Thời điểm hết hạn phản hồi |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.15. `offer_responses`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `response_id` | `uuid` | `PK` | Định danh phản hồi offer |
| `offer_id` | `uuid` | `FK` | Tham chiếu `offers.offer_id` |
| `response` | `string` | — | `ACCEPTED` / `REJECTED` |
| `rejection_reason` | `string` | — | Lý do từ chối (nếu có) |
| `responded_at` | `datetime` | — | Thời điểm phản hồi |

### 3.16. `d1_proposals`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `proposal_id` | `uuid` | `PK` | Định danh đề xuất xác nhận ngày đầu đi làm thực tế (D1) |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (`ERD-02` — kiểm tra đồng nhất ứng tuyển) |
| `site_id` | `uuid` | `FK` | Tham chiếu `sites.site_id` (Nhóm A, `ERD-02`) |
| `requisition_id` | `uuid` | `FK` | Tham chiếu `requisitions.requisition_id` (Nhóm A, `ERD-02`) |
| `d1_date` | `date` | — | Ngày đầu đi làm thực tế (kiểu `DATE` theo lịch VN) |
| `shift` | `string` | — | Ca làm việc ngày D1 |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (Nhóm D — Email/Bảng điểm danh khách hàng) |
| `proposal_version` | `int` | — | Số phiên bản đề xuất (nếu đệ trình lại) |
| `proposal_status` | `string` | — | `DRAFT` / `PENDING_APPROVAL` / `APPROVED` / `REJECTED` |
| `customer_confirmed_by` | `uuid` | `FK` | Tham chiếu `customer_contacts.contact_id` (Nhóm A) |
| `customer_confirmed_at` | `datetime` | — | Thời điểm đầu mối khách hàng xác nhận |
| `intake_channel` | `string` | — | Kênh nhập hộ (`on_behalf_of`) |
| `recorded_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03` — người lập đề xuất D1, bắt buộc khác người duyệt) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G — Điều phối Hub duyệt chéo) |
| `approved_at` | `datetime` | — | Thời điểm duyệt kích hoạt `placements` |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |
