# SRS 03 · Tuyển dụng và Onsite ATS (`ATS-01..04`)

**Nguồn hợp nhất:** `NEVANTA_DAC_TA_HE_THONG_L3.md` (Mục 05) · `NEVANTA_USE_CASES_L3.md` (`UC-06`, `UC-07`, `UC-08`, `UC-09`, Mục 1–3) · `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (Mục 2.1, 3.3)  
**Tài liệu liên quan:** [Use Case Nhóm ATS & VMS](../use-cases/02-nhom-ats-vms.md) · [SAD Luồng ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD Nhóm C (ATS)](../erd/03-erd-ats.md) · [Ma trận Truy vết](../traceability/ma-tran-truy-vet.md) · [Danh mục Mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phạm vi & Người dùng chính

- **Người dùng chính:** Tuyển dụng (`ACT-04`), Onsite (`ACT-05`), Điều phối Hub (`ACT-02`), Đầu mối nghiệp vụ (`ACT-03`) và Trưởng dự án (`ACT-12` — duyệt sửa `D1` hoặc gộp/tách/chuyển JD diện ngoại lệ). Khách hàng (`ACT-07` — không đăng nhập) tham gia xác nhận `D1` thực tế qua danh sách `customer_contacts`.
- **Nguyên tắc định danh cốt lõi:** Một người lao động (`persons`) có thể ứng tuyển nhiều lần hoặc nhiều JD (`applications`). Không bao giờ dùng số điện thoại làm khóa chính của người lao động (`DL-01`). Mỗi ứng tuyển phải truy được điều kiện tuyển (`jd_version_id`) và đường đi đầy đủ của hồ sơ.

---

## 2. Đặc tả Yêu cầu Chức năng (`ATS-01..04`)

| Mã | Hành vi hệ thống cần có | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **ATS-01** | Nhận hồ sơ từ Website (`UC-05`), nhập lô (`UC-26`) hoặc nhập tay. Tạo bản tiếp nhận (`application_submissions`) có mã lượt gửi, kênh, nguồn, phiên bản JD (`jd_version_id`), thời điểm và bằng chứng liên quan. Nếu thiếu dữ liệu hoặc nghi trùng (ví dụ dùng chung SĐT gia đình/đại lý), tạo người ở trạng thái chờ xác minh (`persons.identity_status = PENDING`) và đưa vào hàng chờ nghi trùng (`duplicate_candidates`) / `PENDING_VERIFICATION`. | `UC-06` | `U02`, `U12` |
| **ATS-02** | Liên kết ứng tuyển (`applications`) với mã người (`person_id`) sau xác minh. Cho phép người có quyền đề nghị **gộp hồ sơ (`person_merge_history`, `person_merge_items`)** hoặc **tách hồ sơ gộp nhầm (`is_reverted`, `reverted_by_approval_id`)** qua phê duyệt `Maker-checker`, ghi mã cũ, lý do và lịch sử. Giữ nguyên các ứng tuyển, lượt gửi và căn cứ nguồn trước khi gộp. Nếu gộp làm 2 đối tác cùng trỏ vào 1 người trên cùng đơn → **tự động mở hồ sơ tranh chấp nguồn tại `UC-11`**. Nếu gộp/tách làm thay đổi mẫu số `K03B` hoặc dòng phí chưa khóa kỳ → gắn cờ bắt buộc đối soát lại trước khóa kỳ. | `UC-06`, `UC-11` | `U02`, `U03`, `U12` |
| **ATS-03** | Ghi sàng lọc (`application_screenings`), hẹn/hẹn lại phỏng vấn (`interview_appointments` có `rescheduled_from_id` giữ số lần hẹn), có mặt (`attendance_status`, hỗ trợ `NO_SHOW`), kết quả từng bước (`interview_results`), phát hành Offer (`offers`) và phản hồi chấp nhận/rút lui/từ chối/quá hạn (`offer_responses`). Lưu người thao tác, thời điểm và **phiên bản JD tại thời điểm tác nghiệp** (`application_status_history.jd_version_id`, `interview_appointments.jd_version_id`). Khi đổi JD theo `UC-08`, ghi `application_jd_migrations` làm nguồn sự thật phiên bản hiện hành, không ghi đè lịch sử bước cũ. | `UC-07`, `UC-08` | `U01`, `U02` |
| **ATS-04** | Onsite (`ACT-05`) nhập hộ (`on_behalf_of`) đề nghị `D1` (`d1_proposals`) đơn lẻ hoặc theo lô với khách/nhà máy, ca, ngày `D1` thực tế (lưu `DATE` Việt Nam), người xác nhận thuộc `customer_contacts`, kênh nhận và bằng chứng tối thiểu. Điều phối Hub (`ACT-02` — tài khoản thứ hai khác Onsite, `Maker-checker`) kiểm tra chéo và duyệt; trường hợp **sửa `D1` hoặc thiếu chứng cứ tối thiểu bắt buộc trình Trưởng dự án (`ACT-12`)**. Trường hợp **tái tuyển** kiểm tra `rehire_rule` (`UC-19`). Khi đủ điều kiện và được duyệt, dùng khóa chống trùng (`idempotency_key`) để tạo **duy nhất một lần việc (`placements`)**, gắn vào nhóm `D1` (`cohorts`, `cohort_members` với `origin_d1_date`) và kích hoạt lịch `Dx` (`UC-16`). Gửi lại cùng yêu cầu trả cùng mã lần việc. | `UC-09` | `U02`, `U05` |

> **[ĐÃ CHỐT (11/12/2026) — A01-5]:** Thời hạn Onsite gửi đề nghị `D1` tối đa sau ngày làm việc đầu tiên (đề xuất `≤ 24h` hoặc cuối ngày làm việc kế tiếp `D1+1`), thời hạn Điều phối Hub duyệt chéo (đề xuất `≤ 24h` sau đó) và quy chuẩn chi tiết của **bằng chứng tối thiểu** (email xác nhận từ `customer_contacts` hoặc bảng điểm danh có chữ ký/xác nhận của `customer_contacts`) đang giữ trạng thái chờ chốt trước khi bật vận hành thật.

> **[ĐÃ CHỐT (11/12/2026) — A01-1 & A04-1]:**
> - `A01-1`: Chốt mẫu biểu mẫu tiếp nhận ứng viên đa kênh và mẫu bảng điểm danh `D1` trong bộ SOP RPO.
> - `A04-1`: Quy tắc tái tuyển (`rehire_rule`) chi tiết do Kinh doanh/Tài chính cung cấp theo phụ lục từng khách hàng trước khi kích hoạt tự động sinh lần việc tái tuyển và phí liên quan.

---

## 3. Quy tắc Trạng thái Chuẩn (`applications.application_status`)

*(Chuẩn hóa tên cột là `applications.application_status` theo `code-mermaid-diagram.md` — khắc phục `ERD-05` trong PTTK)*

1. **Chuỗi chuyển trạng thái chính:**  
   `(Mới tạo)` → `PENDING_VERIFICATION` *(chưa xác minh người)* → `RECEIVED` *(đã gắn `person_id` hợp lệ)* → `SCREENING` *(hoặc `REJECTED`)* → `INTERVIEWING` *(có thể sang `NO_SHOW` và hẹn lại về `INTERVIEWING`)* → `OFFERED` → `OFFER_ACCEPTED` *(hoặc `WITHDRAWN` / `OFFER_EXPIRED`)* → `D1_CONFIRMED`.
2. **Nhánh gộp hồ sơ:** Bất kỳ trạng thái đang mở nào khi được duyệt gộp người tại `UC-06` sẽ chuyển sang `MERGED`.
3. **Ràng buộc chặn bắt buộc:**
   - Các trạng thái kết thúc (`REJECTED`, `WITHDRAWN`, `OFFER_EXPIRED`, `NO_SHOW` chưa hẹn lại, `MERGED`) **tuyệt đối không thể chuyển thẳng sang `D1_CONFIRMED`**.
   - **Chấp nhận Offer (`OFFER_ACCEPTED`) và đi làm thực tế (`D1_CONFIRMED`) là hai sự kiện độc lập.**
   - Hẹn lại giữ nguyên liên kết lịch sử các lần hẹn (`rescheduled_from_id`).
   - Sửa `D1` phải đi qua phê duyệt của `ACT-12` và cập nhật lịch `Dx`, kết luận/KPI theo phạm vi bị ảnh hưởng.
   - Đảm bảo 100% **Maker-checker** nội bộ khi duyệt `D1`: `approval_steps.approver_id <> d1_proposals.recorded_by`.

---

## 4. Màn hình & Bằng chứng Bàn giao

- **Màn hình đề xuất:** Bàn làm việc theo JD/hub, hàng chờ tiếp nhận & nghi trùng (`duplicate_candidates`), chi tiết người lao động & lịch sử gộp/tách (`person_merge_history`), chi tiết ứng tuyển (`applications`), lịch phỏng vấn & hẹn lại (`interview_appointments`), danh sách đề nghị `D1` đơn lẻ/theo lô của onsite (`d1_proposals`) và màn hình kiểm tra chéo của Điều phối Hub.
- **Bằng chứng nghiệm thu (`U02`):** Kiểm tra nhánh phỏng vấn lại (giữ đủ lịch sử hẹn), một người có hai ứng tuyển trên các JD khác nhau, gộp/tách hồ sơ không làm mất nguồn gốc, chặn chuyển thẳng từ trạng thái kết thúc sang `D1_CONFIRMED`, và gửi lại cùng yêu cầu xác nhận `D1` chỉ tạo **đúng một** lần việc (`placements`).

*Nguồn đối chiếu gốc: S1 mục 3, 9, 11–12; S2 `I16/I17`, `D02/D05`; S3 `W03/W05/W08`.*
