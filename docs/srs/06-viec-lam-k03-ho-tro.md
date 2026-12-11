# SRS 06 · Việc làm, Tính K03A/K03B & Hỗ trợ Người lao động (`VL-01..04`)

**Nguồn hợp nhất:** `NEVANTA_DAC_TA_HE_THONG_L3.md` (Mục 08 & 08 tiếp) · `NEVANTA_USE_CASES_L3.md` (`UC-16`, `UC-17`, `UC-18`, `UC-30`, Mục 1–3) · `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (Mục 2.1, 3.6)  
**Tài liệu liên quan:** [Use Case Nhóm Hộ chiếu & Việc làm](../use-cases/03-nhom-ho-chieu-viec-lam.md) · [SAD Luồng Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [ERD Nhóm E (Việc làm & Hỗ trợ)](../erd/05-erd-viec-lam-ho-tro.md) · [Ma trận Truy vết](../traceability/ma-tran-truy-vet.md) · [Danh mục Mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phạm vi & Quy tắc Nhập hộ (`on_behalf_of`)

- **Người dùng chính:** Điều phối Hub (`ACT-02`), Onsite (`ACT-05`), Tuyển dụng (`ACT-04`), Kinh doanh (`ACT-01`), Đầu mối nghiệp vụ (`ACT-03` — ông Nguyễn Công Hữu theo `D05` và `D08`), Tài chính (`ACT-10`), Trưởng dự án (`ACT-12`) và Scheduler (`ACT-15`).
- **Quy tắc nhập hộ (`on_behalf_of`) cho `ACT-07` / `ACT-08`:** Trong Giai đoạn 1, Khách hàng và Người lao động chưa có cổng đăng nhập sau tuyển. Khi nhân viên nội bộ nhập phản hồi mốc `Dx` (`UC-17`) hoặc lập vụ việc hỗ trợ (`UC-18`), hệ thống bắt buộc lưu đầy đủ: người nhập hộ (`recorded_by` / `submitted_by`), nhập thay cho ai (`on_behalf_of` / `observer_type` + `person_id`), kênh tiếp nhận (`intake_channel` / `channel`) và bằng chứng (`evidence_id`).

---

## 2. Đặc tả Yêu cầu Chức năng (`VL-01..04`)

| Mã | Hành vi hệ thống cần có | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **VL-01** | Từ `D1` thực tế (`placements.start_date`), Scheduler sinh lịch mốc `D7`/`D30`/`D60`/`D90` (`checkpoints`) theo công thức `Dx = D1 + (x − 1)` ngày lịch Việt Nam. Ghi nghỉ, phép, gián đoạn, kết thúc, chuyển việc ngoài và tái tuyển thành sự kiện việc làm (`employment_events`) có ngày hiệu lực và bằng chứng (không tạo `placement` mới khi chuyển sang doanh nghiệp ngoài). Chuyển việc nội bộ sang khách/nhà máy khác trong L3 qua phê duyệt `ACT-12` tạo `placement` mới (`placement_transitions`) nhưng **giữ nguyên `D1` gốc (`origin_d1_date`) và chuỗi mốc `Dx` của thành viên nhóm theo dõi (`cohort_members`)**, không sinh trùng mốc `Dx`. Nếu nghỉ xảy ra trong thời gian bảo hành, tự động kích hoạt luồng hoàn/điều chỉnh phí tại `UC-20`. | `UC-16` | `U05` |
| **VL-02** | Giao việc đến mốc (`tasks`) theo hub (tiếp tục giao việc theo mốc cá nhân sau ngày dự án thứ `180` khi còn nhiệm vụ theo dõi mở). Thu phản hồi người lao động qua kênh đã dùng, điện thoại hoặc email trên biểu mẫu (đơn lẻ hoặc nhập lô). Lưu phản hồi khách/NSDLĐ (`customer_contacts`), nguồn hai phía (`checkpoint_observations`), ngày bắt đầu hiệu lực (`employment_effective_date`), ngày kết thúc (`employment_end_date`), bằng chứng và thời điểm nhận. | `UC-17` | `U06` |
| **VL-03** | Kinh doanh/Điều phối đối soát hai phía theo `I17` và đầu mối `D05` (`ACT-03`). Ghi **riêng** kết luận `K03A` và `K03B` (`checkpoint_conclusions`), gồm: chờ dữ liệu/chờ xác minh (`PENDING_VERIFICATION`/`PENDING_DATA`), sai lệch (`DISCREPANCY`), xác nhận đạt (`ACHIEVED`) hoặc xác nhận không đạt (`NOT_ACHIEVED`). Lưu người nhập (`entered_by`) và người xác nhận (`approval_id`, `Maker-checker`). Sửa kết luận `K03A` sau khi đã xuất hóa đơn tự động kích hoạt điều chỉnh phí tại `UC-20`. | `UC-17` | `U06` |
| **VL-04** | Mở vụ việc (`support_cases`, `case_events`) theo nhóm: đi lại, nhà ở, hồ sơ, thông tin và khiếu nại. Ghi người nhận, mức độ nghiêm trọng (`severity`), hạn, chứng cứ (`allowed_use = SUPPORT_ONLY` hoặc `RESTRICTED` để cách ly khỏi Job Fit), đơn vị xử lý, kết quả, xác nhận đóng hoặc lý do mở lại bắt buộc. Giới hạn truy cập theo quyền nhiệm vụ (`UC-18`). Nếu cần mua dịch vụ hỗ trợ riêng phát sinh chi phí NEVANTA, chuyển sang luồng duyệt chi `UC-30` (`Tài chính` thẩm định → `Trưởng dự án` duyệt → ghi vào chi phí `UC-21`). | `UC-18`, `UC-30` | `U07`, `U11` |

---

## 3. Quy tắc Tính `Dx`, `K03A` và `K03B` (Mục 08 tiếp)

### 3.1. Công thức ngày mốc & quy tắc nhóm `D1`
- **Công thức chuẩn:** **`Dx = D1 + (x − 1)` ngày lịch Việt Nam**.
  - Ví dụ: `D1 = 01/03/2027` → `D30 = 01/03/2027 + 29 = 30/03/2027`.
- Ngày nghỉ và nghỉ phép có xác nhận **không làm dịch lịch** và vẫn duy trì quan hệ việc làm.
- Hệ thống tiếp tục giao việc theo mốc cá nhân sau ngày dự án thứ `180` khi còn nhiệm vụ theo dõi.
- Đảm bảo duy nhất một mốc cho cùng `(cohort_member_id, checkpoint_type, age_day)`.

### 3.2. Công thức Tử số & Mẫu số `K03A` và `K03B`

| Chỉ số | Mẫu số | Tử số |
| --- | --- | --- |
| **K03A · Giữ việc** | Số **lần việc** (`cohort_members` / `placements`) thuộc nhóm `D1` đủ tuổi tại mốc `x` (`due_date <= as_of`). | Số lần việc xác nhận còn duy trì tại **khách hàng ban đầu** vào `Dx`. |
| **K03B · Có việc** | Số **người duy nhất** thuộc nhóm `D1` đủ tuổi tại mốc `x` (`due_date <= as_of`). | Số người có việc tại `Dx` với bằng chứng đạt tiêu chí duyệt, kể cả tự tìm khi đủ điều kiện. |

**Các quy tắc biên bắt buộc:**
1. Số thiếu chứng cứ (`PENDING_VERIFICATION`) hoặc hai phía bất đồng (`DISCREPANCY`) **vẫn thuộc mẫu số đủ tuổi**.
2. Báo cáo phải tách riêng 4 trạng thái: `Chưa đủ tuổi` (`NOT_MATURE`, ngoài mẫu số), `Xác nhận đạt` (`ACHIEVED`), `Xác nhận không đạt` (`NOT_ACHIEVED`) và `Chưa xác minh` (`PENDING_VERIFICATION` / `DISCREPANCY`).
3. Mẫu số bằng `0` hiển thị **`Không áp dụng` (`NOT_APPLICABLE`)**.
4. Dữ kiện thu sau ngày `Dx` muốn được tính đạt tại `Dx` phải chứng minh đồng thời ngày hiệu lực tại `Dx`: `employment_effective_date <= due_date` **và** (`employment_end_date IS NULL` hoặc `employment_end_date >= due_date`).
5. Việc tự tìm chỉ có tệp đính kèm tự khai mang trạng thái **`"không cam kết xác thực"`** (`is_self_reported_unverified = true`, theo `I17`) → `K03A = Không đạt`, `K03B = Chờ xác minh`. Quy tắc chứng cứ hợp lệ để đưa việc tự tìm vào tử số `K03B` phải được phê duyệt trước (`A05-2`).

### 3.3. Ví dụ giả lập chuẩn tại `D30` (`U06`)

*(Giả định 1 lần việc gốc trên mỗi người cho `A`, `B`, `C` đều đã đủ tuổi tại `D30`)*

| Ví dụ giả lập (`3` người đủ tuổi tại `D30`) | Kết quả kỳ vọng tại `D30` |
| --- | --- |
| **A còn làm tại khách hàng ban đầu và đã xác nhận hai phía.** | A vào tử số của **cả hai** chỉ số (`K03A = Đạt`, `K03B = Đạt`). |
| **B rời khách ban đầu, đi làm tại doanh nghiệp khác trước `Dx`, đã xác nhận.** | B **không đạt `K03A`** và **đạt `K03B`**. |
| **C rời khách ban đầu, tự khai có việc và đính kèm tệp chưa xác minh (`I17`).** | C **không đạt `K03A`** và **chờ xác minh `K03B`**. |

- **Tổng hợp kết quả ví dụ:** **`K03A = 1/3`**, **`K03B = 2/3`**, đồng thời báo thêm **`1` trường hợp chờ xác minh** ở `K03B`. Kết quả phí được xác định bằng đối soát riêng theo hợp đồng khách hàng (xem [SRS 07 · Thương mại](./07-thuong-mai-bao-cao.md)).

---

## 4. Các Điểm Chờ Chốt Trọng yếu (`A05-*`, `A06-3`, `A08-1`)

> **[ĐÃ CHỐT (09/12/2026) — A05-4]:** Cơ chế xác nhận kết luận `K03A`/`K03B` khi hai phía khớp hoàn toàn (`VL-03` vs `UC-17`):
> - **Phương án đề xuất (Phương án A — theo `Use Case 0.3` & `PTTK`):** Áp dụng **duyệt theo ngoại lệ** — khi phản hồi khách và NLĐ khớp hoàn toàn theo bộ quy tắc hiệu lực, hệ thống tự xác nhận (`ACHIEVED`/`NOT_ACHIEVED`) kèm hậu kiểm mẫu; các trường hợp sai lệch, thiếu chứng cứ hoặc `K03B` tự tìm bắt buộc đẩy lên `ACT-03` / `ACT-12` duyệt (`Maker-checker`).
> - **Phương án B (theo tinh thần `VL-03` gốc):** Bắt buộc người thứ 2 (`ACT-03` hoặc người dự phòng) xác nhận thủ công theo lô ngay cả khi hai phía khớp.

> **[ĐÃ CHỐT (09/12/2026) — A05-3]:** Lao động chuyển sang **nhà máy (`site_id`) khác thuộc cùng khách hàng (`customer_id`)** có được giữ `K03A` hay không (`UC-16`):
> - **Phương án đề xuất (Phương án A — bám sát chữ *"tại khách hàng ban đầu"* Mục 08):** Giữ `K03A = Đạt` nếu vẫn thuộc cùng `customer_id` *(điều chỉnh linh hoạt theo `fee_rules.transfer_rule` của từng hợp đồng khách hàng)*.
> - **Phương án B:** Mất `K03A` khi đổi `site_id` khác hợp đồng/đơn tuyển ban đầu.

> **[ĐÃ CHỐT (11/12/2026) — A05-1, A05-2, A05-5, A06-3 & A08-1]:**
> - `A05-1`: Đang dùng tạm quy tắc gom nhóm `D1` (`cohorts`) theo `(hub_id, requisition_id, tháng/đợt D1)` để chạy `U05–U06`; bắt buộc chốt quy tắc gom chính thức trước khi khóa báo cáo thật.
> - `A05-2`: Phê duyệt danh mục bằng chứng hợp lệ cho việc tự tìm đạt `K03B` ngoài tệp tự khai (`I17`).
> - `A05-5`: Chốt cửa sổ thu phản hồi mốc `Dx` (đề xuất `due_date − 2 ngày` đến `due_date + 7 ngày`) và SLA hoàn tất đối soát trước ngày khóa quý (`D05`).
> - `A06-3`: Chốt phân loại `severity` (`Khẩn cấp / Cao / Trung bình / Thấp`), SLA phản hồi/xử lý vụ việc hỗ trợ (`UC-18`) và ngưỡng tỷ lệ phản hồi mốc `Dx` cảnh báo (`UC-31`).
> - `A08-1`: Chốt hạn mức tiền (VNĐ) được ủy quyền duyệt chi mua dịch vụ hỗ trợ riêng (`UC-30`) và ngưỡng vượt mức trình Trưởng dự án (`ACT-12`).

---

## 5. Lịch sử Vụ việc, Màn hình & Nghiệm thu (`U05–U07`)

- **Vòng đời vụ việc (`support_cases`):** `NEW` → `ASSIGNED` → `IN_PROGRESS` → `PENDING_FEEDBACK` → `CLOSED` ↔ `REOPENED` *(đóng có xác nhận, mở lại bắt buộc lý do)*. Đầu mối điều phối là ông Nguyễn Công Hữu (`D08`). NEVANTA điều phối và theo dõi; người sử dụng lao động (khách hàng) phụ trách ký, trả tiền, an toàn và chất lượng đối với phúc lợi của họ. Đề nghị mua dịch vụ riêng tách riêng qua `UC-30`.
- **Màn hình & Bằng chứng bàn giao:** Danh sách đến hạn theo hub, dòng thời gian lần việc, màn hình đối soát hai phía đơn lẻ/theo lô, và hộp vụ việc hỗ trợ theo quyền. `U05–U07` kiểm tra chính xác ngày mốc (`D1 = 01/03/2027` → `D30 = 30/03/2027`), nghỉ phép vẫn duy trì việc làm, chuyển việc giữ mốc gốc, ví dụ `A/B/C` ra `K03A = 1/3`, `K03B = 2/3` (`1` chờ), và tài khoản tuyển dụng ngoài nhiệm vụ không đọc được bằng chứng khiếu nại.

*Nguồn đối chiếu gốc: S1 mục 4, 9, 11–12; S2 `I17`, `D04/D05/D08`; S3 mục 6.3 và `W09`.*
