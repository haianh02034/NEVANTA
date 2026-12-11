# Bộ Test Case Nghiệm thu Chi tiết (`bo-test-case-nghiem-thu.md`) — `U01..U16`

**Phạm vi:** Chuẩn hóa và mở rộng toàn bộ `16` ca kiểm thử (`U01..U16`) từ `NEVANTA_DAC_TA_HE_THONG_L3.md` (Mục 17 & 17 tiếp) và kịch bản E2E `UC-34` (`U16a` & `U16b` tại [05-kich-ban-e2e-u16.md](../use-cases/05-kich-ban-e2e-u16.md)) thành **73 test case cụ thể (`TC-U01-01` .. `TC-U16-06`)**.  
**Tài liệu liên quan:** [Ma trận truy vết](./ma-tran-truy-vet.md) · [Kịch bản E2E U16](../use-cases/05-kich-ban-e2e-u16.md) · [Ràng buộc CSDL & DDL](../erd/08-rang-buoc-csdl-ddl.md) · [Danh mục mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Quy ước Môi trường Dữ liệu Giả lập & Quy tắc Thực thi UAT

- **Môi trường dữ liệu giả lập chuẩn:** Tối thiểu `2` khách hàng (`KH-01`, `KH-02`), `2` hub (`Hub Đông HP`, `Hub Quảng Yên`), `2` đối tác nguồn (`DT-A`, `DT-B`) và hồ sơ kỹ năng có phiên bản. Tuyệt đối **không dùng dữ liệu thật chưa ẩn danh** khi kiểm thử chức năng/hiệu năng (`SEC-04`).
- **Thông tin bắt buộc ghi nhận mỗi lượt chạy:** Phiên bản L3, tài khoản & vai trò thực thi (`ACT-*`), dữ liệu đầu vào, kết quả thực tế, hiện vật đối chứng (`receipt_id`, `approval_id`, `audit_id`, `checksum`), mã lỗi (nếu thất bại) và người xác nhận nghiệp vụ (Kinh doanh, Vận hành, Tài chính, GMD, Pháp chế, IT).
- **Ký hiệu `[CHỜ XÁC NHẬN]`:** Các test case chịu tác động của tham số chưa chốt (`A01-3`, `A02-5`, `A04-4`, `A04-5`, `A05-1`, `A05-3`, `A05-4`, `A07-2`) ghi rõ điều kiện rẽ nhánh theo phương án đề xuất và điều kiện chốt trước pilot/go-live.

---

## U01 · CRM và Phiên bản JD (CRM-01..04)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U01-01** | Dương | `UC-01` (`CRM-01`) | `ACT-01` tạo `KH-01`, `site` thuộc `Hub Đông HP`, `customer_contacts` và `campaigns`; thử đọc bằng tài khoản thuộc `Hub Quảng Yên`. | Tài khoản `ACT-01` có `scope_grants` cho `Hub Đông HP`. | Tạo thành công `customers`, `sites`, `customer_contacts` (tách khỏi `users`), `campaigns`. Tài khoản `Hub Quảng Yên` bị từ chối xem (`DENY`). |
| **TC-U01-02** | Dương | `UC-02`, `UC-08` (`CRM-02`, `CRM-04`) | Tạo JD `v1` (`CONFIRMED`), tiếp nhận hồ sơ `UV-A` đang phỏng vấn (`interview_appointments` gắn `v1`). Tạo JD `v2` trình duyệt `CONFIRMED`, duyệt chuyển `UV-A` sang `v2`. | `workspace_documents` hợp lệ; `UV-A` đang ở `INTERVIEWING`. | `v1` chuyển `SUPERSEDED` (`v1.superseded_by = v2`), `v2` = `CONFIRMED`. Lịch sử cũ của `UV-A` giữ `jd_version_id = v1`; `application_jd_migrations` ghi nhận chuyển sang `v2`. |
| **TC-U01-03** | Âm | `UC-02` (`CRM-02`, `A01-3`) | `ACT-01` tự bấm phê duyệt JD `v1` do chính mình lập; thử dùng bản `v2` đang `DRAFT` / `PENDING_CONFIRMATION` để mở tuyển. | `approvals.requested_by = user_BD`. `[ĐÃ CHỐT (09/12/2026) — A01-3]` cấu hình `ACT-12` duyệt cuối hoặc `ACT-03` được ủy quyền. | Trigger `trg_approval_steps_maker_checker` chặn tự duyệt (`RAISE EXCEPTION`). `v1` giữ nguyên `CONFIRMED`; bản `v2` chưa duyệt không được sử dụng để tuyển. |
| **TC-U01-04** | Âm | `UC-03` (`CRM-03`) | `ACT-01` tạo `publication_drafts` từ `jd_versions` chưa `CONFIRMED`, hoặc cố chèn trường nội bộ (đơn giá khách, ghi chú nội bộ) ngoài `allowed_fields`. | JD ở `DRAFT` hoặc payload có trường cấm. | Hệ thống từ chối tạo/gửi nháp (`400/422`), bảo đảm trường nội bộ không lọt vào `publication_drafts`. |
| **TC-U01-05** | Dương | `UC-02`, `UC-04`, `UC-10`, `UC-26` (`CRM-04`) | Chuyển `requisitions.status` từ `OPEN` sang `PAUSED` hoặc `CLOSED` khi đang có tin Web `PUBLISHED` và phân đơn VMS mở; sau đó đối tác gửi `referrals` mới. | Đơn tuyển đang đăng Web và phân đơn VMS. | Tin Web tự động chuyển `REVOKED` (ngừng nhận hồ sơ), `allocations` tự động đóng/tạm dừng, và lượt `referrals` đến muộn bị đẩy vào `exception_queue`. |

---

## U02 · Tuyển dụng và Xác nhận D1 (ATS-01..04)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U02-01** | Dương | `UC-06` (`ATS-01`, `DL-01`) | Một ứng viên (cùng `person_id`) nộp 2 lần cho 2 đơn tuyển khác nhau; tiếp nhận 1 hồ sơ dùng chung SĐT đại lý chưa đủ định danh. | `person_pii` có `phone_hash` trùng. | 1 `person_id` (UUID, không dùng SĐT làm PK) gắn với 2 `applications`. Hồ sơ thiếu căn cứ tạo `persons.identity_status = PENDING`, `applications.application_status = PENDING_VERIFICATION` + `duplicate_candidates`. |
| **TC-U02-02** | Dương | `UC-06` (`ATS-02`) | `ACT-04` đề nghị gộp 2 hồ sơ trùng (`target_person_id`, `old_person_id`), `ACT-12` duyệt; sau đó thử tách lại (hoàn tác gộp nhầm). | Hai `persons` có `applications` và `referrals` riêng. | Gộp tạo `person_merge_history` + `person_merge_items`, giữ nguyên `applications`/`referrals`, đánh dấu bản bị gộp `MERGED`. Tách lại đặt `is_reverted = true`, `reverted_by_approval_id` và hoàn trả đúng bản ghi con. |
| **TC-U02-03** | Dương | `UC-07` (`ATS-03`) | Sàng lọc → hẹn phỏng vấn lần 1 → đánh dấu `NO_SHOW` → hẹn lại lần 2 (`rescheduled_from_id`) → ghi đạt → phát hành Offer → `OFFER_ACCEPTED`. | `applications.application_status = RECEIVED`. | Giữ đủ 2 dòng `interview_appointments` nối qua `rescheduled_from_id`; `application_status_history` lưu đủ `jd_version_id` từng bước; cuối cùng `applications.application_status = OFFER_ACCEPTED`. |
| **TC-U02-04** | Âm | `UC-07`, `UC-09` (`ATS-03`) | Thử chuyển thẳng ứng tuyển đang ở `REJECTED`, `WITHDRAWN`, `OFFER_EXPIRED`, `NO_SHOW` chưa hẹn lại hoặc `MERGED` sang `D1_CONFIRMED`. | Hồ sơ ở một trong 5 trạng thái kết thúc. | Máy trạng thái và API từ chối (`409 Conflict`), tuyệt đối không cho tạo `d1_proposals` hay `placements`. |
| **TC-U02-05** | Dương | `UC-09` (`ATS-04`, `A01-5`) | `ACT-05` nhập hộ (`on_behalf_of`) đề nghị D1 với `customer_confirmed_by` thuộc `customer_contacts`, `evidence_id` và `d1_date = 01/03/2027`; `ACT-02` duyệt chéo; gửi lại cùng `idempotency_key`. | `OFFER_ACCEPTED`; `ACT-02 <> ACT-05`. `[ĐÃ CHỐT (11/12/2026) — A01-5]` SLA & chứng cứ tối thiểu. | Tạo duy nhất `1` `placements`, `1` `cohort_members` (`origin_d1_date = 01/03/2027`) và kích hoạt `UC-16`. Gửi lại cùng `idempotency_key` trả về đúng `placement_id` cũ, không sinh lần việc thứ hai. |
| **TC-U02-06** | Âm | `UC-09` (`ATS-04`) | (a) `ACT-05` tự duyệt D1 của mình; (b) lập D1 khi `customer_confirmed_by` không thuộc `customer_contacts`; (c) sửa `d1_date` không qua `ACT-12`. | Quy tắc Maker-checker & phân quyền sửa D1. | (a) Bị trigger CSDL chặn; (b) bị từ chối; (c) sửa D1 / thiếu chứng cứ tối thiểu bắt buộc định tuyến tới `ACT-12` (`approvals`). |

---

## U03 · Quản trị Nguồn tuyển VMS (VMS-01..04)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U03-01** | Dương / Âm | `UC-10` (`VMS-01`, `A04-3`) | Tạo `partners`, `partner_capabilities` có `evidence_id`, `partner_terms` trình duyệt và `allocations`; thử tạo `partner_terms` thứ 2 chồng khoảng `[effective_from, effective_to)`. | `A04-3` giữ VMS nội bộ 100% ở GĐ1. | `partner_terms` hợp lệ kích hoạt sau duyệt; bản ghi chồng khoảng bị Exclusion Constraint `excl_partner_terms_no_overlap` từ chối; tài khoản đối tác ngoài không đăng nhập được UI nội bộ. |
| **TC-U03-02** | Dương | `UC-11`, `UC-06` (`VMS-02`, `ATS-02`) | `DT-A` và `DT-B` cùng gửi ứng viên `UV-X` trên cùng đơn tuyển (hoặc phát sinh sau khi gộp người ở `UC-06`). | Hai `referrals` hợp lệ cho `(person_id, requisition_id)`. | Hệ thống **giữ nguyên cả 2 bản ghi `referrals`** và `source_attributions`, tự động mở 1 `source_disputes (OPENED)` + 2 `dispute_claims`, và chuyển `charges` liên quan sang `ON_HOLD`. |
| **TC-U03-03** | Dương | `UC-11` (`VMS-03`, `A04-2`, `A04-4`) | Thẩm định tranh chấp (`ACT-01`/`ACT-03` theo chốt `A04-4`) và `ACT-12` duyệt `attribution_decisions` chọn `DT-A` thắng với `rule_version_id` và `evidence_id`. | `source_disputes = OPENED`. `[ĐÃ CHỐT (09/12/2026) — A04-2, A04-4]`. | `source_disputes = DECIDED`; `referrals` của `DT-B` (bên thua) vẫn được giữ nguyên lịch sử; khi mở lại (`REOPENED`) phải tạo `approvals` mới và ghi `audit_logs`. |
| **TC-U03-04** | Dương | `UC-12` → `UC-20` (`VMS-04`) | Sau khi `DT-A` thắng và `UV-X` đạt D1, VMS chuyển quyền hưởng sang Thương mại (`UC-12` «include» `UC-20`); thử kích hoạt lại cho `DT-B`. | `source_disputes = DECIDED`, `partner_terms` hiệu lực. | Sinh **duy nhất 1** bản ghi `charges (direction = PAYABLE_PARTNER, charge_status = DOCUMENT_REVIEW)` cho `DT-A`; `DT-B` bị chặn ở Thương mại qua `entitlement_key` (VMS không tự ghi bảng `charges`). |

---

## U04 · Hộ chiếu, Rubric và Job Fit (HC-01..04)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U04-01** | Dương / Âm | `UC-13`, `UC-31` (`HC-01`) | Cập nhật kỹ năng trên `worker_passports` kèm `evidences` có `valid_to = hôm qua` và `valid_to = tháng sau`; chạy kiểm tra hết hạn. | `evidences` có `valid_to < CURRENT_DATE`. | Bằng chứng quá hạn tự động chuyển trạng thái hết hiệu lực và bị loại khỏi `v_job_fit_eligible_evidences`, giữ nguyên lịch sử thay đổi kỹ năng. |
| **TC-U04-02** | Dương | `UC-14`, `UC-27` (`HC-02`, `A06-1`) | Chấm điểm `job_value_scores` theo Rubric `v1` (mô phỏng `25/25/25/25`, tổng 100 điểm), sau đó nâng và duyệt Rubric `v2` (Exclusion Constraint không chồng khoảng). | `[ĐÃ CHỐT (11/12/2026) — A06-1]` dùng `25/25/25/25` cho UAT. | Bản chấm cũ tiếp tục gắn `rubric_id = v1` và `rule_version_id` cũ; bản `v1` chuyển `SUPERSEDED`; chỉ Rubric đã `APPROVED` mới áp dụng tham chiếu lương. |
| **TC-U04-03** | Dương | `UC-15`, `UC-35` (`HC-03`, `A06-2`) | Duyệt `job_fit_rule_sets`, chấm Job Fit cho ứng viên thiếu 1 bằng chứng thuộc tiêu chí bắt buộc (`MANDATORY`) và đạt tiêu chí ưu tiên (`PREFERRED`). | Bộ quy tắc `ACTIVE`; ứng viên thiếu 1 chứng chỉ. | `job_fit_result_items` tách rõ từng dòng `MANDATORY`, `PREFERRED`, `MISSING_EVIDENCE` kèm `explanation` nêu rõ tiêu chí thiếu bằng chứng thay vì đánh rớt mơ hồ. |
| **TC-U04-04** | Dương | `UC-15` (`HC-03`) | `ACT-03` thực hiện xét lại kết quả Job Fit có ghi lý do (`job_fit_reviews`) đối với trường hợp có yếu tố đặc thù. | Đã có `job_fit_results` tự động. | Tạo bản ghi `job_fit_reviews` (`review_version`, `review_result`, `review_reason`, `reviewer_id`), bảo toàn nguyên vẹn kết quả chấm tự động ban đầu. |
| **TC-U04-05** | Âm / Bảo mật | `UC-15`, `UC-28` (`HC-04`) | Tạo `evidences` từ vụ việc khiếu nại (`allowed_use = SUPPORT_ONLY` / `RESTRICTED` / `UNCLASSIFIED`) và chấm `quality_results` (`UC-28`), sau đó chạy chấm Job Fit (`UC-15`). | Có bằng chứng hỗ trợ & chất lượng tuyển dụng. | `v_job_fit_eligible_evidences` loại bỏ **100%** chứng cứ `SUPPORT_ONLY`, `RESTRICTED`, `UNCLASSIFIED`; 3 nhóm dữ liệu (`job_value_scores`, `job_fit_results`, `quality_results`) tách bảng độc lập. |

---

## U05 · Lịch Dx và Chuyển việc (VL-01..03)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U05-01** | Dương | `UC-09`, `UC-16` (`VL-01`, `A05-1`) | Kích hoạt D1 ngày `01/03/2027` (`cohort_members.origin_d1_date`); Scheduler sinh lịch `D7`, `D30`, `D60`, `D90`; chạy lại Scheduler lần 2. | `[ĐÃ CHỐT (11/12/2026) — A05-1]` nhóm D1 tạm dùng. | `D7 = 07/03/2027`, `D30 = 30/03/2027`, `D60 = 29/04/2027`, `D90 = 29/05/2027` (`DATE` VN). Chạy lại bị chặn trùng bởi `uq_checkpoints_member_type_age`. |
| **TC-U05-02** | Dương | `UC-16` (`VL-01`) | Ghi nhận `employment_events` là nghỉ phép có xác nhận (`05/03/2027`–`08/03/2027`), và ghi nhận sự kiện quá ngày dự án thứ `180`. | Đang có `placements` và `checkpoints`. | Ngày nghỉ phép **không làm dịch `due_date` của D30 (`30/03/2027`)** và vẫn duy trì quan hệ việc làm; mốc cá nhân sau ngày `180` tiếp tục sinh `tasks`. |
| **TC-U05-03** | Dương | `UC-16` (`VL-01`, `A05-3`) | Thực hiện chuyển việc nội bộ sang `site_id` khác qua `placement_transitions` (`ACT-12` duyệt); thử trường hợp chuyển sang DN ngoài. | `[ĐÃ CHỐT (09/12/2026) — A05-3]` cấu hình `transfer_rule` cùng `customer_id`. | Chuyển nội bộ tạo `placement` mới + `placement_transitions`, **giữ nguyên `cohort_member_id` và `origin_d1_date`**, không sinh trùng mốc `Dx`. Chuyển DN ngoài chỉ ghi `employment_events`, không tạo `placement`. |

---

## U06 · Đối soát K03A/K03B (VL-02..03)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U06-01** | Dương | `UC-17` (`VL-02`, `VL-03`) | Chạy ví dụ chuẩn `A`, `B`, `C` tại D30 (`as_of = 31/03/2027`): `A` còn làm tại khách cũ (2 phía khớp); `B` sang DN khác có xác minh (`effective_date <= 30/03/2027`); `C` tự khai đính kèm tệp chưa xác minh (`I17`). | 3 thành viên đủ tuổi tại D30; dữ liệu nhập hộ ghi đủ `submitted_by`, `channel`, `(observer_type, person_id)` (`ERD-12`). | `A`: `K03A=ACHIEVED`, `K03B=ACHIEVED`; `B`: `K03A=NOT_ACHIEVED`, `K03B=ACHIEVED`; `C`: `K03A=NOT_ACHIEVED`, `K03B=PENDING_VERIFICATION`. Tổng hợp: **`K03A = 1/3`**, **`K03B = 2/3`** + **`1` chờ xác minh**. |
| **TC-U06-02** | Dương | `UC-17` (`VL-02`, `VL-03`) | Kiểm tra tập có thành viên chưa đủ tuổi tại `as_of` (`due_date > as_of`) và tập có mẫu số đủ tuổi = `0`. | Thêm `UV-D` có `D30 > as_of`; hoặc lọc nhóm có 0 thành viên đủ tuổi. | `UV-D` tách riêng nhóm **`NOT_MATURE`** (ngoài mẫu số); nhóm có mẫu số = `0` hiển thị **`NOT_APPLICABLE`**. |
| **TC-U06-03** | Âm | `UC-17` (`VL-03`, `A05-4`) | (a) Hai phía bất đồng (`DISCREPANCY`) hoặc dữ liệu thu sau D30 có `employment_effective_date > due_date`; (b) người nhập `entered_by` tự duyệt kết luận ngoại lệ. | `[ĐÃ CHỐT (09/12/2026) — A05-4]` cơ chế tự xác nhận khi hai phía khớp. | (a) `DISCREPANCY` nằm trong mẫu số đủ tuổi ở nhóm chưa xác minh; `employment_effective_date > due_date` không được tính đạt tại `Dx`. (b) Trigger `trg_approval_steps_maker_checker` chặn `entered_by = approver_id`. |
| **TC-U06-04** | Dương | `UC-17`, `UC-20` (`VL-03`) | Sửa kết luận `K03A` (tạo `conclusion_version` mới) cho trường hợp đã xuất hóa đơn (`INVOICED`) tại `UC-20`. | Đã có `charges` ở trạng thái `INVOICED`. | Tạo phiên bản `checkpoint_conclusions` mới và tự động kích hoạt `charge_adjustments (POST_INVOICE_CORRECTION)` trình duyệt, không sửa đè `charges` cũ. |

---

## U07 · Vụ việc Hỗ trợ và Khiếu nại (VL-04)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U07-01** | Dương / Âm | `UC-18` (`VL-04`) | `ACT-05` nhập hộ vụ việc khiếu nại (`support_cases`, `intake_channel`, `recorded_by`, `severity`), giao `ACT-03` xử lý, đóng (`CLOSED`), thử mở lại (`REOPENED`) bỏ trống lý do, rồi nhập lý do hợp lệ. | NLĐ có `placement_id` hoặc `person_id`. | Mở lại không có lý do bị từ chối; nhập lý do tạo `case_events` và chuyển `CLOSED → REOPENED`. Bằng chứng gắn `allowed_use = SUPPORT_ONLY` / `RESTRICTED`. |
| **TC-U07-02** | Âm / Bảo mật | `UC-18` (`VL-04`, `HC-04`) | Dùng tài khoản Tuyển dụng (`ACT-04`) không thuộc nhiệm vụ vụ việc thử đọc `support_cases`, tải tệp bằng chứng khiếu nại và chạy chấm Job Fit (`UC-15`). | `ACT-04` không nằm trong `scope_grants` của vụ việc. | `ACT-04` bị chặn `DENY` (HTTP 403) và ghi `audit_logs (DENY)`; chứng cứ vụ việc hoàn toàn không xuất hiện trong View Whitelist Job Fit. |
| **TC-U07-03** | Dương | `UC-30`, `UC-21` (`VL-04`, `TM-03`, `A08-1`) | Từ vụ việc hỗ trợ lập đề nghị mua dịch vụ riêng ngoài phúc lợi khách (`UC-30`), qua Tài chính (`ACT-10`) thẩm định và `ACT-12` duyệt chi. | `[ĐÃ CHỐT (11/12/2026) — A08-1]` hạn mức duyệt chi. | Ghi nhận `costs` với `borne_by = 'NEVANTA'`, `evidence_id` / `approvals`, tách biệt hoàn toàn với phúc lợi `borne_by = 'CUSTOMER'`. |

---

## U08 · Hợp đồng, Đề nghị phí chống trùng và Chi phí (TM-01..03)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U08-01** | Dương / Âm | `UC-19` (`TM-01`) | Tạo 2 hợp đồng có quy tắc bonus khác nhau (`ADDITIVE` vs `REPLACE`); thử tạo `fee_rules` chồng khoảng hiệu lực, hoặc chọn `eligible_metric = K03B`, hoặc dùng quy tắc đang `DRAFT`. | `[ĐÃ CHỐT (11/12/2026) — A04-1]` dùng đơn giá giả lập. | Quy tắc chồng khoảng bị Exclusion Constraint chặn; `eligible_metric = K03B` bị chặn ngay khi cấu hình; quy tắc `DRAFT` không được tính phí. |
| **TC-U08-02** | Dương / Âm | `UC-20` (`TM-02`, `A02-5`) | Sinh `charges (RECEIVABLE_CUSTOMER)` cho `START` và `K03A`, sau đó thử sinh trùng cho cùng `(direction, object_ref_id, fee_type, milestone)`; kiểm tra khi `K03B` đạt tự tìm ở DN khác. | `[ĐÃ CHỐT (09/12/2026) — A02-5]` cột nguồn `entitlement_key`. | Partial Unique Index chặn tạo khoản thứ 2 cùng `entitlement_key`; `K03B` tự tìm **tuyệt đối không phát sinh phí** tại khách cũ. |
| **TC-U08-03** | Dương | `UC-12`, `UC-20` (`TM-02`, `ERD-06`, `ERD-09`) | (a) Quy nguồn `PAYABLE_PARTNER` từ `UC-12` và lập lệnh chi; (b) `stacking_mode = REPLACE` khi đạt D60 thay thế D30. | `charges.charge_status` hỗ trợ `PAYMENT_ORDERED`. | (a) Khoản `PAYABLE_PARTNER` đi qua `DOCUMENT_REVIEW → APPROVED → PAYMENT_ORDERED → SETTLED` (không dùng `INVOICED`). (b) D30 cũ ghi `superseded_by_charge_id = D60.charge_id` (`CANCELLED` hoặc sinh `charge_adjustments`). |
| **TC-U08-04** | Dương | `UC-16`, `UC-20` (`TM-02`) | Lao động nghỉ việc trước hạn bảo hành (`warranty_days = 15 ngày`, nghỉ ngày `10`) và một trường hợp nghỉ sau hạn bảo hành (`ngày 20`). | Có `charges (START)` đã ghi nhận. | Nghỉ ngày `10` tự động tạo `charge_adjustments (WARRANTY_REFUND)` trình `ACT-10`/`ACT-12` duyệt; nghỉ ngày `20` không hoàn phí Start. |
| **TC-U08-05** | Dương | `UC-21` (`TM-03`) | Ghi nhận `costs` gắn `evidence_id`, `borne_by = NEVANTA` và chạy `cost_allocations` theo 2 mẫu số `START` và `RETENTION`. | Có `cost_allocation_rules` hiệu lực. | `cost_allocations` xuất chi phí / `1 start` và / `1 lao động giữ việc` truy ngược từng `placement_id`; chi phí thiếu chứng từ bị chặn vào kỳ chốt. |

---

## U09 · Báo cáo, Khóa kỳ và Điều chỉnh sau khóa (TM-04..05)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U09-01** | Dương / Âm | `UC-36`, `UC-22` (`TM-04`) | SPD (`ACT-17`) nhập `kpi_targets` (1 bản `DRAFT`, 1 bản được `ACT-12` duyệt); mở báo cáo tác nghiệp và báo cáo quý (`D05`). | `[ĐÃ CHỐT (11/12/2026) — A05-6]` & `ERD-13`. | Chỉ `kpi_targets` đã duyệt hiển thị trên báo cáo chính thức; bản `DRAFT` bị ẩn; tách rõ số chỉ tiêu kế hoạch với số thực đạt & 4 trạng thái `K03A`/`K03B`. |
| **TC-U09-02** | Dương / Âm | `UC-22` (`TM-05`, `INT-04`, `A04-5`) | Khóa riêng bản chốt `QUARTERLY_KPI` và bản chốt Thương mại (`COMMERCIAL` / `CUSTOMER_BILLING` theo `A04-5`); thử sửa trực tiếp (`UPDATE`/`DELETE`) bản ghi đã `LOCKED`. | `[ĐÃ CHỐT (09/12/2026) — A04-5]`; `ACT-12` duyệt khóa. | Khóa thành công ghi `checksum`, `rule_version_id`, `locked_by <> approver_id` và phát 2 feed tách biệt qua `event_outbox`. Mọi lệnh sửa/xóa bản `LOCKED` bị từ chối tuyệt đối. |
| **TC-U09-03** | Dương | `UC-22` (`TM-05`) | Sau khi khóa kỳ gốc `LOCKED`, nhận chứng từ bổ sung đến muộn và lập điều chỉnh sau khóa (`snapshot_adjustments`) được `ACT-12` duyệt. | Có `period_snapshots` gốc ở trạng thái `LOCKED`. | Tạo bản `period_snapshots` mới trỏ `parent_snapshot_id` về bản gốc + `snapshot_adjustments`. Tái tạo được **nguyên vẹn cả bản gốc và bản điều chỉnh**, truy rõ chênh lệch và người duyệt. |
| **TC-U09-04** | Dương | `UC-29` (`TM-05`, `D10`, `Q12`) | Dùng tài khoản Kiểm tra độc lập (`ACT-13`) truy vết ngược từ `snapshot_lines` của bản gốc và bản điều chỉnh về dữ liệu nguồn. | `ACT-13` có `scope_grants` read-only. | Truy vết đầy đủ: `snapshot_lines → charges/checkpoint_conclusions → rule_versions → approvals/approval_steps → workspace_documents`, khớp `checksum`. |

---

## U10 · Website Việt–Anh và Ứng tuyển (WEB-01..04)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U10-01** | Dương | `UC-03`, `UC-04` (`WEB-01`, `WEB-02`) | Biên tập cặp tin tuyển VI & EN chung `content_group_id` từ `publication_drafts`, gắn `web_assets` còn hạn bản quyền, qua Pháp chế (`ACT-11`) rà soát và `ACT-12` duyệt xuất bản. | `[ĐÃ CHỐT (11/12/2026) — A07-1]` danh mục trường công khai. | Cả bản VI và EN đạt `PUBLISHED`, liên kết đồng bộ qua `content_group_id`; không có trường JD nội bộ hay bản nháp chưa duyệt ở cổng công khai. |
| **TC-U10-02** | Âm | `UC-04` (`WEB-04`) | (a) Gây lỗi phát hành bản `v2` (`PUBLISH_FAILED`) khi bản `v1` đang `PUBLISHED`; (b) thu hồi bản tin hoặc cho `valid_to` / `web_assets.rights_expire_at` hết hạn. | Bản `v1` đang `PUBLISHED`. | (a) Lỗi `PUBLISH_FAILED` giữ nguyên bản `v1` đang công bố; (b) thu hồi/hết hạn ẩn ngay nội dung trên Website, cập nhật `publication_events` và cảnh báo GMD. |
| **TC-U10-03** | Dương | `UC-05` (`WEB-03`, `INT-01`, `ERD-10`) | Ứng viên xem tin công khai, tích đồng ý thông báo `I18` (`notice_version`), điền biểu mẫu và đính kèm CV; gửi lại đúng `receipt_idempotency_key` đó. | Tin đang `PUBLISHED` & `now() <= valid_to`. `[ĐÃ CHỐT (09/12/2026) — A07-2]`. | Tạo `consents (person_id = NULL)` và `application_submissions`, trả `receipt_id`. Tệp CV lưu tại Secure Vault nội bộ. Gửi lại cùng `idempotency_key` trả đúng `receipt_id` cũ. |
| **TC-U10-04** | Âm | `UC-05` (`WEB-03`) | Thử nộp hồ sơ vào tin đã `REVOKED`/`EXPIRED`, bỏ trống tích đồng ý `I18`, gửi tệp sai định dạng/quá dung lượng/chứa mẫu mã độc EICAR, hoặc vượt Rate Limit. | Edge/WAF và validator `INT-01`. | Bị chặn ngay tại biên với mã lỗi xử lý được, không tạo `application_submissions` rác và không cho tải tệp lên vùng công khai. |
| **TC-U10-05** | Dương | `UC-04` (`WEB-01`, `WEB-02`) | Tạo và xuất bản trang nội dung tĩnh Việt–Anh (giới thiệu NECIMATECH / chính sách `I18`) với `web_contents.draft_id = NULL`. | Quyền `ACT-09`, `ACT-11`, `ACT-12`. | Trang tĩnh xuất bản độc lập thành công dù không gắn `jd_versions`, lưu đủ `publication_events`. |

---

## U11 · Phân quyền 5 chiều, DLP và Kiểm soát (SEC-01..03, SEC-07)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U11-01** | Âm / Bảo mật | `UC-23` (`SEC-01`) | Dùng tài khoản `Hub Đông HP` gọi trực tiếp API, thanh tìm kiếm, tải tệp `workspace_documents` và báo cáo chứa dữ liệu của `Hub Quảng Yên` hoặc tài liệu cấp bảo mật cao hơn. | 2 khách/2 hub với `classification_levels` khác nhau. | Máy chủ kiểm tra 5 chiều từ chối đồng nhất (`403 DENY`) trên cả 5 điểm: UI, API, tìm kiếm, tải tệp, báo cáo; ghi `audit_logs (result = 'DENY')`. |
| **TC-U11-02** | Âm / Bảo mật | `UC-29` (`SEC-01`, `D10`) | Dùng tài khoản Kiểm tra độc lập (`ACT-13`) thử thực hiện các hành động ghi/sửa/xác nhận/duyệt/khóa/xuất ngoài phạm vi. | `ACT-13` chỉ có quyền `READ` theo `scope_grants`. | Cho phép `READ` và truy vết chứng cứ trong phạm vi cấp; mọi hành động ghi/sửa/duyệt/khóa/xuất trái phép bị chặn `DENY` và ghi `audit_logs`. |
| **TC-U11-03** | Dương / Âm | `UC-37` (`SEC-01`, `SEC-02`, `SEC-05`, `A02-3`) | Yêu cầu xuất báo cáo chứa PII / vượt ngưỡng `A02-3`: (a) chưa có `ACT-12` duyệt; (b) đã có `ACT-12` duyệt; (c) thử xuất vượt phạm vi `scope_grants`. | `[ĐÃ CHỐT (11/12/2026) — A02-3]` ngưỡng xuất dữ liệu. | (a) & (c) Bị chặn; (b) xuất thành công tệp đã che trường ngoài phạm vi và ghi `audit_logs` đầy đủ người duyệt, mục đích, số dòng. |
| **TC-U11-04** | Dương / Âm | `UC-38` (`SEC-01`, `SEC-02`) | Kiểm tra tách biệt `ACT-14` (IT Admin) với `ACT-12` (Trưởng dự án) khi cấp quyền & kiêm nhiệm: `ACT-14` thử tự cấp quyền nghiệp vụ không qua `approvals`; cấp quyền kiêm nhiệm có `effective_to`. | Vòng đời `roles`, `permissions`, `role_permissions`, `role_assignments`, `scope_grants`. | `ACT-14` bị chặn nếu thiếu `approvals = APPROVED` từ `ACT-12`; quyền kiêm nhiệm tự hết hiệu lực khi quá `effective_to`. |
| **TC-U11-05** | Dương / Bảo mật | `UC-23`, `UC-38` (`SEC-03`) | Kiểm tra MFA bắt buộc cho tài khoản đặc quyền (`mfa_enabled`), tách biệt tài khoản dịch vụ (`api_clients` `SERVICE`) và thu hồi quyền khi người dùng đang giữ phiên đăng nhập / liên kết tệp mở. | Phiên đăng nhập và token API đang hoạt động. | Tài khoản đặc quyền không có MFA bị từ chối; ngay khi thu hồi `role_assignments` / `scope_grants`, phiên làm việc, token và liên kết tệp bị từ chối tức thì. |
| **TC-U11-06** | Dương / Âm | `UC-23` (`SEC-07`) | Cấp một ngoại lệ bảo mật trên sổ kiểm soát (`access_policies`) có lý do, người duyệt (`ACT-12`) và `expires_at`; kiểm thử trong hạn và sau khi quá hạn `expires_at`. | Bản ghi ngoại lệ có thời hạn. | Trong hạn: cho phép đúng phạm vi ngoại lệ và ghi log; quá `expires_at`: tự động đóng ngoại lệ và từ chối truy cập ngay lập tức. |

---

## U12 · Mã hóa, Nhật ký, Vòng đời Dữ liệu và I18 (SEC-04..06, DL-01..04)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U12-01** | Bảo mật | `UC-06`, `UC-23`, `UC-33` (`SEC-04`, `DL-01`) | Kiểm tra cấu hình TLS truyền tải, mã hóa `person_pii` (`encrypted_phone`, `encrypted_national_id`) và dữ liệu môi trường kiểm thử/tách môi trường. | Bảng `person_pii` và cấu hình môi trường test. | Dữ liệu nhạy cảm trong DB được mã hóa/băm; môi trường test dùng dữ liệu giả lập hoặc khử định danh; không dùng SĐT làm khóa chính. |
| **TC-U12-02** | Bảo mật | `UC-02`, `UC-22`, `UC-23` (`SEC-05`, `DL-02`) | Kiểm tra `audit_logs` khi duyệt, khóa kỳ, xuất dữ liệu, đổi quyền và từ chối truy cập; thử `UPDATE`/`DELETE` hoặc sửa chuỗi băm `prev_hash`/`record_hash` trong `audit_logs`. | Đã phát sinh chuỗi giao dịch `audit_logs`. | `audit_logs` lưu đủ `effective_at`/`received_at`/`updated_at`/`locked_at`, `rule_version_id`, `masked_diff` (không lộ PII thô). Mọi thao tác sửa log bị chặn hoặc bị phát hiện sai lệch `record_hash`. |
| **TC-U12-03** | Dương / Âm | `UC-26` (`DL-03` — *đồng bộ `GAP-12`*) | Gửi dữ liệu lô có dòng sai định dạng, thiếu mã hoặc xung đột vào `UC-26`; kiểm tra trạng thái các bản ghi lỗi đối với báo cáo KPI/Thương mại. | Lô `INT-03` / sự kiện `INT-05` có lỗi. | Dòng lỗi vào `exception_queue` kèm `error_code`, `owner_id`, `due_at`; dữ liệu chờ xác minh không được tính làm số liệu chắc chắn trên KPI/phí. |
| **TC-U12-04** | Dương / Âm | `UC-24` (`SEC-06`, `A03-1..03`) | NLĐ (qua nhập hộ `on_behalf_of`) gửi `data_requests` xem/sửa/xóa và rút `consents`; thử xử lý cho hồ sơ đã nằm trong `period_snapshots (LOCKED)` và hồ sơ chưa khóa kỳ. | `[ĐÃ CHỐT (11/12/2026) — A03-1..03]` chính sách `I18`, `due_at`, `retention_policies`. | Bắt buộc xác minh danh tính trước khi xử lý; xóa/che PII trên đủ `6` vị trí lưu (`person_pii`, `application_submissions`, `checkpoint_observations`, `support_cases`, `workspace_documents`, nhật ký `Backups`); bản chốt `LOCKED` được **ẩn danh hóa** (không phá vỡ số liệu khóa kỳ); rút consent chặn chấm Job Fit mới. |
| **TC-U12-05** | Dương / Âm | `UC-32` (`DL-04`) | Chạy quy trình chuyển dữ liệu thật (`UC-32`): (a) thử chuyển khi Pháp chế chưa duyệt `I18`; (b) chuyển sau khi duyệt `I18` và tạo backup điểm chốt; (c) giả lập lệch `1` dòng / lộ quyền sau chuyển. | Công cụ chuyển lô `integration_batches` & backup điểm chốt. | (a) Bị chặn cứng; (b) khớp 100% số dòng, liên kết Workspace, định danh, quyền `SEC-01`; (c) kích hoạt quay lui (`rollback`) về backup điểm chốt. |

---

## U13 · Tích hợp Batch, Event và Workspace (INT-01..05)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U13-01** | Dương | `UC-05` (`INT-01`, `GAP-13`) | Gửi hồ sơ qua `INT-01` từ Website, đối chiếu `receipt_id`, `correlation_id` từ biên nhận về tới `application_submissions` (và `event_outbox` nếu bật chế độ bất đồng bộ). | Website ↔ L3 `INT-01`. | Tra cứu xuyên suốt được từ `receipt_id` tới hồ sơ ATS bằng `correlation_id`; không lộ PII thô trong log giao nhận. |
| **TC-U13-02** | Dương | `UC-26` (`INT-03`, `DL-03`) | Nhập lô `INT-03` gồm `10` dòng (`7` hợp lệ, `2` lỗi định dạng, `1` xung đột); gửi lại chính lô đó và sửa `2` dòng lỗi rồi xử lý lại. | File/API batch chuẩn có `batch_id`, `line_no`, `source_row_key`. | Lần 1: `total_records = 10`, `success = 7`, `failed = 3` (đẩy `exception_queue` có `owner_id`, `due_at`). Chạy lại không nhân bản `7` dòng đã `SUCCESS`; sửa và xử lý lại thành công các dòng lỗi. |
| **TC-U13-03** | Dương / Âm | `UC-26` (`INT-05`) | Gửi sự kiện vào `event_inbox`: (1) gửi lại đúng `(source_system, event_id)` + **cùng `payload_hash`**; (2) gửi lại đúng `(source_system, event_id)` + **khác `payload_hash`**. | Ràng buộc `uq_event_inbox_source_event`. | (1) Trả lại kết quả xử lý cũ (idempotent); (2) đánh dấu xung đột và đẩy sang `exception_queue` không ghi đè dữ liệu nghiệp vụ. |
| **TC-U13-04** | Dương / Âm | `UC-25` (`INT-02`, `A02-2`) | Chạy đồng bộ `INT-02` khi một tệp bằng chứng trên Google Workspace bị di chuyển thư mục, xóa hoặc thu hồi quyền truy cập. | `[ĐÃ CHỐT (11/12/2026) — A02-2]` cấu trúc Workspace & tần suất đồng bộ. | `workspace_documents.permission_status` cập nhật mất quyền, đẩy cảnh báo sang `exception_queue` và `UC-31`, không làm hỏng dữ liệu L3 khi Workspace gián đoạn tạm thời. |
| **TC-U13-05** | Dương | `UC-22` (`INT-04`) | Sau khi khóa kỳ `UC-22`, kiểm tra `event_outbox` phát hành cho hệ thống báo cáo/tài chính. | Đã khóa cả `QUARTERLY_KPI` và `COMMERCIAL` (`A04-5`). | Phát hành **2 feed tách biệt** với đủ `period_code`, `snapshot_id`, `rule_version_id`, `as_of`, `checksum`; bản chưa `LOCKED` không được phát hành. |

---

## U14 · Hiệu năng, Sẵn sàng, Giám sát và Trải nghiệm (OPS-01..02, OPS-04, OPS-06)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U14-01** | Hiệu năng | `UC-33` (`OPS-01`, `A02-4`) | Chạy kiểm thử tải với dữ liệu giả lập đại diện `3` địa bàn (Đông HP, Tây HP, Quảng Yên), mô phỏng đỉnh truy cập chiến dịch, nhập lô và khóa báo cáo kỳ. | `[ĐÃ CHỐT (11/12/2026) — A02-4]` ngưỡng độ trễ đường cơ sở đã duyệt. | Ghi nhận thực đo độ trễ p95/p99, thời gian khóa kỳ và tỷ lệ lỗi đạt ngưỡng `OPS-01` đã chốt. |
| **TC-U14-02** | Khả dụng | `UC-33` (`OPS-02`) | Giả lập gián đoạn kết nối Google Workspace (`INT-02`) hoặc hệ thống ngoài trong `15` phút khi người dùng nội bộ vẫn tác nghiệp CRM/ATS/Việc làm. | Môi trường diễn tập tách biệt. | Webapp L3 tiếp tục vận hành các luồng nội bộ bình thường, tác vụ sync tự retry có giới hạn không mất/hỏng dữ liệu. |
| **TC-U14-03** | Giám sát | `UC-31`, `UC-33` (`OPS-04`) | Để tồn đọng bản ghi sắp hết hạn và quá hạn `due_at` trên `tasks`, `exception_queue`, `data_requests`, `evidences.valid_to`, `web_assets.rights_expire_at`; chạy Scheduler `UC-31`. | Ngưỡng tuổi hàng chờ `OPS-04`. | Quá hạn tự động chuyển `OVERDUE`/`EXPIRED`, phát thông báo nhắc việc & leo thang đến đúng vai trò quản lý; **nội dung thông báo không chứa PII thô**. |
| **TC-U14-04** | Trải nghiệm | `UC-33` (`OPS-06`, `A07-2`) | Kiểm thử thao tác thực tế theo từng vai trò trên thiết bị onsite và hiển thị Website song ngữ Việt–Anh trên các trình duyệt chuẩn (`I23`). | `[ĐÃ CHỐT (09/12/2026) — A07-2]` bộ tiêu chí thiết bị/trình duyệt `I23`. | Giao diện tiếng Việt/Anh hiển thị chuẩn xác, không vỡ bố cục, nhân viên onsite thao tác đề nghị D1/vụ việc trơn tru trong băng thông mục tiêu. |

---

## U15 · Khôi phục Thảm họa RTO/RPO và Phát hành Quay lui (OPS-03..05)

| Mã TC | Loại | Use Case / YC | Mô tả kịch bản & Bước thực thi | Điều kiện tiên quyết / Đầu vào | Kết quả mong đợi & Kiểm chứng CSDL |
| --- | --- | --- | --- | --- | --- |
| **TC-U15-01** | Phục hồi | `UC-26`, `UC-33` (`OPS-03`, `INT-05`) | Diễn tập mất khả năng nhận dữ liệu kênh tích hợp (`INT-03`/`INT-05`), sau đó khôi phục hàng chờ và gửi lại các sự kiện trong thời gian gián đoạn. | Sự kiện có `event_id` và `payload_hash`. | Mọi sự kiện bị gián đoạn được thu nhận lại đầy đủ không mất mát và không nhân bản giao dịch nhờ `event_inbox` idempotent. |
| **TC-U15-02** | DR | `UC-33` (`OPS-03`, `A02-4`) | Diễn tập sự cố CSDL và thực hiện khôi phục từ bản sao lưu; đo thực tế thời gian khôi phục (`RTO`) và mức mất dữ liệu (`RPO`). | `[ĐÃ CHỐT (11/12/2026) — A02-4]` ngưỡng RTO/RPO mục tiêu. | Thực đo đạt `RTO`/`RPO` đã chốt; đối chiếu khớp 100% số liệu `period_snapshots`, phân quyền `SEC-01`, liên kết `workspace_documents` và danh sách xóa `I18` với bản chuẩn. |
| **TC-U15-03** | Phát hành | `UC-33` (`OPS-05`) | Phát hành phiên bản L3 mới có duyệt thay đổi (`approvals`), giả lập lỗi trọng yếu sau phát hành và kích hoạt quy trình quay lui (`rollback`) cả ứng dụng và CSDL. | Môi trường staging/diễn tập và kịch bản rollback đã duyệt. | Quay lui thành công về phiên bản ổn định trước đó, toàn vẹn dữ liệu giao dịch không bị sai lệch, ghi đầy đủ `audit_logs`. |

---

## U16 · Kiểm thử Xuyên hệ thống E2E U16a & U16b (`UC-34`)

> **Bộ dữ liệu giả lập chuẩn hóa (`GAP-15` — áp dụng cho toàn bộ `TC-U16-01..06`):**
> - **2 Khách hàng / 2 Hub:** `KH-01` (`Hub Đông HP` — Phí Start = `2.000.000 đ`, Bonus D30 `K03A` = `1.000.000 đ`, bảo hành `15 ngày`); `KH-02` (`Hub Quảng Yên` — Phí Start = `2.000.000 đ`).
> - **2 Đối tác nguồn:** `DT-A`, `DT-B` (Phí nguồn `D1` = `500.000 đ`).
> - **Ngày cắt chốt kỳ (`as_of`):** `31/03/2027` (`Q1/2027`).
> - **Tập `3` lao động đủ tuổi D30 tại `KH-01`:** `UV-01` (Website `UC-05`, `D1 = 01/03/2027`), `UV-04` (nội bộ, `D1 = 01/03/2027`), `UV-05` (nội bộ, `D1 = 01/03/2027`).
> - **Tập `2` hồ sơ ngoại lệ tách tại `KH-02`:** `UV-02` (đổi JD đang phỏng vấn, chưa D1) và `UV-03` (`DT-A` vs `DT-B`, `D1 = 20/03/2027` — chưa đủ tuổi D30 `NOT_MATURE` tại `31/03/2027`).

| Mã TC | Nhánh | Use Case | Kịch bản kiểm thử xuyên suốt | Điều kiện / Điểm `[CHỜ XÁC NHẬN]` | Kết quả số & Trạng thái mong đợi |
| --- | --- | --- | --- | --- | --- |
| **TC-U16-01** | **U16a** (`UV-01` · `KH-01`) | `UC-01..07, 09, 15..17, 19..22` | `ACT-01` lập JD v1 (`UC-02`) → tách công bố (`UC-03`) → GMD xuất bản Web VI–EN (`UC-04`) → `UV-01` nộp Web (`UC-05`) → `ACT-04` xác minh (`UC-06`), chấm Job Fit (`UC-15`), PV & Offer (`UC-07`) → `ACT-05`/`ACT-02` chốt `D1 = 01/03/2027` (`UC-09`) → sinh `D30 = 30/03/2027` (`UC-16`) → hai phía xác nhận còn làm (`UC-17`) → sinh phí Start & Bonus (`UC-20`). | `A01-3` *(duyệt JD)*, `A05-4` *(chốt khớp 2 phía)*, `A05-1` *(nhóm D1)*, `A02-5` *(cột `entitlement_key`)*. | `UV-01`: `K03A = ACHIEVED`, `K03B = ACHIEVED`. Phải thu `KH-01` cho `UV-01` = **`3.000.000 đ`** (`2.000.000 đ` Start + `1.000.000 đ` Bonus D30); Phải trả đối tác = `0 đ`. |
| **TC-U16-02** | **U16b-1** (`UV-02` · `KH-02`) | `UC-02, 08, 15` | JD của `KH-02` nâng từ `v1` lên `v2` (`UC-02`) khi `UV-02` đang phỏng vấn (`v1`); duyệt chuyển `UV-02` sang `v2` (`UC-08`) và chạy lại Job Fit tham khảo (`UC-15`). | `A01-3` *(duyệt JD v2)*. | `v1` sang `SUPERSEDED`, lịch sử cũ của `UV-02` giữ `jd_version_id = v1`; `application_jd_migrations` ghi `v2`; `UV-02` chưa D1 nên không lọt vào mẫu số D30 `KH-01`. |
| **TC-U16-03** | **U16b-2** (`UV-03` · `KH-02`) | `UC-11, 12, 20, 16` | `DT-A` và `DT-B` cùng gửi `UV-03` tại `KH-02`; `UV-03` đạt `D1 = 20/03/2027`. Mở `source_disputes`, tạm dừng phí `ON_HOLD`, chốt `DT-A` thắng (`UC-11`) → `UC-12` gọi `UC-20`; tại `as_of = 31/03/2027` kiểm tra D30 của `UV-03`. | `A04-2`, `A04-4` *(thẩm định tranh chấp)*, `A02-5` *(`entitlement_key`)*. | Giữ đủ `2` `referrals`; sinh **duy nhất `1` dòng `PAYABLE_PARTNER` = `500.000 đ` cho `DT-A`** (`entitlement_key` chặn `DT-B`). Tại `31/03/2027`, `UV-03` báo riêng nhóm `NOT_MATURE` (không cộng vào mẫu số `KH-01`). |
| **TC-U16-04** | **U16b-3** (`UV-04` · `KH-01`) | `UC-16, 17, 20` | `UV-04` (`D1 = 01/03/2027`) nghỉ `KH-01` ngày `20/03/2027` (sau bảo hành `15 ngày`), sang làm DN khác ngày `25/03/2027` (có bằng chứng xác minh `effective_date <= 30/03/2027`). | `A05-3` *(chuyển DN ngoài chắc chắn mất K03A; nếu đổi `site_id` cùng khách áp dụng theo chốt A05-3)*. | Không hoàn phí Start (do quá 15 ngày bảo hành). Tại D30: `K03A = NOT_ACHIEVED`, `K03B = ACHIEVED`. Phải thu `KH-01` cho `UV-04` = **`2.000.000 đ`** (chỉ Start, không Bonus D30). |
| **TC-U16-05** | **U16b-4** (`UV-05` · `KH-01`) | `UC-17, 20, 22` | `UV-05` (`D1 = 01/03/2027`) nghỉ `KH-01` sau bảo hành và tự khai có việc mới ở D30 kèm tệp chưa xác minh (`I17`); khóa riêng 2 bản chốt `QUARTERLY_KPI` và `COMMERCIAL` tại `as_of = 31/03/2027`; sau đó nhận chứng từ xác minh bổ sung và lập bản chốt điều chỉnh. | `A04-5` *(tên `snapshot_type`)*, `A05-2` *(chứng từ tự tìm)*, `A05-5`. | Tại bản chốt gốc `LOCKED`: `UV-05` có `K03A = NOT_ACHIEVED`, `K03B = PENDING_VERIFICATION`; phải thu `KH-01` cho `UV-05` = **`2.000.000 đ`**. Tổng `KH-01` tại `as_of`: **`K03A = 1/3`**, **`K03B = 2/3`** + `1 chờ xác minh`, phải thu `KH-01` = **`7.000.000 đ`**, phải trả `DT-A` = **`500.000 đ`**. Sau khóa kỳ: tạo bản chốt mới (`parent_snapshot_id`) cập nhật `K03B = 3/3` và tái tạo được nguyên vẹn bản gốc. |
| **TC-U16-06** | **Truy vết & Cách ly** | `UC-23, 29, 34` | (a) Tài khoản `ACT-13` (read-only) truy vết ngược từ `snapshot_lines` của `KH-01` và `DT-A`; (b) tài khoản `Hub Đông HP` thử truy cập hồ sơ `UV-02`/`UV-03` thuộc `Hub Quảng Yên`. | Đủ `approvals`, `rule_versions`, `audit_logs`, `workspace_documents`. | (a) Truy ngược thông suốt chuỗi mã liên kết về JD v1, bản tin Web, lượt nguồn `DT-A`, D1/D30, `K03A`/`K03B`, chứng từ, `checksum` khớp 100%; (b) `Hub Đông HP` bị chặn `DENY` xem dữ liệu `Hub Quảng Yên`. |

---

## 2. Điều kiện Dừng Phát hành & Trình Duyệt Pilot (Mục 17 Đặc tả 0.1)

1. **Điều kiện đạt nghiệm thu (`Go`):** `100%` test case bắt buộc trong phạm vi pilot (`U01..U16`) có kết quả `PASS` và có chữ ký xác nhận của đầu mối nghiệp vụ tương ứng (Kinh doanh, Vận hành, Tài chính, GMD, Pháp chế, IT).
2. **Điều kiện dừng bắt buộc (`No-Go / Blocker`):** Dừng phát hành ngay lập tức nếu còn bất kỳ lỗi nào thuộc `4` nhóm nghiêm trọng:
   - Lộ dữ liệu cá nhân / vượt quyền phạm vi 5 chiều (`SEC-01`, `SEC-04`, `HC-04`, `VL-04`).
   - Mất dấu vết `audit_logs` / `approvals` hoặc phá vỡ `Maker-checker`.
   - Sai số chốt kỳ, sai công thức `Dx` / `K03A` / `K03B`, hoặc trùng khoản phí `entitlement_key`.
   - Mất liên kết bằng chứng `workspace_documents` / `evidences`.
3. **Hồ sơ bổ sung bắt buộc trước khi trình Trưởng dự án (`ACT-12`) quyết định pilot:**
   - Biên bản diễn tập khôi phục đạt `RTO/RPO` (`TC-U15-02`).
   - Văn bản phê duyệt chính sách bảo vệ dữ liệu cá nhân `I18` của Pháp chế (`A03-1`).
   - Danh sách khách hàng/nhà máy đủ điều kiện pilot (`A01-2`), nhân sự dự phòng `ACT-03` (`A01-4`), đầu mối hỗ trợ và văn bản phân cấp ủy quyền `D10` (`A08-3`), cùng cam kết nguồn lực vận hành (`A08-2`).
