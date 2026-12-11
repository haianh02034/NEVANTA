# Mô hình Dữ liệu Tổng quan (ERD) — Hệ thống NEVANTA L3

**Phiên bản chuẩn hóa:** 1.0 (Giai đoạn 2)  
**Nguồn chuẩn gốc:** `code-mermaid-diagram.md` (`100` thực thể, `215` quan hệ gốc)  
**Tổng quan sau chuẩn hóa kỹ thuật (`TECH-02`):** **`100` thực thể** · **`238` quan hệ** (`215` quan hệ gốc + `23` cạnh FK bổ sung từ `ERD-01` và `ERD-02`)  
**Tài liệu liên quan:** [Chỉ mục trung tâm](../README.md) · [Nhật ký thay đổi](../CHANGELOG.md) · [Kiến trúc tổng thể](../sad/01-kien-truc-tong-the.md) · [Ràng buộc CSDL & DDL](./08-rang-buoc-csdl-ddl.md) · [Danh mục mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Mục tiêu và Quy tắc Tổ chức Sơ đồ ERD Phân tách

Để đội ngũ IT, Kiến trúc giải pháp và Kiểm thử của NECIMATECH GROUP dễ đọc, bảo trì và đối chiếu mà không làm rối một sơ đồ khổng lồ duy nhất, mô hình dữ liệu `100` thực thể của NEVANTA L3 được phân tách thành **7 tệp ERD theo phân hệ (`01`–`07`)**, kèm tệp tổng quan này (`00`) và tệp ràng buộc PostgreSQL DDL (`08`):

| Tệp tài liệu ERD | Nhóm gốc (`code-mermaid-diagram.md`) | Phạm vi nghiệp vụ | Số thực thể gốc | Quan hệ gốc | Cạnh bổ sung (`ERD-01/02`) | Tổng quan hệ sau chuẩn hóa |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| [01-erd-crm-web.md](./01-erd-crm-web.md) | **A** · CRM & Website | Khách hàng, nhà máy, hub, chiến dịch, đơn tuyển, phiên bản JD, xuất bản Website Việt–Anh | `13` | `21` | `0` | `21` |
| [02-erd-vms.md](./02-erd-vms.md) | **B** · VMS / Partner Management | Đối tác nguồn, điều khoản phí nguồn, năng lực, phân đơn, lượt giới thiệu, quy nguồn & tranh chấp N bên | `9` | `24` | `+7` | `31` |
| [03-erd-ats.md](./03-erd-ats.md) | **C** · ATS / People / Recruitment | Con người, PII tách lớp, gộp/tách hồ sơ, tiếp nhận, trùng ứng viên, ứng tuyển, phỏng vấn, offer, đề xuất D1 | `16` | `31` | `+5` | `36` |
| [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | **D** · Worker Passport / Job Value / Job Fit / Quality | Danh mục kỹ năng & nghề, Hộ chiếu lao động, Rubric 4 yếu tố 100 điểm, Job Fit whitelist, Chất lượng & Bằng chứng | `14` | `28` | `+1` | `29` |
| [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | **E** · Employment / Placement / Checkpoint / Support | Nhóm D1 (`cohorts`), lần việc D1 (`placements`), mốc Dx, quan sát 2 phía, kết luận `K03A`/`K03B`, tác vụ & vụ việc hỗ trợ | `11` | `30` | `+5` | `35` |
| [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | **F** · Commercial / Cost / Period Snapshots | Chính sách & phụ lục hợp đồng, quy tắc phí, đề nghị phí `charges`, chi phí & phân bổ, khóa kỳ bất biến & chỉ tiêu KPI | `13` | `54` | `+4` | `58` |
| [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | **G** · Shared Infrastructure / Security / Integration | Tổ chức, người dùng, RBAC/ABAC 5 chiều, phê duyệt Maker-checker, audit log băm chuỗi, rule registry, inbox/outbox, lô tích hợp, I18 & Workspace | `24` | `27` | `+1` | `28` |
| [08-rang-buoc-csdl-ddl.md](./08-rang-buoc-csdl-ddl.md) | **H** + Mục 11–12 ĐT 0.1 + Phần 4 PTTK | Mô hình dữ liệu nghiệp vụ (`DL-01..04`), nguồn có thẩm quyền, ràng buộc PostgreSQL DDL & đề xuất hoàn thiện schema | — | — | — | — |
| **Tổng cộng** | **7 nhóm (`A–G`) + H** | **Toàn hệ thống NEVANTA L3** | **100** | **215** | **+23** | **238** |

---

## 2. Sơ đồ Luồng Dữ liệu Liên phân hệ (7 Nhóm `A–G`)

```mermaid
flowchart LR
    A["Nhóm A: CRM & Website (13 bảng)"]
    B["Nhóm B: VMS Nguồn tuyển (9 bảng)"]
    C["Nhóm C: ATS & Định danh (16 bảng)"]
    D["Nhóm D: Hộ chiếu, Job Fit & Bằng chứng (14 bảng)"]
    E["Nhóm E: Việc làm, Mốc Dx & Hỗ trợ (11 bảng)"]
    F["Nhóm F: Thương mại, Chi phí & Khóa kỳ (13 bảng)"]
    G["Nhóm G: Hạ tầng Dùng chung, Bảo mật, Duyệt & Tích hợp (24 bảng)"]

    A -->|"Đơn tuyển, JD v1..vn, Tin đăng Web"| C
    A -->|"Requisition & JD phân bổ"| B
    A -->|"Phân loại nghề từ job_catalog"| D
    B -->|"Lượt giới thiệu & Quy nguồn"| C
    C -->|"Hồ sơ ứng viên, Đề xuất D1"| E
    C -->|"Ứng viên & Đơn ứng tuyển"| D
    D -->|"Bằng chứng & Điểm Job Fit"| C
    D -->|"Bằng chứng xác minh Dx / Hỗ trợ"| E
    D -->|"Bằng chứng chứng từ & chi phí"| F
    B -->|"Điều khoản đối tác & Quyền nguồn"| F
    E -->|"Kết luận K03A, Sự kiện việc làm, Cohort"| F
    A -->|"Khách hàng, Hub, Chiến dịch, Đơn tuyển"| F
    G -->|"Users, Approvals, Rule Versions, Consents, Workspace Docs"| A
    G -->|"Approvals, Rule Versions, Users"| B
    G -->|"Approvals, Consents"| C
    G -->|"Approvals, Rule Versions, Workspace Docs, Users"| D
    G -->|"Approvals, Rule Versions, Users"| E
    G -->|"Approvals, Rule Versions, Users"| F
    F -->|"Phát hành bản chốt kỳ qua event_outbox"| G
```

---

## 3. Quy ước Chuẩn hóa Kỹ thuật Áp dụng cho Nhóm Tệp `erd/`

1. **Thực thể bản địa vs. Thực thể biên tham chiếu (`External Stub`):**
   - Mỗi sơ đồ `01..07` chỉ tính số thực thể bản địa thuộc nhóm đó (tổng cộng đúng `100` thực thể, không trùng lặp).
   - Các thực thể thuộc nhóm khác có cạnh khóa ngoại (`FK`) nối vào nhóm hiện tại được khai báo dưới dạng khối rút gọn (`%% External Stubs`) chỉ gồm khóa chính (và chú thích `External ref -> Nhóm X`) để mọi khối ```` ```mermaid ```` tự biên dịch độc lập và hợp lệ tuyệt đối.
2. **Giải trình 23 cạnh quan hệ bổ sung (`215` gốc → `238` tổng, theo `TECH-02`):**
   - **`ERD-02` (+22 cạnh FK nghiệp vụ đã khai báo cột FK nhưng thiếu nét vẽ trong `code-mermaid-diagram.md`):**
     - Nhóm B (`02-erd-vms.md`, `+7`): `referrals` → `persons`, `applications`, `evidences`; `source_attributions` → `persons`, `partners`; `dispute_claims` → `evidences`; `attribution_decisions` → `evidences`.
     - Nhóm C (`03-erd-ats.md`, `+5`): `application_status_history` → `jd_versions`; `interview_appointments` → `jd_versions`; `d1_proposals` → `persons`, `sites`, `requisitions`.
     - Nhóm D (`04-erd-ho-chieu-job-fit.md`, `+1`): `job_fit_results` → `jd_versions`.
     - Nhóm E (`05-erd-viec-lam-ho-tro.md`, `+5`): `checkpoint_observations` → `persons`, `evidences`; `support_cases` → `persons`, `evidences`; `employment_events` → `evidences`.
     - Nhóm F (`06-erd-thuong-mai-khoa-ky.md`, `+4`): `costs` → `requisitions`; `cost_allocations` → `customers`, `hubs`; `snapshot_adjustments` → `period_snapshots`.
   - **`ERD-01` (+1 cạnh cho thực thể cô lập `event_outbox`):**
     - Nhóm G (`07-erd-bao-mat-duyet-tich-hop.md`, `+1`): `period_snapshots ||--o{ event_outbox : publishes` (đối ứng luồng `INT-04` phát hành báo cáo). Lưu ý thêm trường hợp `UC-05` có thể phát sự kiện bất đồng bộ sang `event_outbox` nếu không gọi đồng bộ `INT-01` (`GAP-13`).
3. **Cập nhật tại chỗ quan hệ & chú thích chuẩn hóa (`TECH-01`):**
   - **`ERD-10`:** Cập nhật cạnh `persons o|--o{ consents : grants` (từ bắt buộc sang tùy chọn `0..1` tới `0..N`) và ghi chú `consents.person_id` là `nullable before verification` để `UC-05` ghi nhận sự đồng ý của ứng viên trước khi `UC-06` xác minh danh tính.
   - **`ERD-06`:** Bổ sung `PAYMENT_ORDERED` vào tập giá trị chú thích `charges.charge_status`.
   - **`ERD-07`:** Bổ sung `PENDING_CONFIRMATION` vào tập giá trị chú thích `jd_versions.lifecycle_status`.
   - **`ERD-03`:** Giữ các đường nối `users` cho `11` bảng có quan hệ nghiệp vụ trực tiếp trong `code-mermaid-diagram.md`; **`21` cột FK kiểm toán/nhân sự thao tác** trên `20` bảng còn lại (`changed_by`, `created_by`, `actor_id`, `opened_by`, `decided_by`, `resolved_by`, `screened_by`, `assessed_by`, `recorded_by`, `reviewer_id`, `verified_by`, `submitted_by`, `owner_id`, `locked_by`, `tasks.assigned_to`) được chuẩn hóa trong bảng từ điển cột của từng tệp `01..07` và ràng buộc FK DDL tại `08` để giữ sơ đồ Mermaid sạch, không chằng chịt đường nối về `users`.
4. **Các điểm `[CHỜ XÁC NHẬN]` cần lưu ý trước khi đóng băng DDL:**
   - **`[ĐÃ CHỐT (09/12/2026) — A02-5]` (`ERD-04`):** Bổ sung 4 cột cấu thành `entitlement_key` (`object_type`, `object_ref_id`, `fee_type`, `milestone`) vào bảng `charges` (chi tiết tại [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) và [08-rang-buoc-csdl-ddl.md](./08-rang-buoc-csdl-ddl.md)).
   - **`[ĐÃ CHỐT (09/12/2026) — A04-5]` (`ERD-08`):** Chuẩn hóa enum `period_snapshots.snapshot_type` (`COMMERCIAL` vs `CUSTOMER_BILLING`).
   - **`[ĐÃ CHỐT (11/12/2026) — A05-1]` (`GAP-04`):** Quy tắc gom nhóm D1 chính thức cho bảng `cohorts`.
   - **`ERD-12` & `ERD-13`:** Ánh xạ cột nhập hộ trên `checkpoint_observations` (`submitted_by`/`channel`/`observer_type`+`person_id`) và đề xuất bổ sung `kpi_targets.status`, `costs.case_id`/`approval_id`.

---

## 4. Danh mục Tra cứu Nhanh 100 Thực thể

| STT | Tên thực thể (`ERD`) | Nhóm | Tài liệu mô-đun | Khóa chính (`PK`) | Ý nghĩa nghiệp vụ chính | Chủ sở hữu ghi (Write Owner) |
| ---: | --- | :---: | --- | --- | --- | --- |
| 1 | `hubs` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `hub_id` | Đơn vị địa bàn điều phối (VD: Đông HP, Tây HP, Quảng Yên) | CRM |
| 2 | `customers` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `customer_id` | Khách hàng doanh nghiệp sử dụng dịch vụ RPO | CRM |
| 3 | `customer_contacts` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `contact_id` | Đầu mối khách hàng xác nhận D1/Dx (tách khỏi `users` nội bộ) | CRM |
| 4 | `sites` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `site_id` | Nhà máy / địa điểm làm việc thuộc khách hàng và hub | CRM |
| 5 | `campaigns` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `campaign_id` | Chiến dịch tuyển dụng gom nhiều đơn tuyển của khách hàng | CRM |
| 6 | `requisitions` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `requisition_id` | Đơn tuyển dụng gắn nhà máy, chiến dịch và danh mục nghề | CRM |
| 7 | `jd_versions` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `jd_version_id` | Phiên bản mô tả công việc (JD) có khóa bất biến khi phê duyệt | CRM |
| 8 | `jd_change_history` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `change_id` | Lịch sử thay đổi yêu cầu/nội dung JD theo từng phiên bản | CRM |
| 9 | `publication_drafts` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `draft_id` | Bản nháp chuẩn bị đăng Website, lọc `allowed_fields` công khai | Website |
| 10 | `web_contents` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `content_id` | Nội dung tin tuyển/trang tĩnh đa ngôn ngữ (Việt–Anh) | Website |
| 11 | `web_assets` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `asset_id` | Tài sản hình ảnh/tài liệu Web kèm quyền và hạn sử dụng | Website |
| 12 | `web_publications` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `publication_id` | Bản xuất bản công khai trên Website theo ngôn ngữ và kênh | Website |
| 13 | `publication_events` | A | [01-erd-crm-web.md](./01-erd-crm-web.md) | `publication_event_id` | Nhật ký đăng, thay thế, thu hồi hoặc lỗi xuất bản | Website |
| 14 | `partners` | B | [02-erd-vms.md](./02-erd-vms.md) | `partner_id` | Đối tác / nguồn tuyển cung cấp ứng viên | VMS |
| 15 | `partner_terms` | B | [02-erd-vms.md](./02-erd-vms.md) | `partner_term_id` | Điều khoản phí nguồn theo đối tác và khoảng hiệu lực | VMS |
| 16 | `partner_capabilities` | B | [02-erd-vms.md](./02-erd-vms.md) | `capability_id` | Năng lực ngành nghề, công suất và chất lượng đối tác (`Q13`) | VMS |
| 17 | `allocations` | B | [02-erd-vms.md](./02-erd-vms.md) | `allocation_id` | Phân bổ chỉ tiêu đơn tuyển cho đối tác nguồn | VMS |
| 18 | `referrals` | B | [02-erd-vms.md](./02-erd-vms.md) | `referral_id` | Lượt giới thiệu ứng viên từ đối tác vào JD/đợt phân bổ | VMS |
| 19 | `source_attributions` | B | [02-erd-vms.md](./02-erd-vms.md) | `attribution_id` | Bản ghi xác lập quyền nguồn giữa đối tác và người lao động | VMS |
| 20 | `source_disputes` | B | [02-erd-vms.md](./02-erd-vms.md) | `dispute_id` | Vụ tranh chấp trùng nguồn khi >= 2 đối tác cùng gửi 1 người | VMS |
| 21 | `dispute_claims` | B | [02-erd-vms.md](./02-erd-vms.md) | `claim_id` | Yêu sách tham gia tranh chấp của từng đối tác kèm bằng chứng | VMS |
| 22 | `attribution_decisions` | B | [02-erd-vms.md](./02-erd-vms.md) | `decision_id` | Quyết định phân xử nguồn thắng cuộc theo phiên bản quy tắc | VMS |
| 23 | `persons` | C | [03-erd-ats.md](./03-erd-ats.md) | `person_id` | Hồ sơ định danh lõi người lao động/ứng viên (tách khỏi PII) | ATS |
| 24 | `person_pii` | C | [03-erd-ats.md](./03-erd-ats.md) | `pii_id` | Thông tin định danh cá nhân mã hóa & băm (SĐT, CCCD, ngày sinh) | ATS |
| 25 | `person_external_ids` | C | [03-erd-ats.md](./03-erd-ats.md) | `external_id` | Ánh xạ mã định danh từ hệ thống ngoài | ATS |
| 26 | `person_merge_history` | C | [03-erd-ats.md](./03-erd-ats.md) | `merge_id` | Lịch sử gộp/tách hồ sơ người trùng có hỗ trợ đảo ngược (`revert`) | ATS |
| 27 | `person_merge_items` | C | [03-erd-ats.md](./03-erd-ats.md) | `merge_item_id` | Chi tiết từng thực thể con được chuyển khi gộp/tách người | ATS |
| 28 | `application_submissions` | C | [03-erd-ats.md](./03-erd-ats.md) | `submission_id` | Lượt nộp hồ sơ thô đa kênh (kèm `receipt_id`, `idempotency_key`) | Website / ATS |
| 29 | `duplicate_candidates` | C | [03-erd-ats.md](./03-erd-ats.md) | `candidate_id` | Hàng chờ nghi ngờ trùng hồ sơ người cần xác minh | ATS |
| 30 | `applications` | C | [03-erd-ats.md](./03-erd-ats.md) | `application_id` | Hồ sơ ứng tuyển chính thức của một người vào một phiên bản JD | ATS |
| 31 | `application_jd_migrations` | C | [03-erd-ats.md](./03-erd-ats.md) | `migration_id` | Lịch sử chuyển ứng tuyển sang phiên bản JD mới khi JD cập nhật | ATS |
| 32 | `application_screenings` | C | [03-erd-ats.md](./03-erd-ats.md) | `screening_id` | Kết quả sàng lọc sơ bộ hồ sơ ứng tuyển | ATS |
| 33 | `application_status_history` | C | [03-erd-ats.md](./03-erd-ats.md) | `status_history_id` | Nhật ký chuyển trạng thái ứng tuyển gắn phiên bản JD tại thời điểm đó | ATS |
| 34 | `interview_appointments` | C | [03-erd-ats.md](./03-erd-ats.md) | `appointment_id` | Lịch hẹn phỏng vấn (hỗ trợ hẹn lại qua `rescheduled_from_id`) | ATS |
| 35 | `interview_results` | C | [03-erd-ats.md](./03-erd-ats.md) | `interview_result_id` | Kết quả đánh giá buổi phỏng vấn | ATS |
| 36 | `offers` | C | [03-erd-ats.md](./03-erd-ats.md) | `offer_id` | Thư mời nhận việc có phiên bản và mức lương đề nghị | ATS |
| 37 | `offer_responses` | C | [03-erd-ats.md](./03-erd-ats.md) | `response_id` | Phản hồi chấp nhận hoặc từ chối offer của ứng viên | ATS |
| 38 | `d1_proposals` | C | [03-erd-ats.md](./03-erd-ats.md) | `proposal_id` | Đề xuất xác nhận ngày đầu đi làm thực tế (D1) với Maker-checker | ATS |
| 39 | `skills_catalog` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `skill_id` | Danh mục kỹ năng chuẩn hóa | Passport/Job Fit |
| 40 | `worker_passports` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `passport_id` | Hộ chiếu lao động theo phiên bản gắn với `person_id` | Passport/Job Fit |
| 41 | `passport_skills` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `passport_skill_id` | Kỹ năng trong hộ chiếu kèm bằng chứng và thời hạn xác minh | Passport/Job Fit |
| 42 | `job_catalog` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `job_id` | Danh mục nghề nghiệp chuẩn (đồng bộ sang CRM và Job Value) | Passport/Job Fit |
| 43 | `job_rubrics` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `rubric_id` | Bộ trọng số Rubric 4 yếu tố 100 điểm theo nhóm nghề | Passport/Job Fit |
| 44 | `job_value_scores` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `job_value_id` | Điểm giá trị công việc (Skill, Effort, Responsibility, Condition) | Passport/Job Fit |
| 45 | `job_fit_rule_sets` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `rule_set_id` | Bộ quy tắc đánh giá độ phù hợp (Job Fit) gắn phiên bản JD | Passport/Job Fit |
| 46 | `job_fit_results` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `fit_id` | Kết quả chấm điểm Job Fit cho một ứng tuyển | Passport/Job Fit |
| 47 | `job_fit_result_items` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `fit_item_id` | Chi tiết từng tiêu chí giải thích điểm Job Fit (Mandatory/Preferred/Missing) | Passport/Job Fit |
| 48 | `job_fit_reviews` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `review_id` | Lịch sử rà soát/xem xét lại kết quả Job Fit khi có khiếu nại | Passport/Job Fit |
| 49 | `quality_rule_sets` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `quality_rule_id` | Bộ quy tắc đánh giá chất lượng tuyển dụng (tách riêng Job Fit) | Passport/Job Fit |
| 50 | `quality_results` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `quality_result_id` | Kết quả đánh giá chất lượng ứng viên | Passport/Job Fit |
| 51 | `evidences` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `evidence_id` | Chỉ mục bằng chứng nghiệp vụ kèm `allowed_use` và hạn hiệu lực | Shared / Passport |
| 52 | `evidence_links` | D | [04-erd-ho-chieu-job-fit.md](./04-erd-ho-chieu-job-fit.md) | `evidence_link_id` | Liên kết đa hình giữa bằng chứng và đối tượng nghiệp vụ | Shared / Passport |
| 53 | `cohorts` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `cohort_id` | Nhóm D1 theo dõi giữ chân và tính mẫu số mốc Dx (`A05-1`) | Employment |
| 54 | `cohort_members` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `cohort_member_id` | Thành viên thuộc nhóm D1, giữ nguyên `origin_d1_date` xuyên suốt | Employment |
| 55 | `placements` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `placement_id` | Lần việc D1 thực tế của người lao động tại nhà máy | Employment |
| 56 | `checkpoints` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `checkpoint_id` | Mốc theo dõi Dx (`D7`, `D30`, `D60`, `D90`) với `due_date` ngày VN | Employment |
| 57 | `checkpoint_observations` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `observation_id` | Phản hồi quan sát từ 2 phía (NLĐ & Khách) tại mốc Dx | Employment |
| 58 | `checkpoint_conclusions` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `conclusion_id` | Kết luận đối soát tách riêng `K03A` và `K03B` theo phiên bản | Employment |
| 59 | `tasks` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `task_id` | Công việc nhắc hạn xử lý mốc Dx / lần việc cho điều phối | Employment |
| 60 | `support_cases` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `case_id` | Vụ việc hỗ trợ/khiếu nại của người lao động (cô lập bằng chứng `SUPPORT_ONLY`) | Employment |
| 61 | `case_events` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `case_event_id` | Nhật ký xử lý, đóng, mở lại vụ việc hỗ trợ | Employment |
| 62 | `employment_events` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `event_id` | Sự kiện việc làm (nghỉ phép có xác nhận, nghỉ việc, sang DN ngoài) | Employment |
| 63 | `placement_transitions` | E | [05-erd-viec-lam-ho-tro.md](./05-erd-viec-lam-ho-tro.md) | `transition_id` | Chuyển việc nội bộ sang lần việc mới qua phê duyệt `ACT-12` | Employment |
| 64 | `contract_policies` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `policy_version_id` | Chính sách hợp đồng thương mại theo khách hàng | Commercial |
| 65 | `contract_appendices` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `appendix_id` | Phụ lục hợp đồng quy định dòng dịch vụ và mô hình phí | Commercial |
| 66 | `fee_rules` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `fee_rule_id` | Quy tắc tính phí (Start/Bonus D30/D60/D90, bảo hành, hoàn/cộng dồn/thay thế) | Commercial |
| 67 | `charges` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `charge_id` | Đề nghị phí phải thu khách / phải trả đối tác với `entitlement_key` chống trùng | Commercial |
| 68 | `charge_documents` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `document_id` | Chứng từ hóa đơn / lệnh chi gắn với đề nghị phí | Commercial |
| 69 | `charge_adjustments` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `adjustment_id` | Điều chỉnh tăng/giảm/hoàn/cấn trừ trên khoản phí đã phát sinh | Commercial |
| 70 | `costs` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `cost_id` | Chi phí trực tiếp/gián tiếp và chi phí hỗ trợ NLĐ (`UC-21`, `UC-30`) | Commercial |
| 71 | `cost_allocation_rules` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `cost_rule_id` | Quy tắc phân bổ chi phí theo khách hàng, hub, chiến dịch | Commercial |
| 72 | `cost_allocations` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `cost_allocation_id` | Kết quả phân bổ chi phí chi tiết theo mẫu số Start / Retention | Commercial |
| 73 | `period_snapshots` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `snapshot_id` | Bản chốt kỳ độc lập (`QUARTERLY_KPI` & `COMMERCIAL`) trạng thái `LOCKED` bất biến | Commercial |
| 74 | `snapshot_lines` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `snapshot_line_id` | Dòng tổng hợp 5 chiều + breakdown gắn `source_id` để `ACT-13` truy vết | Commercial |
| 75 | `snapshot_adjustments` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `snapshot_adjustment_id` | Điều chỉnh sau khóa kỳ (liên kết `snapshot_id` & `snapshot_line_id`) | Commercial |
| 76 | `kpi_targets` | F | [06-erd-thuong-mai-khoa-ky.md](./06-erd-thuong-mai-khoa-ky.md) | `target_id` | Chỉ tiêu KPI theo kỳ do SPD thiết lập và Trưởng dự án duyệt (`UC-36`) | Commercial |
| 77 | `departments` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `department_id` | Cơ cấu phòng ban phân cấp phục vụ kiểm soát quyền 5 chiều (`SEC-01`) | Shared Infra |
| 78 | `positions` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `position_id` | Chức danh công việc dùng trong ma trận phân quyền | Shared Infra |
| 79 | `classification_levels` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `level_id` | Cấp bảo mật/phân loại tài liệu và dữ liệu | Shared Infra |
| 80 | `users` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `user_id` | Tài khoản người dùng nội bộ (`HUMAN`) hoặc tài khoản dịch vụ (`SERVICE`) | Shared Infra |
| 81 | `api_clients` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `client_id` | Ứng dụng/kênh tích hợp gọi API có giới hạn phạm vi `allowed_scopes` | Shared Infra |
| 82 | `roles` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `role_id` | Vai trò nghiệp vụ và kỹ thuật (`ACT-01..17`) | Shared Infra |
| 83 | `permissions` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `permission_id` | Quyền chi tiết theo tài nguyên và 7 hành động (`SEC-02`) | Shared Infra |
| 84 | `role_assignments` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `role_assignment_id` | Gán vai trò cho người dùng theo hiệu lực thời gian (`UC-38`) | Shared Infra |
| 85 | `role_permissions` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `role_permission_id` | Bảng ánh xạ N-N giữa vai trò và quyền | Shared Infra |
| 86 | `scope_grants` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `scope_grant_id` | Cấp phạm vi dữ liệu (hub, khách hàng, hồ sơ, mục đích, thời hạn) | Shared Infra |
| 87 | `access_policies` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `access_policy_id` | Chính sách kiểm soát truy cập ABAC kết hợp phân loại, phòng ban, chức vụ | Shared Infra |
| 88 | `approvals` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `approval_id` | Yêu cầu phê duyệt đa hình `(object_type, object_id, object_version)` | Shared Infra |
| 89 | `approval_steps` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `approval_step_id` | Từng bước duyệt/thẩm định bảo đảm Maker-checker | Shared Infra |
| 90 | `audit_logs` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `audit_id` | Nhật ký kiểm toán bất biến có chuỗi băm `prev_hash`/`record_hash`, che PII | Shared Infra |
| 91 | `rule_versions` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `rule_version_id` | Sổ đăng ký trung tâm các phiên bản quy tắc nghiệp vụ có phê duyệt | Shared Infra |
| 92 | `event_inbox` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `inbox_id` | Hàng đợi nhận sự kiện vào (`INT-05`) chống trùng bằng `(source_system, event_id)` | Shared Infra |
| 93 | `event_outbox` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `outbox_id` | Hàng đợi phát sự kiện ra ngoài (`INT-04` phát hành báo cáo, `ERD-01`) | Shared Infra |
| 94 | `integration_batches` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `batch_id` | Lô nhập/đồng bộ dữ liệu từ khách hàng/đối tác (`INT-03`) | Shared Infra |
| 95 | `integration_batch_lines` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `batch_line_id` | Trạng thái từng dòng trong lô nhập kèm mã lỗi chi tiết | Shared Infra |
| 96 | `exception_queue` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `exception_id` | Hàng chờ ngoại lệ lỗi lô, xung đột hash hoặc mất quyền Workspace | Shared Infra |
| 97 | `consents` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `consent_id` | Bản ghi chấp thuận/rút chấp thuận dữ liệu cá nhân theo `I18` (`ERD-10`) | Shared Infra |
| 98 | `data_requests` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `data_request_id` | Yêu cầu xem/sửa/xóa dữ liệu cá nhân (`UC-24`, hỗ trợ `on_behalf_of`) | Shared Infra |
| 99 | `retention_policies` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `retention_policy_id` | Chính sách thời hạn lưu giữ và hủy/ẩn danh hóa dữ liệu (`A03-3`) | Shared Infra |
| 100 | `workspace_documents` | G | [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md) | `workspace_document_id` | Chỉ mục tài liệu Google Workspace (`INT-02`) kèm trạng thái quyền | Shared Infra |
