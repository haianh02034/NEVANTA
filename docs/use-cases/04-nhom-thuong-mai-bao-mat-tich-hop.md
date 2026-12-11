# Đặc tả Use Case: Nhóm 7 (Thương mại & Kiểm tra) & Nhóm 8 (Bảo mật, Tích hợp & Vận hành)

**Phạm vi:** `UC-19`, `UC-20`, `UC-21`, `UC-22`, `UC-29`, `UC-38`, `UC-23`, `UC-37`, `UC-24`, `UC-25`, `UC-26`, `UC-31`, `UC-32`, `UC-33`  
**Tài liệu liên quan:** [Tổng quan Actors & RACI](./00-tong-quan-actors-raci-lifecycle.md) · [SRS Thương mại](../srs/07-thuong-mai-bao-cao.md) · [SRS Phi chức năng](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Thương mại](../erd/06-erd-thuong-mai-khoa-ky.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md)

---

## Nhóm 7 · Thương mại, Chi phí, Khóa kỳ & Kiểm tra độc lập

### UC-19: Cấu hình hợp đồng, phụ lục & quy tắc phí
- **Mã liên kết:** `TM-01` · **UAT:** `U08` · **Đầu vào mở:** `A04-1` (điều khoản khách, đơn giá `I09`/`I24`)
- **Tác nhân:** Chính: Kinh doanh (`ACT-01`) · Thẩm định: Tài chính (`ACT-10`) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Đã có hồ sơ khách hàng (`customers`, `UC-01`).

> **[ĐÃ CHỐT (11/12/2026) — A04-1 (Điều khoản, đơn giá khách hàng `I09`/`I24` & chứng từ đủ phí)]:**
> Trước khi bật đối soát thương mại thật, Kinh doanh và Tài chính phải cung cấp phụ lục hợp đồng thực tế từng khách: đơn giá Start/Bonus D30/D60/D90, `stacking_mode` (`ADDITIVE`/`REPLACE`), `warranty_days`, `refund_rule`, `rehire_rule`, `transfer_rule`, `payment_cycle` và danh mục chứng từ hợp lệ.

- **Luồng chính:**
  1. Kinh doanh tạo hợp đồng (`contract_policies`) và phụ lục (`contract_appendices`) theo từng khách hàng, tuyến dịch vụ (`service_line`) và kỳ thanh toán (`payment_cycle`).
  2. Thiết lập quy tắc phí chi tiết (`fee_rules`): loại phí (`fee_type`), mốc kích hoạt (`trigger_milestone`: `START`, `D30`, `D60`, `D90`), chỉ số được phép (`eligible_metric`: chỉ `START` hoặc `K03A`), đơn giá (`fee_value`), cơ sở tính (`calculation_basis`), quy tắc cộng dồn/thay thế (`stacking_mode`), bảo hành (`warranty_days`), hoàn phí (`refund_rule`), tái tuyển (`rehire_rule`), chuyển việc (`transfer_rule`) và khoảng hiệu lực `[effective_from, effective_to)` không chồng lấn.
  3. Trình Tài chính thẩm định và Trưởng dự án phê duyệt (`approvals`).
- **Luồng ngoại lệ:** Quy tắc có khoảng hiệu lực chồng lấn với quy tắc đang chạy (bị chặn bởi Exclusion Constraint) hoặc chưa được duyệt → giữ ở trạng thái `DRAFT`, không cho phép áp dụng tính phí.
- **Quy tắc nghiệp vụ:** **Tuyệt đối không cấu hình `K03B` làm căn cứ tự động tạo phí tại khách hàng cũ (`TM-02`).**
- **Kết quả mong đợi:** Hai khách hàng có thể áp dụng 2 bộ quy tắc bonus khác nhau; quy tắc nháp không sinh phí.
- **Hậu điều kiện:** Quy tắc phí đã duyệt sẵn sàng cho `UC-20`.
- **Liên kết thiết kế & dữ liệu:** [SRS Thương mại](../srs/07-thuong-mai-bao-cao.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Thương mại](../erd/06-erd-thuong-mai-khoa-ky.md) · [Danh mục chờ chốt (`A04-1`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-20: Tạo đề nghị phí chống trùng quyền hưởng, đối soát chứng từ & hoàn/điều chỉnh phí
- **Mã liên kết:** `TM-02` · **UAT:** `U08` · **Đầu vào mở:** `A02-5` (cấu trúc cột `entitlement_key` trong `charges`), `A04-1` (chứng từ đủ phí), `A04-4` (ngưỡng giá trị phí ủy quyền)
- **Tác nhân:** Chính: Kinh doanh (`ACT-01`), Tài chính (`ACT-10`), Scheduler (`ACT-15` — kích hoạt tự động) · Duyệt ngoại lệ: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Có sự kiện đủ điều kiện (`D1`, `K03A` đạt, nghỉ trong bảo hành, sửa `K03A` sau hóa đơn), hoặc yêu cầu chuyển giao từ VMS (`UC-12`), và quy tắc nguồn (`fee_rules` cho khoản phải thu khách; `partner_terms` cho khoản phải trả đối tác).

> **[ĐÃ CHỐT (09/12/2026) — A02-5 (`ERD-04`, Cấu trúc cột `entitlement_key` trong bảng `charges`)]:**
> Mọi tài liệu định nghĩa `entitlement_key = (direction, object_ref / object_ref_id, fee_type, milestone)` nhưng bảng `charges` trong `code-mermaid-diagram.md` hiện mới có `placement_id`, `fee_rule_id`, `partner_term_id` (chưa có cột tường minh `object_type`, `object_ref_id`, `fee_type`, `milestone`). Cần IT (`ACT-14`) và Tài chính (`ACT-10`) chốt cấu trúc cột nguồn để sinh deterministic `entitlement_key` và tạo Partial Unique Index chuẩn PostgreSQL trước khi đóng băng DDL.

- **Luồng chính:**
  1. Thương mại là **đầu mối duy nhất** tạo đề nghị phí (`charges`): dùng `fee_rules` cho khoản phải thu khách (`direction = RECEIVABLE_CUSTOMER`) và `partner_terms` cho khoản phải trả đối tác (`direction = PAYABLE_PARTNER`, qua `UC-12` «include»).
  2. Hệ thống tạo khóa quyền hưởng duy nhất `entitlement_key` cấu thành từ 4 yếu tố: **`(direction, đối tượng [người/lần việc], loại phí, mốc Dx)`** — **không chứa bên hưởng** — bảo vệ bởi Partial Unique Index `WHERE charge_status <> 'CANCELLED'`, để đảm bảo dù 2 đối tác cùng tranh chấp 1 người cũng chỉ tồn tại tối đa 1 khoản phí nguồn chưa hủy.
  3. **Xử lý quy tắc thay thế (`stacking_mode = REPLACE`, ví dụ `D60` thay thế `D30` — đã chuẩn hóa chiều FK theo `ERD-09`):** Khi sự kiện mốc `D60` phát sinh thay thế `D30`, hệ thống tạo khoản phí `D60` mới và **cập nhật khoản `D30` cũ ghi `superseded_by_charge_id` trỏ tới khoản `D60` mới (`D30.superseded_by_charge_id = D60.charge_id`)**; nếu `D30` chưa xuất hóa đơn thì hủy `D30` (`CANCELLED`), nếu `D30` đã xuất hóa đơn (`INVOICED`) thì tự động sinh dòng điều chỉnh/cấn trừ (`charge_adjustments`) tương ứng.
  4. Tài chính rà soát chứng từ (`charge_documents`), đối soát sai lệch, ghi nhận trạng thái hóa đơn (`INVOICED` chỉ cho `RECEIVABLE_CUSTOMER`) hoặc lệnh chi (`PAYMENT_ORDERED` cho `PAYABLE_PARTNER`, `ERD-06`), thu/chi tiền (`SETTLED`) và trình phê duyệt (`approvals`).
  5. **Hoàn phí / Điều chỉnh tự động:** Khi nhận tín hiệu người lao động nghỉ trong thời gian bảo hành (`UC-16`) hoặc kết luận `K03A` bị sửa sau khi đã xuất hóa đơn (`UC-17`), hệ thống tự động lập đề nghị hoàn phí/điều chỉnh (`charge_adjustments`) trình Tài chính và Trưởng dự án duyệt.
- **Luồng ngoại lệ:**
  - Một lần việc D1 hợp lệ sinh cả 1 khoản phải thu khách (`RECEIVABLE_CUSTOMER`) và 1 khoản phải trả đối tác (`PAYABLE_PARTNER`) → vì `direction` khác nhau nên hợp lệ; nhưng nếu 2 đối tác khác nhau cùng đòi phí nguồn cho 1 người/lần việc → `entitlement_key` chặn ngay khoản thứ hai.
  - Sự kiện `K03B` tự tìm việc ở doanh nghiệp khác → hệ thống chặn tạo phí tại khách cũ.
- **Quy tắc nghiệp vụ:** Mọi đề nghị phí đều phải liên kết tới sự kiện gốc, quy tắc nguồn hiệu lực (`fee_rules` hoặc `partner_terms`) và bộ chứng từ (`charge_documents`).
- **Kết quả mong đợi:** Không phát sinh phí trùng cho cùng quyền hưởng; `D60` thay `D30` ghi đúng `D30.superseded_by_charge_id = D60.charge_id` và cấn trừ chính xác; `K03B` tự tìm không sinh bonus tại khách cũ.
- **Hậu điều kiện:** Dữ liệu phí sẵn sàng tổng hợp vào bản chốt thương mại (`UC-22`).
- **Liên kết thiết kế & dữ liệu:** [SRS Thương mại](../srs/07-thuong-mai-bao-cao.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Thương mại](../erd/06-erd-thuong-mai-khoa-ky.md) · [Danh mục chờ chốt (`A02-5`, `A04-1`, `A04-4`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-21: Ghi nhận chi phí & phân bổ chi phí theo start / giữ việc
- **Mã liên kết:** `TM-03` · **UAT:** `U08`, `U09` · **Đầu vào mở:** `A04-1`, `A08-1`
- **Tác nhân:** Chính: Kinh doanh (`ACT-01`), Tài chính (`ACT-10`), Scheduler (`ACT-15` — chạy phân bổ định kỳ)
- **Tiền điều kiện:** Đã có khách hàng, hub, chiến dịch (`campaigns`) và quy tắc phân bổ chi phí (`cost_allocation_rules`) đã duyệt.
- **Luồng chính:**
  1. Ghi nhận chi phí (`costs`) theo khách, hub, nguồn, chiến dịch, hạng mục (`cost_type`), kỳ (`period_code`) và chứng từ (`evidence_id`); phân biệt rõ bên chịu chi phí (`borne_by`: `NEVANTA` hay `CUSTOMER`).
  2. Chạy phân bổ chi phí (`cost_allocations`) theo phiên bản quy tắc phân bổ hiệu lực (`cost_rule_id`), tách riêng kết quả phân bổ theo mẫu số (`denominator_type`) `START` (`Số start`) và `RETENTION` (`Số giữ việc`) có thể truy vết được tới từng `placement_id`.
- **Luồng ngoại lệ:** Thiếu chứng từ (`evidence_id`) hoặc chưa chọn bên chịu chi phí (`borne_by`) → không cho phép đưa vào kỳ đối soát chính thức.
- **Quy tắc nghiệp vụ:** Tách biệt chi phí onsite/media của NEVANTA với phúc lợi do khách hàng chi trả.
- **Kết quả mong đợi:** Xuất được chi phí trên 1 start và chi phí trên 1 lao động giữ việc với mẫu số truy ngược được đến từng lần việc/người.
- **Hậu điều kiện:** Số liệu chi phí sẵn sàng đưa vào báo cáo quản trị và khóa kỳ (`UC-22`).
- **Liên kết thiết kế & dữ liệu:** [SRS Thương mại](../srs/07-thuong-mai-bao-cao.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Thương mại](../erd/06-erd-thuong-mai-khoa-ky.md)

### UC-22: Xem báo cáo tác nghiệp, khóa riêng kỳ KPI/Thương mại & điều chỉnh sau khóa
- **Mã liên kết:** `TM-04`, `TM-05`, `INT-04`, `DL-02` · **UAT:** `U09`, `U16` · **Đầu vào mở:** `A04-5` (chuẩn hóa `snapshot_type`), `A05-6` (lịch khóa kỳ & baseline/chỉ tiêu SPD)
- **Tác nhân:** Chính: Tài chính (`ACT-10`), Đầu mối nghiệp vụ / Anh Hữu (`ACT-03` — đầu mối báo cáo quý `D05`), Kinh doanh (`ACT-01`) · Cung cấp chỉ tiêu: SPD (`ACT-17`) · Duyệt khóa: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Đã có chỉ tiêu KPI được duyệt (`UC-36`), kết luận mốc Dx (`UC-17`) và dữ liệu phí/chi phí trong kỳ (`UC-20`, `UC-21`).

> **[ĐÃ CHỐT (09/12/2026) — A04-5 (`ERD-08`, Chuẩn hóa loại bản chốt `period_snapshots.snapshot_type`)]:**
> Luồng KPI dùng giá trị `QUARTERLY_KPI` (báo cáo quý `D05`). Đối với luồng Thương mại, tài liệu gốc dùng lẫn giữa `COMMERCIAL` và `CUSTOMER_BILLING`; cần Tài chính (`ACT-10`), `ACT-03` và IT (`ACT-14`) chốt chuẩn hóa dùng chung `COMMERCIAL` hay tách `COMMERCIAL` (quý) + `CUSTOMER_BILLING` (chu kỳ hóa đơn từng khách) trước khi đóng băng DDL.

- **Luồng chính:**
  1. Các vai trò xem báo cáo tác nghiệp theo phạm vi quyền (`SEC-01`: phễu tuyển, số nhận việc, `K03A`/`K03B`, thiếu dữ liệu, chi phí, công nợ).
  2. **Khóa luồng KPI (độc lập):** Đầu mối nghiệp vụ (`ACT-03`) và SPD (`ACT-17`) tổng hợp bản chốt KPI (`period_snapshots` với `snapshot_type = QUARTERLY_KPI` theo `D05`), công thức, các chiều (hub, khách, nguồn, chiến dịch, nhóm D1 trên `snapshot_lines`), tử số/mẫu số và breakdown (`not_mature_count`, `achieved_count`, `not_achieved_count`, `unverified_count`), trình Trưởng dự án duyệt khóa bản chốt KPI.
  3. **Khóa luồng Thương mại (độc lập):** Tài chính (`ACT-10`) và Kinh doanh (`ACT-01`) tổng hợp bản chốt Thương mại (`snapshot_type = COMMERCIAL` / `CUSTOMER_BILLING` theo `A04-5`) gồm phí, chi phí, công nợ, chứng từ, trình Trưởng dự án duyệt khóa bản chốt Thương mại.
  4. Hệ thống đóng băng từng bản chốt ở trạng thái `LOCKED` (bất biến) với `period_code`, ngày cắt `as_of`, phiên bản quy tắc (`rule_version_id`) và mã kiểm tra toàn vẹn (`checksum`), phát hành riêng hai feed qua `event_outbox` sang hệ thống báo cáo/Tài chính (`INT-04`).
  5. **Điều chỉnh sau khóa:** Khi nhận chứng từ hoặc xác minh đến muộn sau ngày khóa, lập **bản chốt điều chỉnh mới** tham chiếu về bản chốt gốc (`parent_snapshot_id` + `snapshot_adjustments`), ghi rõ lý do và trình Trưởng dự án phê duyệt (không sửa trực tiếp trạng thái bản gốc).
- **Luồng ngoại lệ:** Cố gắng sửa trực tiếp số liệu hoặc trạng thái trên bản đã `LOCKED` → hệ thống chặn hoàn toàn.
- **Quy tắc nghiệp vụ:** Bản chốt KPI và bản chốt Thương mại khóa độc lập với nhau (`D04`, `TM-05`); mọi bản chốt phải tái tạo lại được số liệu gốc mà không phụ thuộc dữ liệu đang biến động.
- **Kết quả mong đợi:** Khóa riêng KPI và Thương mại thành công; khi có chứng từ đến muộn, tạo bản điều chỉnh mà vẫn tái tạo nguyên vẹn được bản gốc và truy được chênh lệch.
- **Hậu điều kiện:** Dữ liệu kỳ chính thức được chốt và sẵn sàng cho Kiểm tra độc lập (`UC-29`).
- **Liên kết thiết kế & dữ liệu:** [SRS Thương mại](../srs/07-thuong-mai-bao-cao.md) · [SRS Phi chức năng (`INT-04`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Thương mại](../erd/06-erd-thuong-mai-khoa-ky.md) · [Danh mục chờ chốt (`A04-5`, `A05-6`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-29: Kiểm tra độc lập & truy vết ngược từ bản chốt kỳ
- **Mã liên kết:** `D10`, `Q12` · **UAT:** `U11`, `U16` · **Đầu vào mở:** `A02-3` (mô hình quyền đọc độc lập)
- **Tác nhân:** Chính: Kiểm tra độc lập (`ACT-13` — tài khoản `read-only` theo `D10`)
- **Tiền điều kiện:** Tài khoản kiểm tra độc lập được cấp quyền đọc (`scope_grants`) theo phạm vi (Chủ tịch Tập đoàn / kiểm toán nội bộ).
- **Luồng chính:**
  1. Kiểm tra độc lập chọn một bản chốt kỳ (`period_snapshots` — KPI hoặc Thương mại) hoặc một dòng số liệu cụ thể (`snapshot_lines`).
  2. Truy vết ngược từ dòng tổng hợp → sự kiện gốc (lần việc D1 `placements` / kết luận `K03A`/`K03B` `checkpoint_conclusions` / đề nghị phí `charges`) → phiên bản quy tắc/điều khoản áp dụng (`rule_versions`) → quyết định phê duyệt (`approvals` + `approval_steps`: người lập, người duyệt, thời điểm) → bằng chứng trên Google Workspace (`workspace_documents` / `evidences`).
  3. Kiểm tra nhật ký thay đổi (`audit_logs`) và đối chiếu tính toàn vẹn (`checksum`) của bản chốt.
- **Luồng ngoại lệ:** Tài khoản kiểm tra độc lập thực hiện thao tác sửa, duyệt, khóa, xuất dữ liệu ngoài phạm vi → hệ thống từ chối (`DENY`) và ghi nhật ký (`audit_logs`).
- **Quy tắc nghiệp vụ:** Tài khoản kiểm tra độc lập chỉ có quyền đọc (`Read-only`), tuyệt đối không can thiệp dữ liệu nghiệp vụ.
- **Kết quả mong đợi:** Truy vết thông suốt một chuỗi mã liên kết từ bản chốt kỳ về đến JD nguồn, lượt ứng tuyển và chứng cứ gốc.
- **Hậu điều kiện:** Đáp ứng yêu cầu kiểm soát độc lập của Tập đoàn (`D10`, `Q12`).
- **Liên kết thiết kế & dữ liệu:** [SRS Thương mại](../srs/07-thuong-mai-bao-cao.md) · [SRS Phi chức năng (`SEC-01`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Thương mại](../erd/06-erd-thuong-mai-khoa-ky.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md)

---

## Nhóm 8 · Bảo mật, Phân quyền, Dữ liệu cá nhân, Tích hợp & Vận hành

### UC-38: Quản lý vòng đời phân quyền & kiêm nhiệm vai trò
- **Mã liên kết:** `SEC-01`, `SEC-02` · **UAT:** `U11` · **Đầu vào mở:** `A02-3` (ma trận quyền chi tiết & quy tắc kiêm nhiệm)
- **Tác nhân:** Chính: Trưởng dự án (`ACT-12` — duyệt), IT Admin (`ACT-14` — thực thi)
- **Tiền điều kiện:** Đã thiết lập danh mục phòng ban (`departments`), chức vụ (`positions`), cấp tài liệu (`classification_levels`, `UC-27`).
- **Luồng chính:**
  1. Tiếp nhận yêu cầu cấp mới, thay đổi hoặc thu hồi quyền theo vòng đời tài khoản, tách biệt rõ 7 loại hành động (`permissions`): `xem`, `nhập`, `sửa`, `xác nhận`, `duyệt`, `khóa`, `xuất` trên cấu trúc `roles` ↔ `role_permissions` ↔ `permissions`.
  2. Trường hợp nhân sự kiêm nhiệm nhiều vai trò (`SEC-02`): lập hồ sơ giải trình và trình Trưởng dự án phê duyệt quyết định kiêm nhiệm có thời hạn (`effective_from`, `effective_to`, lưu `approvals` đa hình theo `ERD-13`).
  3. Sau phê duyệt, IT Admin cấu hình gán vai trò (`role_assignments`) và phạm vi (`scope_grants`: hub, khách, hồ sơ, mục đích, thời hạn) cho tài khoản (`users`).
  4. Định kỳ rà soát quyền đang cấp; khi thu hồi quyền (`assignment_status` / `grant_status`), vô hiệu hóa ngay phiên đăng nhập và liên kết tệp đang mở.
- **Luồng ngoại lệ:** IT Admin tự cấp quyền nghiệp vụ hoặc cấp quyền chưa có phê duyệt → hệ thống chặn thực thi.
- **Quy tắc nghiệp vụ:** Tách biệt hoàn toàn quản trị kỹ thuật (IT Admin) với duyệt quyền nghiệp vụ (`SEC-01`).
- **Kết quả mong đợi:** Thu hồi quyền là có hiệu lực tức thì trên UI, API và liên kết tệp; mọi kiêm nhiệm đều có quyết định duyệt.
- **Hậu điều kiện:** Ma trận quyền luôn khớp với nhân sự thực tế.
- **Liên kết thiết kế & dữ liệu:** [SRS Phi chức năng (`SEC-01`, `SEC-02`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md) · [Danh mục chờ chốt (`A02-3`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-23: Kiểm soát truy cập tại máy chủ, nhật ký & quản lý ngoại lệ bảo mật
- **Mã liên kết:** `SEC-01`, `SEC-03`, `SEC-04`, `SEC-05`, `SEC-07` · **UAT:** `U11`, `U12` · **Đầu vào mở:** `A02-3` (sổ kiểm soát)
- **Tác nhân:** Chính: IT Admin (`ACT-14`) · Duyệt ngoại lệ: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Đã cấu hình vòng đời quyền (`UC-38`) và tài khoản dịch vụ/MFA (`SEC-03`).
- **Luồng chính:**
  1. Tại mọi yêu cầu (UI, API, tìm kiếm, tệp, báo cáo, xuất dữ liệu), máy chủ kiểm tra đồng thời 5 chiều (`access_policies` + `scope_grants`): đối tượng, cấp tài liệu (`classification_levels`), phòng ban/chức vụ, hành động và phạm vi. Thiếu quyền là từ chối (`DENY`).
  2. Ghi nhật ký (`audit_logs`) mọi thao tác duyệt, khóa, sửa, xuất, đổi quyền và truy cập bị từ chối (dùng `masked_diff` và `payload_hash`, không lưu PII thô, bảo vệ bằng chuỗi băm `prev_hash`/`record_hash` chống sửa).
  3. Lập sổ kiểm soát theo từng kênh (`SEC-07`); mọi ngoại lệ kiểm soát phải ghi lý do, người duyệt (`ACT-12`), thời hạn và rà soát khi hết hạn.
- **Luồng ngoại lệ:** Tài khoản ngoài phạm vi gọi API hoặc tìm kiếm dữ liệu khách khác → bị chặn tại máy chủ (`DENY`) và ghi nhật ký.
- **Quy tắc nghiệp vụ:** Tài khoản đặc quyền bắt buộc MFA (`users.mfa_enabled = true`); tài khoản dịch vụ/API (`api_clients`, `account_type = SERVICE`) tách biệt với tài khoản con người (`HUMAN`).
- **Kết quả mong đợi:** Thử vai trò sai phạm vi trên UI/API/tệp đều bị chặn; nhật ký không lộ PII.
- **Hậu điều kiện:** Hệ thống tuân thủ mô hình phân quyền 5 chiều và kiểm soát DLP.
- **Liên kết thiết kế & dữ liệu:** [SRS Phi chức năng (`SEC-01..07`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md)

### UC-37: Xuất dữ liệu theo phạm vi được duyệt
- **Mã liên kết:** `SEC-01`, `SEC-02`, `SEC-05` · **UAT:** `U11` · **Đầu vào mở:** `A02-3` (ngưỡng & quy định xuất dữ liệu nhạy cảm)
- **Tác nhân:** Chính: Kinh doanh (`ACT-01`), Tài chính (`ACT-10`) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Người dùng có quyền `Xuất` trong phạm vi được giao.
- **Luồng chính:**
  1. Người dùng tạo yêu cầu xuất dữ liệu (danh sách ứng viên, đối soát, báo cáo chi tiết) nêu rõ phạm vi, mục đích và định dạng.
  2. Đối với dữ liệu nhạy cảm/có PII hoặc vượt ngưỡng quy định (`A02-3`): trình Trưởng dự án phê duyệt (`approvals`).
  3. Hệ thống xuất dữ liệu giới hạn đúng các trường và bản ghi thuộc phạm vi quyền (`scope_grants`) của người yêu cầu (áp dụng che/ẩn trường nhạy cảm nếu cần) và ghi `audit_logs` đầy đủ.
- **Luồng ngoại lệ:** Yêu cầu xuất dữ liệu ngoài phạm vi hub/khách được giao → bị từ chối tại máy chủ (`DENY`) và ghi nhật ký.
- **Quy tắc nghiệp vụ:** Mọi lượt xuất dữ liệu đều phải truy vết được ai xuất, lúc nào, phạm vi nào và vì mục đích gì.
- **Kết quả mong đợi:** Tài khoản chỉ xuất được dữ liệu thuộc phạm vi mình phụ trách và có dòng nhật ký xuất tương ứng.
- **Hậu điều kiện:** Kiểm soát chặt rò rỉ dữ liệu qua kênh xuất tệp.
- **Liên kết thiết kế & dữ liệu:** [SRS Phi chức năng (`SEC-01`, `SEC-05`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md)

### UC-24: Xử lý yêu cầu dữ liệu cá nhân & chính sách lưu giữ (I18)
- **Mã liên kết:** `SEC-06`, `DL-02` · **UAT:** `U12` · **Đầu vào mở:** `A03-1` (chính sách `I18`), `A03-2` (SLA `data_requests.due_at` & rút consent), `A03-3` (thời hạn `retention_policies`)
- **Tác nhân:** Chính: Pháp chế (`ACT-11`), IT Admin (`ACT-14`) · Người yêu cầu (không đăng nhập): Người lao động (`ACT-08`) — *gửi qua kênh liên hệ, nhân viên nhập hộ ghi rõ `recorded_by`, `on_behalf_of`, `intake_channel` và `evidence_id`*
- **Tiền điều kiện:** Pháp chế đã phê duyệt chính sách phân loại, nơi lưu, thời hạn lưu giữ, quy trình xử lý yêu cầu (`I18`) và [Bảng kiểm kê nơi chứa PII](./06-phu-luc-pii-sla.md).

> **[ĐÃ CHỐT (11/12/2026) — A03-1, A03-2, A03-3 (Chính sách `I18`, SLA `data_requests.due_at` & `retention_policies`)]:**
> Các quy tắc pháp lý bắt buộc trước khi dùng dữ liệu thật (`UC-32`): bộ điều khoản `I18` & `notice_version` (`A03-1`), thời hạn phản hồi `data_requests.due_at` & phạm vi chặn khi rút consent (`A03-2`), và số ngày lưu giữ + phương thức hủy/ẩn danh theo nhóm dữ liệu (`A03-3`).

- **Luồng chính:**
  1. Tiếp nhận yêu cầu xem/sửa/xóa dữ liệu cá nhân hoặc rút lại sự đồng ý (`data_requests`), gắn hạn xử lý (`due_at`) theo thời hạn quy định hiện hành do Pháp chế xác nhận.
  2. **Xác minh danh tính người yêu cầu** trước khi xử lý; ghi nhận người phụ trách (`handled_by`).
  3. Thực hiện xử lý trên toàn bộ nơi lưu PII (bảng `person_pii`, payload tiếp nhận `application_submissions.submitted_payload`, ghi chú quan sát/vụ việc, tệp Workspace; ghi chú xử lý bản sao lưu theo chính sách `I18`):
     - Với yêu cầu xem/sửa: cung cấp bản sao hoặc cập nhật dữ liệu đã xác minh.
     - Với yêu cầu xóa/rút consent: **xóa/hủy dữ liệu cá nhân ở hồ sơ hiện hành**, nhưng đối với dữ liệu đã nằm trong **bản chốt kỳ bất biến (`LOCKED`) hoặc dữ liệu bắt buộc lưu theo quy định pháp luật**, thực hiện **ẩn danh hóa (`anonymize`)** thay vì xóa.
     - *Rút consent:* Ghi `consents.withdrawn_at`, tạm dừng/chặn sử dụng dữ liệu cho mục đích mới (như chấm Job Fit tự động) theo quy định do Pháp chế xác nhận tại `A03-2`.
  4. Lưu bằng chứng xử lý (`evidence_id`), phiên bản chính sách áp dụng và đóng yêu cầu.
  5. Scheduler (`ACT-15`) định kỳ áp dụng chính sách lưu giữ (`retention_policies`) cho dữ liệu hết hạn.
- **Luồng ngoại lệ:** Không xác minh được danh tính người yêu cầu → từ chối cung cấp/xóa dữ liệu và lưu lý do.
- **Quy tắc nghiệp vụ:** Căn cứ pháp lý, thời hạn xử lý và phạm vi chặn khi rút consent do Pháp chế xác nhận theo quy định hiện hành (`A03`).
- **Kết quả mong đợi:** Yêu cầu xóa được xử lý đúng hạn có bằng chứng trên toàn bộ nơi lưu PII; bản chốt kỳ cũ vẫn khớp số liệu nhờ ẩn danh hóa.
- **Hậu điều kiện:** Tuân thủ quy định bảo vệ dữ liệu cá nhân (`I18`).
- **Liên kết thiết kế & dữ liệu:** [SRS Phi chức năng (`SEC-06`, `DL-02`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md) · [Phụ lục kiểm kê PII](./06-phu-luc-pii-sla.md) · [Danh mục chờ chốt (`A03-1..3`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-25: Đồng bộ chỉ mục Google Workspace & phát hiện mất quyền tài liệu
- **Mã liên kết:** `INT-02`, `DL-02` · **UAT:** `U13` · **Đầu vào mở:** `A02-2` (cấu trúc Google Workspace & tần suất đồng bộ `INT-02`)
- **Tác nhân:** Chính: Scheduler (`ACT-15`), Google Workspace (`ACT-16`) · Giám sát: IT Admin (`ACT-14`)
- **Tiền điều kiện:** Tài liệu nguồn lưu trên Google Workspace NEVANTA và được lập chỉ mục trong `workspace_documents`.
- **Luồng chính:**
  1. Scheduler định kỳ đồng bộ danh mục tài liệu từ Workspace (`workspace_documents`: `external_document_id`, `doc_version`, `document_type`, `classification`, `permission_status`, `owner`, `document_uri`).
  2. Kiểm tra quyền truy cập hai đầu giữa Workspace và L3 (`last_checked_at`).
  3. Khi phát hiện tệp bị di chuyển, xóa hoặc thu hồi quyền truy cập: cập nhật `permission_status` mất quyền trên chỉ mục, đẩy cảnh báo vào hàng chờ ngoại lệ (`exception_queue`, `UC-31`) để chủ sở hữu xử lý.
- **Luồng ngoại lệ:** Workspace gián đoạn kết nối tạm thời → ghi nhận trạng thái gián đoạn và thử lại theo lịch, không làm hỏng dữ liệu nghiệp vụ hiện có.
- **Quy tắc nghiệp vụ:** Workspace lưu tệp gốc theo chính sách `I18`; L3 giữ chỉ mục, lịch sử và phân quyền hiển thị đối tượng.
- **Kết quả mong đợi:** Thu hồi quyền một tệp trên Workspace → L3 phát hiện được trong lần kiểm tra kế tiếp và đưa vào hàng chờ xử lý.
- **Hậu điều kiện:** Tránh tình trạng mất bằng chứng âm thầm khi đối soát (`UC-29`).
- **Liên kết thiết kế & dữ liệu:** [SRS Phi chức năng (`INT-02`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md) · [Danh mục chờ chốt (`A02-2`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-26: Nhập dữ liệu theo lô, xử lý sự kiện idempotent & hàng chờ ngoại lệ
- **Mã liên kết:** `DL-03`, `INT-03`, `INT-05` · **UAT:** `U12`, `U13`, `U15` · **Đầu vào mở:** `A02-2`, `A02-4`
- **Tác nhân:** Chính: Scheduler (`ACT-15`), Hệ thống ngoài (`ACT-16`) · Xử lý ngoại lệ: Điều phối Hub (`ACT-02`), Tuyển dụng (`ACT-04`), IT Admin (`ACT-14`)
- **Tiền điều kiện:** Có tệp/API nhập lô chuẩn (`INT-03`) hoặc sự kiện (`INT-05`) gửi đến L3.
- **Luồng chính:**
  1. **Nhập lô (`INT-03`):** Tiếp nhận lô (`integration_batches`) có mã lô và phiên bản mẫu chuẩn; kiểm tra hợp lệ từng dòng (`integration_batch_lines`). Dòng hợp lệ được ghi nhận; dòng sai định dạng, thiếu mã hoặc xung đột được ghi mã lỗi vào `error_code`/`error_message` và đẩy sang **hàng chờ ngoại lệ (`exception_queue`)** có người phụ trách (`owner_id`) và hạn xử lý (`due_at`).
  2. **Nhận sự kiện (`INT-05`):** Kiểm tra khóa duy nhất `UK(source_system, event_id)` và mã băm nội dung (`payload_hash`) trên `event_inbox`:
     - Gửi lại cùng mã + cùng `payload_hash` → trả lại kết quả trước đó (không nhân bản).
     - Cùng mã + khác `payload_hash` → đẩy vào luồng xung đột trên `exception_queue`.
     - Lỗi tạm thời → thử lại có giới hạn (`retry_count`); hết số lần thử → đưa vào `exception_queue`.
  3. Người phụ trách (`ACT-02` / `ACT-04` / `ACT-14` theo loại đối tượng) xử lý ngoại lệ trên hàng chờ và kích hoạt chạy lại phần lỗi; phát hành sự kiện đầu ra nếu cần qua `event_outbox`.
- **Luồng ngoại lệ:** Dữ liệu ở trạng thái chờ xác minh không bao giờ được tự động coi là trạng thái chắc chắn để tính KPI hoặc phí.
- **Quy tắc nghiệp vụ:** Tổng số dòng thành công (`success_records`) + dòng lỗi (`failed_records`) luôn bằng tổng số dòng của lô (`total_records`).
- **Kết quả mong đợi:** Gửi lại một lô có dòng hợp lệ, dòng lỗi và dòng xung đột → không nhân bản dòng hợp lệ, tổng dòng khớp 100%, dòng lỗi có mã và người xử lý.
- **Hậu điều kiện:** Dữ liệu tích hợp sạch, có cơ chế đối chiếu và chạy lại an toàn.
- **Liên kết thiết kế & dữ liệu:** [SRS Phi chức năng (`DL-03`, `INT-03`, `INT-05`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md)

### UC-31: Thông báo, nhắc việc & cảnh báo hết hạn
- **Mã liên kết:** `OPS-04` · **UAT:** `U14` · **Đầu vào mở:** `A02-4` (ngưỡng tuổi hàng chờ & cảnh báo `OPS-04`), `A05-5`, `A06-3`
- **Tác nhân:** Chính: Scheduler (`ACT-15`) · Giám sát & Nhận cảnh báo: IT Admin (`ACT-14`) và các vai trò nghiệp vụ phụ trách đối tượng
- **Tiền điều kiện:** Đã có các tác vụ (`tasks`), hàng chờ ngoại lệ (`exception_queue`), yêu cầu dữ liệu cá nhân (`data_requests`) và tài sản/bằng chứng có thời hạn (`evidences`, `web_assets`).
- **Luồng chính:**
  1. Scheduler định kỳ quét các đối tượng sắp đến hạn hoặc quá hạn: nhiệm vụ mốc Dx (`tasks.due_at`), hàng chờ ngoại lệ (`exception_queue.due_at`), hạn xử lý yêu cầu dữ liệu (`data_requests.due_at`), bằng chứng Hộ chiếu sắp hết hạn (`evidences.valid_to`) và tài sản Website sắp hết bản quyền (`web_assets.rights_expire_at`).
  2. Gửi thông báo nhắc việc đến đúng người phụ trách theo phân công (`assigned_to` / `owner_id` / `handled_by`).
  3. Nếu quá hạn mà chưa xử lý: gửi cảnh báo leo thang (`escalation`) lên cấp quản lý tương ứng và ghi nhận tình trạng trên bảng giám sát vận hành (`OPS-04`, bao gồm giám sát bởi `ACT-14`).
- **Luồng ngoại lệ:** Kênh gửi thông báo gặp lỗi → ghi log lỗi và hiển thị cảnh báo trực tiếp trên bàn làm việc nội bộ.
- **Quy tắc nghiệp vụ:** Thông báo không chứa nội dung hồ sơ cá nhân nhạy cảm, chỉ dùng mã tham chiếu và liên kết nội bộ có kiểm tra quyền.
- **Kết quả mong đợi:** Mọi đầu việc đến hạn, bằng chứng hết hạn hoặc hàng chờ tồn đọng đều được cảnh báo kịp thời.
- **Hậu điều kiện:** Giảm thiểu trễ mốc Dx và vi phạm thời hạn xử lý hồ sơ.
- **Liên kết thiết kế & dữ liệu:** [SRS Phi chức năng (`OPS-04`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [ERD Việc làm](../erd/05-erd-viec-lam-ho-tro.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md)

### UC-32: Chuyển dữ liệu thật có kiểm kê, ánh xạ, chạy thử & quay lui
- **Mã liên kết:** `DL-04` · **UAT:** `U12` · **Đầu vào mở:** `A02-4` (phương án sao lưu/quay lui), `A03-1` (Pháp chế duyệt `I18`)
- **Tác nhân:** Chính: IT Admin (`ACT-14`) · Phối hợp: Đầu mối nghiệp vụ (`ACT-03`), Pháp chế (`ACT-11`) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** **Pháp chế đã phê duyệt `I18` (`A03-1`)** và **IT đã chốt phương án sao lưu/quay lui**; có bộ dữ liệu nguồn hiện hữu.
- **Luồng chính:**
  1. Kiểm kê toàn bộ nguồn dữ liệu cũ, lập bảng ánh xạ sang mô hình dữ liệu L3 và kiểm tra phân quyền tương ứng.
  2. Chạy thử chuyển dữ liệu trên tập mẫu đại diện (trong môi trường tách biệt); đối chiếu số dòng, tỷ lệ lỗi, liên kết tài liệu Workspace và trùng lặp định danh (`DL-01`).
  3. Trình Trưởng dự án xác nhận kết quả chạy thử đạt yêu cầu (`approvals`).
  4. Thực hiện sao lưu điểm chốt trước khi chuyển, chạy chuyển dữ liệu thật và đối soát lại toàn bộ số liệu sau chuyển.
- **Luồng ngoại lệ:** Phát hiện sai lệch số dòng, mất liên kết bằng chứng hoặc lộ quyền sau khi chuyển → kích hoạt ngay phương án quay lui (`rollback`) về điểm sao lưu trước chuyển.
- **Quy tắc nghiệp vụ:** Tuyệt đối không chuyển dữ liệu thật khi chưa hoàn tất `I18` và chưa có biên bản chạy thử đạt chuẩn.
- **Kết quả mong đợi:** Dữ liệu thật chuyển sang L3 khớp 100% số lượng, liên kết tài liệu và đúng phạm vi phân quyền.
- **Hậu điều kiện:** Hệ thống sẵn sàng vận hành với dữ liệu thật.
- **Liên kết thiết kế & dữ liệu:** [SRS Phi chức năng (`DL-04`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [Danh mục chờ chốt (`A03-1`, `A02-4`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-33: Vận hành, kiểm thử tải, sao lưu/khôi phục & phát hành có quay lui
- **Mã liên kết:** `OPS-01..06`, `SEC-04` · **UAT:** `U14`, `U15` · **Đầu vào mở:** `A02-4` (ngưỡng tải/RTO/RPO sau đo đường cơ sở), `A07-2` (tiêu chí khả dụng/thiết bị onsite `I23`)
- **Tác nhân:** Chính: IT Admin (`ACT-14`) · Phối hợp nghiệm thu: Đầu mối nghiệp vụ (`ACT-03`), GMD (`ACT-09`), Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Đã tách biệt môi trường phát triển, kiểm thử và vận hành; dữ liệu kiểm thử là dữ liệu giả lập hoặc đã khử định danh (`SEC-04`).
- **Luồng chính:**
  1. **Đo kiểm hiệu năng & trải nghiệm (`OPS-01`, `OPS-06`):** Chạy tải giả lập đại diện 3 địa bàn (Đông Hải Phòng, Tây Hải Phòng, Quảng Yên), đo độ trễ thao tác, khóa báo cáo và kiểm tra khả năng thao tác thực tế trên thiết bị của nhân viên onsite và Website Việt–Anh.
  2. **Giám sát & Sẵn sàng (`OPS-02`, `OPS-04`):** Theo dõi sức khỏe dịch vụ, độ trễ, tuổi hàng chờ, tình trạng sao lưu và khả năng hoạt động khi nguồn ngoài/Workspace gián đoạn.
  3. **Diễn tập khôi phục (`OPS-03`):** Thực hiện diễn tập mất kết nối/mất dữ liệu, khôi phục từ bản sao lưu và đối chiếu lại số liệu, quyền truy cập và liên kết bằng chứng với bản chuẩn (đo thực tế thời gian khôi phục `RTO` và mức mất dữ liệu `RPO`).
  4. **Phát hành & Quay lui (`OPS-05`):** Kiểm thử trước phát hành trên môi trường tách biệt, phê duyệt thay đổi, phát hành có phiên bản; nếu phát sinh lỗi trọng yếu, thực hiện quay lui cả ứng dụng và dữ liệu.
- **Luồng ngoại lệ:** Chưa đạt ngưỡng RTO/RPO hoặc còn lỗi lộ dữ liệu/sai số chốt → dừng phát hành (điều kiện chặn pilot).
- **Quy tắc nghiệp vụ:** Không dùng dữ liệu cá nhân thật chưa khử định danh ở môi trường kiểm thử (`SEC-04`).
- **Kết quả mong đợi:** Có biên bản đo tải, biên bản diễn tập khôi phục đạt ngưỡng và quy trình quay lui đã kiểm chứng.
- **Hậu điều kiện:** Hệ thống đạt tiêu chuẩn vận hành chính thức.
- **Liên kết thiết kế & dữ liệu:** [SRS Phi chức năng (`OPS-01..06`, `SEC-04`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [Danh mục chờ chốt (`A02-4`, `A07-2`)](../quan-tri/danh-muc-muc-cho-chot.md)
