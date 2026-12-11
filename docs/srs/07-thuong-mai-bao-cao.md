# SRS 07 · Thương mại, Chi phí, Khóa kỳ & Báo cáo Quản trị (`TM-01..05`)

**Nguồn hợp nhất:** `NEVANTA_DAC_TA_HE_THONG_L3.md` (Mục 09) · `NEVANTA_USE_CASES_L3.md` (`UC-12`, `UC-19`, `UC-20`, `UC-21`, `UC-22`, `UC-29`, `UC-36`, Mục 3.3–3.4) · `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (Mục 2.1, 3.7)  
**Tài liệu liên quan:** [Use Case Nhóm Thương mại & Bảo mật](../use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md) · [SAD Luồng Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Nhóm F (Thương mại & Khóa kỳ)](../erd/06-erd-thuong-mai-khoa-ky.md) · [Ma trận Truy vết](../traceability/ma-tran-truy-vet.md) · [Danh mục Mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phạm vi & Nguyên tắc Độc lập Thương mại

- **Người dùng chính:** Kinh doanh (`ACT-01`), Tài chính (`ACT-10`), Đầu mối nghiệp vụ (`ACT-03` — đầu mối báo cáo quý `D05`), SPD (`ACT-17` — cung cấp dữ liệu nền & chỉ tiêu KPI), Trưởng dự án (`ACT-12` — duyệt quy tắc, ngoại lệ, khóa kỳ), Kiểm tra độc lập (`ACT-13` — chỉ đọc theo `D10`/`Q12`) và Scheduler (`ACT-15`).
- **Nguyên tắc phân tách cốt lõi (`D04`, `D05`, `TM-02`, `TM-05`):**
  1. Thương mại là **đầu mối duy nhất** tạo và quản lý bản ghi đề nghị phí (`charges`), bao gồm cả khoản phải thu khách hàng (`RECEIVABLE_CUSTOMER`) và khoản phải trả đối tác (`PAYABLE_PARTNER` nhận chuyển giao từ VMS qua `UC-12` «include» `UC-20`).
  2. **Việc `K03B` tự tìm việc ở doanh nghiệp khác tuyệt đối không tự động tạo phí tại khách hàng cũ (`TM-02`).**
  3. **Khóa riêng bản chốt KPI (`QUARTERLY_KPI`) và bản chốt Thương mại (`COMMERCIAL` / `CUSTOMER_BILLING`)** ở trạng thái `LOCKED` bất biến (`TM-05`).

---

## 2. Đặc tả Yêu cầu Chức năng (`TM-01..05`)

| Mã | Hành vi hệ thống cần có | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **TM-01** | Lưu hợp đồng (`contract_policies`), phụ lục (`contract_appendices`) và quy tắc phí (`fee_rules`) theo khách hàng, phiên bản, thời hạn hiệu lực (`[effective_from, effective_to)` không chồng lấn), sự kiện kích hoạt (`START`, `D30`, `D60`, `D90`), chỉ số hợp lệ (`START` hoặc `K03A` — cấm cấu hình `K03B` thu phí khách cũ), bằng chứng yêu cầu, quy tắc cộng dồn/thay thế (`stacking_mode`: `ADDITIVE`/`REPLACE`), thời gian bảo hành (`warranty_days`), công thức hoàn phí (`refund_rule`), tái tuyển (`rehire_rule`), chuyển việc (`transfer_rule`) và kỳ thanh toán (`payment_cycle`). Điều khoản chưa duyệt giữ ở trạng thái `Nháp`, không áp dụng tính phí. | `UC-19` | `U08` |
| **TM-02** | Tạo đề nghị phí (`charges`) từ sự kiện đủ điều kiện (`D1`, `K03A` đạt, chuyển giao VMS `UC-12`, nghỉ trong bảo hành, sửa `K03A` sau hóa đơn) và chứng từ (`charge_documents`), kiểm tra điều khoản hiệu lực (`fee_rules` / `partner_terms`), đối soát, duyệt (`Maker-checker`) và ghi trạng thái chứng từ, hóa đơn (`INVOICED` cho `RECEIVABLE_CUSTOMER`), lệnh chi (`PAYMENT_ORDERED` cho `PAYABLE_PARTNER`), phải thu/phải trả, thu/chi tiền (`SETTLED`). **Ngăn ghi hai lần cùng quyền hưởng** bằng khóa `entitlement_key` không chứa bên hưởng. Khi `stacking_mode = REPLACE` (ví dụ `D60` thay `D30`), bản ghi `D30` cũ liên kết `superseded_by_charge_id` trỏ tới khoản `D60` mới (`ERD-09` — hủy nếu chưa xuất hóa đơn, hoặc sinh `charge_adjustments` cấn trừ nếu đã xuất hóa đơn). Việc `K03B` tự nó không tạo phí tại khách cũ. | `UC-12`, `UC-20` | `U08`, `U16` |
| **TM-03** | Ghi chi phí (`costs`) theo khách, hub, nguồn, chiến dịch, hạng mục, kỳ, chứng từ (`evidence_id`) và phiên bản quy tắc phân bổ (`cost_allocation_rules`, `cost_allocations`). Tách rõ bên chịu chi phí (`borne_by`: `NEVANTA` gồm onsite/media/hỗ trợ `UC-30` vs `CUSTOMER` phúc lợi do khách chi). Xuất chi phí trên `1 start` (`denominator_type = START`) và trên `1 lao động giữ việc` (`RETENTION`) với mẫu số truy vết được đến từng lần việc/người. | `UC-21`, `UC-30` | `U08`, `U09` |
| **TM-04** | Báo cáo tác nghiệp theo phạm vi quyền và báo cáo chính thức theo quý (`D05`). Hiển thị phễu tuyển dụng, số nhận việc (`D1`), `K03A`/`K03B` (tách rõ 4 nhóm trạng thái), thiếu dữ liệu, chi phí và công nợ theo chiều được cấp (`hub`, `khách`, `nguồn`, `chiến dịch`, `nhóm D1`). Tách riêng chỉ tiêu kế hoạch (`kpi_targets` do `SPD` nhập và `ACT-12` duyệt tại `UC-36`) với số liệu thực đạt. | `UC-22`, `UC-36` | `U09`, `U16` |
| **TM-05** | Khóa riêng bản chốt `KPI` và bản chốt `Thương mại` (`period_snapshots`, `snapshot_lines`) bằng mã kỳ (`period_code`), ngày chốt (`as_of`), công thức/điều khoản (`rule_version_id`), mã kiểm tra toàn vẹn (`checksum`), dữ liệu nguồn và người duyệt (`approval_id`). Trạng thái `LOCKED` là bất biến; phát hành riêng 2 feed qua `event_outbox` (`INT-04`). Mọi sửa đổi do chứng từ/xác minh đến muộn sau khóa phải lập **bản chốt điều chỉnh mới** (`parent_snapshot_id`, `snapshot_adjustments`) có lý do và phê duyệt của `ACT-12`, bảo đảm **tái tạo nguyên vẹn cả bản gốc và bản điều chỉnh**. | `UC-22`, `UC-29` | `U09`, `U16` |

---

## 3. Quy tắc Khóa Chống Trùng & Chuẩn Hóa Kỹ Thuật (`entitlement_key`, `snapshot_type`)

1. **Cơ chế chống trùng quyền hưởng (`entitlement_key`):**
   - Biểu thức định danh duy nhất: `(direction, object_ref_id, fee_type, milestone)` — **không chứa bên hưởng (`partner_id`)** — kết hợp `Partial Unique Index` trên bảng `charges`: `WHERE charge_status <> 'CANCELLED'`.
   - Ý nghĩa: Một lần việc hợp lệ có thể tạo `1` khoản `RECEIVABLE_CUSTOMER` và `1` khoản `PAYABLE_PARTNER` (khác `direction`), nhưng nếu `2` đối tác tranh chấp cùng `1` người/lần việc thì khoản thứ hai bị chặn hoàn toàn ở tầng CSDL.

> **[ĐÃ CHỐT (09/12/2026) — A02-5]:** Xác nhận bổ sung 4 cột nguồn (`object_type`, `object_ref_id`, `fee_type`, `milestone`) trực tiếp vào bảng `charges` trong DDL PostgreSQL để sinh `entitlement_key` xác định (khắc phục điểm thiếu cột `ERD-04` trong `code-mermaid-diagram.md`).

> **[ĐÃ CHỐT (09/12/2026) — A04-5]:** Thống nhất giá trị enum `period_snapshots.snapshot_type`:
> - **Đề xuất chuẩn hóa:** Dùng `QUARTERLY_KPI` (cho báo cáo quý `D05`) và `COMMERCIAL` (hoặc tách thêm `CUSTOMER_BILLING` nếu kỳ hóa đơn từng khách tách biệt với kỳ khóa thương mại quý) trước khi đóng băng DDL & feed `INT-04`.

> **[ĐÃ CHỐT (09/12/2026) — A04-1, A04-4 & A05-6]:**
> - `A04-1`: Kinh doanh & Tài chính cung cấp phụ lục hợp đồng và đơn giá thực tế từng khách hàng (`I09`, `I24`: Start, Bonus D30/D60/D90, bảo hành, hoàn phí, `rehire_rule`, `transfer_rule`, kỳ thanh toán, chứng từ đủ phí) trước khi bật đối soát thương mại thật. Mọi ví dụ trong `U08`/`U09`/`U16` dùng dữ liệu giả lập.
> - `A04-4`: Chốt ngưỡng giá trị đề nghị phí chuẩn cho phép ủy quyền Tài chính / `ACT-03` duyệt thay `ACT-12`.
> - `A05-6`: SPD (`ACT-17`), Tài chính (`ACT-10`) và Trưởng dự án (`ACT-12`) cung cấp và phê duyệt dữ liệu nền (`baseline`), bộ chỉ tiêu `kpi_targets` (`UC-36`) và lịch cắt `as_of` / lịch khóa kỳ chính thức (`D05`).

---

## 4. Quy trình Đối soát, Kiểm tra Độc lập (`UC-29`) & Màn hình

- **Quy trình đối soát:** Đề nghị (`DRAFT`) → Rà chứng từ (`DOCUMENT_REVIEW`) → Đối soát sai lệch / Tạm dừng tranh chấp (`ON_HOLD`) → Duyệt (`APPROVED`) → Hóa đơn / Lệnh chi (`INVOICED` / `PAYMENT_ORDERED`) → Thu/Chi (`SETTLED`) → Khóa kỳ (`LOCKED`) → Điều chỉnh sau khóa có phê duyệt (`parent_snapshot_id`).
- **Kiểm tra độc lập (`UC-29`, `D10`, `Q12`):** Tài khoản `ACT-13` (chỉ đọc `Read-only`) truy vết ngược từ dòng tổng hợp trên `snapshot_lines` → sự kiện gốc (`placements` / `checkpoint_conclusions` / `charges`) → `rule_versions` → `approvals` / `approval_steps` → chứng từ trên `workspace_documents`, đồng thời kiểm tra toàn vẹn `checksum`.
- **Màn hình đề xuất:** Danh mục hợp đồng/phụ lục & `fee_rules`, hàng chờ đề nghị phí (`charges`), màn hình ngoại lệ & đối soát chứng từ, bảng ghi nhận & phân bổ chi phí (`costs`/`cost_allocations`), dashboard tác nghiệp theo vai trò và sổ bản chốt kỳ (`period_snapshots`) kèm màn hình truy vết độc lập.

*Nguồn đối chiếu gốc: S1 mục 8–9, 11 và 18; S2 `I09/I24`, `D03–D05`, `D10`; S3 `Q12`, `W04–W06`.*
