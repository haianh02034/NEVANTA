# ERD Nhóm G · Bảo mật, Phê duyệt & Tích hợp (`07-erd-bao-mat-duyet-tich-hop`)

**Phân hệ:** Nhóm G — Hạ tầng Dùng chung: Tổ chức, Người dùng, RBAC/ABAC 5 chiều, Phê duyệt Maker-checker, Audit log, Rule registry, Inbox/Outbox, Lô tích hợp, Dữ liệu cá nhân `I18` & Workspace  
**Thống kê mô hình:** **24 thực thể bản địa** · **28 quan hệ** (`27` gốc + `1` cạnh bổ sung `period_snapshots ||--o{ event_outbox` theo `ERD-01`) · `3` thực thể biên tham chiếu (`External Stub`, không tính vào tổng thực thể Nhóm G)  
**Mã liên kết:** `SEC-01..07`, `INT-01..05`, `DL-01..04` · `UC-23..27`, `UC-31..33`, `UC-37`, `UC-38` · **Tài liệu liên quan:** [Tổng quan ERD](./00-erd-tong-quan.md) · [SRS Phi chức năng](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Luồng Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [Ràng buộc DDL](./08-rang-buoc-csdl-ddl.md)

---

## 1. Sơ đồ ERD Chuẩn hóa (Mermaid `erDiagram`)

> **Lưu ý đọc sơ đồ:**
> - Nhóm **Native Entities** chứa đủ `24` thực thể Nhóm G với toàn bộ cột gốc từ `code-mermaid-diagram.md`.
> - **`ERD-01`:** Đã bổ sung quan hệ `period_snapshots ||--o{ event_outbox : publishes` (nối thực thể `event_outbox` vốn bị cô lập trong tệp nguồn, phục vụ phát hành báo cáo `INT-04`).
> - **`ERD-10`:** Đã chuyển `persons ||--o{ consents : grants` thành quan hệ tùy chọn `persons o|--o{ consents : grants` và đánh dấu `consents.person_id` là `nullable before verification` để `UC-05` ghi nhận sự đồng ý trước khi `UC-06` xác minh danh tính.
> - Nhóm **External Stubs** (`persons`, `evidences`, `period_snapshots`) chỉ phục vụ nối khóa ngoại liên phân hệ, không tính vào số thực thể của Nhóm G.

```mermaid
erDiagram

    %% =====================================================
    %% G - SHARED INFRASTRUCTURE / SECURITY / INTEGRATION (24 NATIVE ENTITIES, 28 EDGES)
    %% =====================================================

    departments {
        uuid department_id PK
        string dept_code UK
        string dept_name
        uuid parent_dept_id FK "self-FK"
        string status
        datetime created_at
        datetime updated_at
    }

    positions {
        uuid position_id PK
        string position_code UK
        string position_name
        string status
        datetime created_at
        datetime updated_at
    }

    classification_levels {
        uuid level_id PK
        string level_code UK
        string level_name
        int rank_order
        string status
        datetime created_at
        datetime updated_at
    }

    users {
        uuid user_id PK
        uuid department_id FK
        uuid position_id FK
        string username UK
        string email UK
        string account_type "HUMAN / SERVICE"
        boolean mfa_enabled
        string mfa_method
        string password_hash
        string account_status
        datetime last_login_at
        datetime created_at
        datetime updated_at
    }

    api_clients {
        uuid client_id PK
        uuid user_id FK
        string client_code UK
        string client_name
        json allowed_scopes
        string status
        datetime expires_at
        datetime created_at
        datetime updated_at
    }

    roles {
        uuid role_id PK
        string role_code UK
        string role_name
        string description
        datetime created_at
        datetime updated_at
    }

    permissions {
        uuid permission_id PK
        string permission_code UK
        string resource
        string action
    }

    role_assignments {
        uuid role_assignment_id PK
        uuid user_id FK
        uuid role_id FK
        datetime effective_from
        datetime effective_to
        string assignment_status
        datetime created_at
        datetime updated_at
    }

    role_permissions {
        uuid role_permission_id PK
        uuid role_id FK
        uuid permission_id FK
    }

    scope_grants {
        uuid scope_grant_id PK
        uuid user_id FK
        string scope_type
        uuid scope_id
        string purpose
        datetime effective_from
        datetime effective_to
        string grant_status
        datetime created_at
        datetime updated_at
    }

    access_policies {
        uuid access_policy_id PK
        uuid classification_level_id FK
        uuid department_id FK
        uuid position_id FK
        string policy_code UK
        string resource
        string policy_expression
        string policy_status
        datetime created_at
        datetime updated_at
    }

    approvals {
        uuid approval_id PK
        string object_type
        uuid object_id
        int object_version "freezes approved version"
        uuid requested_by FK
        string approval_status
        string approval_purpose
        datetime requested_at
        datetime completed_at
        datetime created_at
        datetime updated_at
    }

    approval_steps {
        uuid approval_step_id PK
        uuid approval_id FK
        int step_order
        uuid approver_id FK
        string decision
        string decision_reason
        datetime decided_at
    }

    audit_logs {
        uuid audit_id PK
        uuid actor_id FK
        string actor_type "HUMAN / SERVICE / SYSTEM"
        string action
        string result "ALLOW / DENY"
        string scope
        uuid rule_version_id FK
        string entity_type
        uuid entity_id
        json masked_diff "masked/redacted no raw PII"
        string payload_hash
        string prev_hash
        string record_hash
        string request_id
        datetime occurred_at
    }

    rule_versions {
        uuid rule_version_id PK "central rule registry"
        string rule_code
        string rule_type
        int version_no
        uuid approval_id FK
        json rule_content
        string rule_status
        datetime effective_from
        datetime effective_to
        datetime created_at
        datetime updated_at
    }

    event_inbox {
        uuid inbox_id PK
        string event_id "UK(source_system, event_id)"
        string event_type
        int schema_version
        string source_system
        json payload
        string payload_hash
        int retry_count
        datetime effective_at
        datetime received_at
        string processing_status
    }

    event_outbox {
        uuid outbox_id PK
        string event_id UK
        string target_system
        string event_type
        int schema_version
        json payload
        string payload_hash
        string publish_status
        int retry_count
        datetime created_at
        datetime published_at
    }

    integration_batches {
        uuid batch_id PK
        string integration_code
        string batch_type
        string batch_status
        int total_records
        int success_records
        int failed_records
        datetime started_at
        datetime completed_at
        datetime created_at
        datetime updated_at
    }

    integration_batch_lines {
        uuid batch_line_id PK
        uuid batch_id FK
        int line_no
        string source_row_key
        string line_status
        string error_code
        string error_message
        string entity_type
        uuid entity_id
        datetime created_at
    }

    exception_queue {
        uuid exception_id PK
        uuid batch_id FK
        uuid inbox_id FK
        uuid owner_id FK
        string entity_type
        uuid entity_id
        string exception_code
        string exception_message
        string exception_status
        datetime due_at
        datetime resolved_at
        datetime created_at
        datetime updated_at
    }

    consents {
        uuid consent_id PK
        uuid person_id FK "nullable before verification [ERD-10]"
        string consent_type
        string notice_version
        string purpose
        string consent_status
        datetime granted_at
        datetime withdrawn_at
        datetime created_at
    }

    data_requests {
        uuid data_request_id PK
        uuid person_id FK
        uuid handled_by FK
        uuid evidence_id FK
        string intake_channel "on_behalf_of channel"
        uuid recorded_by FK "staff entering on behalf"
        string request_type
        string request_status
        datetime requested_at
        datetime due_at
        datetime completed_at
        datetime created_at
        datetime updated_at
    }

    retention_policies {
        uuid retention_policy_id PK
        uuid rule_version_id FK
        string data_category
        string target_table
        string target_scope
        int retention_days
        string disposal_method
        string policy_status
        datetime created_at
        datetime updated_at
    }

    workspace_documents {
        uuid workspace_document_id PK
        string source_system
        string external_document_id
        string document_type
        string doc_version
        string classification
        string permission_status
        string owner
        string document_uri
        string index_status
        datetime last_checked_at
        datetime indexed_at
        datetime created_at
        datetime updated_at
    }

    %% External Stubs (Tham chiếu liên phân hệ - không tính vào 24 thực thể Nhóm G)
    persons {
        uuid person_id PK "External ref -> Nhóm C"
    }

    evidences {
        uuid evidence_id PK "External ref -> Nhóm D"
    }

    period_snapshots {
        uuid snapshot_id PK "External ref -> Nhóm F"
    }

    %% 27 Original Relationships (with ERD-10 optional update on consents)
    departments o|--o{ departments : parent
    departments ||--o{ users : contains
    positions ||--o{ users : holds
    users ||--o{ api_clients : authenticates
    classification_levels o|--o{ access_policies : enforces
    departments o|--o{ access_policies : scopes
    positions o|--o{ access_policies : scopes
    users ||--o{ role_assignments : receives
    roles ||--o{ role_assignments : assigned
    roles ||--o{ role_permissions : contains
    permissions ||--o{ role_permissions : grants
    users ||--o{ scope_grants : scoped
    users ||--o{ approvals : requests
    approvals ||--o{ approval_steps : requires
    users ||--o{ approval_steps : decides
    users ||--o{ audit_logs : performs
    rule_versions o|--o{ audit_logs : references
    approvals o|--o{ rule_versions : authorizes
    users ||--o{ exception_queue : owns
    integration_batches ||--o{ integration_batch_lines : details
    integration_batches ||--o{ exception_queue : generates
    event_inbox ||--o{ exception_queue : fails_into
    persons o|--o{ consents : grants
    persons ||--o{ data_requests : requests
    users o|--o{ data_requests : handles
    evidences o|--o{ data_requests : proves
    rule_versions o|--o{ retention_policies : governs

    %% 1 Supplemental Relationship (ERD-01)
    period_snapshots ||--o{ event_outbox : publishes
```

---

## 2. Quy ước Tổng hợp `ERD-01`, `ERD-03`, `ERD-10`, `ERD-13` & Mục Chờ Chốt

### 2.1. Quan hệ bổ sung `event_outbox` (`ERD-01` & `GAP-13`)
- **`ERD-01`:** Bảng `event_outbox` không có cạnh nối nào trong `code-mermaid-diagram.md`. Do đó bổ sung cạnh `period_snapshots ||--o{ event_outbox : publishes` để biểu diễn luồng phát hành bản chốt `QUARTERLY_KPI` / `COMMERCIAL` ra hệ thống báo cáo/tài chính (`INT-04`, `UC-22`). Trong `event_outbox`, tham chiếu nguồn lưu trong `payload` JSON (kèm `event_id` duy nhất và `payload_hash`).
- **Lưu ý `GAP-13` (`UC-05`):** Nếu giao tiếp Website → L3 (`INT-01`) sử dụng cơ chế bất đồng bộ phát thông báo tiếp nhận hồ sơ, `event_outbox` cũng tiếp nhận sự kiện từ `application_submissions` thông qua `event_type` và `payload`.

### 2.2. Tổng hợp đầy đủ quy ước 21 cột Audit `users` FK (`ERD-03`)
Trong mô hình gốc `code-mermaid-diagram.md`, có `13` cạnh nối `users` (`2` cạnh từ `departments`, `positions` vào `users` + `11` cạnh từ `users` tới `allocations`, `passport_skills`, `checkpoint_conclusions`, `api_clients`, `role_assignments`, `scope_grants`, `approvals`, `approval_steps`, `audit_logs`, `exception_queue`, `data_requests`). Riêng **`21` cột FK nhân sự thao tác** trên `20` bảng ở các phân hệ giữ dưới dạng quy ước trong bảng từ điển cột (có `FOREIGN KEY` trong PostgreSQL DDL) để sơ đồ Mermaid sạch:

| Nhóm | Bảng | Cột FK trỏ `users.user_id` | Số cột |
| --- | --- | --- | ---: |
| **A** | `jd_change_history`, `publication_drafts`, `publication_events` | `changed_by`, `created_by`, `actor_id` | `3` |
| **B** | `source_disputes`, `attribution_decisions` | `opened_by`, `decided_by` | `2` |
| **C** | `duplicate_candidates`, `application_jd_migrations`, `application_screenings`, `application_status_history`, `interview_appointments`, `interview_results`, `d1_proposals` | `resolved_by`, `decided_by`, `screened_by`, `changed_by`, `created_by`, `assessed_by`, `recorded_by` | `7` |
| **D** | `job_fit_reviews`, `evidences` | `reviewer_id`, `verified_by` | `2` |
| **E** | `checkpoint_observations`, `tasks`, `support_cases` *(2 cột)*, `case_events`, `employment_events` | `submitted_by`, `assigned_to`, `recorded_by`, `owner_id`, `actor_id`, `recorded_by` | `6` |
| **F** | `period_snapshots` | `locked_by` | `1` |
| **Tổng** | **20 bảng** | **21 cột FK audit/thao tác** | **21** |

*(Ghi chú thêm tại Nhóm G: `data_requests` đã có cạnh nối `users o|--o{ data_requests : handles` qua `handled_by`, đồng thời cột `data_requests.recorded_by` cũng tham chiếu `users.user_id` trong DDL.)*

### 2.3. Cơ chế Phê duyệt Đa hình `approvals` & `UC-38` (`ERD-13`)
- `approvals` sử dụng cặp `(object_type, object_id, object_version)` để phục vụ phê duyệt tập trung cho mọi thực thể (kể cả các bảng không có cột `approval_id` trực tiếp như `web_publications` tại `UC-04`, `role_assignments` / `scope_grants` tại `UC-38`, `kpi_targets` tại `UC-36`, `costs` tại `UC-30`).
- Bảng `role_permissions` là bảng trung gian bắt buộc trong `UC-38` (liên kết `roles` ↔ `permissions`).

### 2.4. Điểm `[CHỜ XÁC NHẬN]` liên quan Nhóm G
> **[ĐÃ CHỐT (11/12/2026) — A03-1 / A03-2 / A03-3] Pháp lý & Bảo vệ Dữ liệu Cá nhân (`I18`):**
> - **`A03-1`:** Pháp chế (`ACT-11`) ban hành điều khoản `I18`, nội dung `consents.notice_version`, phạm vi lưu trữ và quy trình ẩn danh hóa bản chốt đã khóa.
> - **`A03-2`:** Chốt thời hạn phản hồi `data_requests.due_at` và phạm vi chặn xử lý khi rút `consents`.
> - **`A03-3`:** Chốt bảng tham số `retention_policies.retention_days` và `disposal_method` cho từng nhóm dữ liệu.
>
> **[ĐÃ CHỐT (11/12/2026) — A02-2 / A02-3 / A02-4] Workspace, Ma trận Quyền & Giám sát Vận hành:**
> - Quy hoạch cấu trúc Google Workspace (`workspace_documents`, `A02-2`), ma trận quyền 5 chiều + ngưỡng xuất PII (`A02-3`), và ngưỡng tuổi hàng chờ `exception_queue` (`A02-4` / `OPS-04`).

---

## 3. Từ điển Dữ liệu Chi tiết (24 Thực thể)

### 3.1. `departments`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `department_id` | `uuid` | `PK` | Định danh phòng ban |
| `dept_code` | `string` | `UK` | Mã phòng ban duy nhất |
| `dept_name` | `string` | — | Tên phòng ban |
| `parent_dept_id` | `uuid` | `FK` | Self-FK trỏ phòng ban cấp cha |
| `status` | `string` | — | Trạng thái (`ACTIVE` / `INACTIVE`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.2. `positions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `position_id` | `uuid` | `PK` | Định danh chức danh |
| `position_code` | `string` | `UK` | Mã chức danh duy nhất |
| `position_name` | `string` | — | Tên chức danh |
| `status` | `string` | — | Trạng thái |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.3. `classification_levels`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `level_id` | `uuid` | `PK` | Định danh cấp bảo mật/phân loại dữ liệu |
| `level_code` | `string` | `UK` | Mã cấp (`PUBLIC` / `INTERNAL` / `CONFIDENTIAL` / `RESTRICTED`) |
| `level_name` | `string` | — | Tên cấp phân loại |
| `rank_order` | `int` | — | Thứ tự cấp độ dùng so sánh phân quyền 5 chiều (`SEC-01`) |
| `status` | `string` | — | Trạng thái |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.4. `users`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `user_id` | `uuid` | `PK` | Định danh tài khoản nội bộ (`HUMAN`) hoặc dịch vụ (`SERVICE`) |
| `department_id` | `uuid` | `FK` | Tham chiếu `departments.department_id` |
| `position_id` | `uuid` | `FK` | Tham chiếu `positions.position_id` |
| `username` | `string` | `UK` | Tên đăng nhập duy nhất |
| `email` | `string` | `UK` | Email định danh duy nhất |
| `account_type` | `string` | — | `HUMAN` / `SERVICE` (tách biệt tài khoản người và tài khoản dịch vụ `SEC-03`) |
| `mfa_enabled` | `boolean` | — | Bắt buộc `true` với tài khoản đặc quyền (`SEC-03`) |
| `mfa_method` | `string` | — | Phương thức xác thực đa yếu tố |
| `password_hash` | `string` | — | Mật khẩu băm (nếu không SSO) |
| `account_status` | `string` | — | `ACTIVE` / `LOCKED` / `REVOKED` |
| `last_login_at` | `datetime` | — | Lần đăng nhập gần nhất |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.5. `api_clients`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `client_id` | `uuid` | `PK` | Định danh client tích hợp API |
| `user_id` | `uuid` | `FK` | Tham chiếu `users.user_id` (`account_type = 'SERVICE'`) |
| `client_code` | `string` | `UK` | Mã client duy nhất |
| `client_name` | `string` | — | Tên ứng dụng gọi API (Website, Partner API, BI) |
| `allowed_scopes` | `json` | — | Danh sách scope API được phép gọi |
| `status` | `string` | — | Trạng thái (`ACTIVE` / `REVOKED` / `EXPIRED`) |
| `expires_at` | `datetime` | — | Hạn hiệu lực khóa/token |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.6. `roles`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `role_id` | `uuid` | `PK` | Định danh vai trò |
| `role_code` | `string` | `UK` | Mã vai trò (`ACT-01..ACT-17`) |
| `role_name` | `string` | — | Tên vai trò |
| `description` | `string` | — | Mô tả trách nhiệm |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.7. `permissions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `permission_id` | `uuid` | `PK` | Định danh quyền thao tác |
| `permission_code` | `string` | `UK` | Mã quyền duy nhất |
| `resource` | `string` | — | Tài nguyên/đối tượng nghiệp vụ |
| `action` | `string` | — | Một trong 7 hành động chuẩn (`VIEW` / `CREATE` / `UPDATE` / `CONFIRM` / `APPROVE` / `LOCK` / `EXPORT`, theo `SEC-02`) |

### 3.8. `role_assignments`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `role_assignment_id` | `uuid` | `PK` | Định danh gán vai trò cho người dùng (`UC-38`) |
| `user_id` | `uuid` | `FK` | Tham chiếu `users.user_id` |
| `role_id` | `uuid` | `FK` | Tham chiếu `roles.role_id` |
| `effective_from` | `datetime` | — | Hiệu lực từ (hỗ trợ ủy quyền có thời hạn `A01-4`) |
| `effective_to` | `datetime` | — | Hiệu lực đến |
| `assignment_status` | `string` | — | `PENDING_APPROVAL` / `ACTIVE` / `REVOKED` / `EXPIRED` |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.9. `role_permissions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `role_permission_id` | `uuid` | `PK` | Định danh liên kết vai trò ↔ quyền (`UC-38`) |
| `role_id` | `uuid` | `FK` | Tham chiếu `roles.role_id` |
| `permission_id` | `uuid` | `FK` | Tham chiếu `permissions.permission_id` |

### 3.10. `scope_grants`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `scope_grant_id` | `uuid` | `PK` | Định danh cấp phạm vi truy cập theo ngữ cảnh (`SEC-01`) |
| `user_id` | `uuid` | `FK` | Tham chiếu `users.user_id` |
| `scope_type` | `string` | — | Loại phạm vi (`HUB` / `CUSTOMER` / `SITE` / `CASE` / `APPLICATION`) |
| `scope_id` | `uuid` | — | PK đối tượng phạm vi được giao |
| `purpose` | `string` | — | Mục đích truy cập |
| `effective_from` | `datetime` | — | Hiệu lực từ |
| `effective_to` | `datetime` | — | Hiệu lực đến |
| `grant_status` | `string` | — | `ACTIVE` / `REVOKED` / `EXPIRED` |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.11. `access_policies`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `access_policy_id` | `uuid` | `PK` | Định danh chính sách kiểm soát truy cập 5 chiều |
| `classification_level_id` | `uuid` | `FK` | Tham chiếu `classification_levels.level_id` |
| `department_id` | `uuid` | `FK` | Tham chiếu `departments.department_id` (nullable) |
| `position_id` | `uuid` | `FK` | Tham chiếu `positions.position_id` (nullable) |
| `policy_code` | `string` | `UK` | Mã chính sách duy nhất |
| `resource` | `string` | — | Tài nguyên áp dụng |
| `policy_expression` | `string` | — | Biểu thức quy tắc kiểm tra tại máy chủ (`SEC-01`) |
| `policy_status` | `string` | — | Trạng thái chính sách |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.12. `approvals`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `approval_id` | `uuid` | `PK` | Định danh yêu cầu phê duyệt tập trung |
| `object_type` | `string` | — | Loại đối tượng đa hình (`JD_VERSION`, `WEB_PUBLICATION`, `D1_PROPOSAL`, `PERIOD_SNAPSHOT`, `DATA_EXPORT`, `ROLE_ASSIGNMENT`, ...) |
| `object_id` | `uuid` | — | PK đối tượng trình duyệt |
| `object_version` | `int` | — | Khóa phiên bản đối tượng tại thời điểm duyệt |
| `requested_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (người trình — bắt buộc `<> approver_id`) |
| `approval_status` | `string` | — | `PENDING` / `APPROVED` / `REJECTED` / `CANCELLED` |
| `approval_purpose` | `string` | — | Mục đích trình duyệt |
| `requested_at` | `datetime` | — | Thời điểm gửi duyệt |
| `completed_at` | `datetime` | — | Thời điểm hoàn tất duyệt |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.13. `approval_steps`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `approval_step_id` | `uuid` | `PK` | Định danh từng bước thẩm định / phê duyệt |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` |
| `step_order` | `int` | — | Thứ tự bước (`1` = thẩm định, `2` = duyệt cuối) |
| `approver_id` | `uuid` | `FK` | Tham chiếu `users.user_id` (`<> approvals.requested_by` & `<> entered_by`/`recorded_by`) |
| `decision` | `string` | — | `PENDING` / `APPROVED` / `REJECTED` |
| `decision_reason` | `string` | — | Lý do phê duyệt/từ chối |
| `decided_at` | `datetime` | — | Thời điểm ra quyết định |

### 3.14. `audit_logs`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `audit_id` | `uuid` | `PK` | Định danh dòng nhật ký kiểm toán (`SEC-05`) |
| `actor_id` | `uuid` | `FK` | Tham chiếu `users.user_id` |
| `actor_type` | `string` | — | `HUMAN` / `SERVICE` / `SYSTEM` |
| `action` | `string` | — | Hành động thực hiện (duyệt, khóa, sửa, xuất, đổi quyền, truy cập từ chối) |
| `result` | `string` | — | `ALLOW` / `DENY` |
| `scope` | `string` | — | Ngữ cảnh phạm vi kiểm tra |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (nullable) |
| `entity_type` | `string` | — | Loại thực thể tác động |
| `entity_id` | `uuid` | — | PK thực thể tác động |
| `masked_diff` | `json` | — | Thay đổi đã che/ẩn dữ liệu nhạy cảm — không lưu PII thô |
| `payload_hash` | `string` | — | Mã băm dữ liệu giao dịch |
| `prev_hash` | `string` | — | Mã băm bản ghi log liền trước (chống sửa/xóa log trái phép) |
| `record_hash` | `string` | — | Mã băm toàn vẹn bản ghi hiện tại |
| `request_id` | `string` | — | Mã tương quan (`correlation ID`) xuyên suốt giao dịch |
| `occurred_at` | `datetime` | — | Thời điểm phát sinh |

### 3.15. `rule_versions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `rule_version_id` | `uuid` | `PK` | Định danh sổ đăng ký phiên bản quy tắc trung tâm |
| `rule_code` | `string` | — | Mã quy tắc nghiệp vụ |
| `rule_type` | `string` | — | Nhóm quy tắc (`SOURCE_PRIORITY` / `RUBRIC` / `JOB_FIT` / `QUALITY` / `FEE` / `COST_ALLOC` / `CHECKPOINT` / `RETENTION`) |
| `version_no` | `int` | — | Số phiên bản |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` |
| `rule_content` | `json` | — | Nội dung quy tắc bất biến theo phiên bản |
| `rule_status` | `string` | — | `DRAFT` / `ACTIVE` / `SUPERSEDED` |
| `effective_from` | `datetime` | — | Hiệu lực từ |
| `effective_to` | `datetime` | — | Hiệu lực đến |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.16. `event_inbox`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `inbox_id` | `uuid` | `PK` | Định danh bản ghi nhận sự kiện (`INT-05`) |
| `event_id` | `string` | — | `UK(source_system, event_id)` chống trùng idempotent |
| `event_type` | `string` | — | Loại sự kiện |
| `schema_version` | `int` | — | Phiên bản cấu trúc payload |
| `source_system` | `string` | — | Hệ thống phát sự kiện |
| `payload` | `json` | — | Dữ liệu sự kiện |
| `payload_hash` | `string` | — | Mã băm phát hiện xung đột (cùng `event_id` nhưng khác `payload_hash` → `exception_queue`) |
| `retry_count` | `int` | — | Số lần thử lại có giới hạn |
| `effective_at` | `datetime` | — | Thời điểm hiệu lực nghiệp vụ |
| `received_at` | `datetime` | — | Thời điểm tiếp nhận |
| `processing_status` | `string` | — | `RECEIVED` / `PROCESSED` / `CONFLICT` / `FAILED` |

### 3.17. `event_outbox`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `outbox_id` | `uuid` | `PK` | Định danh bản ghi phát sự kiện (`INT-04`, `ERD-01`) |
| `event_id` | `string` | `UK` | Mã sự kiện duy nhất |
| `target_system` | `string` | — | Hệ thống đích nhận feed (BI/Tài chính) |
| `event_type` | `string` | — | Loại sự kiện (`SNAPSHOT_KPI_LOCKED`, `SNAPSHOT_COMMERCIAL_LOCKED`, ...) |
| `schema_version` | `int` | — | Phiên bản cấu trúc |
| `payload` | `json` | — | Nội dung sự kiện (tham chiếu `period_snapshots.snapshot_id` + `checksum`) |
| `payload_hash` | `string` | — | Mã băm kiểm toàn vẹn |
| `publish_status` | `string` | — | `PENDING` / `PUBLISHED` / `FAILED` |
| `retry_count` | `int` | — | Số lần gửi lại |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `published_at` | `datetime` | — | Thời điểm phát hành thành công |

### 3.18. `integration_batches`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `batch_id` | `uuid` | `PK` | Định danh lô nhập/đồng bộ dữ liệu (`INT-03`, `UC-26`, `UC-32`) |
| `integration_code` | `string` | — | Mã giao diện (`INT-01` / `INT-02` / `INT-03` / `MIGRATION`) |
| `batch_type` | `string` | — | Loại lô dữ liệu |
| `batch_status` | `string` | — | `RECEIVED` / `PROCESSING` / `COMPLETED` / `PARTIAL_FAILED` / `FAILED` |
| `total_records` | `int` | — | Tổng số dòng trong lô (đối soát khớp `success + failed`) |
| `success_records` | `int` | — | Số dòng thành công |
| `failed_records` | `int` | — | Số dòng lỗi |
| `started_at` | `datetime` | — | Thời điểm bắt đầu xử lý |
| `completed_at` | `datetime` | — | Thời điểm hoàn tất |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.19. `integration_batch_lines`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `batch_line_id` | `uuid` | `PK` | Định danh dòng trong lô |
| `batch_id` | `uuid` | `FK` | Tham chiếu `integration_batches.batch_id` |
| `line_no` | `int` | — | Số thứ tự dòng |
| `source_row_key` | `string` | — | Khóa dòng từ hệ thống/tệp nguồn |
| `line_status` | `string` | — | `SUCCESS` / `FAILED` / `SKIPPED_DUPLICATE` |
| `error_code` | `string` | — | Mã lỗi chi tiết (`DL-03`) |
| `error_message` | `string` | — | Mô tả lỗi |
| `entity_type` | `string` | — | Thực thể đích được tạo/cập nhật |
| `entity_id` | `uuid` | — | PK bản ghi đích |
| `created_at` | `datetime` | — | Thời điểm ghi nhận |

### 3.20. `exception_queue`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `exception_id` | `uuid` | `PK` | Định danh ngoại lệ cần xử lý (`DL-03`, `UC-25`, `UC-26`) |
| `batch_id` | `uuid` | `FK` | Tham chiếu `integration_batches.batch_id` (nullable) |
| `inbox_id` | `uuid` | `FK` | Tham chiếu `event_inbox.inbox_id` (nullable) |
| `owner_id` | `uuid` | `FK` | Tham chiếu `users.user_id` (người phụ trách xử lý) |
| `entity_type` | `string` | — | Loại thực thể phát sinh ngoại lệ (VD: `WORKSPACE_DOCUMENT`, `EVENT_INBOX`, `BATCH_LINE`) |
| `entity_id` | `uuid` | — | PK đối tượng ngoại lệ |
| `exception_code` | `string` | — | Mã ngoại lệ (mất quyền Workspace, xung đột `payload_hash`, sai định dạng) |
| `exception_message` | `string` | — | Chi tiết ngoại lệ |
| `exception_status` | `string` | — | `OPEN` / `IN_PROGRESS` / `RESOLVED` / `IGNORED` |
| `due_at` | `datetime` | — | Thời hạn xử lý (quét cảnh báo bởi `UC-31`) |
| `resolved_at` | `datetime` | — | Thời điểm giải quyết xong |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.21. `consents`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `consent_id` | `uuid` | `PK` | Định danh bản ghi chấp thuận dữ liệu cá nhân (`I18`) |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (`nullable before verification [ERD-10]`) |
| `consent_type` | `string` | — | Loại chấp thuận (`RECRUITMENT_PROCESSING`, ...) |
| `notice_version` | `string` | — | Phiên bản thông báo `I18` ứng viên đã đọc (`A03-1`) |
| `purpose` | `string` | — | Mục đích xử lý dữ liệu |
| `consent_status` | `string` | — | `GRANTED` / `WITHDRAWN` |
| `granted_at` | `datetime` | — | Thời điểm đồng ý |
| `withdrawn_at` | `datetime` | — | Thời điểm rút đồng ý (`A03-2`) |
| `created_at` | `datetime` | — | Thời điểm tạo |

### 3.22. `data_requests`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `data_request_id` | `uuid` | `PK` | Định danh yêu cầu xem/sửa/xóa dữ liệu cá nhân (`UC-24`) |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (Nhóm C) |
| `handled_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (Pháp chế/IT xử lý) |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (Nhóm D — bằng chứng hoàn tất xử lý) |
| `intake_channel` | `string` | — | Kênh tiếp nhận nhập hộ (`on_behalf_of`) |
| `recorded_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (nhân viên nhập hộ yêu cầu) |
| `request_type` | `string` | — | `ACCESS` / `RECTIFY` / `ERASURE` / `WITHDRAW_CONSENT` |
| `request_status` | `string` | — | `OPEN` / `VERIFIED` / `PROCESSING` / `COMPLETED` / `REJECTED` |
| `requested_at` | `datetime` | — | Thời điểm tiếp nhận yêu cầu |
| `due_at` | `datetime` | — | Hạn phản hồi theo SLA Pháp chế (`[ĐÃ CHỐT (11/12/2026) — A03-2]`, quét bởi `UC-31`) |
| `completed_at` | `datetime` | — | Thời điểm hoàn tất |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.23. `retention_policies`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `retention_policy_id` | `uuid` | `PK` | Định danh chính sách lưu giữ dữ liệu (`[ĐÃ CHỐT (11/12/2026) — A03-3]`) |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` |
| `data_category` | `string` | — | Nhóm dữ liệu (CV không trúng tuyển, hồ sơ đã đi làm, chứng từ tài chính, ...) |
| `target_table` | `string` | — | Bảng dữ liệu áp dụng |
| `target_scope` | `string` | — | Phạm vi điều kiện |
| `retention_days` | `int` | — | Số ngày lưu giữ theo quy định Pháp chế |
| `disposal_method` | `string` | — | Phương thức xử lý hết hạn (`DELETE` / `ANONYMIZE` / `ARCHIVE`) |
| `policy_status` | `string` | — | Trạng thái chính sách |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.24. `workspace_documents`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `workspace_document_id` | `uuid` | `PK` | Định danh chỉ mục tài liệu Google Workspace (`INT-02`, `UC-25`) |
| `source_system` | `string` | — | `GOOGLE_WORKSPACE` |
| `external_document_id` | `string` | — | File ID trên Google Workspace |
| `document_type` | `string` | — | Loại tài liệu (JD gốc, CV, CCCD, bảng điểm danh, hóa đơn) |
| `doc_version` | `string` | — | Phiên bản tài liệu trên Workspace |
| `classification` | `string` | — | Nhãn phân loại bảo mật (`A02-2`) |
| `permission_status` | `string` | — | Trạng thái kiểm tra quyền hai đầu (`VALID` / `REVOKED` / `MOVED` / `NOT_FOUND`) |
| `owner` | `string` | — | Chủ sở hữu tệp trên Workspace |
| `document_uri` | `string` | — | Đường dẫn tài liệu |
| `index_status` | `string` | — | Trạng thái đồng bộ chỉ mục |
| `last_checked_at` | `datetime` | — | Lần kiểm tra quyền gần nhất |
| `indexed_at` | `datetime` | — | Thời điểm lập chỉ mục |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |
