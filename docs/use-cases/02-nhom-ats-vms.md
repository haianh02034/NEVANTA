# Đặc tả Use Case: Nhóm 3 (ATS & Onsite) & Nhóm 4 (VMS Nguồn tuyển)

**Phạm vi:** `UC-06`, `UC-07`, `UC-08`, `UC-09`, `UC-10`, `UC-11`, `UC-12`  
**Tài liệu liên quan:** [Tổng quan Actors & RACI](./00-tong-quan-actors-raci-lifecycle.md) · [SRS ATS & Onsite](../srs/03-ats-onsite.md) · [SRS VMS Nguồn tuyển](../srs/04-vms-nguon-tuyen.md) · [SAD Luồng ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD ATS](../erd/03-erd-ats.md) · [ERD VMS](../erd/02-erd-vms.md)

---

## Nhóm 3 · ATS & Onsite

### UC-06: Tiếp nhận đa kênh, xác minh, gộp & tách hồ sơ người lao động
- **Mã liên kết:** `ATS-01`, `ATS-02`, `DL-01`, `VMS-02` · **UAT:** `U02`, `U12` · **Đầu vào mở:** `A01-1` (biểu mẫu tiếp nhận), `A03-1` (xử lý PII `I18`)
- **Tác nhân:** Chính: Tuyển dụng (`ACT-04`) · Thẩm định: Điều phối Hub (`ACT-02`) · Duyệt gộp/tách: Đầu mối nghiệp vụ / Trưởng dự án (`ACT-03` / `ACT-12` — theo `D10` và văn bản ủy quyền `A08-3`)
- **Tiền điều kiện:** Có lượt tiếp nhận (`application_submissions`) từ Website (`UC-05`), nhập lô (`UC-26`) hoặc nhập tay.
- **Luồng chính:**
  1. Hệ thống tạo bản tiếp nhận (`application_submissions`) gắn mã lượt gửi, kênh (`source_channel`), nguồn, phiên bản JD (`jd_version_id`) và thời điểm.
  2. Kiểm tra định danh (`person_pii.phone_hash`, `national_id_hash`, `person_external_ids`). Nếu **chưa đủ xác minh hoặc nghi trùng** (do có thể dùng chung SĐT gia đình/đại lý), hệ thống tạo hồ sơ người (`persons`) ở trạng thái **Chờ xác minh (`PENDING`)**, tạo bản ghi `duplicate_candidates` và đưa ứng tuyển (`applications`) vào `application_status = PENDING_VERIFICATION` để Tuyển dụng xác minh.
  3. Sau xác minh, liên kết lượt gửi vào `person_id` hợp lệ và chuyển `applications.application_status` sang `RECEIVED`.
  4. **Gộp hồ sơ trùng:** Khi phát hiện 1 người có 2 hồ sơ, Tuyển dụng đề nghị gộp kèm lý do, Điều phối Hub (`ACT-02`) thẩm định, trình người có thẩm quyền (`ACT-12` hoặc `ACT-03` theo ủy quyền) duyệt (`Maker-checker`). Sau duyệt (`person_merge_history`), đánh dấu hồ sơ cũ `merged_into_person_id` / `MERGED`, ghi chi tiết từng đối tượng chuyển sang hồ sơ đích (`person_merge_items`) và giữ nguyên căn cứ nguồn cũ.
  5. **Tách hồ sơ gộp nhầm:** Nếu phát hiện đã gộp nhầm 2 người khác nhau, Tuyển dụng lập yêu cầu tách hồ sơ kèm lý do và trình duyệt lại (`Maker-checker`, ghi `is_reverted = true`, `reverted_by_approval_id`). Hệ thống khôi phục hồ sơ cũ và hoàn trả đúng các ứng tuyển/lượt gửi về hồ sơ ban đầu.
- **Luồng ngoại lệ:**
  - Gộp hồ sơ làm 2 đối tác khác nhau cùng trỏ vào 1 người trên cùng đơn tuyển → hệ thống **tự động mở hồ sơ tranh chấp nguồn tại `UC-11`**.
  - Gộp hoặc tách hồ sơ làm thay đổi mẫu số `K03B` (số người duy nhất) hoặc dòng phí chưa khóa kỳ → hệ thống gắn cờ bắt buộc đối soát lại trước khi khóa kỳ (`UC-22`).
- **Quy tắc nghiệp vụ:** Không dùng số điện thoại làm khóa chính của người lao động (`persons.person_id` là UUID); mọi thao tác gộp/tách phải có người duyệt khác người đề nghị.
- **Kết quả mong đợi:** Gộp đúng không mất lịch sử nguồn; gộp trùng nguồn tự kích hoạt `UC-11`; tách hồ sơ khôi phục chính xác dữ liệu và cập nhật lại mẫu số `K03B`.
- **Hậu điều kiện:** Hồ sơ ứng tuyển hợp lệ (`RECEIVED`) sẵn sàng cho sàng lọc (`UC-07`) và chấm Job Fit (`UC-15`).
- **Liên kết thiết kế & dữ liệu:** [SRS ATS](../srs/03-ats-onsite.md) · [SRS Phi chức năng (`DL-01`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD ATS](../erd/03-erd-ats.md)

### UC-07: Sàng lọc, hẹn/hẹn lại phỏng vấn, ghi kết quả và phát hành Offer
- **Mã liên kết:** `ATS-03`, `DL-02` · **UAT:** `U02` · **Đầu vào mở:** `A01-1` (SOP RPO)
- **Tác nhân:** Chính: Tuyển dụng (`ACT-04`), Onsite (`ACT-05`)
- **Tiền điều kiện:** Hồ sơ ứng tuyển (`applications`) ở trạng thái `application_status = RECEIVED` (đã xác minh người lao động).
- **Luồng chính:**
  1. Tuyển dụng thực hiện sàng lọc hồ sơ (`application_screenings`), ghi kết quả đạt/không đạt và lý do; cập nhật `applications.application_status` (`SCREENING` hoặc `REJECTED`) và ghi `application_status_history` kèm `jd_version_id`.
  2. Đặt lịch phỏng vấn cho ứng viên (`interview_appointments`). Nếu thay đổi lịch, tạo lịch hẹn mới liên kết ngược về lịch hẹn cũ (`rescheduled_from_id`) để giữ lịch sử số lần hẹn (`appointment_no`).
  3. Onsite/Tuyển dụng ghi nhận tình trạng có mặt tại buổi phỏng vấn (`attendance_status`, hoặc đánh dấu `NO_SHOW` nếu vắng mặt) và kết quả đánh giá từng vòng (`interview_results`).
  4. Với ứng viên đạt phỏng vấn, phát hành đề nghị nhận việc (`offers`) ghi mức lương đề nghị, thời hạn phản hồi (`expires_at`) và ghi nhận kết quả chấp nhận, từ chối, rút lui (`offer_responses`) hoặc quá hạn (`OFFER_EXPIRED`).
- **Luồng ngoại lệ:** Ứng viên ở trạng thái kết thúc `REJECTED`, `WITHDRAWN`, `OFFER_EXPIRED` hoặc `NO_SHOW` (không hẹn lại) → không thể chuyển sang bước đề nghị D1 (`D1_CONFIRMED`).
- **Quy tắc nghiệp vụ:** Tại mỗi bước (sàng lọc, lịch hẹn, kết quả, offer), hệ thống tự động lưu người thao tác, thời điểm và **phiên bản JD tại thời điểm tác nghiệp** (`jd_version_id` trên `application_status_history` và `interview_appointments`); chấp nhận Offer (`OFFER_ACCEPTED`) và đi làm thực tế (`D1_CONFIRMED`) là hai sự kiện độc lập.
- **Kết quả mong đợi:** Truy vết được đầy đủ lịch sử hẹn lại nhiều lần và kết quả từng bước theo đúng phiên bản JD lúc xử lý.
- **Hậu điều kiện:** Ứng viên `OFFER_ACCEPTED` sẵn sàng chuyển sang bước đề nghị D1 (`UC-09`).
- **Liên kết thiết kế & dữ liệu:** [SRS ATS](../srs/03-ats-onsite.md) · [SAD ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD ATS](../erd/03-erd-ats.md)

### UC-08: Chuyển đổi hồ sơ khi JD thay đổi phiên bản
- **Mã liên kết:** `CRM-04` · **UAT:** `U01` · **Đầu vào mở:** `A01-1`
- **Tác nhân:** Chính: Tuyển dụng (`ACT-04`) · Thẩm định: Điều phối Hub (`ACT-02`, theo RACI) · Duyệt: Trưởng dự án (`ACT-12` — hoặc ủy quyền `ACT-03` theo văn bản `A08-3`)
- **Tiền điều kiện:** Đơn tuyển vừa xác nhận phiên bản JD mới (`UC-02`) và còn hồ sơ đang xử lý ở phiên bản cũ.
- **Luồng chính:**
  1. Tuyển dụng rà soát các hồ sơ đang mở ở phiên bản JD cũ và đề xuất danh sách hồ sơ cần chuyển sang phiên bản mới kèm lý do.
  2. Người có thẩm quyền phê duyệt chuyển đổi (`Maker-checker`, lưu `approvals`).
  3. Hệ thống ghi nhận bản ghi chuyển đổi phiên bản JD (`application_jd_migrations`) làm nguồn sự thật cho phiên bản hiện hành, **không ghi đè phiên bản JD cũ** trên lịch sử các bước sàng lọc/phỏng vấn đã thực hiện trước đó (`application_status_history`, `interview_appointments`).
  4. Hệ thống chạy lại Job Fit (`UC-15`) theo bộ quy tắc của phiên bản JD mới ở chế độ **tham khảo**. Với các hồ sơ không đạt điều kiện mới sau khi chạy lại, người có thẩm quyền (Tuyển dụng/Đầu mối nghiệp vụ) xem xét và ra quyết định giữ tiếp hay loại (`CRM-04`).
- **Luồng ngoại lệ:** Hồ sơ không được duyệt chuyển → tiếp tục giữ tham chiếu phiên bản JD cũ cho đến khi kết thúc. Chuyển JD hàng loạt bắt buộc `ACT-12` duyệt theo RACI.
- **Quy tắc nghiệp vụ:** Chạy lại Job Fit sau chuyển JD không tự động đánh rớt hồ sơ mà không có quyết định của người có thẩm quyền.
- **Kết quả mong đợi:** Lịch sử bước cũ giữ nguyên JD v1, bước mới dùng JD v2; có bản ghi quyết định của người có thẩm quyền với hồ sơ không đạt tiêu chí mới.
- **Hậu điều kiện:** Hồ sơ tiếp tục luồng tuyển theo phiên bản JD mới.
- **Liên kết thiết kế & dữ liệu:** [SRS CRM](../srs/01-crm-danh-muc.md) · [SRS ATS](../srs/03-ats-onsite.md) · [SAD ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD ATS](../erd/03-erd-ats.md)

### UC-09: Đề nghị D1, xác nhận thực tế từ khách hàng (đơn lẻ, hàng loạt & tái tuyển) và kích hoạt nhóm D1
- **Mã liên kết:** `ATS-04` · **UAT:** `U02`, `U05` · **Đầu vào mở:** `A01-5` (SLA D1 & chứng cứ tối thiểu), `A05-1` (quy tắc nhóm D1), `A04-1` (`rehire_rule`)
- **Tác nhân:** Chính: Onsite (`ACT-05`), Điều phối Hub (`ACT-02` — kiểm tra chéo) · Xác nhận nguồn (không đăng nhập): Khách hàng (`ACT-07` — *chỉ người trong `customer_contacts`*) · Duyệt sửa D1/ngoại lệ: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Ứng viên ở trạng thái `OFFER_ACCEPTED` (hoặc tái tuyển hợp lệ theo `rehire_rule`); có chứng cứ xác nhận tối thiểu (email xác nhận hoặc bảng điểm danh có xác nhận của người thuộc `customer_contacts`).

> **[ĐÃ CHỐT (11/12/2026) — A01-5 (SLA xác nhận D1 & chứng cứ tối thiểu)] & [A05-1 (Định nghĩa Nhóm D1)]:**
> - Đề xuất SLA (`A01-5`): Onsite gửi đề nghị D1 trong ≤ 24h (hoặc cuối `D1+1`), Điều phối Hub duyệt chéo ≤ 24h tiếp theo; chứng cứ tối thiểu = Email xác nhận từ `customer_contacts` hoặc Bảng điểm danh có xác nhận của `customer_contacts`.
> - Định nghĩa tạm Nhóm D1 (`A05-1`): Đang gom theo `(hub_id, requisition_id, tháng/đợt D1)` để chạy kiểm thử `U05`/`U06`; bắt buộc chốt chính thức trước khi khóa báo cáo thật.

- **Luồng chính (Đơn lẻ, Hàng loạt & Tái tuyển):**
  1. **Nhập hộ (`on_behalf_of`):** Onsite lập đề nghị D1 (`d1_proposals`) đơn lẻ hoặc tải lên danh sách điểm danh ngày đầu khách xác nhận, ghi rõ: `person_id`, `site_id`, `requisition_id`, ca làm (`shift`), ngày D1 thực tế (`d1_date`, ngày Việt Nam), người xác nhận thuộc `customer_contacts` (`customer_confirmed_by`), kênh nhận (`intake_channel`), người nhập hộ (`recorded_by`) và tệp bằng chứng tối thiểu (`evidence_id`).
  2. **Kiểm tra chéo (`Maker-checker`):** Điều phối Hub (tài khoản thứ hai khác `recorded_by`) kiểm tra và xác nhận đối với đề nghị D1 lần đầu (hoặc duyệt theo lô kèm kiểm tra mẫu). Mọi trường hợp thiếu bằng chứng tối thiểu hoặc đề nghị sửa ngày D1 bắt buộc trình Trưởng dự án (`ACT-12`).
  3. **Kích hoạt lần việc & Nhóm D1:** Khi được duyệt, hệ thống dùng khóa chống trùng (`idempotency_key`) để tạo duy nhất một lần việc (`placements`), chuyển `applications.application_status = D1_CONFIRMED`, gắn thành viên vào **nhóm D1** (`cohorts` & `cohort_members`) với `origin_d1_date` và kích hoạt `UC-16`.
  4. **Trường hợp tái tuyển:** Nếu người lao động đã từng có lần việc trước đó và quay lại làm việc, hệ thống kiểm tra `rehire_rule` trong phụ lục hợp đồng (`UC-19`) để quyết định có sinh lần việc D1 mới và quyền tính phí start/bảo hành tương ứng hay không.
- **Luồng ngoại lệ:**
  - Người xác nhận không nằm trong danh sách `customer_contacts` hoặc thiếu bằng chứng tối thiểu → hệ thống chặn duyệt ở luồng chuẩn.
  - Gửi lại cùng yêu cầu xác nhận D1 (`idempotency_key`) → trả về đúng `placement_id` đã tạo, không sinh lần việc thứ hai.
- **Quy tắc nghiệp vụ:** Đảm bảo 100% Maker-checker nội bộ (`approval_steps.approver_id <> d1_proposals.recorded_by`); ngày D1 lưu chuẩn `date` Việt Nam không kèm múi giờ.
- **Kết quả mong đợi:** Nhập lô 50 lao động đi làm ngày `01/03/2027`, Điều phối Hub duyệt lô → sinh 50 lần việc và 50 thành viên nhóm D1; gửi lại không tạo trùng.
- **Hậu điều kiện:** Kích hoạt `UC-16` sinh lịch theo dõi D7/D30/D60/D90.
- **Liên kết thiết kế & dữ liệu:** [SRS ATS](../srs/03-ats-onsite.md) · [SAD ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD ATS](../erd/03-erd-ats.md) · [ERD Việc làm](../erd/05-erd-viec-lam-ho-tro.md) · [Danh mục chờ chốt (`A01-5`, `A05-1`)](../quan-tri/danh-muc-muc-cho-chot.md)

---

## Nhóm 4 · VMS (Quản trị nguồn tuyển)

### UC-10: Quản lý hồ sơ đối tác, năng lực, điều khoản phí & phân bổ đơn
- **Mã liên kết:** `VMS-01`, `CRM-04` · **UAT:** `U03` · **Đầu vào mở:** `A04-2` (điều khoản nguồn `I12`), `A04-3` (phạm vi VMS nội bộ GĐ1)
- **Tác nhân:** Chính: Quản trị nguồn VMS (`ACT-06`), Điều phối Hub (`ACT-02`) · Phối hợp: Kinh doanh (`ACT-01`)
- **Tiền điều kiện:** Có đơn tuyển đã xác nhận (`CONFIRMED`) và danh mục ngành nghề.

> **[XÁC NHẬN PHẠM VI — A04-3 (`GAP-06`, VMS nội bộ GĐ1 / `D08`)]:**
> Giai đoạn 1 giữ VMS vận hành **nội bộ 100%** theo quyết định `D08` (chỉ tiếp nhận dữ liệu lô/API từ đối tác qua `INT-03` tại `UC-26`); không mở tài khoản đăng nhập ngoài cho đối tác nếu chưa có quyết định mở rộng phạm vi riêng.

- **Luồng chính:**
  1. Lập hồ sơ đối tác nội bộ (`partners`) gồm loại nguồn, địa bàn và điều kiện gửi hồ sơ.
  2. Ghi nhận năng lực đối tác theo ngành/nhóm nghề (`partner_capabilities`) kèm bằng chứng năng lực (`evidence_id`, theo `Q13`).
  3. Thiết lập điều khoản phí đối tác (`partner_terms`) theo khoảng hiệu lực `[effective_from, effective_to)` không chồng lấn và trình duyệt (`approvals`).
  4. Điều phối Hub phân bổ chỉ tiêu đơn tuyển (`allocations`) cho từng đối tác kèm hạn hoàn thành (`due_at`).
  5. Khi đơn tuyển bị tạm dừng (`PAUSED`) hoặc đóng (`CLOSED`) tại `UC-02`: hệ thống tự động đóng/tạm dừng các phân bổ liên quan.
- **Luồng ngoại lệ:** Tạo điều khoản mới có khoảng hiệu lực trùng với điều khoản đang chạy → hệ thống chặn lưu ở mức Exclusion Constraint (`EXCLUDE USING gist`).
- **Quy tắc nghiệp vụ:** Giai đoạn 1 VMS chỉ phục vụ vận hành nội bộ; mở cho đối tác ngoài cần quyết định phạm vi riêng.
- **Kết quả mong đợi:** Đơn tuyển được phân bổ rõ ràng; khi đơn đóng, phân đơn tự động đóng theo.
- **Hậu điều kiện:** Đối tác đủ điều kiện ghi nhận lượt giới thiệu (`referrals`).
- **Liên kết thiết kế & dữ liệu:** [SRS VMS](../srs/04-vms-nguon-tuyen.md) · [SAD ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD VMS](../erd/02-erd-vms.md) · [Danh mục chờ chốt (`A04-2`, `A04-3`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-11: Ghi nhận lượt giới thiệu, phát hiện trùng nguồn & giải quyết tranh chấp N bên
- **Mã liên kết:** `VMS-02`, `VMS-03` · **UAT:** `U03` · **Đầu vào mở:** `A04-2` (quy tắc ưu tiên nguồn `I12`), `A04-4` (thẩm quyền thẩm định, SLA tranh chấp & ngưỡng ủy quyền phí)
- **Tác nhân:** Chính: Quản trị nguồn VMS (`ACT-06`) · Thẩm định: Đầu mối nghiệp vụ — Anh Hữu (`ACT-03`) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Có phân bổ đơn (`allocations`) và hồ sơ tiếp nhận ứng viên (hoặc kích hoạt tự động từ `UC-06` khi gộp người).

> **[ĐÃ CHỐT — A04-4 (09/12/2026)]:**
> 1. **Vai trò thẩm định tranh chấp nguồn:** **Anh Hữu (`ACT-03`)** trực tiếp thẩm định trước khi chốt quyết định.
> 2. **SLA xử lý `source_disputes`:** **`5–7` ngày**.
> 3. **Duyệt chi phí:** **Anh Hữu (`ACT-03`) được tự duyệt chi phí và lập phiếu báo cáo**.

- **Luồng chính:**
  1. Ghi nhận mỗi lượt giới thiệu (`referrals`) gắn đối tác (`partner_id`), điểm nhận hồ sơ (`intake_point`), đơn tuyển (`jd_version_id`), thời điểm (`referred_at`) và bằng chứng gửi (`evidence_id`), kèm bản ghi quy nguồn (`source_attributions`).
  2. Khi có từ 2 đối tác trở lên gửi cùng một người cho cùng một đơn tuyển: giữ nguyên tất cả lượt gửi, mở **một hồ sơ tranh chấp nguồn (`source_disputes`)** theo cặp `(person_id, requisition_id)` và gắn N yêu cầu tranh chấp (`dispute_claims`) của từng đối tác vào hồ sơ đó.
  3. Tự động chuyển mọi đề nghị phí nguồn liên quan (nếu có) sang trạng thái **Tạm dừng (`ON_HOLD`)**.
  4. Người có quyền đối chiếu điểm nhận hồ sơ, điều khoản (`partner_terms`), dấu thời gian và chứng cứ, lập quyết định chọn nguồn thắng (`attribution_decisions`) kèm bộ quy tắc áp dụng (`rule_version_id`) và trình phê duyệt (`Maker-checker` qua `approvals`).
- **Luồng ngoại lệ:** Lượt giới thiệu gửi đến sau khi đơn tuyển đã đóng (`UC-02`) hoặc phát sinh chứng cứ mới sau khi đã chốt → đưa vào hàng chờ ngoại lệ (`UC-26`) hoặc mở lại tranh chấp (`REOPENED`) qua phê duyệt mới.
- **Quy tắc nghiệp vụ:** Không xóa lượt gửi của bên thua; chỉ một bên thắng (`winning_attribution_id`) được hưởng quyền ghi nhận nguồn cho cùng một sự kiện.
- **Kết quả mong đợi:** Hai đối tác A và B cùng giới thiệu 1 người → giữ cả 2 lượt gửi, tạm dừng phí (`ON_HOLD`), sau khi chốt A thắng thì chỉ A có quyền hưởng phí nguồn.
- **Hậu điều kiện:** Kết quả quy nguồn hợp lệ sẵn sàng chuyển sang Thương mại (`UC-12`).
- **Liên kết thiết kế & dữ liệu:** [SRS VMS](../srs/04-vms-nguon-tuyen.md) · [SAD ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD VMS](../erd/02-erd-vms.md) · [Danh mục chờ chốt (`A04-2`, `A04-4`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-12: Chuyển kết quả quy nguồn hợp lệ sang Thương mại
- **Mã liên kết:** `VMS-04`, `TM-02` · **UAT:** `U03`, `U08` · **Đầu vào mở:** `A04-1`, `A04-2`, `A02-5` (`charges.entitlement_key`)
- **Tác nhân:** Chính: Quản trị nguồn VMS (`ACT-06`) · Bao gồm: `UC-20` (Thương mại tạo phí)
- **Tiền điều kiện:** Quyền ghi nhận nguồn (`source_attributions`) đã được xác nhận (không còn tranh chấp `OPENED`/`PENDING_EVIDENCE` treo) và ứng viên đã đạt sự kiện đủ điều kiện tính phí.
- **Luồng chính:**
  1. VMS kiểm tra điều kiện hưởng phí nguồn theo `partner_terms` hiệu lực và kết luận tranh chấp (`attribution_decisions`, nếu có).
  2. Gửi yêu cầu chuyển giao quyền hưởng nguồn (kèm mã sự kiện, chứng từ, `partner_term_id` và quy tắc) sang phân hệ Thương mại.
  3. **Gọi `UC-20` («include»)** để phân hệ Thương mại sinh đề nghị phí phải trả đối tác (`charges` với `direction = PAYABLE_PARTNER`).
- **Luồng ngoại lệ:** Quyền nguồn đang bị khiếu nại/mở lại hoặc đã tồn tại khoản phí cho cùng quyền hưởng → bị chặn bởi khóa duy nhất `entitlement_key` tại `UC-20` (đã chốt bổ sung 4 cột cấu thành tại `A02-5`).
- **Quy tắc nghiệp vụ:** VMS chỉ xác nhận quyền nguồn, **không tự tạo bản ghi phí (`charges`)**; Thương mại là đầu mối duy nhất tạo và quản lý phí.
- **Kết quả mong đợi:** Chuyển giao thành công đúng 1 lần cho 1 quyền hưởng; gửi lại hoặc đối tác khác gửi cùng quyền hưởng đều bị chặn ở mức ràng buộc dữ liệu.
- **Hậu điều kiện:** Khoản phải trả đối tác được quản lý tập trung tại phân hệ Thương mại.
- **Liên kết thiết kế & dữ liệu:** [SRS VMS](../srs/04-vms-nguon-tuyen.md) · [SRS Thương mại](../srs/07-thuong-mai-bao-cao.md) · [SAD ATS & VMS](../sad/03-luong-ats-vms.md) · [ERD VMS](../erd/02-erd-vms.md) · [ERD Thương mại](../erd/06-erd-thuong-mai-khoa-ky.md)
