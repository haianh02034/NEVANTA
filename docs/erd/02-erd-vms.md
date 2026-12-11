# ERD Nhóm B · Quản trị Nguồn tuyển VMS (`02-erd-vms`)

**Phân hệ:** Nhóm B — Đối tác nguồn, Điều khoản, Năng lực, Phân đơn, Lượt giới thiệu, Quy nguồn & Tranh chấp N bên  
**Thống kê mô hình:** **9 thực thể bản địa** · **31 quan hệ** (`24` gốc + `7` cạnh FK bổ sung theo `ERD-02`) · `10` thực thể biên tham chiếu (`External Stub`, không tính vào tổng thực thể Nhóm B)  
**Mã liên kết:** `VMS-01..04` · `UC-10..12` · **Tài liệu liên quan:** [Tổng quan ERD](./00-erd-tong-quan.md) · [SRS VMS](../srs/04-vms-nguon-tuyen.md) · [SAD Luồng ATS & VMS](../sad/03-luong-ats-vms.md) · [Ràng buộc DDL](./08-rang-buoc-csdl-ddl.md)

---

## 1. Sơ đồ ERD Chuẩn hóa (Mermaid `erDiagram`)

> **Lưu ý đọc sơ đồ:**
> - Nhóm **Native Entities** gồm đủ `9` thực thể Nhóm B với toàn bộ cột gốc từ `code-mermaid-diagram.md`.
> - Đã vẽ bổ sung đủ **`7` cạnh FK nghiệp vụ** (`ERD-02`) bị thiếu trong tệp nguồn (`referrals` → `persons/applications/evidences`, `source_attributions` → `persons/partners`, `dispute_claims` → `evidences`, `attribution_decisions` → `evidences`).
> - Nhóm **External Stubs** (`10` bảng từ Nhóm A, C, D, G) chỉ phục vụ nối khóa ngoại liên phân hệ, không tính vào số thực thể của Nhóm B.

```mermaid
erDiagram

    %% =====================================================
    %% B - VMS / PARTNER MANAGEMENT (9 NATIVE ENTITIES, 31 EDGES)
    %% =====================================================

    partners {
        uuid partner_id PK
        string partner_code UK
        string partner_name
        string partner_type
        string status
        datetime created_at
        datetime updated_at
    }

    partner_terms {
        uuid partner_term_id PK
        uuid partner_id FK
        uuid approval_id FK
        int version_no
        decimal fee_rate
        string payment_terms
        datetime effective_from
        datetime effective_to
        string status
        datetime created_at
        datetime updated_at
    }

    partner_capabilities {
        uuid capability_id PK
        uuid partner_id FK
        uuid evidence_id FK "Q13"
        string industry
        string occupation_group
        int capacity
        decimal quality_score
        string status
        datetime created_at
        datetime updated_at
    }

    allocations {
        uuid allocation_id PK
        uuid requisition_id FK
        uuid partner_id FK
        uuid hub_id FK
        uuid partner_term_id FK
        uuid allocated_by FK
        int allocated_quantity
        string allocation_status
        datetime allocated_at
        datetime due_at
        datetime created_at
        datetime updated_at
    }

    referrals {
        uuid referral_id PK
        uuid partner_id FK
        uuid allocation_id FK
        uuid jd_version_id FK
        uuid submission_id FK
        uuid person_id FK
        uuid application_id FK
        uuid evidence_id FK
        string intake_point
        string referral_status
        datetime referred_at
        datetime created_at
        datetime updated_at
    }

    source_attributions {
        uuid attribution_id PK
        uuid referral_id FK
        uuid person_id FK
        uuid partner_id FK
        string attribution_status
        datetime effective_at
        datetime created_at
        datetime updated_at
    }

    source_disputes {
        uuid dispute_id PK
        uuid person_id FK
        uuid requisition_id FK
        uuid opened_by FK
        string dispute_status
        string dispute_reason
        datetime opened_at
        datetime resolved_at
        datetime created_at
        datetime updated_at
    }

    dispute_claims {
        uuid claim_id PK
        uuid dispute_id FK
        uuid attribution_id FK
        uuid referral_id FK
        uuid partner_id FK
        uuid evidence_id FK
        string claim_status
        datetime created_at
        datetime updated_at
    }

    attribution_decisions {
        uuid decision_id PK
        uuid dispute_id FK
        uuid winning_attribution_id FK
        uuid rule_version_id FK
        uuid approval_id FK
        uuid decided_by FK
        int decision_version
        string decision
        string reason
        uuid evidence_id FK
        datetime decided_at
        datetime created_at
        datetime updated_at
    }

    %% External Stubs (Tham chiếu liên phân hệ - không tính vào 9 thực thể Nhóm B)
    hubs {
        uuid hub_id PK "External ref -> Nhóm A"
    }

    requisitions {
        uuid requisition_id PK "External ref -> Nhóm A"
    }

    jd_versions {
        uuid jd_version_id PK "External ref -> Nhóm A"
    }

    application_submissions {
        uuid submission_id PK "External ref -> Nhóm C"
    }

    persons {
        uuid person_id PK "External ref -> Nhóm C"
    }

    applications {
        uuid application_id PK "External ref -> Nhóm C"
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

    %% 24 Original Relationships
    partners ||--o{ partner_terms : agrees
    approvals o|--o{ partner_terms : authorizes
    partners ||--o{ partner_capabilities : declares
    evidences o|--o{ partner_capabilities : verifies
    partners ||--o{ allocations : receives
    hubs ||--o{ allocations : manages
    requisitions ||--o{ allocations : distributes
    partner_terms ||--o{ allocations : governs
    users ||--o{ allocations : assigns
    partners ||--o{ referrals : submits
    allocations ||--o{ referrals : generates
    jd_versions ||--o{ referrals : targets
    application_submissions o|--o{ referrals : intakes
    referrals ||--o| source_attributions : claims
    persons ||--o{ source_disputes : subject_of
    requisitions ||--o{ source_disputes : scoped_to
    source_disputes ||--o{ dispute_claims : involves
    source_attributions ||--o{ dispute_claims : claimed_by
    referrals ||--o{ dispute_claims : evidences
    partners ||--o{ dispute_claims : contests
    source_disputes ||--o{ attribution_decisions : decided_by
    source_attributions o|--o{ attribution_decisions : wins
    rule_versions ||--o{ attribution_decisions : applies
    approvals ||--o{ attribution_decisions : authorizes

    %% 7 Supplemental Relationships (ERD-02)
    persons o|--o{ referrals : referred_person
    applications o|--o{ referrals : linked_application
    evidences o|--o{ referrals : supports_referral
    persons ||--o{ source_attributions : attributed_person
    partners ||--o{ source_attributions : attributed_partner
    evidences o|--o{ dispute_claims : substantiates_claim
    evidences o|--o{ attribution_decisions : substantiates_decision
```

---

## 2. Đối soát 7 Cạnh Bổ sung (`ERD-02`), Cột Audit `users` & Mục Chờ Chốt

### 2.1. Chi tiết 7 cạnh FK bổ sung từ `ERD-02`
| STT | Quan hệ bổ sung | Cột FK nguồn | Lý do nghiệp vụ |
| ---: | --- | --- | --- |
| 1 | `persons o\|--o{ referrals` | `referrals.person_id` | Gắn lượt giới thiệu vào hồ sơ người sau khi xác minh danh tính (`UC-06`, `UC-11`) |
| 2 | `applications o\|--o{ referrals` | `referrals.application_id` | Liên kết lượt giới thiệu tới đơn ứng tuyển tương ứng trong ATS |
| 3 | `evidences o\|--o{ referrals` | `referrals.evidence_id` | Lưu chứng cứ giới thiệu (email/danh sách/API) của đối tác nguồn |
| 4 | `persons \|\|--o{ source_attributions` | `source_attributions.person_id` | Xác định người lao động thuộc bản ghi quyền nguồn |
| 5 | `partners \|\|--o{ source_attributions` | `source_attributions.partner_id` | Xác định đối tác nắm quyền nguồn |
| 6 | `evidences o\|--o{ dispute_claims` | `dispute_claims.evidence_id` | Chứng cứ đối tác nộp để bảo vệ yêu sách trong tranh chấp N bên |
| 7 | `evidences o\|--o{ attribution_decisions` | `attribution_decisions.evidence_id` | Chứng cứ kết luận cuối cùng làm căn cứ phân xử tranh chấp |

### 2.2. Cột khóa ngoại kiểm toán trỏ `users` (`ERD-03`)
Ngoài cạnh `users ||--o{ allocations : assigns` (`allocations.allocated_by`) đã có trong sơ đồ gốc, 2 cột nhân sự thao tác sau trỏ `users(user_id)` trong DDL và được lược nét nối trên sơ đồ Mermaid:

| Bảng | Cột FK | Tham chiếu | Ý nghĩa nghiệp vụ |
| --- | --- | --- | --- |
| `source_disputes` | `opened_by` | `users.user_id` | Người mở hồ sơ tranh chấp nguồn |
| `attribution_decisions` | `decided_by` | `users.user_id` | Người lập quyết định phân xử nguồn (đối soát Maker-checker với `approvals`) |

### 2.3. Ràng buộc đặc thù & Điểm `[CHỜ XÁC NHẬN]`
- **Chống chồng hiệu lực `partner_terms`:** Bắt buộc áp dụng `EXCLUDE USING gist` trên khoảng `[effective_from, effective_to)` theo `partner_id` (chi tiết tại [08-rang-buoc-csdl-ddl.md](./08-rang-buoc-csdl-ddl.md)).
- **Giữ đủ nhiều lượt gửi khi trùng nguồn (`VMS-02`):** Không ghi đè lượt `referrals` khi `2+` đối tác gửi cùng 1 người; toàn bộ đối tác tranh chấp đi vào `source_disputes` + `dispute_claims` (`N` bên), giữ phí nguồn ở trạng thái `ON_HOLD` cho tới khi có `attribution_decisions` được duyệt.

> **[ĐÃ CHỐT (11/12/2026) — A04-2] Quy tắc ưu tiên nguồn chính thức (`I12`):**
> - Kinh doanh & VMS cần chốt quy tắc ưu tiên (VD: dấu thời gian gửi hợp lệ đầu tiên + chứng cứ đạt chuẩn hoặc ưu tiên phân bổ hub) để cấu hình `rule_versions` cho `attribution_decisions`.
>
> **[ĐÃ CHỐT (09/12/2026) — A04-4 / GAP-07] Vai trò thẩm định tranh chấp (`UC-11`) & SLA `source_disputes`:**
> - Cần xác nhận dứt điểm vai trò thẩm định giữa Kinh doanh (`ACT-01` theo RACI) và Đầu mối nghiệp vụ (`ACT-03` theo mô tả `UC-11`), SLA xử lý (đề xuất 3–5 ngày làm việc) và ngưỡng ủy quyền duyệt phí nguồn.
>
> **[Ghi nhận phạm vi — A04-3 / GAP-06]:** Giai đoạn 1 giữ VMS vận hành nội bộ (`D08`); đối tác ngoài gửi dữ liệu qua mẫu/API `INT-03` (`application_submissions` / `referrals`), chưa mở cổng đăng nhập cho đối tác.

---

## 3. Từ điển Dữ liệu Chi tiết (9 Thực thể)

### 3.1. `partners`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `partner_id` | `uuid` | `PK` | Định danh nội bộ đối tác nguồn |
| `partner_code` | `string` | `UK` | Mã đối tác duy nhất (VD: `DT-A`, `DT-B`) |
| `partner_name` | `string` | — | Tên đối tác/cộng tác viên/kênh nguồn |
| `partner_type` | `string` | — | Loại đối tác nguồn |
| `status` | `string` | — | Trạng thái hợp tác (`ACTIVE` / `SUSPENDED` / `INACTIVE`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.2. `partner_terms`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `partner_term_id` | `uuid` | `PK` | Định danh phiên bản điều khoản phí nguồn |
| `partner_id` | `uuid` | `FK` | Tham chiếu `partners.partner_id` |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `version_no` | `int` | — | Số phiên bản điều khoản |
| `fee_rate` | `decimal` | — | Đơn giá / tỷ lệ phí nguồn phải trả đối tác |
| `payment_terms` | `string` | — | Điều kiện thanh toán và mốc đủ phí |
| `effective_from` | `datetime` | — | Bắt đầu hiệu lực (dùng cho `EXCLUDE USING gist`) |
| `effective_to` | `datetime` | — | Kết thúc hiệu lực (`NULL` nếu đang hiệu lực mở) |
| `status` | `string` | — | Trạng thái điều khoản |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.3. `partner_capabilities`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `capability_id` | `uuid` | `PK` | Định danh hồ sơ năng lực đối tác (`Q13`) |
| `partner_id` | `uuid` | `FK` | Tham chiếu `partners.partner_id` |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (`Q13` — bằng chứng năng lực) |
| `industry` | `string` | — | Ngành nghề thế mạnh |
| `occupation_group` | `string` | — | Nhóm nghề cung ứng |
| `capacity` | `int` | — | Công suất cung ứng ước tính |
| `quality_score` | `decimal` | — | Điểm đánh giá chất lượng nguồn |
| `status` | `string` | — | Trạng thái bản ghi năng lực |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.4. `allocations`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `allocation_id` | `uuid` | `PK` | Định danh lệnh phân bổ đơn cho đối tác |
| `requisition_id` | `uuid` | `FK` | Tham chiếu `requisitions.requisition_id` (Nhóm A) |
| `partner_id` | `uuid` | `FK` | Tham chiếu `partners.partner_id` |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` (Nhóm A) |
| `partner_term_id` | `uuid` | `FK` | Tham chiếu `partner_terms.partner_term_id` (khóa điều khoản áp dụng) |
| `allocated_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (Nhóm G — có cạnh nối trực tiếp) |
| `allocated_quantity` | `int` | — | Chỉ tiêu số lượng giao cho đối tác |
| `allocation_status` | `string` | — | Trạng thái phân bổ |
| `allocated_at` | `datetime` | — | Thời điểm giao chỉ tiêu |
| `due_at` | `datetime` | — | Hạn hoàn thành cung ứng (cảnh báo bởi `UC-31`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.5. `referrals`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `referral_id` | `uuid` | `PK` | Định danh lượt giới thiệu ứng viên từ đối tác |
| `partner_id` | `uuid` | `FK` | Tham chiếu `partners.partner_id` |
| `allocation_id` | `uuid` | `FK` | Tham chiếu `allocations.allocation_id` |
| `jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (Nhóm A) |
| `submission_id` | `uuid` | `FK` | Tham chiếu `application_submissions.submission_id` (Nhóm C, nullable) |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (Nhóm C, `ERD-02`) |
| `application_id` | `uuid` | `FK` | Tham chiếu `applications.application_id` (Nhóm C, `ERD-02`) |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (Nhóm D, `ERD-02`) |
| `intake_point` | `string` | — | Điểm/kênh tiếp nhận lượt giới thiệu |
| `referral_status` | `string` | — | Trạng thái lượt giới thiệu |
| `referred_at` | `datetime` | — | Dấu thời gian giới thiệu hợp lệ (căn cứ ưu tiên nguồn) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.6. `source_attributions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `attribution_id` | `uuid` | `PK` | Định danh quyền nguồn ứng viên |
| `referral_id` | `uuid` | `FK` | Tham chiếu `referrals.referral_id` |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (Nhóm C, `ERD-02`) |
| `partner_id` | `uuid` | `FK` | Tham chiếu `partners.partner_id` (`ERD-02`) |
| `attribution_status` | `string` | — | Trạng thái (`CLAIMED` / `DISPUTED` / `CONFIRMED` / `REJECTED`) |
| `effective_at` | `datetime` | — | Thời điểm hiệu lực quyền nguồn |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.7. `source_disputes`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `dispute_id` | `uuid` | `PK` | Định danh hồ sơ tranh chấp nguồn |
| `person_id` | `uuid` | `FK` | Tham chiếu `persons.person_id` (Nhóm C) |
| `requisition_id` | `uuid` | `FK` | Tham chiếu `requisitions.requisition_id` (Nhóm A) |
| `opened_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `dispute_status` | `string` | — | Trạng thái tranh chấp (`OPEN` / `UNDER_REVIEW` / `RESOLVED` / `CLOSED`) |
| `dispute_reason` | `string` | — | Lý do mở tranh chấp |
| `opened_at` | `datetime` | — | Thời điểm mở tranh chấp |
| `resolved_at` | `datetime` | — | Thời điểm xử lý xong |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.8. `dispute_claims`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `claim_id` | `uuid` | `PK` | Định danh yêu sách của một bên tham gia tranh chấp |
| `dispute_id` | `uuid` | `FK` | Tham chiếu `source_disputes.dispute_id` |
| `attribution_id` | `uuid` | `FK` | Tham chiếu `source_attributions.attribution_id` |
| `referral_id` | `uuid` | `FK` | Tham chiếu `referrals.referral_id` |
| `partner_id` | `uuid` | `FK` | Tham chiếu `partners.partner_id` |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (Nhóm D, `ERD-02`) |
| `claim_status` | `string` | — | Trạng thái yêu sách (`SUBMITTED` / `ACCEPTED` / `REJECTED`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.9. `attribution_decisions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `decision_id` | `uuid` | `PK` | Định danh quyết định phân xử tranh chấp nguồn |
| `dispute_id` | `uuid` | `FK` | Tham chiếu `source_disputes.dispute_id` |
| `winning_attribution_id` | `uuid` | `FK` | Tham chiếu `source_attributions.attribution_id` (nullable nếu không đối tác nào thắng) |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `decided_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `decision_version` | `int` | — | Phiên bản quyết định (lưu lịch sử nếu tái xem xét) |
| `decision` | `string` | — | Kết quả phân xử (`ASSIGNED_PARTNER` / `NO_PARTNER` / `SPLIT_PROHIBITED`) |
| `reason` | `string` | — | Lý do phân xử theo quy tắc |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (Nhóm D, `ERD-02`) |
| `decided_at` | `datetime` | — | Thời điểm ra quyết định |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |
