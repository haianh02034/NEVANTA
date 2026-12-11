# Thiết kế 4 Lớp Luồng: Phân hệ 3 (ATS & Onsite) – Phân hệ 4 (VMS Nguồn tuyển)

**Phiên bản:** 1.0 · **Giai đoạn 1 · NECIMATECH GROUP**  
**Tài liệu liên quan:**
- Kiến trúc tổng thể SAD: [01-kien-truc-tong-the.md](./01-kien-truc-tong-the.md)
- Đặc tả SRS ATS & VMS: [03-ats-onsite.md](../srs/03-ats-onsite.md), [04-vms-nguon-tuyen.md](../srs/04-vms-nguon-tuyen.md)
- Đặc tả Use Case nhóm ATS & VMS: [02-nhom-ats-vms.md](../use-cases/02-nhom-ats-vms.md)
- Mô hình dữ liệu ERD Nhóm B & C: [02-erd-vms.md](../erd/02-erd-vms.md), [03-erd-ats.md](../erd/03-erd-ats.md)
- Danh mục đầu vào chờ chốt: [danh-muc-muc-cho-chot.md](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phân hệ 3 · ATS & Onsite (`UC-06`, `UC-07`, `UC-08`, `UC-09`)

### A. Module User Flow (Luồng người dùng)

```mermaid
flowchart LR
    A1["Hàng chờ Tiếp nhận (Web / Batch / Nhập tay)"] --> A2{"Nghi trùng hoặc chưa xác minh?"}
    A2 -->|"Có"| A3["Xác minh định danh / Đề nghị Gộp hoặc Tách (approvals)"]
    A2 -->|"Không"| A4["Hồ sơ Ứng tuyển RECEIVED"]
    A3 --> A4
    A4 --> A5["Sàng lọc và Chấm Job Fit tham khảo (UC-15)"]
    A5 --> A6["Hẹn / Hẹn lại Phỏng vấn và Ghi có mặt"]
    A6 --> A7["Kết quả Phỏng vấn và Phát hành Offer"]
    A7 --> A8["applications.application_status = OFFER_ACCEPTED"]
    A8 --> A9["Onsite nhập hộ Đề nghị D1 đơn lẻ / theo lô"]
    A9 --> A10["Điều phối Hub kiểm tra chéo D1 (Maker-Checker)"]
    A10 --> A11["Kích hoạt placements và cohort_members"]
    A4 -.->|"JD đổi bản mới"| A12["Đề xuất chuyển đổi JD (UC-08)"]
```

### B. Module Workflow (Luồng nghiệp vụ)

- **Chuẩn hóa cột trạng thái (`ERD-05`):** Toàn bộ hệ thống sử dụng đúng tên cột chuẩn của ERD là **`applications.application_status`**.
- **Tiếp nhận, xác minh, gộp & tách hồ sơ (`ATS-01`, `ATS-02`, `UC-06`):**
  - Không dùng số điện thoại làm khóa chính người lao động (`DL-01`). SĐT và CCCD được băm (`phone_hash`, `national_id_hash`) và mã hóa tại `person_pii`.
  - Lượt nộp chưa đủ căn cứ xác minh hoặc nghi trùng (ví dụ dùng chung SĐT gia đình/đại lý) tạo `persons.identity_status = PENDING` và `applications.application_status = PENDING_VERIFICATION` cùng bản ghi `duplicate_candidates`. Sau xác minh liên kết `person_id` (và cập nhật `consents.person_id` theo `ERD-10`), chuyển `applications.application_status = RECEIVED`.
  - **Gộp hồ sơ trùng:** Bắt buộc qua `approvals` (`Maker-checker`: `approver_id <> requested_by`). Ghi `person_merge_history` (`target_person_id`, `old_person_id`) và liệt kê từng bản ghi chuyển trong `person_merge_items`; đánh dấu ứng tuyển bị gộp thành `MERGED` (tuyệt đối không chuyển sang D1). Nếu gộp làm 2 đối tác cùng trỏ 1 người trên cùng 1 đơn tuyển → tự động mở tranh chấp nguồn tại VMS (`UC-11`).
  - **Tách hồ sơ gộp nhầm:** Lập yêu cầu tách qua `approvals` (`reverted_by_approval_id`), đặt `person_merge_history.is_reverted = true`, khôi phục `persons` cũ và hoàn trả đúng các `applications`/`referrals` theo `person_merge_items`. Nếu gộp/tách làm đổi mẫu số `K03B` hoặc phí chưa khóa kỳ → gắn cờ bắt buộc đối soát lại trước khi khóa kỳ (`UC-22`).
- **Vòng đời Sàng lọc, Phỏng vấn & Offer (`ATS-03`, `UC-07`):**
  - Chuyển trạng thái hợp lệ: `RECEIVED` → `SCREENING` (hoặc `REJECTED`) → `INTERVIEWING` (`NO_SHOW` có thể hẹn lại về `INTERVIEWING`) → `OFFERED` → `OFFER_ACCEPTED` / `WITHDRAWN` / `OFFER_EXPIRED`.
  - **Ràng buộc chặn:** Các trạng thái kết thúc (`REJECTED`, `WITHDRAWN`, `OFFER_EXPIRED`, `NO_SHOW` chưa hẹn lại, `MERGED`) **tuyệt đối không thể chuyển thẳng sang `D1_CONFIRMED`**.
  - Hẹn lại phỏng vấn tạo bản ghi `interview_appointments` mới trỏ `rescheduled_from_id` về lịch cũ. Mọi bước đều lưu `jd_version_id` tại thời điểm tác nghiệp (`application_status_history.jd_version_id`, `interview_appointments.jd_version_id`).
- **Chuyển đổi phiên bản JD (`CRM-04`, `UC-08`):**
  - Khi đơn tuyển xác nhận JD mới `v2` (`UC-02`), hồ sơ cũ giữ nguyên `jd_version_id = v1` trên lịch sử đã thực hiện. Muốn chuyển hồ sơ đang mở sang `v2` phải tạo `application_jd_migrations` qua duyệt `approvals` (`Maker-checker`); sau đó chạy lại Job Fit (`UC-15`) chỉ ở chế độ **tham khảo** để người có quyền quyết định giữ tiếp hay loại.
- **Đề nghị & Xác nhận D1 (`ATS-04`, `UC-09`):**
  - Vòng đời `d1_proposals.proposal_status`: `DRAFT` → `CUSTOMER_CONFIRMED` → `PENDING_CHECK` → `APPROVED` / `REJECTED`.
  - Yêu cầu nhập hộ `on_behalf_of`: bắt buộc `customer_confirmed_by` tồn tại trong `customer_contacts`, `recorded_by` (Onsite), `intake_channel`, `evidence_id` (email hoặc bảng điểm danh xác nhận) và `d1_date` theo ngày lịch Việt Nam (`DATE`).
  - Lần đầu đủ chứng cứ qua kiểm tra chéo `Maker-checker` (Onsite `ACT-05` nhập ≠ Điều phối Hub `ACT-02` duyệt; hỗ trợ duyệt lô kèm lấy mẫu). Sửa ngày D1 hoặc thiếu chứng cứ tối thiểu bắt buộc trình Trưởng dự án (`ACT-12`).
  - Trường hợp **tái tuyển**: đối chiếu `rehire_rule` trong `fee_rules` (`UC-19`) để quyết định điều kiện sinh `placement` mới và quyền tính phí start/bảo hành.

> **[ĐÃ CHỐT (11/12/2026) — A01-5 & A05-1]** *(Mức: Chặn)*  
> - **`A01-5` (`SLA-01` — Xác nhận D1 & chứng cứ tối thiểu):** Đề xuất Onsite gửi D1 ≤ 24h (hoặc cuối `D1+1`), Điều phối Hub duyệt chéo ≤ 24h sau đó; chứng cứ tối thiểu là Email xác nhận từ `customer_contacts` hoặc Bảng điểm danh có chữ ký/xác nhận của `customer_contacts`. Chờ `ACT-03`, Kinh doanh và Trưởng dự án chốt.  
> - **`A05-1` (`GAP-04` — Định nghĩa "Nhóm D1" `cohorts`):** Hiện tạm dùng quy tắc gom `(hub_id, requisition_id, tháng/đợt D1)` để chạy thử U05/U06; bắt buộc chốt quy tắc chính thức trước khi khóa báo cáo thật.

### C. Functional Flow (Luồng thực thi chức năng chính)

#### `FN-ATS-01` — Tiếp nhận đa kênh, xác minh, gộp/tách hồ sơ & Kích hoạt D1 an toàn (`UC-06`, `UC-09`) *(Kế thừa từ PTTK)*
- **Input:**
  - Nhánh tiếp nhận & định danh (`UC-06`): `submission_id` (từ Web `INT-01`, Batch `INT-03` hoặc nhập tay), `source_channel`, `jd_version_id`, thông tin định danh (`full_name`, `date_of_birth`, `phone_hash`, `national_id_hash`, `person_external_ids`), hoặc yêu cầu gộp/tách (`target_person_id`, `old_person_id`, `merge_reason`).
  - Nhánh kích hoạt D1 (`UC-09`, theo `PTTK`): danh sách đề nghị `{application_id, d1_date, shift, site_id, customer_confirmed_by, intake_channel, evidence_id, idempotency_key}`.
- **Validate:**
  - Kiểm tra định danh qua băm SĐT/CCCD (`person_pii`) và mã ngoài (`person_external_ids`). Không dùng SĐT làm khóa chính.
  - Gộp/tách bắt buộc tạo `approvals` với `approver_id <> requested_by`.
  - Khi kích hoạt D1: kiểm tra `applications.application_status = OFFER_ACCEPTED` (hoặc tái tuyển hợp lệ theo `rehire_rule`), `customer_confirmed_by` thuộc `customer_contacts`, `approver_id <> recorded_by`.
- **Rules / Constraints:**
  - Hồ sơ chưa đủ xác minh tạo `persons.identity_status = PENDING` và `applications.application_status = PENDING_VERIFICATION` + `duplicate_candidates`; xác minh xong cập nhật `consents.person_id` (nếu có) và chuyển `RECEIVED`.
  - Gộp hồ sơ ghi `person_merge_history` + `person_merge_items`, chuyển `applications.application_status = MERGED` trên bản bị gộp; nếu phát hiện 2 đối tác trên cùng `(person_id, requisition_id)` → tự động kích hoạt `FN-VMS-01` mở `source_disputes` (`UC-11`).
  - Kích hoạt D1 kiểm tra `placements.idempotency_key` (gửi lại cùng khóa trả nguyên `placement_id` cũ), tạo `placements (start_date = d1_date [VN date])` và `cohort_members (origin_d1_date)` gắn `cohorts`.
- **Output:** Trả về `person_id`, `application_id` hoặc `placement_id`, ghi `application_status_history`, `audit_logs` và phát sự kiện sinh lịch mốc Dx (`FN-VL-01`).

#### `FN-ATS-02` — Sàng lọc, Phỏng vấn, Phát hành Offer & Chuyển đổi JD (`UC-07`, `UC-08`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:** `application_id`, bước tác nghiệp (`screening_result`, `appointment_no`/`scheduled_at`/`rescheduled_from_id`, `attendance_status`, `interview_result`, `offer_version`/`offered_salary`/`expires_at`, `offer_response`), hoặc yêu cầu chuyển JD (`from_jd_version_id`, `to_jd_version_id`, `reason`).
- **Validate:**
  - Kiểm tra chuyển trạng thái `applications.application_status` đúng bảng chuyển trạng thái hợp lệ (chặn mọi đường đi từ trạng thái kết thúc sang `OFFER_ACCEPTED` hoặc `D1_CONFIRMED`).
  - Kiểm tra quyền phạm vi hub/đơn tuyển (`SEC-01`) của `ACT-04` / `ACT-05`.
  - Với chuyển đổi JD (`UC-08`): `to_jd_version_id` phải thuộc cùng `requisition_id` và có `lifecycle_status = CONFIRMED`; yêu cầu duyệt `approvals` (`Maker-checker`).
- **Rules / Constraints:**
  - Ghi nhận `jd_version_id` tại thời điểm tác nghiệp vào `application_status_history` và `interview_appointments` (không ghi đè phiên bản JD trên các bước lịch sử cũ khi chuyển JD).
  - Hẹn lại phỏng vấn giữ `rescheduled_from_id` liên kết ngược lịch hẹn trước đó.
  - Offer quá `expires_at` tự động chuyển `offer_status = EXPIRED` và `applications.application_status = OFFER_EXPIRED`.
  - Sau khi duyệt `application_jd_migrations`: kích hoạt chấm lại Job Fit (`FN-HC-01`) ở chế độ **tham khảo**; nếu hồ sơ không đạt tiêu chí `v2`, chỉ người có quyền (`ACT-04`/`ACT-03`) mới quyết định giữ tiếp hay chuyển `REJECTED`.
- **Output:** Cập nhật `applications.application_status`, lưu `application_screenings`, `interview_appointments`, `interview_results`, `offers`, `offer_responses`, `application_jd_migrations` và `application_status_history`.

#### `FN-ATS-03` — Lập đề nghị D1 đơn lẻ/hàng loạt, Kiểm tra chéo & Tái tuyển (`UC-09`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:** Đề nghị D1 đơn lẻ hoặc tệp lô điểm danh ngày đầu gồm `{application_id, person_id, site_id, requisition_id, d1_date, shift, customer_confirmed_by, intake_channel, evidence_id, idempotency_key}`, `recorded_by`.
- **Validate:**
  - Kiểm tra `applications.application_status = OFFER_ACCEPTED`; trường hợp tái tuyển kiểm tra lịch sử `placements` cũ của `person_id` đối chiếu `fee_rules.rehire_rule` (nếu có).
  - Kiểm tra `customer_confirmed_by` bắt buộc tồn tại trong `customer_contacts` của đúng `customer_id`/`site_id`; kiểm tra `evidence_id` tồn tại và hợp lệ trên `evidences`/`workspace_documents`.
  - Kiểm tra `d1_date` đúng chuẩn `DATE` lịch Việt Nam.
- **Rules / Constraints:**
  - Tạo `d1_proposals (proposal_status = PENDING_CHECK)` và `approvals (object_type = 'D1_PROPOSAL', requested_by = recorded_by)`.
  - Nếu là đề nghị D1 lần đầu đủ chứng cứ tối thiểu → định tuyến cho Điều phối Hub (`ACT-02`) duyệt (`approval_steps.approver_id <> recorded_by`). Nếu thiếu chứng cứ tối thiểu hoặc sửa đổi `d1_date` → định tuyến bắt buộc tới Trưởng dự án (`ACT-12`).
  - Khi `approvals = APPROVED`: cập nhật `d1_proposals.proposal_status = APPROVED`, cập nhật `applications.application_status = D1_CONFIRMED`, gọi nhánh kích hoạt `placements` + `cohort_members` trong `FN-ATS-01` (idempotent theo `idempotency_key`) và kích hoạt `FN-VL-01` (`UC-16`).
- **Output:** Trả về `proposal_id`, `placement_id`, `cohort_member_id`, ghi `application_status_history` và `audit_logs`.

### D. System Interaction Flow (Tương tác hệ thống)

#### Luồng 1 · Xác nhận D1 theo cơ chế Maker-Checker (`UC-09` — `FN-ATS-03` / `FN-ATS-01`)
```mermaid
sequenceDiagram
    actor ONS as Onsite - ACT-05
    actor HUB as Điều phối Hub - ACT-02
    participant FE as Workbench UI
    participant BE as ATS và Employment Service
    participant DB as PostgreSQL

    ONS->>FE: Nhập hộ xác nhận D1 của Khách (kèm evidence_id, customer_confirmed_by)
    FE->>BE: POST /d1-proposals (recorded_by=ONS, intake_channel=EMAIL)
    BE->>DB: Kiểm tra applications.application_status = OFFER_ACCEPTED và customer_contacts
    BE->>DB: INSERT d1_proposals (PENDING_CHECK) và approvals (PENDING)
    BE-->>FE: Trạng thái Chờ kiểm tra chéo

    HUB->>FE: Mở danh sách D1 chờ duyệt và Đối chiếu chứng cứ
    FE->>BE: POST /approvals/decide (APPROVED)
    BE->>DB: Kiểm tra Maker-Checker (approver_id != recorded_by)
    BE->>DB: UPDATE d1_proposals = APPROVED và applications.application_status = D1_CONFIRMED
    BE->>DB: INSERT placements (idempotency_key, start_date=d1_date) và cohort_members
    BE->>BE: Kích hoạt sinh lịch mốc Dx (FN-VL-01)
    BE-->>FE: Trả về placement_id và danh sách lịch Dx đã sinh
```

#### Luồng 2 · Gộp hồ sơ kích hoạt tranh chấp VMS (`UC-06`) & Chuyển đổi JD (`UC-08`)
```mermaid
sequenceDiagram
    actor REC as Tuyển dụng - ACT-04
    actor PM as Đầu mối VH hoặc PM - ACT-03/12
    participant BE as ATS Service
    participant VMS as VMS Service
    participant JF as Job Fit Service
    participant DB as PostgreSQL

    REC->>BE: Đề nghị gộp hồ sơ trùng (target_person_id, old_person_id)
    BE->>DB: INSERT person_merge_history và approvals (PENDING)
    PM->>BE: POST /approvals/decide (APPROVED)
    BE->>DB: UPDATE persons (MERGED), applications.application_status = MERGED và person_merge_items
    opt Gộp làm 2 đối tác cùng trỏ 1 người trên 1 đơn
        BE->>VMS: Tự động mở hồ sơ tranh chấp nguồn (UC-11)
    end

    REC->>BE: Đề xuất chuyển ứng tuyển sang JD v2 (UC-08)
    PM->>BE: Duyệt application_jd_migrations
    BE->>DB: INSERT application_jd_migrations (giữ nguyên jd_version_id cũ ở lịch sử)
    BE->>JF: Chạy lại Job Fit tham khảo theo JD v2 (UC-15)
    JF-->>REC: Trả kết quả tham khảo để người có quyền quyết định giữ/loại
```

---

## 2. Phân hệ 4 · VMS Quản trị nguồn tuyển (`UC-10`, `UC-11`, `UC-12`)

### A. Module User Flow (Luồng người dùng)

```mermaid
flowchart LR
    V1["Danh mục Đối tác nội bộ (partners)"] --> V2["Ghi nhận Năng lực kèm evidence_id (Q13)"]
    V2 --> V3["Cấu hình partner_terms và Trình duyệt"]
    V3 --> V4["Điều phối Hub phân bổ đơn tuyển (allocations)"]
    V4 --> V5["Ghi nhận lượt giới thiệu (referrals)"]
    V5 --> V6{"Trùng nguồn trên cùng đơn?"}
    V6 -->|"Không"| V7["Xác nhận source_attributions hợp lệ"]
    V6 -->|"Có (từ 2 đối tác)"| V8["Mở source_disputes và Khóa phí ON_HOLD"]
    V8 --> V9["Thẩm định chứng cứ, chọn bên thắng và Trình duyệt"]
    V9 --> V10["Chuyển quyền hưởng hợp lệ sang Thương mại (UC-12)"]
```

### B. Module Workflow (Luồng nghiệp vụ)

- **Phạm vi vận hành nội bộ Giai đoạn 1 (`D08`, `I12`, `UC-10`):**
  - Toàn bộ màn hình quản trị đối tác (`partners`), năng lực (`partner_capabilities`), điều khoản phí (`partner_terms`) và phân bổ đơn (`allocations`) phục vụ người dùng nội bộ NEVANTA (`ACT-06`, `ACT-02`, `ACT-01`).
  - `partner_terms` áp dụng Exclusion Constraint trên khoảng `[effective_from, effective_to)` chống chồng lấn hiệu lực và chỉ có hiệu lực sau khi duyệt qua `approvals`.
  - Khi đơn tuyển tạm dừng hoặc đóng tại CRM (`UC-02`): tự động đóng/tạm dừng các `allocations` đang mở; lượt giới thiệu đến sau thời điểm đóng đẩy vào `exception_queue` (`UC-26`).
- **Phát hiện trùng nguồn & Tranh chấp N bên (`VMS-02`, `VMS-03`, `UC-11`):**
  - Khi có từ 2 đối tác trở lên giới thiệu cùng một người (`person_id`) trên cùng một đơn (`requisition_id`) — kể cả phát sinh tự động do gộp hồ sơ ở `UC-06`: giữ nguyên toàn bộ các bản ghi `referrals` và `source_attributions` (tuyệt đối không xóa lượt gửi của bên thua).
  - Mở **một** hồ sơ `source_disputes (person_id, requisition_id)` (`OPENED` → `PENDING_EVIDENCE` → `DECIDED` ↔ `REOPENED`), gắn N dòng `dispute_claims` tương ứng từng đối tác.
  - Đồng thời tự động chuyển mọi khoản phí nguồn liên quan trong `charges` sang **`ON_HOLD`**.
- **Quyết định quy nguồn & Chuyển sang Thương mại (`VMS-04`, `UC-12`):**
  - Lập `attribution_decisions` gắn `winning_attribution_id`, `rule_version_id`, `evidence_id` và trình duyệt `approvals` (`Maker-checker`).
  - Sau khi duyệt (`DECIDED`), VMS thực hiện quan hệ **«include» `UC-20`**: chuyển quyền hưởng (`winning_attribution_id`, `partner_term_id`, mã sự kiện, chứng từ) sang phân hệ Thương mại để sinh duy nhất một khoản `charges (direction = PAYABLE_PARTNER)`. **VMS tuyệt đối không tự tạo bản ghi trong `charges`**.

> **[ĐÃ CHỐT (09/12/2026) — A04-2, A04-3, A04-4]** *(Mức: Chặn / Dùng ngay)*  
> - **`A04-3` (`GAP-06` — Ranh giới VMS nội bộ Giai đoạn 1, mức: Dùng ngay):** Giữ VMS vận hành **nội bộ 100%** trong Giai đoạn 1 (`D08`); tiếp nhận dữ liệu từ đối tác qua mẫu chuẩn/API `INT-03`. Mọi đề xuất mở cổng đăng nhập cho đối tác ngoài phải tách thành quyết định phạm vi riêng.  
> - **`A04-2` (Điều khoản nguồn & Quy tắc ưu tiên `I12`, mức: Chặn):** Chờ Kinh doanh (`ACT-01`) và Quản trị VMS (`ACT-06`) cung cấp bộ điều khoản `partner_terms` thật và quy tắc ưu tiên nguồn chính thức (theo dấu thời gian hợp lệ đầu tiên + chứng cứ hay theo phân bổ hub) trước khi bật VMS thật.  
> - **`A04-4` (`GAP-07` — Thẩm quyền thẩm định `UC-11`, SLA tranh chấp & Hạn mức duyệt phí, mức: Chặn):** Cần chốt 3 điểm:
>   1. Thống nhất vai trò thẩm định tranh chấp `UC-11` đang mâu thuẫn nội bộ trong `UC 0.3`: **Kinh doanh (`ACT-01`)** (theo RACI Mục 2) hay **Đầu mối nghiệp vụ (`ACT-03`)** (theo chi tiết `UC-11` Mục 6).
>   2. SLA xử lý `source_disputes` (đề xuất 3–5 ngày làm việc).
>   3. Ngưỡng giá trị phí nguồn được phép ủy quyền cho `ACT-03` / Tài chính duyệt thay Trưởng dự án (`ACT-12`).

### C. Functional Flow (Luồng thực thi chức năng chính)

#### `FN-VMS-01` — Quản lý đối tác, Phân bổ đơn & Phát hiện tranh chấp N bên (`UC-10`, `UC-11`) *(Kế thừa từ PTTK)*
- **Input:**
  - Nhánh cấu hình & phân bổ (`UC-10`): `partner_id`, `partner_capabilities` (kèm `evidence_id` chứng minh năng lực `Q13`), `partner_terms` (`fee_rate`, `effective_from`, `effective_to`), `allocations` (`requisition_id`, `hub_id`, `allocated_quantity`, `due_at`).
  - Nhánh tiếp nhận & phát hiện trùng (`UC-11`): `referral_id`, `person_id`, `requisition_id`, `partner_id`, `jd_version_id`, `submission_id`, `intake_point`, `evidence_id`, `referred_at`.
- **Validate:**
  - Kiểm tra `partner_terms` không chồng lấn `[effective_from, effective_to)` (Exclusion Constraint) và đã `APPROVED` trước khi phân bổ.
  - Kiểm tra `requisitions.status = OPEN`; nếu đơn đã `PAUSED`/`CLOSED` → chặn ghi nhận phân bổ mới và đẩy referral đến muộn sang `exception_queue`.
- **Rules / Constraints:**
  - Tạo bản ghi `referrals` và `source_attributions`.
  - Kiểm tra đã tồn tại `source_attributions` của `partner_id` khác cho cùng cặp `(person_id, requisition_id)` chưa.
  - Nếu có từ 2 đối tác trở lên: giữ nguyên mọi `referrals` và `source_attributions`; mở **duy nhất 1** `source_disputes (person_id, requisition_id, dispute_status = 'OPENED')`, tạo N bản ghi `dispute_claims` cho từng bên và cập nhật mọi `charges` liên quan sang `charge_status = 'ON_HOLD'`.
- **Output:** Trả về `referral_id`, `attribution_id`, hoặc `dispute_id` kèm danh sách `dispute_claims`; ghi `audit_logs`.

#### `FN-VMS-02` — Thẩm định tranh chấp nguồn, Quyết định phân bổ & Chuyển quyền hưởng sang Thương mại (`UC-11`, `UC-12`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:** `dispute_id` (hoặc `attribution_id` không tranh chấp), `winning_attribution_id`, `rule_version_id`, `evidence_id`, `decision_reason`, `decided_by`, sự kiện đạt điều kiện tính phí (ví dụ D1 đã duyệt tại `UC-09`).
- **Validate:**
  - Kiểm tra `source_disputes.dispute_status` không ở trạng thái đang khóa quyết định trừ khi mở luồng tái thẩm định (`REOPENED` có `approvals` mới).
  - Kiểm tra vai trò thẩm định (`ACT-01` hoặc `ACT-03` theo chốt `A04-4`) và người duyệt cuối (`ACT-12` hoặc theo ngưỡng ủy quyền `A04-4`) khác `decided_by` (`Maker-checker`).
  - Trước khi chuyển sang Thương mại (`UC-12`): xác nhận không còn tranh chấp treo (`OPENED`/`PENDING_EVIDENCE`), `partner_terms` đang hiệu lực tại thời điểm sự kiện và ứng viên đã đạt sự kiện đủ điều kiện phí.
- **Rules / Constraints:**
  - Lưu `attribution_decisions` (gắn `decision_version`, `rule_version_id`, `approval_id`, `evidence_id`). Khi `approvals = APPROVED`: cập nhật `source_disputes.dispute_status = DECIDED`, cập nhật `claim_status` thắng/thua nhưng **giữ nguyên lịch sử `referrals` của bên thua**.
  - Thực hiện `UC-12` «include» `UC-20`: gọi dịch vụ Thương mại (`FN-TM-02`) truyền `{direction: 'PAYABLE_PARTNER', object_ref_id, partner_id, partner_term_id, attribution_id, rule_version_id, evidence_id}`. Thương mại kiểm tra `entitlement_key = (PAYABLE_PARTNER, object_ref_id, SOURCE_FEE, milestone)` để bảo đảm chỉ tạo tối đa 1 khoản phí nguồn chưa hủy.
- **Output:** Hoàn tất quy nguồn (`DECIDED`), bàn giao quyền hưởng sang `FN-TM-02` (`UC-20`) hoặc bị chặn an toàn nếu trùng `entitlement_key`; ghi `audit_logs`.

### D. System Interaction Flow (Tương tác hệ thống)

#### Tranh chấp nguồn N bên & Chuyển quyền hưởng sang Thương mại (`UC-11` → `UC-12` → `UC-20`)
```mermaid
sequenceDiagram
    actor VMS as Quản trị nguồn - ACT-06
    actor REV as Thẩm định A04-4 - ACT-01/03
    actor PM as Trưởng dự án - ACT-12
    participant FE as Workbench UI
    participant BE as VMS Service
    participant TM as Commercial Service - FN-TM-02
    participant DB as PostgreSQL

    VMS->>FE: Xem tranh chấp (DT-A vs DT-B cho UV-03) và Chọn DT-A thắng
    FE->>BE: POST /disputes/decide (winning_attribution_id=DT-A, rule_version_id, evidence_id)
    BE->>DB: INSERT attribution_decisions và approvals (PENDING)
    REV->>BE: Thẩm định hồ sơ tranh chấp và chứng cứ
    PM->>FE: Phê duyệt quyết định quy nguồn
    FE->>BE: POST /approvals/decide (APPROVED)
    BE->>DB: Kiểm tra Maker-Checker và UPDATE source_disputes = DECIDED
    BE->>TM: Chuyển quyền hưởng nguồn hợp lệ (UC-12 include UC-20)
    TM->>DB: Kiểm tra entitlement_key = (PAYABLE_PARTNER, UV-03, SOURCE_FEE, D1)
    TM->>DB: INSERT charges (direction=PAYABLE_PARTNER, partner_term_id, charge_status=DOCUMENT_REVIEW)
    TM-->>BE: Trả về charge_id duy nhất (chặn mọi khoản trùng cho DT-B)
    BE-->>FE: Hoàn tất quy nguồn và tạo đề nghị phí cho DT-A
```
