# SRS 04 · Quản trị Nguồn tuyển VMS (`VMS-01..04`)

**Nguồn hợp nhất:** `NEVANTA_DAC_TA_HE_THONG_L3.md` (Mục 06) · `NEVANTA_USE_CASES_L3.md` (`UC-10`, `UC-11`, `UC-12`, Mục 2–3) · `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (Mục 2.1, 3.4)  
**Tài liệu liên quan:** [Use Case Nhóm ATS & VMS](../use-cases/02-nhom-ats-vms.md) · [SAD Luồng ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD Nhóm B (VMS)](../erd/02-erd-vms.md) · [Ma trận Truy vết](../traceability/ma-tran-truy-vet.md) · [Danh mục Mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phạm vi & Ranh giới Vận hành Giai đoạn 1

- **Người dùng chính:** Quản trị nguồn VMS (`ACT-06`), Điều phối Hub (`ACT-02`), Kinh doanh (`ACT-01`), Đầu mối nghiệp vụ (`ACT-03`) và Trưởng dự án (`ACT-12`).
- **Phân tách trách nhiệm dữ liệu:** VMS nắm dữ liệu đối tác (`partners`), điều khoản phí đối tác (`partner_terms`), năng lực đối tác có bằng chứng (`partner_capabilities`), phân bổ đơn (`allocations`), từng lượt giới thiệu (`referrals`), ghi nhận nguồn (`source_attributions`), hồ sơ tranh chấp N bên (`source_disputes`, `dispute_claims`) và quyết định quy nguồn (`attribution_decisions`). ATS giữ định danh và tiến trình tuyển của người lao động. **VMS chỉ xác nhận quyền nguồn, không tự tạo bản ghi phí** — Thương mại (`UC-20`) là đầu mối duy nhất tạo và quản lý phí.
- **Ranh giới Giai đoạn 1 (`D08`, `A04-3`):** Giai đoạn 1 VMS phục vụ **vận hành nội bộ 100%** (`Mức: Dùng ngay`); chỉ tiếp nhận dữ liệu từ đối tác qua mẫu lô/API chuẩn `INT-03`. Quyết định mở tài khoản truy cập trực tiếp cho người dùng ngoài NEVANTA thuộc phạm vi riêng sau Giai đoạn 1.

---

## 2. Đặc tả Yêu cầu Chức năng (`VMS-01..04`)

| Mã | Hành vi hệ thống cần có | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **VMS-01** | Lập hồ sơ đối tác (`partners`), loại nguồn, địa bàn, năng lực theo ngành/nhóm nghề kèm bằng chứng (`partner_capabilities.evidence_id` theo `Q13`), điều kiện gửi hồ sơ, chất lượng và điều khoản phí có hiệu lực (`partner_terms`, không chồng khoảng hiệu lực `[effective_from, effective_to)`). Phân đơn (`allocations`) theo JD, nguồn, số lượng, hạn và người phân bổ. Khi đơn tuyển bị tạm dừng hoặc đóng tại `UC-02`, tự động đóng/tạm dừng các phân bổ liên quan. | `UC-10` | `U03` |
| **VMS-02** | Gắn mỗi lượt giới thiệu (`referrals`) với đối tác, ứng tuyển/lượt nộp (`submission_id`) hoặc người sau xác minh (`person_id`), phiên bản JD (`jd_version_id`), điểm nhận hồ sơ (`intake_point`), dấu thời gian và chứng cứ (`evidence_id`). Khi nghi trùng (từ `2` đối tác trở lên gửi cùng 1 người trên cùng 1 đơn, hoặc phát sinh sau khi gộp người ở `UC-06`), **giữ nguyên tất cả từng lượt gửi** và mở một hồ sơ tranh chấp nguồn (`source_disputes` theo cặp `person_id, requisition_id`) kèm N dòng yêu cầu tranh chấp (`dispute_claims`). | `UC-06`, `UC-11` | `U03`, `U16` |
| **VMS-03** | Người có quyền đối chiếu điểm nhận hồ sơ, điều khoản, dấu thời gian và bằng chứng, ghi quyết định nguồn hợp lệ (`attribution_decisions` chọn `winning_attribution_id`, gắn `rule_version_id` và `approval_id`) và lý do qua phê duyệt `Maker-checker`. Trạng thái tranh chấp đang mở (`OPENED`/`PENDING_EVIDENCE`) **tự động chuyển mọi đề nghị phí nguồn liên quan sang `ON_HOLD`**. Không xóa lượt gửi của bên thua; việc cập nhật hoặc mở lại quyền nguồn đều có nhật ký và phê duyệt mới. | `UC-11` | `U03` |
| **VMS-04** | Chuyển kết quả đối soát nguồn đủ căn cứ (không còn tranh chấp treo và đạt sự kiện tính phí) sang phân hệ Thương mại (`UC-12` «include» `UC-20`), kèm mã sự kiện, chứng từ, `partner_term_id` và bộ quy tắc. Chỉ ghi **một kết quả trả phí nguồn (`PAYABLE_PARTNER`)** theo quy tắc đã duyệt cho cùng quyền hưởng (`entitlement_key` tại Thương mại chặn mọi khoản trùng). | `UC-12` *(include `UC-20`)* | `U03`, `U08`, `U16` |

---

## 3. Trạng thái & Màn hình Đề xuất

1. **Vòng đời phân đơn (`allocations`):** Mở → Đang nhận hồ sơ → Xác nhận / Đóng *(tự động đóng/tạm dừng khi `requisitions` đóng/tạm dừng)*.
2. **Vòng đời tranh chấp nguồn (`source_disputes`):** `OPENED` → `PENDING_EVIDENCE` → `DECIDED` ↔ `REOPENED` *(mở lại bắt buộc có phê duyệt mới)*.
3. **Màn hình đề xuất:** Danh mục đối tác & bằng chứng năng lực, cấu hình `partner_terms`, bảng phân bổ theo đơn/hub, hàng chờ trùng nguồn & chi tiết tranh chấp N bên (`source_disputes` / `dispute_claims`), màn hình chất lượng nguồn và danh sách chuyển giao đối soát phí nguồn sang Thương mại.

---

## 4. Điểm Cần Xác nhận để Bật Nghiệp vụ (`A04-2`, `A04-4`)

> **[ĐÃ CHỐT (11/12/2026) — A04-2]:** `I12` còn chờ Kinh doanh (`ACT-01`) và Quản trị VMS (`ACT-06`) cung cấp điều khoản phí đối tác thực tế (`partner_terms`) và **quy tắc ưu tiên nguồn chính thức** khi nhiều đối tác giới thiệu cùng 1 người (ví dụ: ưu tiên dấu thời gian gửi hợp lệ đầu tiên + chứng cứ đạt chuẩn, hay theo phân bổ hub). Trong kiểm thử `U03` / `U16b` dùng dữ liệu giả lập (`DT-A`, `DT-B`, phí nguồn `500.000 đ`).

> **[ĐÃ CHỐT (09/12/2026) — A04-4]:** Cần chốt thống nhất 3 điểm về thẩm quyền và SLA giải quyết tranh chấp nguồn:
> 1. **Vai trò thẩm định tại `UC-11` (`GAP-07`):** Thống nhất giữa **Kinh doanh (`ACT-01`)** (theo bảng RACI Mục 2 `UC 0.3`) hay **Đầu mối nghiệp vụ (`ACT-03`)** (theo mô tả chi tiết `UC-11`).
> 2. **SLA xử lý `source_disputes`:** Đề xuất `3–5` ngày làm việc trước khi cảnh báo quá hạn (`UC-31`).
> 3. **Ngưỡng giá trị phí được ủy quyền:** Hạn mức đề nghị phí nguồn mà `ACT-12` ủy quyền bằng văn bản cho `ACT-03` duyệt thay (theo `D10`).

*Nguồn đối chiếu gốc: S1 mục 3–4 và 11; S2 `I11/I12`, `D06/D08`; S3 `Q11/Q13`, `W07/W11`.*
