# Thiết kế 4 Lớp Luồng: Phân hệ 7 (Thương mại & Khóa kỳ) – Phân hệ 8 (Bảo mật, I18, Tích hợp & Vận hành)

**Phiên bản:** 1.0 · **Giai đoạn 1 · NECIMATECH GROUP**  
**Tài liệu liên quan:**
- Kiến trúc tổng thể SAD: [01-kien-truc-tong-the.md](./01-kien-truc-tong-the.md)
- Đặc tả SRS Thương mại & Phi chức năng: [07-thuong-mai-bao-cao.md](../srs/07-thuong-mai-bao-cao.md), [08-phi-chuc-nang-dl-sec-int-ops.md](../srs/08-phi-chuc-nang-dl-sec-int-ops.md)
- Đặc tả Use Case nhóm Thương mại, Bảo mật & Tích hợp: [04-nhom-thuong-mai-bao-mat-tich-hop.md](../use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md)
- Kịch bản E2E U16 (`UC-34`) & Phụ lục PII/SLA: [05-kich-ban-e2e-u16.md](../use-cases/05-kich-ban-e2e-u16.md), [06-phu-luc-pii-sla.md](../use-cases/06-phu-luc-pii-sla.md)
- Mô hình dữ liệu ERD Nhóm F & G: [06-erd-thuong-mai-khoa-ky.md](../erd/06-erd-thuong-mai-khoa-ky.md), [07-erd-bao-mat-duyet-tich-hop.md](../erd/07-erd-bao-mat-duyet-tich-hop.md)
- Danh mục đầu vào chờ chốt: [danh-muc-muc-cho-chot.md](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phân hệ 7 · Thương mại, Chi phí, Khóa kỳ & Kiểm tra độc lập (`UC-19`, `UC-20`, `UC-21`, `UC-22`, `UC-29`)

### A. Module User Flow (Luồng người dùng)

```mermaid
flowchart LR
    T1["Kinh doanh cấu hình Phụ lục và fee_rules (UC-19)"] --> T2["Tài chính thẩm định -> ACT-12 duyệt"]
    T2 --> T3["Hàng chờ Đề nghị phí charges (UC-20)"]
    T3 --> T4["Rà chứng từ (charge_documents) và Đối soát sai lệch"]
    T4 --> T5{"Chiều giao dịch?"}
    T5 -->|"RECEIVABLE_CUSTOMER"| T6["Xuất hóa đơn INVOICED -> Thu tiền SETTLED"]
    T5 -->|"PAYABLE_PARTNER (từ UC-12)"| T7["Lập lệnh chi PAYMENT_ORDERED -> Chi tiền SETTLED"]

    C1["Ghi nhận Chi phí costs (UC-21)"] --> C2["Phân bổ theo Start / Giữ việc (cost_allocations)"]
    T6 --> K1["Khóa riêng bản KPI và COMMERCIAL (UC-22)"]
    T7 --> K1
    C2 --> K1
    K1 --> K2["Phát hành 2 feed INT-04 qua event_outbox"]
    K1 -.->|"Chứng từ đến muộn"| K3["Lập bản chốt điều chỉnh (parent_snapshot_id)"]
    K1 --> A1["Kiểm tra độc lập ACT-13 truy vết ngược (UC-29)"]
```

### B. Module Workflow (Luồng nghiệp vụ)

- **Phụ lục hợp đồng & Quy tắc phí (`TM-01`, `UC-19`):**
  - Lưu `contract_policies`, `contract_appendices`, `fee_rules` (mốc kích hoạt `START`, `D30`, `D60`, `D90`; `eligible_metric` chỉ chấp nhận `START` hoặc `K03A`; `stacking_mode` `ADDITIVE` hoặc `REPLACE`; `warranty_days`, `refund_rule`, `rehire_rule`, `transfer_rule`, `payment_cycle`).
  - Áp dụng Exclusion Constraint chống chồng lấn `[effective_from, effective_to)`. Quy tắc chưa qua `approvals` giữ ở trạng thái nháp, bị chặn tính phí. **Tuyệt đối không cho phép cấu hình `K03B` làm căn cứ tự động tạo phí tại khách hàng cũ (`TM-02`).**
- **Chống trùng quyền hưởng, Lệnh chi `PAYMENT_ORDERED` & Thay thế `REPLACE` (`TM-02`, `UC-20`):**
  - Thương mại là **đầu mối duy nhất** tạo bản ghi trong `charges` cho cả hai chiều: khoản phải thu khách (`RECEIVABLE_CUSTOMER` từ `fee_rules`) và khoản phải trả đối tác (`PAYABLE_PARTNER` từ `partner_terms` qua `UC-12`).
  - **Chống trùng bằng `entitlement_key`:** Sinh khóa duy nhất từ 4 thành phần `(direction, object_ref_id, fee_type, milestone)` **không chứa bên hưởng** và cưỡng chế bằng Partial Unique Index `WHERE charge_status <> 'CANCELLED'`.
  - **Chuẩn hóa trạng thái `charges.charge_status` (`ERD-06`):** `DRAFT` → `ON_HOLD` / `DOCUMENT_REVIEW` → `APPROVED` → (`INVOICED` cho `RECEIVABLE_CUSTOMER` / **`PAYMENT_ORDERED`** cho `PAYABLE_PARTNER`) → `SETTLED` / `CANCELLED`. Khi VMS có tranh chấp nguồn mở (`UC-11`), các `charges` liên quan tự động giữ `ON_HOLD`.
  - **Sửa chiều diễn giải `superseded_by_charge_id` (`ERD-09`):** Khi `stacking_mode = REPLACE` (ví dụ sự kiện D60 thay thế D30), **khoản phí D30 cũ** cập nhật cột `superseded_by_charge_id = <charge_id của khoản D60 mới>` (giống mẫu `jd_versions.superseded_by`). Nếu D30 chưa xuất hóa đơn thì hủy (`CANCELLED`); nếu D30 đã `INVOICED` thì tự động sinh `charge_adjustments` cấn trừ tương ứng.
  - **Hoàn/Điều chỉnh tự động:** Khi nhận sự kiện nghỉ việc trong bảo hành (`UC-16`) hoặc sửa `K03A` sau khi đã xuất hóa đơn (`UC-17`), hệ thống tự động lập `charge_adjustments` trình Tài chính (`ACT-10`) và Trưởng dự án (`ACT-12`) duyệt.
- **Chi phí & Phân bổ (`TM-03`, `UC-21`):**
  - Ghi nhận `costs` gắn `customer_id`, `hub_id`, `partner_id`, `campaign_id`, `requisition_id`, `period_code`, `evidence_id`, bắt buộc chọn bên chịu chi phí `borne_by` (`NEVANTA` vs `CUSTOMER`) để tách bạch chi phí onsite/media của NEVANTA với phúc lợi do khách chi trả. (Ghi chú `ERD-13`: đề xuất bổ sung `costs.case_id`/`approval_id` hoặc liên kết qua `evidence_links` cho khoản chi dịch vụ hỗ trợ từ `UC-30`).
  - Chạy phân bổ theo `cost_allocation_rules` hiệu lực ra `cost_allocations`, tách rõ `denominator_type = START` và `RETENTION` có mẫu số truy ngược tới từng `placement_id`.
- **Khóa kỳ độc lập & Kiểm tra độc lập (`TM-04`, `TM-05`, `UC-22`, `UC-29`):**
  - Khóa riêng hai luồng bản chốt trên `period_snapshots`: luồng KPI (`QUARTERLY_KPI` theo `D05`) và luồng Thương mại (`COMMERCIAL` / `CUSTOMER_BILLING`).
  - Khi `ACT-12` duyệt khóa: đặt `snapshot_status = LOCKED` (**bất biến**), lưu `as_of`, `rule_version_id`, `checksum` và phát hành hai feed tách biệt qua `event_outbox` (`INT-04`). Mọi chứng từ/xác minh đến muộn sau khóa phải lập **bản chốt điều chỉnh mới** tham chiếu `parent_snapshot_id` kèm `snapshot_adjustments` được `ACT-12` duyệt; bản gốc vẫn tái tạo được nguyên vẹn.
  - Tài khoản Kiểm tra độc lập (`ACT-13`, read-only theo `D10`/`Q12`) truy vết ngược từ `snapshot_lines` → `charges`/`checkpoint_conclusions` → `rule_versions` → `approvals`/`approval_steps` → `workspace_documents` (`UC-29`).

> **[ĐÃ CHỐT (09/12/2026) — A04-1, A02-5, A04-5]** *(Mức: Chặn)*  
> - **`A04-1` (Điều khoản, đơn giá khách `I09/I24` & chứng từ đủ phí):** Kinh doanh (`ACT-01`), Tài chính (`ACT-10`) và `ACT-03` cung cấp phụ lục hợp đồng thực tế từng khách (`START`, `D30/D60/D90`, `ADDITIVE/REPLACE`, bảo hành, hoàn phí, `rehire_rule`, `transfer_rule`, kỳ thanh toán và danh mục chứng từ hợp lệ) trước khi bật đối soát thật.  
> - **`A02-5` (`ERD-04` — Cấu trúc cột `entitlement_key` trong `charges`):** Xác nhận bổ sung tường minh các cột nguồn (`object_type`, `object_ref_id`, `fee_type`, `milestone`) vào bảng `charges` để sinh deterministic `entitlement_key` và tạo Partial Unique Index chuẩn PostgreSQL trước khi đóng băng DDL.  
> - **`A04-5` (`ERD-08` — Chuẩn hóa `period_snapshots.snapshot_type`):** Thống nhất dùng `QUARTERLY_KPI` và `COMMERCIAL` (hoặc tách thêm `CUSTOMER_BILLING` nếu khóa hóa đơn từng khách tách biệt với kỳ báo cáo thương mại quý) trước khi đóng băng DDL và báo cáo `INT-04`.

### C. Functional Flow (Luồng thực thi chức năng chính)

#### `FN-TM-01` — Cấu hình Phụ lục & Sinh đề nghị phí phải thu khách an toàn (`UC-19`, `UC-20`) *(Kế thừa từ PTTK)*
- **Input:**
  - Nhánh cấu hình (`UC-19`): `customer_id`, `contract_policies`, `contract_appendices`, `fee_rules` (`fee_type`, `trigger_milestone`, `eligible_metric`, `fee_value`, `stacking_mode`, `warranty_days`, `refund_rule`, `rehire_rule`, `transfer_rule`, `[effective_from, effective_to)`).
  - Nhánh tạo đề nghị phí thu khách (`UC-20`, theo `PTTK`): `direction = 'RECEIVABLE_CUSTOMER'`, `object_ref_id` (`placement_id`), `fee_type`, `milestone`, `fee_rule_id`, `checkpoint_conclusion_id` (nếu `Dx`), `rule_version_id`.
- **Validate:**
  - Khi cấu hình `fee_rules`: kiểm tra không chồng lấn `[effective_from, effective_to)` (Exclusion Constraint), **cấm `eligible_metric = 'K03B'`**, bắt buộc qua `ACT-10` thẩm định và `ACT-12` duyệt (`approvals`).
  - Khi sinh đề nghị phí: kiểm tra `fee_rules` đang `ACTIVE` tại ngày hiệu lực sự kiện; kiểm tra `eligible_metric <> 'K03B'`; kiểm tra Partial Unique Index `entitlement_key` (`WHERE charge_status <> 'CANCELLED'`).
- **Rules / Constraints:**
  - Tính `entitlement_key = ('RECEIVABLE_CUSTOMER', object_ref_id, fee_type, milestone)`. Nếu đã tồn tại khoản phí chưa hủy cùng khóa → chặn tạo trùng (trả kết quả idempotent hoặc báo xung đột quyền hưởng).
  - Nếu `stacking_mode = 'REPLACE'` (D60 thay D30): tạo khoản D60 mới, đồng thời cập nhật `D30.superseded_by_charge_id = D60.charge_id` (`ERD-09`); hủy D30 hoặc sinh `charge_adjustments` cấn trừ.
- **Output:** Lưu `contract_policies`, `contract_appendices`, `fee_rules`, hoặc tạo `charges (charge_status = 'DOCUMENT_REVIEW')` và ghi `audit_logs`.

#### `FN-TM-02` — Tiếp nhận Quyền nguồn VMS, Lệnh chi `PAYMENT_ORDERED`, Hoàn/Điều chỉnh phí (`UC-12` → `UC-20`, `UC-16`, `UC-17`) *(Kế thừa từ PTTK — Bổ sung đầy đủ thân 4 lớp)*
- **Input:**
  - Từ `FN-VMS-02` (`UC-12` «include» `UC-20`): `{direction: 'PAYABLE_PARTNER', object_ref_id, partner_id, partner_term_id, attribution_id, fee_type: 'SOURCE_FEE', milestone, evidence_id, idempotency_key}`.
  - Từ `FN-VL-01`/`FN-VL-02` (`UC-16`, `UC-17`): tín hiệu nghỉ việc trong thời gian bảo hành (`employment_events`, `warranty_days`) hoặc sửa kết luận `K03A` sau khi đã xuất hóa đơn (`checkpoint_conclusions`).
  - Từ Tài chính (`ACT-10`): cập nhật chứng từ (`charge_documents`), trạng thái lệnh chi/hóa đơn và kết quả duyệt (`approvals`).
- **Validate:**
  - Với nhánh `PAYABLE_PARTNER`: xác nhận `source_disputes` (nếu có) đã `DECIDED` với `winning_attribution_id` khớp `attribution_id`, `partner_terms` đang hiệu lực tại thời điểm sự kiện và kiểm tra Partial Unique Index trên `entitlement_key = ('PAYABLE_PARTNER', object_ref_id, 'SOURCE_FEE', milestone)` (**không chứa `partner_id`**, bảo đảm 2 đối tác không thể tạo 2 khoản phí nguồn cho cùng người/lần việc).
  - Với nhánh đối soát chứng từ & thanh toán: `INVOICED` chỉ hợp lệ khi `direction = 'RECEIVABLE_CUSTOMER'`; **`PAYMENT_ORDERED`** chỉ hợp lệ khi `direction = 'PAYABLE_PARTNER'` (`ERD-06`).
  - Với hoàn/điều chỉnh phí: kiểm tra `approver_id <> requested_by` (`ACT-10` lập, `ACT-12` duyệt).
- **Rules / Constraints:**
  - Nếu có tranh chấp mở lại hoặc thiếu chứng từ → chuyển `charges.charge_status = 'ON_HOLD'`.
  - Khi nghỉ trong bảo hành (`effective_at - start_date <= warranty_days`): tính số tiền hoàn theo `fee_rules.refund_rule`, tạo `charge_adjustments (adjustment_type = 'WARRANTY_REFUND')` gắn `approvals (PENDING)`.
  - Khi sửa `K03A` sau hóa đơn (`INVOICED`): tạo `charge_adjustments (adjustment_type = 'POST_INVOICE_CORRECTION')` thay vì sửa đè số tiền trên bản ghi `charges` đã xuất hóa đơn.
- **Output:** Tạo/cập nhật `charges` (`PAYMENT_ORDERED` / `INVOICED` / `SETTLED` / `ON_HOLD`), `charge_documents`, `charge_adjustments`, `approvals` và `audit_logs`.

#### `FN-TM-03` — Ghi nhận & Phân bổ Chi phí, Khóa kỳ độc lập KPI/Thương mại & Truy vết (`UC-21`, `UC-22`, `UC-29`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:**
  - Nhánh Chi phí (`UC-21`): `costs` (`customer_id`, `hub_id`, `partner_id`, `campaign_id`, `requisition_id`, `cost_rule_id`, `evidence_id`, `borne_by`, `period_code`, `cost_type`, `amount`, `incurred_at`).
  - Nhánh Khóa kỳ & Điều chỉnh (`UC-22`): `period_code`, `snapshot_type` (`QUARTERLY_KPI` hoặc `COMMERCIAL`/`CUSTOMER_BILLING` theo `A04-5`), ngày cắt `as_of`, `rule_version_id`, hoặc `parent_snapshot_id` + `adjustment_reason` (nếu điều chỉnh sau khóa).
  - Nhánh Kiểm tra độc lập (`UC-29`): `snapshot_id` / `snapshot_line_id` truy vấn bởi `ACT-13`.
- **Validate:**
  - `UC-21`: Bắt buộc có `evidence_id` và `borne_by` (`NEVANTA` hoặc `CUSTOMER`); thiếu chứng từ bị chặn đưa vào kỳ đối soát chính thức.
  - `UC-22`: Bản chốt `QUARTERLY_KPI` chỉ dùng `kpi_targets` đã `APPROVED` (`UC-36`); khóa riêng rẽ hai luồng KPI và Thương mại (`Maker-checker`: `locked_by <> approver_id`). Tuyệt đối từ chối mọi thao tác `UPDATE`/`DELETE` trực tiếp lên bản ghi đã `snapshot_status = 'LOCKED'`.
  - `UC-29`: Kiểm tra `ACT-13` chỉ có quyền `READ` trong phạm vi `scope_grants`; từ chối và ghi log `DENY` nếu phát sinh thao tác ghi/sửa/duyệt/xuất ngoài phạm vi.
- **Rules / Constraints:**
  - Phân bổ chi phí tính toán hai mẫu số tách biệt trong `cost_allocations`: `denominator_type = 'START'` và `'RETENTION'`, lưu vết tới `placement_id`.
  - Tổng hợp `snapshot_lines` kèm `numerator`, `denominator`, breakdown (`not_mature_count`, `achieved_count`, `not_achieved_count`, `unverified_count`), tính `checksum` toàn vẹn. Khi `approvals = APPROVED` → khóa `LOCKED` và phát 2 feed độc lập vào `event_outbox` (`INT-04`).
  - Điều chỉnh sau khóa tạo `period_snapshots` mới trỏ `parent_snapshot_id` về bản gốc + `snapshot_adjustments`, bảo đảm tái tạo được cả bản gốc lẫn bản điều chỉnh.
- **Output:** Trả về `cost_id`/`cost_allocation_id`, `snapshot_id` (`LOCKED`), bản tin `event_outbox`, hoặc chuỗi truy vết ngược read-only cho `ACT-13`.

### D. System Interaction Flow (Tương tác hệ thống)

#### Luồng 1 · Tạo phí nguồn `PAYABLE_PARTNER` (`FN-TM-02`), Thay thế `REPLACE` (`ERD-09`) & Hoàn phí bảo hành
```mermaid
sequenceDiagram
    actor VMS as VMS - UC-12
    actor VL as Employment - UC-16/17
    actor FIN as Tài chính - ACT-10
    actor PM as Trưởng dự án - ACT-12
    participant TM as Commercial Service - FN-TM-02
    participant DB as PostgreSQL

    VMS->>TM: Chuyển quyền nguồn thắng DT-A (PAYABLE_PARTNER, UV-03, D1)
    TM->>DB: Kiểm tra entitlement_key (PAYABLE_PARTNER, UV-03, SOURCE_FEE, D1)
    TM->>DB: INSERT charges (charge_status = DOCUMENT_REVIEW)
    FIN->>TM: Rà charge_documents và Lập lệnh chi
    TM->>DB: UPDATE charges.charge_status = PAYMENT_ORDERED

    opt Nghỉ trong bảo hành UC-16 hoặc Sửa K03A sau hóa đơn UC-17
        VL->>TM: Phát sự kiện WARRANTY_REFUND / POST_INVOICE_CORRECTION
        TM->>DB: INSERT charge_adjustments và approvals (PENDING)
        PM->>TM: Phê duyệt điều chỉnh (Maker-Checker)
        TM->>DB: UPDATE charge_adjustments = APPROVED
    end
```

#### Luồng 2 · Khóa kỳ độc lập KPI/Thương mại (`UC-22`) & Truy vết Kiểm tra độc lập (`UC-29`)
```mermaid
sequenceDiagram
    actor FIN as Tài chính / SPD - ACT-10/17
    actor PM as Trưởng dự án - ACT-12
    actor AUD as Kiểm tra ĐL - ACT-13
    participant BE as Commercial và Reporting Service
    participant DB as PostgreSQL
    participant OUT as Event Outbox - INT-04

    FIN->>BE: Tạo bản chốt KPI (QUARTERLY_KPI) và bản chốt Thương mại (A04-5)
    BE->>DB: Tổng hợp snapshot_lines (5 chiều + breakdown) và tính checksum
    BE->>DB: INSERT period_snapshots (DRAFT) và approvals (PENDING)
    PM->>BE: Phê duyệt khóa kỳ độc lập (Maker-Checker)
    BE->>DB: UPDATE period_snapshots = LOCKED (bất biến)
    BE->>OUT: Phát 2 feed tách biệt (KPI và COMMERCIAL)

    AUD->>BE: Truy vết ngược số liệu từ snapshot_id (Read-only)
    BE->>DB: READ-ONLY join snapshot_lines -> charges/conclusions -> rule_versions -> approvals -> workspace_documents
    BE-->>AUD: Trả chuỗi truy vết đầy đủ và kết quả đối chiếu checksum
```

---

## 2. Phân hệ 8 · Bảo mật, Dữ liệu cá nhân (I18), Tích hợp & Vận hành (`UC-23`..`UC-26`, `UC-31`..`UC-33`, `UC-37`, `UC-38`, tham chiếu `UC-34`)

*(Hoàn thiện thiết kế 4 lớp đầy đủ cho `UC-31`, `UC-32`, `UC-33`, `UC-37`, `UC-38` cùng `UC-23..26` và tham chiếu `UC-34` theo yêu cầu khắc phục `GAP-10`)*

### A. Module User Flow (Luồng người dùng)

```mermaid
flowchart LR
    subgraph SEC["Quản trị Quyền, Kiểm soát và Xuất dữ liệu (UC-38, UC-23, UC-37)"]
        S1["Yêu cầu cấp/đổi/thu hồi quyền hoặc kiêm nhiệm (UC-38)"] --> S2["ACT-12 duyệt -> IT Admin cấu hình tức thì"]
        S3["Yêu cầu xuất dữ liệu (UC-37)"] --> S4{"Có PII / vượt ngưỡng A02-3?"}
        S4 -->|"Có"| S5["Trình ACT-12 duyệt -> Xuất theo phạm vi và Ghi audit_logs"]
        S4 -->|"Không"| S5
        S6["Sổ kiểm soát và Ngoại lệ có hạn SEC-07 (UC-23)"] --> S2
    end

    subgraph PII["Bảo vệ PII I18 và Chuyển dữ liệu thật (UC-24, UC-32)"]
        P1["Nhận hộ yêu cầu xem/sửa/xóa/rút consent (UC-24)"] --> P2["Pháp chế xác minh danh tính -> Xử lý 6 nơi lưu PII"]
        P2 --> P3["Ẩn danh hóa bản chốt LOCKED và Đính kèm bằng chứng"]
        M1["Kiểm kê, ánh xạ và chạy thử chuyển dữ liệu (UC-32)"] --> M2{"Đã duyệt I18 và đạt chạy thử?"}
        M2 -->|"Đạt"| M3["Backup chốt -> Chuyển thật và Đối soát (Rollback nếu lệch)"]
    end

    subgraph INT["Tích hợp, Nhắc hạn và Vận hành (UC-25, UC-26, UC-31, UC-33)"]
        I1["Nhận Batch INT-03 / Event INT-05 (UC-26)"] --> I2["Xử lý dòng lỗi/xung đột trên exception_queue"]
        I3["Đồng bộ Google Workspace INT-02 (UC-25)"] -->|"Mất quyền tệp"| I2
        I4["Scheduler quét hạn Dx/PII/Tài sản/Queue (UC-31)"] --> I5["Thông báo không PII và Leo thang OPS-04"]
        I6["Đo tải, Diễn tập RTO/RPO và Phát hành có Rollback (UC-33)"] --> I5
    end
```

### B. Module Workflow (Luồng nghiệp vụ)

- **Vòng đời phân quyền, Kiêm nhiệm & Xuất dữ liệu (`SEC-01`, `SEC-02`, `UC-38`, `UC-37`):**
  - Tách biệt 7 hành động quyền (`permissions`): `xem`, `nhập`, `sửa`, `xác nhận`, `duyệt`, `khóa`, `xuất` cùng phạm vi `scope_grants` (hub, khách hàng, hồ sơ, mục đích, thời hạn) và cấp phân loại tài liệu `classification_levels` + `access_policies`.
  - Tách biệt hoàn toàn quản trị kỹ thuật (`ACT-14` IT Admin thực thi sau duyệt) với phê duyệt nghiệp vụ (`ACT-12` Trưởng dự án). Nhân sự kiêm nhiệm nhiều vai trò bắt buộc lập hồ sơ giải trình và trình `ACT-12` duyệt có thời hạn (`effective_to`). Khi thu hồi quyền, hệ thống vô hiệu hóa ngay lập tức phiên đăng nhập, token API và liên kết tệp đang mở (`SEC-03`).
  - Xuất dữ liệu (`UC-37`): kiểm tra 5 chiều tại máy chủ; nếu chứa PII hoặc vượt ngưỡng quy định (`A02-3`) bắt buộc qua `ACT-12` duyệt (`approvals`), áp dụng che/ẩn trường không thuộc phạm vi và ghi `audit_logs`.
- **Kiểm soát máy chủ, Nhật ký & Ngoại lệ có hạn (`SEC-03`, `SEC-04`, `SEC-05`, `SEC-07`, `UC-23`):**
  - Tài khoản đặc quyền bắt buộc MFA (`users.mfa_enabled = true`); tài khoản dịch vụ/API (`account_type = 'SERVICE'`, `api_clients`) tách khỏi tài khoản người thật.
  - `audit_logs` lưu `actor_id`, `actor_type`, `action`, `result` (`ALLOW`/`DENY`), `scope`, `rule_version_id`, `masked_diff` (không chứa PII thô), `payload_hash` và chuỗi băm `prev_hash`/`record_hash` chống sửa trái phép.
  - Sổ kiểm soát (`SEC-07`) theo dõi từng kênh (web, API, tệp, tìm kiếm, báo cáo); mọi ngoại lệ phải có lý do, người duyệt (`ACT-12`), thời hạn hiệu lực và rà soát khi hết hạn.
- **Bảo vệ dữ liệu cá nhân `I18` & Lưu giữ (`SEC-06`, `UC-24`):**
  - Tiếp nhận `data_requests` qua nhập hộ `on_behalf_of` (`intake_channel`, `recorded_by`), gắn `due_at`. Pháp chế (`ACT-11`) xác minh danh tính người yêu cầu trước khi xử lý trên **toàn bộ 6 nơi lưu PII** ([06-phu-luc-pii-sla.md](../use-cases/06-phu-luc-pii-sla.md)): `person_pii`, `application_submissions.submitted_payload`, `checkpoint_observations.observation_content`, `support_cases`/`case_events`, `workspace_documents`, và ghi nhận danh sách xóa cho `Backups`.
  - Với dữ liệu đã nằm trong bản chốt kỳ bất biến (`LOCKED`) hoặc bắt buộc lưu theo pháp luật: thực hiện **ẩn danh hóa (anonymize)** thay vì xóa để bảo toàn số liệu chốt kỳ. Khi rút consent (`consents.withdrawn_at`): tạm dừng/chặn sử dụng dữ liệu cho mục đích mới (như chấm Job Fit). Scheduler định kỳ thực thi `retention_policies`.
- **Chuyển dữ liệu thật có quay lui (`DL-04`, `UC-32`):**
  - Điều kiện chặn cứng: **chỉ được chuyển dữ liệu thật sau khi Pháp chế phê duyệt chính sách `I18` và IT chốt phương án sao lưu/quay lui**. Bắt buộc thực hiện tuần tự: Kiểm kê nguồn → Lập ánh xạ & kiểm tra phân quyền → Chạy thử trên mẫu đại diện trong môi trường tách biệt & đối chiếu số dòng/lỗi/liên kết Workspace/trùng định danh → `ACT-12` duyệt kết quả chạy thử → Sao lưu điểm chốt (`checkpoint backup`) → Chuyển thật & đối soát 100% (lệch dòng/mất liên kết/lộ quyền kích hoạt rollback ngay).
- **Đồng bộ Workspace, Batch & Event Idempotent (`INT-02`, `INT-03`, `INT-05`, `UC-25`, `UC-26`):**
  - `INT-02` (`UC-25`): Scheduler kiểm tra hai đầu giữa Google Workspace và `workspace_documents`; khi tệp bị di chuyển, xóa hoặc mất quyền truy cập → cập nhật `permission_status`, đẩy vào `exception_queue` và báo `UC-31`.
  - `INT-03` & `INT-05` (`UC-26`): Kiểm tra từng dòng lô (`integration_batch_lines`: `total_records = success_records + failed_records`), kiểm tra `event_inbox` (`UK(source_system, event_id)` + `payload_hash`). Dữ liệu đang chờ xác minh trên hàng chờ ngoại lệ tuyệt đối không dùng làm trạng thái chắc chắn tính KPI hay phí.
- **Giám sát, Nhắc hạn `UC-31` & Vận hành, DR, Phát hành `UC-33` (cùng điều phối E2E `UC-34`):**
  - `UC-31` (`OPS-04`): Scheduler quét `due_at`/`expires_at`/`rights_expire_at` trên `tasks`, `exception_queue`, `data_requests`, `evidences`, `web_assets`; phát thông báo **chỉ dùng mã tham chiếu và liên kết nội bộ có kiểm tra quyền (tuyệt đối không chứa PII thô)**, leo thang khi quá hạn.
  - `UC-33` (`OPS-01..06`, `SEC-04`): Đo tải đại diện 3 địa bàn (Đông Hải Phòng, Tây Hải Phòng, Quảng Yên), kiểm thử khả năng thao tác onsite & web Việt–Anh, diễn tập khôi phục đạt RTO/RPO, tách môi trường dùng dữ liệu khử định danh và phát hành có phiên bản + quay lui. Kết quả toàn hệ thống được kiểm chứng E2E qua `UC-34` ([05-kich-ban-e2e-u16.md](../use-cases/05-kich-ban-e2e-u16.md)).

> **[ĐÃ CHỐT (11/12/2026) — A02-3, A02-4, A03-1, A03-2, A03-3]** *(Mức: Chặn)*  
> - **`A02-3` (Ma trận quyền, kiêm nhiệm & xuất dữ liệu):** Chốt ma trận quyền chi tiết theo vai trò (`ACT-01..17`), quy tắc kiêm nhiệm (`SEC-02`) và ngưỡng số dòng/PII bắt buộc trình `ACT-12` duyệt khi xuất (`UC-37`).  
> - **`A02-4` (Tải, hosting, RTO/RPO & cảnh báo `OPS-04`):** IT (`ACT-14`) đo đường cơ sở với dữ liệu giả lập 3 địa bàn để trình ngưỡng `OPS-01..05` và tuổi hàng chờ cảnh báo (`UC-31`) trước khi khóa ngưỡng nghiệm thu.  
> - **`A03-1`, `A03-2`, `A03-3` (Chính sách `I18`, SLA `data_requests` & `retention_policies`):** Pháp chế (`ACT-11`) chốt điều khoản `I18`, thời hạn `data_requests.due_at`, phạm vi chặn khi rút consent và `retention_days` / `disposal_method` cho từng nhóm dữ liệu trước khi chuyển hoặc dùng dữ liệu thật (`UC-32`).

### C. Functional Flow (Luồng thực thi chức năng chính)

#### `FN-SEC-01` — Kiểm soát truy cập 5 chiều tại máy chủ & Nhật ký kiểm toán bất biến (`UC-23`) *(Kế thừa từ PTTK)*
- **Input:** Mọi request UI, API, tìm kiếm, tải tệp, báo cáo, xuất dữ liệu gồm `{actor_id, actor_type, resource, action, classification_level_id, target_scope_id, payload_hash, request_id}`.
- **Validate:**
  - Kiểm tra đồng thời **5 chiều `SEC-01`**: (1) Đối tượng (`resource`), (2) Cấp tài liệu (`classification_levels`), (3) Phòng ban/Chức vụ (`departments`, `positions` trong `access_policies`), (4) Hành động (`permissions.action`), (5) Phạm vi được giao (`scope_grants`: hub/khách/hồ sơ/mục đích/thời hạn `effective_to`).
  - Kiểm tra MFA cho tài khoản đặc quyền và `allowed_scopes` cho `api_clients`.
- **Rules / Constraints:**
  - Thiếu bất kỳ chiều nào hoặc ngoại lệ hết hạn → trả `DENY` (HTTP 403). Nếu có ngoại lệ được `ACT-12` duyệt còn hiệu lực (`SEC-07`) → cho phép theo giới hạn ngoại lệ.
  - Mọi thao tác duyệt, khóa, sửa, xuất, đổi quyền và truy cập bị từ chối đều ghi `audit_logs` với `masked_diff` (che/băm PII), `rule_version_id` và tính chuỗi băm `record_hash = HASH(prev_hash || payload_hash || occurred_at)` ngăn sửa đổi trái phép.
- **Output:** Cho phép/từ chối thực thi tại máy chủ và ghi dòng bất biến vào `audit_logs`.

#### `FN-SEC-02` — Quản lý Vòng đời Phân quyền RBAC, Kiêm nhiệm, Ngoại lệ & Duyệt Xuất dữ liệu (`UC-23`, `UC-37`, `UC-38`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:**
  - Nhánh phân quyền & kiêm nhiệm (`UC-38`): `user_id`, `role_id`, `scope_grants` (`scope_type`, `scope_id`, `purpose`, `effective_from`, `effective_to`), cờ kiêm nhiệm, lý do cấp/đổi/thu hồi.
  - Nhánh xuất dữ liệu (`UC-37`): `export_type`, `scope_filter`, `purpose`, `format`, `requested_by`.
  - Nhánh ngoại lệ bảo mật (`UC-23`): `control_channel`, `exception_reason`, `expires_at`.
- **Validate:**
  - `UC-38`: Chặn tuyệt đối trường hợp `ACT-14` (IT Admin) tự cấp quyền nghiệp vụ hoặc kích hoạt quyền khi chưa có `approvals.approval_status = 'APPROVED'` từ `ACT-12` (`Maker-checker`).
  - `UC-37`: Kiểm tra người dùng có quyền `EXPORT` trong `scope_grants`; chặn ngay tại máy chủ nếu phạm vi lọc vượt hub/khách được giao.
- **Rules / Constraints:**
  - Khi thu hồi quyền (`assignment_status` / `grant_status = REVOKED`): kích hoạt vô hiệu hóa tức thì session người dùng, token `api_clients` và phiên truy cập tệp liên quan.
  - Xuất dữ liệu có PII hoặc vượt ngưỡng `A02-3` bắt buộc tạo `approvals` trình `ACT-12` duyệt trước khi sinh tệp xuất; kết quả xuất tự động che/lọc các trường ngoài phạm vi và ghi `audit_logs`.
- **Output:** Cập nhật `role_assignments`, `role_permissions`, `scope_grants`, `approvals`, sinh tệp xuất theo phạm vi và ghi `audit_logs`.

#### `FN-SEC-03` — Thực thi Chính sách PII I18, Rút Consent, Lưu giữ & Chuyển dữ liệu thật có Quay lui (`UC-24`, `UC-32`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:**
  - Nhánh PII `I18` (`UC-24`): `request_type` (`VIEW` / `RECTIFY` / `DELETE` / `WITHDRAW_CONSENT`), `person_id`, `intake_channel`, `recorded_by`, `evidence_id` xác minh danh tính, hoặc job quét `retention_policies`.
  - Nhánh Chuyển dữ liệu thật (`UC-32`): gói kiểm kê nguồn, bảng ánh xạ dữ liệu, kết quả chạy thử trên môi trường tách biệt, mã bản sao lưu điểm chốt (`checkpoint_backup_id`), `i18_approved_flag`.
- **Validate:**
  - `UC-24`: Bắt buộc xác minh danh tính người yêu cầu trước khi xử lý; không xác minh được → chuyển `REJECTED` và lưu lý do.
  - `UC-32`: Kiểm tra điều kiện chặn cứng `i18_approved_flag = true` (Pháp chế đã duyệt `I18`), có phương án backup/rollback đã chốt và `approvals` của `ACT-12` cho kết quả chạy thử mẫu.
- **Rules / Constraints:**
  - Khi xóa/rút consent (`UC-24`): xử lý trên đủ 6 vị trí lưu PII (`person_pii`, `application_submissions.submitted_payload`, `checkpoint_observations.observation_content`, `support_cases`/`case_events`, `workspace_documents` qua `INT-02`, và ghi nhận nhật ký cho `Backups`). Dữ liệu gắn trong `period_snapshots` trạng thái `LOCKED` hoặc bắt buộc lưu pháp lý được **ẩn danh hóa (anonymize)** thay vì xóa. Rút consent cập nhật `consents.withdrawn_at` và chặn chấm Job Fit mới (`UC-15`).
  - Khi chuyển dữ liệu thật (`UC-32`): chạy chuyển lô qua `integration_batches` + đối soát tổng số dòng, liên kết Workspace, trùng lặp định danh và quyền truy cập `SEC-01`. Phát hiện sai lệch/lộ quyền → kích hoạt quy trình quay lui (`rollback`) về `checkpoint_backup_id`.
- **Output:** Cập nhật `data_requests`, `consents`, `person_pii`, báo cáo đối soát chuyển dữ liệu và `audit_logs`.

#### `FN-INT-01` — Xử lý Sự kiện Idempotent `event_inbox` (`INT-05`) & Nhập lô (`INT-03`) (`UC-26`) *(Kế thừa từ PTTK)*
- **Input:**
  - Sự kiện `INT-05`: `{source_system, event_id, event_type, schema_version, effective_at, payload, payload_hash}`.
  - Lô dữ liệu `INT-03`: `{batch_id, integration_code, batch_type, schema_version, lines[]}`.
- **Validate:**
  - Kiểm tra schema phiên bản `schema_version` và quyền gọi của `api_clients`.
  - Kiểm tra `UK(source_system, event_id)` trên `event_inbox`.
- **Rules / Constraints:**
  - **Nhận sự kiện (`INT-05`):**
    - Cùng `(source_system, event_id)` + **cùng `payload_hash`** → trả lại kết quả đã xử lý (idempotent).
    - Cùng `(source_system, event_id)` + **khác `payload_hash`** → đánh dấu xung đột và đẩy vào `exception_queue`.
    - Lỗi tạm thời → thử lại giới hạn theo `retry_count`; quá ngưỡng đẩy `exception_queue`.
  - **Nhập lô (`INT-03`):** Kiểm tra từng dòng; dòng hợp lệ ghi vào bảng đích và `integration_batch_lines (SUCCESS)`; dòng sai định dạng/thiếu mã/xung đột ghi `FAILED` + `error_code` và đẩy sang `exception_queue` có `owner_id` và `due_at`. Bảo đảm `total_records = success_records + failed_records`.
- **Output:** Cập nhật `event_inbox`, `integration_batches`, `integration_batch_lines`, `exception_queue` và `audit_logs`.

#### `FN-INT-02` — Đồng bộ Chỉ mục Google Workspace (`INT-02`) & Xử lý lại Dòng lô (`UC-25`, `UC-26`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:** Tín hiệu Scheduler (`ACT-15`) hoặc lệnh đồng bộ thủ công `INT-02`; danh sách metadata từ Google Workspace (`external_document_id`, `doc_version`, `classification`, `permission_status`, `owner`, `document_uri`); hoặc lệnh chạy lại dòng lỗi từ `exception_queue`.
- **Validate:**
  - Xác thực kết nối dịch vụ Google Workspace (`api_clients` / service account).
  - Kiểm tra quyền hai đầu giữa thư mục Workspace và bảng `workspace_documents` / `evidences`.
- **Rules / Constraints:**
  - Khi phát hiện tệp trên Workspace bị di chuyển, xóa hoặc thu hồi quyền (`permission_status = REVOKED / LOST / MISSING`): cập nhật `workspace_documents.last_checked_at` & `permission_status`, tự động mở bản ghi trên `exception_queue` gán cho chủ sở hữu (`owner_id`) và phát cảnh báo sang `FN-OPS-01` (`UC-31`).
  - Khi Workspace gián đoạn tạm thời: ghi log trạng thái gián đoạn và lên lịch thử lại, **không ghi đè/làm hỏng dữ liệu nghiệp vụ hiện có**.
  - Cho phép người phụ trách sửa lỗi và kích hoạt xử lý lại từng phần tử lỗi của lô `INT-03` mà không nhân bản các dòng đã `SUCCESS`.
- **Output:** Cập nhật `workspace_documents`, `exception_queue`, `integration_batch_lines` và `audit_logs`.

#### `FN-INT-03` — Quản lý Hàng đợi Ngoại lệ, Nhật ký Kiểm toán & Sẵn sàng Vận hành/RTO-RPO (`UC-31`, `UC-33`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:** Bản ghi ngoại lệ (`exception_queue`), truy vấn giám sát nhật ký/sức khỏe dịch vụ (`OPS-01..06`), yêu cầu diễn tập khôi phục hoặc phát hành/quay lui phiên bản (`UC-33`).
- **Validate:**
  - Dữ liệu trên `exception_queue` ở trạng thái `OPEN` / `IN_PROGRESS` / `OVERDUE` tuyệt đối bị chặn dùng làm đầu vào tính `KPI` hoặc `charges`.
  - Môi trường kiểm thử tải và diễn tập (`UC-33`) chỉ được phép sử dụng dữ liệu giả lập hoặc đã khử định danh (`SEC-04`).
- **Rules / Constraints:**
  - Theo dõi tuổi hàng chờ `exception_queue` theo ngưỡng `OPS-04` (`A02-4`) và gán trách nhiệm xử lý rõ ràng theo phân hệ (`ACT-02`/`ACT-04`/`ACT-14`).
  - Quản lý chu trình phát hành (`OPS-05`): kiểm thử trên môi trường tách biệt → phê duyệt thay đổi (`approvals`) → phát hành theo phiên bản → kiểm chứng sau phát hành (hỗ trợ rollback ứng dụng + CSDL nếu lỗi trọng yếu).
  - Diễn tập khôi phục (`OPS-03`): ghi nhận thực đo RTO/RPO và đối chiếu số liệu + quyền `SEC-01` + liên kết `workspace_documents` với bản chuẩn.
- **Output:** Cập nhật trạng thái giải quyết `exception_queue`, bảng theo dõi sức khỏe hệ thống, biên bản đo tải/diễn tập `UC-33` và `audit_logs`.

#### `FN-OPS-01` — Thông báo, Nhắc hạn/Leo thang không PII & Điều phối Kiểm thử E2E (`UC-31`, `UC-34`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:** Tác nhân Scheduler (`ACT-15`) quét định kỳ các bảng `tasks`, `exception_queue`, `data_requests`, `evidences` (`valid_to`), `web_assets` (`rights_expire_at`); hoặc bộ kịch bản chuẩn `UC-34` (`U16a` & `U16b`).
- **Validate:**
  - Kiểm tra mọi thông báo/cảnh báo chuẩn bị gửi đi **tuyệt đối không chứa PII thô** (họ tên, SĐT, CCCD), chỉ mang mã tham chiếu (`task_id`, `exception_id`, `data_request_id`) và liên kết nội bộ chịu kiểm soát quyền `SEC-01`.
- **Rules / Constraints:**
  - **Nhắc hạn & Leo thang (`UC-31`):** Phát hiện bản ghi sắp đến hạn → gửi nhắc việc cho người phụ trách; nếu quá hạn (`now() > due_at` hoặc hết hạn bằng chứng/tài sản) → tự động chuyển trạng thái `OVERDUE`/`EXPIRED`, gửi cảnh báo leo thang lên cấp quản lý (`ACT-03`/`ACT-12`/`ACT-14`) và cập nhật bảng giám sát `OPS-04`. Nếu kênh gửi ngoài lỗi → ghi log lỗi và hiển thị cảnh báo trực tiếp trên Workbench nội bộ.
  - **Điều phối E2E (`UC-34`):** Kiểm chứng thông suốt chuỗi liên kết từ `CRM` (`UC-02`) → `Web/VMS` (`UC-04, 05, 10, 11, 12`) → `ATS/Hộ chiếu` (`UC-06..09, 13..15`) → `Việc làm` (`UC-16..18`) → `Thương mại & Khóa kỳ` (`UC-19..22, 29`) → `Bảo mật/Tích hợp` (`UC-23..26, 31..33, 37, 38`), đối chiếu đúng kết quả mẫu `K03A = 1/3`, `K03B = 2/3`, doanh thu `KH-01 = 7.000.000 đ` và phí nguồn `DT-A = 500.000 đ` ([05-kich-ban-e2e-u16.md](../use-cases/05-kich-ban-e2e-u16.md)).
- **Output:** Danh sách thông báo/cảnh báo nhắc việc không lộ PII, trạng thái cảnh báo `OPS-04`, hoặc báo cáo đối chiếu thông suốt `U16` sẵn sàng trình duyệt pilot.

### D. System Interaction Flow (Tương tác hệ thống)

#### Luồng 1 · Nhập lô (`INT-03`), Sự kiện (`INT-05`), Đồng bộ Workspace (`INT-02`) & Nhắc hạn (`UC-31`)
```mermaid
sequenceDiagram
    actor EXT as Hệ thống ngoài / GWS - ACT-16
    actor SCH as Scheduler - ACT-15
    actor OPS as Người phụ trách - ACT-02/04/14
    participant BE as Integration và Ops Service
    participant DB as PostgreSQL

    EXT->>BE: Gửi Batch INT-03 hoặc Event INT-05
    BE->>DB: Kiểm tra UK(source_system, event_id) và payload_hash
    alt Dòng lỗi / Xung đột hash
        BE->>DB: INSERT integration_batch_lines (FAILED) và exception_queue
    else Hợp lệ
        BE->>DB: Ghi nghiệp vụ và INSERT integration_batch_lines (SUCCESS)
    end

    SCH->>EXT: Đồng bộ chỉ mục Google Workspace INT-02 (UC-25)
    EXT-->>SCH: Trả trạng thái quyền tệp
    opt Tệp bị mất quyền / di chuyển
        SCH->>DB: UPDATE workspace_documents và INSERT exception_queue
    end

    SCH->>BE: Quét due_at / expires_at / exception_queue (UC-31)
    BE->>OPS: Gửi nhắc việc / leo thang không PII (chỉ kèm mã tham chiếu)
```

#### Luồng 2 · Vòng đời Phân quyền (`UC-38`), Xuất dữ liệu (`UC-37`) & Kiểm soát 5 chiều (`UC-23`)
```mermaid
sequenceDiagram
    actor REQ as Người yêu cầu / QL - ACT-01/10
    actor PM as Trưởng dự án - ACT-12
    actor IT as IT Admin - ACT-14
    participant RBAC as Policy Engine 5 chiều - FN-SEC-01
    participant DB as PostgreSQL

    REQ->>RBAC: Yêu cầu cấp/đổi/thu hồi quyền hoặc kiêm nhiệm (UC-38)
    RBAC->>DB: INSERT approvals (PENDING)
    PM->>RBAC: Phê duyệt quyền / kiêm nhiệm có thời hạn
    IT->>RBAC: Cấu hình role_assignments và scope_grants sau duyệt
    RBAC->>DB: Lưu quyền và audit_logs (hash chain); vô hiệu hóa ngay phiên cũ nếu thu hồi

    REQ->>RBAC: Yêu cầu xuất dữ liệu (UC-37)
    RBAC->>RBAC: Kiểm tra 5 chiều SEC-01 tại máy chủ
    opt Chứa PII hoặc vượt ngưỡng A02-3
        RBAC->>DB: INSERT approvals (PENDING)
        PM->>RBAC: Duyệt yêu cầu xuất dữ liệu
    end
    RBAC->>DB: Lọc bản ghi đúng phạm vi, che trường nhạy cảm và ghi audit_logs
    RBAC-->>REQ: Trả tệp xuất hợp lệ
```

#### Luồng 3 · Yêu cầu PII `I18` (`UC-24`) & Chuyển dữ liệu thật có Quay lui (`UC-32`)
```mermaid
sequenceDiagram
    actor WKR as NLĐ qua nhập hộ - ACT-08
    actor LEG as Pháp chế - ACT-11
    actor IT as IT Admin - ACT-14
    actor PM as Trưởng dự án - ACT-12
    participant BE as Privacy và Migration Service - FN-SEC-03
    participant DB as PostgreSQL và Workspace

    WKR->>BE: Gửi yêu cầu xem/sửa/xóa/rút consent (on_behalf_of)
    BE->>DB: INSERT data_requests (due_at)
    LEG->>BE: Xác minh danh tính và Xử lý trên 6 nơi lưu PII
    BE->>DB: Xóa PII hiện hành / Ẩn danh hóa bản chốt LOCKED / Cập nhật consents
    BE->>DB: Lưu evidence_id xử lý và đóng data_requests

    IT->>BE: Nạp bảng ánh xạ và Chạy thử chuyển dữ liệu mẫu (UC-32)
    BE->>DB: Kiểm tra I18 đã được Pháp chế duyệt chưa
    PM->>BE: Duyệt biên bản chạy thử đạt chuẩn
    IT->>BE: Tạo bản sao lưu chốt và Chạy chuyển dữ liệu thật
    alt Lệch số dòng hoặc lộ quyền
        BE->>IT: Kích hoạt Rollback về bản sao lưu chốt
    else Khớp 100% số lượng, liên kết và quyền
        BE->>DB: Ghi nhật ký hoàn tất chuyển dữ liệu thật
    end
```
