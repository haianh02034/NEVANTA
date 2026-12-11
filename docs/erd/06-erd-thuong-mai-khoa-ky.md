# ERD Nhóm F · Thương mại, Chi phí & Khóa kỳ (`06-erd-thuong-mai-khoa-ky`)

**Phân hệ:** Nhóm F — Chính sách/Phụ lục hợp đồng, Quy tắc phí, Đề nghị phí `charges`, Chi phí & Phân bổ, Bản chốt khóa kỳ & Chỉ tiêu KPI  
**Thống kê mô hình:** **13 thực thể bản địa** · **58 quan hệ** (`54` gốc + `4` cạnh FK bổ sung theo `ERD-02`) · `14` thực thể biên tham chiếu (`External Stub`, không tính vào tổng thực thể Nhóm F)  
**Mã liên kết:** `TM-01..05` · `UC-19..22`, `UC-29`, `UC-30`, `UC-36` · **Tài liệu liên quan:** [Tổng quan ERD](./00-erd-tong-quan.md) · [SRS Thương mại](../srs/07-thuong-mai-bao-cao.md) · [SAD Luồng Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [Ràng buộc DDL](./08-rang-buoc-csdl-ddl.md)

---

## 1. Sơ đồ ERD Chuẩn hóa (Mermaid `erDiagram`)

> **Lưu ý đọc sơ đồ:**
> - Nhóm **Native Entities** chứa đủ `13` thực thể Nhóm F với toàn bộ cột gốc từ `code-mermaid-diagram.md` (đã bổ sung `PAYMENT_ORDERED` vào chú thích `charges.charge_status` theo `ERD-06`).
> - Đã vẽ bổ sung đủ **`4` cạnh FK nghiệp vụ** (`ERD-02`): `costs` → `requisitions`, `cost_allocations` → `customers/hubs`, `snapshot_adjustments` → `period_snapshots`.
> - Nhóm **External Stubs** (`14` bảng từ Nhóm A, B, D, E, G) chỉ phục vụ nối khóa ngoại liên phân hệ, không tính vào số thực thể của Nhóm F.

```mermaid
erDiagram

    %% =====================================================
    %% F - COMMERCIAL / COST / PERIOD SNAPSHOTS (13 NATIVE ENTITIES, 58 EDGES)
    %% =====================================================

    contract_policies {
        uuid policy_version_id PK
        uuid customer_id FK
        uuid approval_id FK
        int version_no
        string policy_type
        string policy_status
        datetime effective_from
        datetime effective_to
        datetime created_at
        datetime updated_at
    }

    contract_appendices {
        uuid appendix_id PK
        uuid customer_id FK
        uuid policy_version_id FK
        uuid approval_id FK
        int appendix_version
        string service_line
        string fee_model
        string appendix_status
        datetime effective_from
        datetime effective_to
        datetime created_at
        datetime updated_at
    }

    fee_rules {
        uuid fee_rule_id PK
        uuid appendix_id FK
        uuid rule_version_id FK
        uuid approval_id FK
        string fee_type
        string trigger_milestone "START / D30 / D60 / D90"
        string eligible_metric "START / K03A only"
        decimal fee_value
        string calculation_basis
        string stacking_mode
        int warranty_days
        json refund_rule
        string rehire_rule
        string transfer_rule
        string payment_cycle
        int rule_version
        datetime effective_from
        datetime effective_to
        datetime created_at
        datetime updated_at
    }

    charges {
        uuid charge_id PK
        uuid fee_rule_id FK "nullable; for RECEIVABLE_CUSTOMER"
        uuid partner_term_id FK "nullable; for PAYABLE_PARTNER"
        uuid superseded_by_charge_id FK "self-FK for stacking_mode=REPLACE"
        uuid rule_version_id FK
        uuid approval_id FK
        uuid customer_id FK
        uuid hub_id FK
        uuid partner_id FK
        uuid campaign_id FK
        uuid requisition_id FK
        uuid placement_id FK
        uuid attribution_id FK
        uuid checkpoint_conclusion_id FK
        uuid event_id FK
        string direction "RECEIVABLE_CUSTOMER / PAYABLE_PARTNER"
        string object_type "A02-5: PLACEMENT / PERSON_REFERRAL"
        uuid object_ref_id "A02-5: placement_id or person_id"
        string fee_type "A02-5: START / BONUS_D30 / D60 / D90 / SOURCE_FEE"
        string milestone "A02-5: D1 / D30 / D60 / D90"
        string service_line
        decimal amount
        string currency
        string charge_status "DRAFT/ON_HOLD/DOCUMENT_REVIEW/APPROVED/PAYMENT_ORDERED/INVOICED/SETTLED/CANCELLED"
        string entitlement_key UK "partial unique (direction, object_ref_id, fee_type, milestone) where not CANCELLED"
        string idempotency_key UK
        datetime effective_at
        datetime created_at
        datetime updated_at
    }

    charge_documents {
        uuid document_id PK
        uuid charge_id FK
        string document_type
        string document_number
        decimal document_amount
        string document_status
        datetime issued_at
        datetime received_at
        datetime created_at
        datetime updated_at
    }

    charge_adjustments {
        uuid adjustment_id PK
        uuid charge_id FK
        uuid approval_id FK "approver via approval_steps"
        string adjustment_type
        decimal adjustment_amount
        string reason
        datetime adjusted_at
    }

    costs {
        uuid cost_id PK
        uuid customer_id FK
        uuid hub_id FK
        uuid partner_id FK
        uuid campaign_id FK
        uuid requisition_id FK
        uuid cost_rule_id FK
        uuid evidence_id FK
        string borne_by "NEVANTA / CUSTOMER"
        string period_code
        string cost_type
        decimal amount
        string currency
        datetime incurred_at
        datetime created_at
        datetime updated_at
    }

    cost_allocation_rules {
        uuid cost_rule_id PK
        uuid customer_id FK
        uuid hub_id FK
        uuid rule_version_id FK
        uuid approval_id FK
        string allocation_method
        json allocation_formula
        int rule_version
        datetime effective_from
        datetime effective_to
        datetime created_at
        datetime updated_at
    }

    cost_allocations {
        uuid cost_allocation_id PK
        uuid cost_id FK
        uuid cost_rule_id FK
        uuid rule_version_id FK
        uuid customer_id FK
        uuid hub_id FK
        uuid campaign_id FK
        uuid placement_id FK
        decimal allocated_amount
        string denominator_type "START / RETENTION"
        decimal denominator_value
        string period_code
        datetime created_at
    }

    period_snapshots {
        uuid snapshot_id PK
        uuid parent_snapshot_id FK
        uuid rule_version_id FK
        uuid approval_id FK
        string period_code
        string snapshot_type
        string snapshot_status
        string checksum "INT-04"
        datetime as_of
        datetime locked_at
        uuid locked_by FK
        datetime created_at
        datetime updated_at
    }

    snapshot_lines {
        uuid snapshot_line_id PK
        uuid snapshot_id FK
        uuid rule_version_id FK
        uuid hub_id FK
        uuid customer_id FK
        uuid partner_id FK
        uuid campaign_id FK
        uuid cohort_id FK
        string source_type
        uuid source_id
        string metric_code
        decimal numerator
        decimal denominator
        int not_mature_count
        int achieved_count
        int not_achieved_count
        int unverified_count
        decimal quantity
        decimal amount
        string currency
        datetime created_at
    }

    snapshot_adjustments {
        uuid snapshot_adjustment_id PK
        uuid snapshot_id FK
        uuid snapshot_line_id FK
        uuid approval_id FK "approver via approval_steps"
        decimal adjustment_amount
        string adjustment_reason
        datetime created_at
    }

    kpi_targets {
        uuid target_id PK
        uuid hub_id FK
        uuid customer_id FK
        string kpi_code
        decimal target_value
        string period_code
        datetime effective_at
        datetime created_at
        datetime updated_at
    }

    %% External Stubs (Tham chiếu liên phân hệ - không tính vào 13 thực thể Nhóm F)
    customers {
        uuid customer_id PK "External ref -> Nhóm A"
    }

    hubs {
        uuid hub_id PK "External ref -> Nhóm A"
    }

    campaigns {
        uuid campaign_id PK "External ref -> Nhóm A"
    }

    requisitions {
        uuid requisition_id PK "External ref -> Nhóm A"
    }

    partners {
        uuid partner_id PK "External ref -> Nhóm B"
    }

    partner_terms {
        uuid partner_term_id PK "External ref -> Nhóm B"
    }

    source_attributions {
        uuid attribution_id PK "External ref -> Nhóm B"
    }

    evidences {
        uuid evidence_id PK "External ref -> Nhóm D"
    }

    cohorts {
        uuid cohort_id PK "External ref -> Nhóm E"
    }

    placements {
        uuid placement_id PK "External ref -> Nhóm E"
    }

    checkpoint_conclusions {
        uuid conclusion_id PK "External ref -> Nhóm E"
    }

    employment_events {
        uuid event_id PK "External ref -> Nhóm E"
    }

    approvals {
        uuid approval_id PK "External ref -> Nhóm G"
    }

    rule_versions {
        uuid rule_version_id PK "External ref -> Nhóm G"
    }

    %% 54 Original Relationships
    customers ||--o{ contract_policies : governs
    approvals o|--o{ contract_policies : authorizes
    customers ||--o{ contract_appendices : signs
    contract_policies ||--o{ contract_appendices : amended_by
    approvals o|--o{ contract_appendices : authorizes
    contract_appendices ||--o{ fee_rules : defines
    rule_versions ||--o{ fee_rules : registers
    approvals o|--o{ fee_rules : authorizes
    fee_rules ||--o{ charges : calculates
    partner_terms o|--o{ charges : calculates_partner_fee
    charges o|--o| charges : supersedes
    rule_versions ||--o{ charges : applies
    approvals o|--o{ charges : authorizes
    customers ||--o{ charges : billed
    hubs ||--o{ charges : attributes
    partners o|--o{ charges : payable_to
    campaigns o|--o{ charges : attributes
    requisitions ||--o{ charges : relates
    placements o|--o{ charges : triggers
    source_attributions o|--o{ charges : earns
    checkpoint_conclusions o|--o{ charges : qualifies
    employment_events o|--o{ charges : triggers
    charges ||--o{ charge_documents : documented
    charges ||--o{ charge_adjustments : adjusted
    approvals o|--o{ charge_adjustments : authorizes
    customers ||--o{ costs : incurs
    hubs ||--o{ costs : incurs
    partners o|--o{ costs : incurs
    campaigns o|--o{ costs : incurs
    cost_allocation_rules o|--o{ costs : allocates
    evidences o|--o{ costs : substantiates
    customers ||--o{ cost_allocation_rules : defines
    hubs o|--o{ cost_allocation_rules : scopes
    rule_versions ||--o{ cost_allocation_rules : registers
    approvals o|--o{ cost_allocation_rules : authorizes
    costs ||--o{ cost_allocations : distributed_as
    cost_allocation_rules ||--o{ cost_allocations : computes
    rule_versions ||--o{ cost_allocations : uses
    placements o|--o{ cost_allocations : denominator_for
    campaigns o|--o{ cost_allocations : scoped_to
    period_snapshots o|--o{ period_snapshots : parent
    rule_versions ||--o{ period_snapshots : computes
    approvals o|--o{ period_snapshots : authorizes
    period_snapshots ||--o{ snapshot_lines : contains
    rule_versions ||--o{ snapshot_lines : uses
    hubs o|--o{ snapshot_lines : dims
    customers o|--o{ snapshot_lines : dims
    partners o|--o{ snapshot_lines : dims
    campaigns o|--o{ snapshot_lines : dims
    cohorts o|--o{ snapshot_lines : dims
    snapshot_lines ||--o{ snapshot_adjustments : adjusted
    approvals o|--o{ snapshot_adjustments : authorizes
    hubs o|--o{ kpi_targets : targets
    customers o|--o{ kpi_targets : targets

    %% 4 Supplemental Relationships (ERD-02)
    requisitions o|--o{ costs : incurs_for
    customers o|--o{ cost_allocations : allocated_to_customer
    hubs o|--o{ cost_allocations : allocated_to_hub
    period_snapshots ||--o{ snapshot_adjustments : adjusts_snapshot
```

---

## 2. Đối soát 4 Cạnh Bổ sung (`ERD-02`), Harmonization (`ERD-04/06/08/09/13`) & Mục Chờ Chốt

### 2.1. Chi tiết 4 cạnh FK bổ sung từ `ERD-02`
| STT | Quan hệ bổ sung | Cột FK nguồn | Lý do nghiệp vụ |
| ---: | --- | --- | --- |
| 1 | `requisitions o\|--o{ costs` | `costs.requisition_id` | Gắn chi phí trực tiếp vào đơn tuyển dụng phát sinh chi phí |
| 2 | `customers o\|--o{ cost_allocations` | `cost_allocations.customer_id` | Chiều phân bổ chi phí theo khách hàng (`UC-21`) |
| 3 | `hubs o\|--o{ cost_allocations` | `cost_allocations.hub_id` | Chiều phân bổ chi phí theo địa bàn/hub (`UC-21`) |
| 4 | `period_snapshots \|\|--o{ snapshot_adjustments` | `snapshot_adjustments.snapshot_id` | Gắn điều chỉnh sau khóa kỳ trực tiếp vào bản chốt kỳ bị điều chỉnh (`UC-22`) |

### 2.2. Cột khóa ngoại kiểm toán trỏ `users` (`ERD-03`)
| Bảng | Cột FK | Tham chiếu | Ý nghĩa nghiệp vụ |
| --- | --- | --- | --- |
| `period_snapshots` | `locked_by` | `users.user_id` | Người có thẩm quyền thực hiện khóa kỳ bất biến (`LOCKED`) |

### 2.3. Chuẩn hóa kỹ thuật & Điểm `[CHỜ XÁC NHẬN]`

> **[ĐÃ CHỐT (09/12/2026) — A02-5 / ERD-04] Đề xuất bổ sung 4 cột nguồn cấu thành `entitlement_key` trên bảng `charges`:**
> - **Hiện trạng gốc:** Bảng `charges` trong `code-mermaid-diagram.md` định nghĩa `entitlement_key` là `(direction, object_ref, fee_type, milestone)` (hoặc `object_ref_id` ở Phần 4 PTTK), nhưng trong thân bảng chưa có các cột nguồn riêng biệt.
> - **Đề xuất chuẩn hóa trước khi đóng băng DDL** (xem thêm SQL tại [08-rang-buoc-csdl-ddl.md](./08-rang-buoc-csdl-ddl.md)):
>   1. `object_type` (`string`, VD: `'PLACEMENT'` | `'PERSON_REFERRAL'`)
>   2. `object_ref_id` (`uuid`, lấy từ `placement_id` hoặc `person_id`/`attribution_id` tùy `direction`, thay cho tên gọi không thống nhất `object_ref`)
>   3. `fee_type` (`string`, VD: `'START'` | `'BONUS_D30'` | `'BONUS_D60'` | `'BONUS_D90'` | `'SOURCE_FEE'`)
>   4. `milestone` (`string`, VD: `'D1'` | `'D30'` | `'D60'` | `'D90'`)
> - Lưu ý bất biến: Không đưa `partner_id` (bên hưởng) vào `entitlement_key` để đảm bảo 1 quyền hưởng chỉ sinh 1 khoản phí hợp lệ duy nhất (`TM-02`).

> **[ĐÃ CHỐT (09/12/2026) — A04-5 / ERD-08] Chuẩn hóa `period_snapshots.snapshot_type`:**
> - Tài liệu nguồn dùng lẫn `COMMERCIAL` và `CUSTOMER_BILLING` cho nhánh thương mại (đối ứng `QUARTERLY_KPI`).
> - **Đề xuất chuẩn hóa:** Thống nhất `QUARTERLY_KPI` và `COMMERCIAL` (hoặc tách `COMMERCIAL` + `CUSTOMER_BILLING` nếu khóa hóa đơn từng khách hàng tách riêng kỳ báo cáo thương mại quý).

- **Bổ sung trạng thái `PAYMENT_ORDERED` (`ERD-06`):** Tập giá trị `charges.charge_status` chuẩn hóa gồm: `DRAFT`, `ON_HOLD`, `DOCUMENT_REVIEW`, `APPROVED`, `PAYMENT_ORDERED` *(lệnh chi trả đối tác `PAYABLE_PARTNER`)*, `INVOICED`, `SETTLED`, `CANCELLED`.
- **Chiều tham chiếu `superseded_by_charge_id` (`ERD-09`):** Khi `fee_rules.stacking_mode = 'REPLACE'` (ví dụ phí D60 thay thế D30), **bản ghi D30 cũ** ghi `superseded_by_charge_id = <charge_id của D60 mới>` (tương tự cơ chế `jd_versions.superseded_by`).
- **Đề xuất hoàn thiện DDL `ERD-13` (`kpi_targets` & `costs`):**
  - `kpi_targets`: Đề xuất bổ sung cột `status` (`DRAFT` / `PENDING_APPROVAL` / `APPROVED` / `SUPERSEDED`) và `approval_id` để ẩn chỉ tiêu chưa được `ACT-12` duyệt tại `UC-36`.
  - `costs`: Đề xuất bổ sung `case_id FK` (trỏ `support_cases` cho chi phí dịch vụ hỗ trợ NLĐ `UC-30`) và `approval_id FK` (hoặc liên kết qua `approvals(object_type='COST', object_id=cost_id)` + `evidence_links`).
- **Chặn phát sinh phí từ `K03B` (`TM-02`):** `fee_rules.eligible_metric` chỉ chấp nhận `START` hoặc `K03A`; nghiêm cấm dùng `K03B` để tính phí khách hàng cũ.

> **[ĐÃ CHỐT (11/12/2026) — A04-1 & A05-6]:** Đơn giá, điều khoản thương mại thực tế từng khách hàng (`I09/I24`: `refund_rule`, `rehire_rule`, `transfer_rule`, `warranty_days`, `payment_cycle`) và dữ liệu nền/chỉ tiêu KPI của SPD (`kpi_targets`) cần chốt trước khi vận hành thật.

---

## 3. Từ điển Dữ liệu Chi tiết (13 Thực thể)

### 3.1. `contract_policies`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `policy_version_id` | `uuid` | `PK` | Định danh phiên bản chính sách hợp đồng |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` (Nhóm A) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `version_no` | `int` | — | Phiên bản chính sách |
| `policy_type` | `string` | — | Loại chính sách |
| `policy_status` | `string` | — | Trạng thái (`DRAFT` / `ACTIVE` / `SUPERSEDED` / `EXPIRED`) |
| `effective_from` | `datetime` | — | Hiệu lực từ (dùng cho `EXCLUDE USING gist`) |
| `effective_to` | `datetime` | — | Hiệu lực đến |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.2. `contract_appendices`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `appendix_id` | `uuid` | `PK` | Định danh phụ lục hợp đồng |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` (Nhóm A) |
| `policy_version_id` | `uuid` | `FK` | Tham chiếu `contract_policies.policy_version_id` |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `appendix_version` | `int` | — | Phiên bản phụ lục |
| `service_line` | `string` | — | Dòng dịch vụ áp dụng |
| `fee_model` | `string` | — | Mô hình tính phí |
| `appendix_status` | `string` | — | Trạng thái phụ lục |
| `effective_from` | `datetime` | — | Hiệu lực từ (dùng cho `EXCLUDE USING gist`) |
| `effective_to` | `datetime` | — | Hiệu lực đến |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.3. `fee_rules`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `fee_rule_id` | `uuid` | `PK` | Định danh quy tắc tính phí khách hàng |
| `appendix_id` | `uuid` | `FK` | Tham chiếu `contract_appendices.appendix_id` |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `fee_type` | `string` | — | Loại phí (`START` / `BONUS` / ...) |
| `trigger_milestone` | `string` | — | `START` / `D30` / `D60` / `D90` |
| `eligible_metric` | `string` | — | Chỉ `START` hoặc `K03A` (cấm `K03B`) |
| `fee_value` | `decimal` | — | Đơn giá hoặc tỷ lệ phí |
| `calculation_basis` | `string` | — | Cơ sở tính (`FIXED_AMOUNT` / `PERCENT_SALARY`) |
| `stacking_mode` | `string` | — | `ADDITIVE` (cộng dồn) hoặc `REPLACE` (thay thế, kích hoạt `superseded_by_charge_id`) |
| `warranty_days` | `int` | — | Số ngày bảo hành (`A04-1`) |
| `refund_rule` | `json` | — | Công thức hoàn/giảm trừ phí khi nghỉ trong bảo hành (`A04-1`) |
| `rehire_rule` | `string` | — | Quy tắc tái tuyển (`A04-1`) |
| `transfer_rule` | `string` | — | Quy tắc chuyển việc/nhà máy (`A04-1`, liên quan `A05-3`) |
| `payment_cycle` | `string` | — | Chu kỳ thanh toán |
| `rule_version` | `int` | — | Phiên bản quy tắc |
| `effective_from` | `datetime` | — | Hiệu lực từ (dùng cho `EXCLUDE USING gist`) |
| `effective_to` | `datetime` | — | Hiệu lực đến |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.4. `charges`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `charge_id` | `uuid` | `PK` | Định danh khoản đề nghị phí |
| `fee_rule_id` | `uuid` | `FK` | Tham chiếu `fee_rules.fee_rule_id` (`nullable`; bắt buộc khi `RECEIVABLE_CUSTOMER`) |
| `partner_term_id` | `uuid` | `FK` | Tham chiếu `partner_terms.partner_term_id` (`nullable`; bắt buộc khi `PAYABLE_PARTNER`) |
| `superseded_by_charge_id` | `uuid` | `FK` | Self-FK trên khoản phí cũ trỏ tới khoản phí mới thay thế (`ERD-09`) |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` (Nhóm A) |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` (Nhóm A) |
| `partner_id` | `uuid` | `FK` | Tham chiếu `partners.partner_id` (Nhóm B, nullable) |
| `campaign_id` | `uuid` | `FK` | Tham chiếu `campaigns.campaign_id` (Nhóm A, nullable) |
| `requisition_id` | `uuid` | `FK` | Tham chiếu `requisitions.requisition_id` (Nhóm A) |
| `placement_id` | `uuid` | `FK` | Tham chiếu `placements.placement_id` (Nhóm E, nullable) |
| `attribution_id` | `uuid` | `FK` | Tham chiếu `source_attributions.attribution_id` (Nhóm B, nullable) |
| `checkpoint_conclusion_id` | `uuid` | `FK` | Tham chiếu `checkpoint_conclusions.conclusion_id` (Nhóm E, nullable) |
| `event_id` | `uuid` | `FK` | Tham chiếu `employment_events.event_id` (Nhóm E, nullable) |
| `direction` | `string` | — | `RECEIVABLE_CUSTOMER` / `PAYABLE_PARTNER` |
| `service_line` | `string` | — | Dòng dịch vụ |
| `amount` | `decimal` | — | Giá trị khoản phí |
| `currency` | `string` | — | Đơn vị tiền tệ (VD: `VND`) |
| `charge_status` | `string` | — | `DRAFT`/`ON_HOLD`/`DOCUMENT_REVIEW`/`APPROVED`/`PAYMENT_ORDERED`/`INVOICED`/`SETTLED`/`CANCELLED` (`ERD-06`) |
| `entitlement_key` | `string` | `UK` | Partial Unique Index `WHERE charge_status <> 'CANCELLED'` · cấu thành đề xuất bởi 4 cột `[ĐÃ CHỐT (09/12/2026) — A02-5]`: `(direction, object_type + object_ref_id, fee_type, milestone)` |
| `idempotency_key` | `string` | `UK` | Khóa chống sinh trùng theo yêu cầu kỹ thuật |
| `effective_at` | `datetime` | — | Thời điểm hiệu lực nghiệp vụ |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.5. `charge_documents`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `document_id` | `uuid` | `PK` | Định danh chứng từ hóa đơn / lệnh chi |
| `charge_id` | `uuid` | `FK` | Tham chiếu `charges.charge_id` |
| `document_type` | `string` | — | Loại chứng từ (`INVOICE` / `PAYMENT_ORDER` / `ACCEPTANCE_MINUTES`) |
| `document_number` | `string` | — | Số hóa đơn/chứng từ |
| `document_amount` | `decimal` | — | Giá trị trên chứng từ |
| `document_status` | `string` | — | Trạng thái rà soát chứng từ |
| `issued_at` | `datetime` | — | Ngày phát hành chứng từ |
| `received_at` | `datetime` | — | Ngày tiếp nhận chứng từ (phát hiện chứng từ đến muộn sau khóa kỳ) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.6. `charge_adjustments`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `adjustment_id` | `uuid` | `PK` | Định danh khoản điều chỉnh phí |
| `charge_id` | `uuid` | `FK` | Tham chiếu `charges.charge_id` |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (người duyệt qua `approval_steps`) |
| `adjustment_type` | `string` | — | Loại điều chỉnh (`REFUND` / `CREDIT_NOTE` / `CORRECTION` / `OFFSET`) |
| `adjustment_amount` | `decimal` | — | Giá trị điều chỉnh (âm/dương) |
| `reason` | `string` | — | Lý do điều chỉnh |
| `adjusted_at` | `datetime` | — | Thời điểm điều chỉnh |

### 3.7. `costs`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `cost_id` | `uuid` | `PK` | Định danh khoản chi phí (`UC-21`, `UC-30`) |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` (Nhóm A, nullable) |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` (Nhóm A, nullable) |
| `partner_id` | `uuid` | `FK` | Tham chiếu `partners.partner_id` (Nhóm B, nullable) |
| `campaign_id` | `uuid` | `FK` | Tham chiếu `campaigns.campaign_id` (Nhóm A, nullable) |
| `requisition_id` | `uuid` | `FK` | Tham chiếu `requisitions.requisition_id` (Nhóm A, `ERD-02`, nullable) |
| `cost_rule_id` | `uuid` | `FK` | Tham chiếu `cost_allocation_rules.cost_rule_id` (nullable) |
| `evidence_id` | `uuid` | `FK` | Tham chiếu `evidences.evidence_id` (Nhóm D — chứng từ chi) |
| `borne_by` | `string` | — | Bên chịu chi phí (`NEVANTA` / `CUSTOMER`) |
| `period_code` | `string` | — | Mã kỳ kế toán/quản trị |
| `cost_type` | `string` | — | Loại chi phí (quảng cáo, vận hành hub, chi hỗ trợ NLĐ `UC-30`) |
| `amount` | `decimal` | — | Số tiền chi |
| `currency` | `string` | — | Đơn vị tiền tệ |
| `incurred_at` | `datetime` | — | Thời điểm phát sinh chi phí |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.8. `cost_allocation_rules`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `cost_rule_id` | `uuid` | `PK` | Định danh quy tắc phân bổ chi phí |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` (Nhóm A, nullable) |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` (Nhóm A, nullable) |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `allocation_method` | `string` | — | Phương pháp phân bổ |
| `allocation_formula` | `json` | — | Công thức tỷ lệ / mẫu số phân bổ |
| `rule_version` | `int` | — | Phiên bản quy tắc |
| `effective_from` | `datetime` | — | Hiệu lực từ (dùng cho `EXCLUDE USING gist`) |
| `effective_to` | `datetime` | — | Hiệu lực đến |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.9. `cost_allocations`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `cost_allocation_id` | `uuid` | `PK` | Định danh dòng kết quả phân bổ chi phí |
| `cost_id` | `uuid` | `FK` | Tham chiếu `costs.cost_id` |
| `cost_rule_id` | `uuid` | `FK` | Tham chiếu `cost_allocation_rules.cost_rule_id` |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` (Nhóm A, `ERD-02`) |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` (Nhóm A, `ERD-02`) |
| `campaign_id` | `uuid` | `FK` | Tham chiếu `campaigns.campaign_id` (Nhóm A, nullable) |
| `placement_id` | `uuid` | `FK` | Tham chiếu `placements.placement_id` (Nhóm E, nullable) |
| `allocated_amount` | `decimal` | — | Giá trị chi phí được phân bổ |
| `denominator_type` | `string` | — | Mẫu số phân bổ (`START` / `RETENTION`) |
| `denominator_value` | `decimal` | — | Giá trị mẫu số dùng để chia |
| `period_code` | `string` | — | Mã kỳ phân bổ |
| `created_at` | `datetime` | — | Thời điểm tạo |

### 3.10. `period_snapshots`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `snapshot_id` | `uuid` | `PK` | Định danh bản chốt kỳ (`UC-22`) |
| `parent_snapshot_id` | `uuid` | `FK` | Self-FK trỏ bản chốt gốc trước đó khi lập bản điều chỉnh sau khóa kỳ |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G — `ACT-12` duyệt khóa kỳ độc lập) |
| `period_code` | `string` | — | Mã kỳ báo cáo (VD: `2027-Q1`, `2027-03`) |
| `snapshot_type` | `string` | — | `QUARTERLY_KPI` hoặc `COMMERCIAL` / `CUSTOMER_BILLING` (`[ĐÃ CHỐT (09/12/2026) — A04-5]`) |
| `snapshot_status` | `string` | — | `DRAFT` / `PENDING_LOCK` / `LOCKED` *(bất biến)* / `SUPERSEDED` |
| `checksum` | `string` | — | Mã kiểm toàn vẹn dữ liệu xuất ra `INT-04` |
| `as_of` | `datetime` | — | Thời điểm cắt số liệu |
| `locked_at` | `datetime` | — | Thời điểm khóa kỳ |
| `locked_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.11. `snapshot_lines`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `snapshot_line_id` | `uuid` | `PK` | Định danh dòng chi tiết trong bản chốt kỳ |
| `snapshot_id` | `uuid` | `FK` | Tham chiếu `period_snapshots.snapshot_id` |
| `rule_version_id` | `uuid` | `FK` | Tham chiếu `rule_versions.rule_version_id` (Nhóm G) |
| `hub_id` | `uuid` | `FK` | Chiều phân tích địa bàn (Nhóm A) |
| `customer_id` | `uuid` | `FK` | Chiều phân tích khách hàng (Nhóm A) |
| `partner_id` | `uuid` | `FK` | Chiều phân tích đối tác (Nhóm B, nullable) |
| `campaign_id` | `uuid` | `FK` | Chiều phân tích chiến dịch (Nhóm A, nullable) |
| `cohort_id` | `uuid` | `FK` | Chiều phân tích nhóm D1 (Nhóm E, nullable) |
| `source_type` | `string` | — | Loại bản ghi gốc (`CHARGE` / `CHECKPOINT_CONCLUSION` / `COST_ALLOCATION`) |
| `source_id` | `uuid` | — | PK bản ghi gốc phục vụ `ACT-13` truy vết ngược dòng (`UC-29`) |
| `metric_code` | `string` | — | Mã chỉ số (`K03A` / `K03B` / `START` / `REVENUE` / `COST`) |
| `numerator` | `decimal` | — | Tử số chỉ số |
| `denominator` | `decimal` | — | Mẫu số chỉ số (hiển thị "không áp dụng" nếu = `0`) |
| `not_mature_count` | `int` | — | Số chưa đủ tuổi mốc Dx (`not_mature` báo riêng `VL-02`) |
| `achieved_count` | `int` | — | Số đạt |
| `not_achieved_count` | `int` | — | Số không đạt |
| `unverified_count` | `int` | — | Số chờ xác minh (VD: tự khai chưa xác thực `K03B`) |
| `quantity` | `decimal` | — | Số lượng tổng hợp |
| `amount` | `decimal` | — | Giá trị tiền tổng hợp |
| `currency` | `string` | — | Đơn vị tiền tệ |
| `created_at` | `datetime` | — | Thời điểm tạo |

### 3.12. `snapshot_adjustments`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `snapshot_adjustment_id` | `uuid` | `PK` | Định danh dòng điều chỉnh sau khóa kỳ (`UC-22`) |
| `snapshot_id` | `uuid` | `FK` | Tham chiếu `period_snapshots.snapshot_id` (`ERD-02`) |
| `snapshot_line_id` | `uuid` | `FK` | Tham chiếu `snapshot_lines.snapshot_line_id` |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (người duyệt qua `approval_steps`) |
| `adjustment_amount` | `decimal` | — | Giá trị chênh lệch điều chỉnh |
| `adjustment_reason` | `string` | — | Lý do điều chỉnh (VD: chứng từ đến muộn) |
| `created_at` | `datetime` | — | Thời điểm tạo |

### 3.13. `kpi_targets`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `target_id` | `uuid` | `PK` | Định danh chỉ tiêu KPI (`UC-36`, `[ĐÃ CHỐT (11/12/2026) — A05-6]`) |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` (Nhóm A) |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` (Nhóm A, nullable nếu là chỉ tiêu toàn hub) |
| `kpi_code` | `string` | — | Mã chỉ tiêu (`K03A` / `K03B` / `D1_FILL_RATE` / ...) |
| `target_value` | `decimal` | — | Giá trị mục tiêu |
| `period_code` | `string` | — | Mã kỳ áp dụng |
| `effective_at` | `datetime` | — | Thời điểm hiệu lực |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |
| *(Đề xuất DDL `ERD-13`)* | `status` / `approval_id` | — | *Đề xuất bổ sung tại DDL (`08`) để chỉ công bố chỉ tiêu sau khi `ACT-12` phê duyệt (`UC-36`).* |
