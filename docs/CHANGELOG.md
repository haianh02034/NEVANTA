# Nhật ký Thay đổi & Đối soát Chuẩn hóa (`CHANGELOG.md`) — NEVANTA L3 (`docs_v1.0`)

**Phiên bản bộ tài liệu chuẩn hóa:** `1.0` (`e:\NEVANTA\docs_v1.0\`)  
**Trạng thái cổng Giai đoạn 1 (`Stage 1 Gate`):** Đã phê duyệt mở Giai đoạn 2 (`duyệt GD1` — giữ nguyên trạng 100% đối với `5` tệp nguồn gốc tại `e:\NEVANTA\`, giữ nguyên các mục `Chặn` chưa chốt dưới trạng thái `[CHỜ XÁC NHẬN — Mã Axx-y]`)  
**Tài liệu liên quan:** [Chỉ mục trung tâm](./README.md) · [Tổng quan & Ranh giới](./01-tong-quan-va-ranh-gioi.md) · [Tổng quan ERD](./erd/00-erd-tong-quan.md) · [Kiến trúc tổng thể SAD](./sad/01-kien-truc-tong-the.md) · [Danh mục mục chờ chốt](./quan-tri/danh-muc-muc-cho-chot.md) · [Bảng ánh xạ 100% nguồn → đích](./quan-tri/bang-anh-xa-nguon-dich.md)

---

## 1. Bảo toàn 5 Tệp Nguồn Chỉ Đọc (Baseline Integrity)

Bộ tài liệu chuẩn hóa `docs_v1.0` (gồm **37 tệp Markdown** phân rã theo mô-đun) được biên soạn mới hoàn toàn trong `e:\NEVANTA\docs_v1.0\`; **0 sửa đổi, 0 ghi đè, 0 xóa** đối với `5` tệp nguồn gốc (cùng `2` tệp ảnh `.png` đi kèm) tại `e:\NEVANTA\`:

| STT | Tệp nguồn chỉ đọc (`e:\NEVANTA\`) | Phiên bản gốc | Mã băm SHA-256 Baseline |
| ---: | --- | --- | --- |
| 1 | `NEVANTA_DAC_TA_HE_THONG_L3.md` | Đặc tả `0.1` (`06/12/2026`) | `B471AB12C2C32429CC334274912CAD895E4E7FC0671A7CE34259DC159078CD1D` |
| 2 | `NEVANTA_DAC_TA_HE_THONG_L3_BAN_GIAO_IT_NECIMATECH_GROUP.docx` | Bản Word bàn giao IT (`0.1`) | `DFEF98E530E50445B205650D3AA85A43A2E8B1FA349BDE98831500FCA1AD6D3B` |
| 3 | `code-mermaid-diagram.md` | ERD chuẩn (`100` thực thể, `215` quan hệ) | `62960A97642926F3146C4C1556A8231DC5E79095190ED9E219728DB663D1DB3A` |
| 4 | `NEVANTA_USE_CASES_L3.md` | Bộ đặc tả Use Case (`0.3`, `UC-01..UC-38`) | `D75A159046EF6C33CE887202DDB79A13432B45974E14E503CBD404971CE239D6` |
| 5 | `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` | PTTK (`SRS · SAD · ERD`, bản `0.1`) | `EB10A1972384BCDF7161AEE3D008498AC7328402B4194EC2FD5B58DD259FCAE9` |

*Quy tắc ưu tiên áp dụng khi hợp nhất:*
- Nghiệp vụ, Use Case, RACI & Vòng đời trạng thái: **`Use Case 0.3` > `PTTK 0.1` > `Đặc tả 0.1`**.
- Tên thực thể, cột và quan hệ CSDL: **`code-mermaid-diagram.md` (ERD)** là chuẩn gốc.

---

## 2. Kiểm soát Mô hình Dữ liệu ERD: Bảo toàn `100` Thực thể & Giải trình Delta Quan hệ `215 → 238 (+23)`

### 2.1. Bảo toàn 100/100 thực thể gốc (`0` thêm, `0` xóa, `0` đổi tên)
Toàn bộ **`100` thực thể** từ `code-mermaid-diagram.md` được giữ nguyên tên bảng, khóa chính và toàn bộ thuộc tính cốt lõi, phân tách thành 7 tệp ERD chuyên đề (`01..07`), 1 tệp tổng quan (`00`) và 1 tệp ràng buộc DDL (`08`):

| Nhóm ERD | Tệp đích (`erd/`) | Thực thể gốc | Quan hệ gốc | Cạnh bổ sung (`ERD-01/02`) | Tổng quan hệ sau chuẩn hóa |
| :---: | --- | ---: | ---: | ---: | ---: |
| **A · CRM & Website** | [01-erd-crm-web.md](./erd/01-erd-crm-web.md) | `13` | `21` | `0` | `21` |
| **B · VMS Nguồn tuyển** | [02-erd-vms.md](./erd/02-erd-vms.md) | `9` | `24` | `+7` | `31` |
| **C · ATS & Định danh** | [03-erd-ats.md](./erd/03-erd-ats.md) | `16` | `31` | `+5` | `36` |
| **D · Hộ chiếu & Job Fit** | [04-erd-ho-chieu-job-fit.md](./erd/04-erd-ho-chieu-job-fit.md) | `14` | `28` | `+1` | `29` |
| **E · Việc làm & Hỗ trợ** | [05-erd-viec-lam-ho-tro.md](./erd/05-erd-viec-lam-ho-tro.md) | `11` | `30` | `+5` | `35` |
| **F · Thương mại & Khóa kỳ** | [06-erd-thuong-mai-khoa-ky.md](./erd/06-erd-thuong-mai-khoa-ky.md) | `13` | `54` | `+4` | `58` |
| **G · Bảo mật, Duyệt & Tích hợp** | [07-erd-bao-mat-duyet-tich-hop.md](./erd/07-erd-bao-mat-duyet-tich-hop.md) | `24` | `27` | `+1` | `28` |
| **Tổng cộng** | **7 nhóm (`A–G`)** | **`100`** | **`215`** | **`+23`** | **`238`** |

### 2.2. Chi tiết đầy đủ `23` cạnh quan hệ bổ sung (`22` cạnh `ERD-02` + `1` cạnh `ERD-01`)
Trong `code-mermaid-diagram.md`, có `22` cột khóa ngoại (`FK`) nghiệp vụ đã được khai báo trong thân bảng nhưng bị thiếu nét vẽ quan hệ Mermaid (`ERD-02`), cùng `1` thực thể bị cô lập hoàn toàn không có nét nối (`event_outbox`, `ERD-01`). Theo quyết định `TECH-02`, bộ tài liệu `docs_v1.0/erd/` vẽ bổ sung đầy đủ **`23` cạnh** sau để sơ đồ khớp 100% với ràng buộc khóa ngoại DDL:

| STT | Mã | Nhóm | Quan hệ bổ sung trên sơ đồ Mermaid | Cột FK nguồn | Lý do kỹ thuật & nghiệp vụ |
| ---: | :---: | :---: | --- | --- | --- |
| 1 | `ERD-02` | **B** | `persons o\|--o{ referrals : referred_person` | `referrals.person_id` | Gắn lượt giới thiệu vào mã người sau xác minh (`UC-06`, `UC-11`) |
| 2 | `ERD-02` | **B** | `applications o\|--o{ referrals : linked_application` | `referrals.application_id` | Liên kết lượt giới thiệu tới hồ sơ ứng tuyển ATS tương ứng |
| 3 | `ERD-02` | **B** | `evidences o\|--o{ referrals : supports_referral` | `referrals.evidence_id` | Lưu chứng cứ giới thiệu của đối tác nguồn |
| 4 | `ERD-02` | **B** | `persons \|\|--o{ source_attributions : attributed_person` | `source_attributions.person_id` | Xác định người lao động thuộc bản ghi quyền nguồn |
| 5 | `ERD-02` | **B** | `partners \|\|--o{ source_attributions : attributed_partner` | `source_attributions.partner_id` | Xác định đối tác nắm quyền nguồn |
| 6 | `ERD-02` | **B** | `evidences o\|--o{ dispute_claims : substantiates_claim` | `dispute_claims.evidence_id` | Chứng cứ bảo vệ yêu sách từng bên trong tranh chấp N bên (`UC-11`) |
| 7 | `ERD-02` | **B** | `evidences o\|--o{ attribution_decisions : substantiates_decision` | `attribution_decisions.evidence_id` | Chứng cứ kết luận cuối cùng cho quyết định quy nguồn |
| 8 | `ERD-02` | **C** | `jd_versions \|\|--o{ application_status_history : contextualizes_status` | `application_status_history.jd_version_id` | Bảo toàn ngữ cảnh phiên bản JD tại thời điểm chuyển trạng thái (`UC-07`, `UC-08`) |
| 9 | `ERD-02` | **C** | `jd_versions \|\|--o{ interview_appointments : contextualizes_interview` | `interview_appointments.jd_version_id` | Ghi nhận phiên bản JD gắn với buổi phỏng vấn trước/sau chuyển JD |
| 10 | `ERD-02` | **C** | `persons \|\|--o{ d1_proposals : proposed_for` | `d1_proposals.person_id` | Đối soát nhất quán người lao động với `applications.person_id` khi lập D1 (`UC-09`) |
| 11 | `ERD-02` | **C** | `sites \|\|--o{ d1_proposals : stationed_at` | `d1_proposals.site_id` | Xác định nhà máy thực tế người lao động đi làm ngày D1 |
| 12 | `ERD-02` | **C** | `requisitions \|\|--o{ d1_proposals : fulfills_requisition` | `d1_proposals.requisition_id` | Xác định đơn tuyển hưởng chỉ tiêu D1 |
| 13 | `ERD-02` | **D** | `jd_versions \|\|--o{ job_fit_results : evaluates_against` | `job_fit_results.jd_version_id` | Lưu phiên bản JD được dùng khi chấm Job Fit (`UC-15`, `UC-08`) |
| 14 | `ERD-02` | **E** | `persons o\|--o{ checkpoint_observations : subject_of` | `checkpoint_observations.person_id` | Gắn quan sát phản hồi tới đúng người lao động (cả khi nhập hộ `on_behalf_of`) |
| 15 | `ERD-02` | **E** | `evidences o\|--o{ checkpoint_observations : substantiates` | `checkpoint_observations.evidence_id` | Chứng cứ điểm danh/bảng lương/HĐLĐ chứng minh quan sát mốc `Dx` |
| 16 | `ERD-02` | **E** | `persons \|\|--o{ support_cases : concerns` | `support_cases.person_id` | Gắn vụ việc hỗ trợ/khiếu nại trực tiếp tới người lao động (`UC-18`) |
| 17 | `ERD-02` | **E** | `evidences o\|--o{ support_cases : documents` | `support_cases.evidence_id` | Bằng chứng vụ việc hỗ trợ (`allowed_use = SUPPORT_ONLY` / `RESTRICTED`) |
| 18 | `ERD-02` | **E** | `evidences o\|--o{ employment_events : substantiates` | `employment_events.evidence_id` | Bằng chứng sự kiện việc làm (nghỉ phép, nghỉ việc, sang DN ngoài) |
| 19 | `ERD-02` | **F** | `requisitions o\|--o{ costs : incurs_for` | `costs.requisition_id` | Gắn chi phí trực tiếp vào đơn tuyển phát sinh chi phí (`UC-21`) |
| 20 | `ERD-02` | **F** | `customers o\|--o{ cost_allocations : allocated_to_customer` | `cost_allocations.customer_id` | Chiều phân bổ chi phí theo khách hàng |
| 21 | `ERD-02` | **F** | `hubs o\|--o{ cost_allocations : allocated_to_hub` | `cost_allocations.hub_id` | Chiều phân bổ chi phí theo địa bàn/hub |
| 22 | `ERD-02` | **F** | `period_snapshots \|\|--o{ snapshot_adjustments : adjusts_snapshot` | `snapshot_adjustments.snapshot_id` | Gắn điều chỉnh sau khóa kỳ trực tiếp vào bản chốt bị điều chỉnh (`UC-22`) |
| 23 | `ERD-01` | **G** | `period_snapshots \|\|--o{ event_outbox : publishes` | Tham chiếu trong `event_outbox.payload` | Kết nối thực thể cô lập `event_outbox` phục vụ phát hành 2 feed `INT-04` (`UC-22`). *(Ghi chú `GAP-13`: cũng có thể phát sự kiện `SUBMISSION_RECEIVED` nếu `UC-05` chạy bất đồng bộ).* |

### 2.3. Cập nhật tại chỗ & Quy ước `users` Audit FK (`ERD-10`, `ERD-03`)
- **`ERD-10` (thay đổi tại chỗ, chênh lệch số cạnh = `0`):** Chuyển cạnh gốc `persons ||--o{ consents : grants` thành quan hệ tùy chọn **`persons o|--o{ consents : grants`** tại [07-erd-bao-mat-duyet-tich-hop.md](./erd/07-erd-bao-mat-duyet-tich-hop.md) và đánh dấu `consents.person_id` là `nullable before verification` trong [08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md), cho phép `UC-05` lưu consent ngay khi ứng viên nộp đơn trước khi `UC-06` tạo/xác minh `person_id`.
- **`ERD-03` (quy ước `21` cột audit `users` FK trên `20` bảng):** Trong `code-mermaid-diagram.md`, `13` cạnh đã nối trực tiếp tới `users` (`departments` + `positions` và `11` bảng nghiệp vụ/hạ tầng). Riêng **`21` cột khóa ngoại kiểm toán/nhân sự thao tác** trên `20` bảng còn lại được giữ dưới dạng quy ước trong từ điển cột của từng tệp `erd/01..07` và tạo `FOREIGN KEY` đầy đủ trong PostgreSQL DDL ([08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md)) để sơ đồ Mermaid giữ sạch, không chồng chéo:
  - Nhóm A (`3` cột): `jd_change_history.changed_by`, `publication_drafts.created_by`, `publication_events.actor_id`.
  - Nhóm B (`2` cột): `source_disputes.opened_by`, `attribution_decisions.decided_by`.
  - Nhóm C (`7` cột): `duplicate_candidates.resolved_by`, `application_jd_migrations.decided_by`, `application_screenings.screened_by`, `application_status_history.changed_by`, `interview_appointments.created_by`, `interview_results.assessed_by`, `d1_proposals.recorded_by`.
  - Nhóm D (`2` cột): `job_fit_reviews.reviewer_id`, `evidences.verified_by`.
  - Nhóm E (`6` cột trên `5` bảng): `checkpoint_observations.submitted_by`, `tasks.assigned_to`, `support_cases.recorded_by`, `support_cases.owner_id`, `case_events.actor_id`, `employment_events.recorded_by`.
  - Nhóm F (`1` cột): `period_snapshots.locked_by`.
  *(Ngoài ra tại Nhóm G, `data_requests` đã có cạnh nối `handled_by -> users` trong sơ đồ gốc và cột `data_requests.recorded_by` cũng tham chiếu `users.user_id` trong DDL).*

---

## 3. Tổng hợp Hiệu chỉnh Kỹ thuật & Khắc phục Bất nhất (`ERD-04..13`, `GAP-08..15`)

### 3.1. Hiệu chỉnh kỹ thuật trên mô hình dữ liệu & DDL (`ERD-04` → `ERD-13`)
| Mã | Nội dung hiệu chỉnh đã thực hiện trong `docs_v1.0/` | Vị trí áp dụng chính |
| :---: | --- | --- |
| **`ERD-04`** | **ĐÃ CHỐT (`A02-5`, 09/12/2026):** Bổ sung 4 cột nguồn (`object_type`, `object_ref_id`, `fee_type`, `milestone`) vào bảng `charges` để sinh `entitlement_key` xác định và thống nhất tên `object_ref_id` chuẩn DDL PostgreSQL. | [06-erd-thuong-mai-khoa-ky.md](./erd/06-erd-thuong-mai-khoa-ky.md), [08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md), [07-thuong-mai-bao-cao.md](./srs/07-thuong-mai-bao-cao.md) |
| **`ERD-05`** | Chuẩn hóa tên cột trạng thái từ `applications.status` (lỗi trong `PTTK` dòng 242, 249) sang đúng chuẩn ERD **`applications.application_status`**. | [03-luong-ats-vms.md](./sad/03-luong-ats-vms.md), [03-ats-onsite.md](./srs/03-ats-onsite.md), [03-erd-ats.md](./erd/03-erd-ats.md) |
| **`ERD-06`** | Bổ sung **`PAYMENT_ORDERED`** vào tập giá trị `charges.charge_status` (cho luồng `PAYABLE_PARTNER` tại `UC-12` → `UC-20`) và bổ sung vào ràng buộc `CHECK` DDL. | [06-erd-thuong-mai-khoa-ky.md](./erd/06-erd-thuong-mai-khoa-ky.md), [08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md), [05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) |
| **`ERD-07`** | Bổ sung **`PENDING_CONFIRMATION`** vào tập giá trị `jd_versions.lifecycle_status` (khớp `UC-02` và `PTTK`) cùng ràng buộc `CHECK` DDL. | [01-erd-crm-web.md](./erd/01-erd-crm-web.md), [08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md), [01-crm-danh-muc.md](./srs/01-crm-danh-muc.md) |
| **`ERD-08`** | **ĐÃ CHỐT (`A04-5`, 09/12/2026):** Chuẩn hóa `period_snapshots.snapshot_type` tách rõ 2 loại — chốt KPI theo Quý (`QUARTERLY_KPI`) và chốt thương mại theo kỳ thanh toán từng khách (`CUSTOMER_BILLING` / `COMMERCIAL`). | [06-erd-thuong-mai-khoa-ky.md](./erd/06-erd-thuong-mai-khoa-ky.md), [08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md), [07-thuong-mai-bao-cao.md](./srs/07-thuong-mai-bao-cao.md) |
| **`ERD-09`** | Sửa chiều diễn giải bị ngược trong `UC 0.3` (`UC-20`): khoản phí cũ (VD: `D30`) ghi `superseded_by_charge_id` trỏ tới `charge_id` của khoản phí mới thay thế (VD: `D60`), đồng bộ với mẫu `jd_versions.superseded_by`. | [04-nhom-thuong-mai-bao-mat-tich-hop.md](./use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md), [05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md), [06-phu-luc-pii-sla.md](./use-cases/06-phu-luc-pii-sla.md) |
| **`ERD-10`** | Đổi `persons o|--o{ consents` và đánh dấu `consents.person_id` là `nullable before verification` cho luồng `UC-05` → `UC-06`. | [07-erd-bao-mat-duyet-tich-hop.md](./erd/07-erd-bao-mat-duyet-tich-hop.md), [02-luong-crm-web.md](./sad/02-luong-crm-web.md) |
| **`ERD-11`** | Bọc khối ```` ```mermaid ```` chuẩn cho toàn bộ sơ đồ ERD tách lớp và sửa lỗi đánh số trùng `%% 4.` hai lần ở mục H thành `1..6` liên tục. | [01-erd-crm-web.md](./erd/01-erd-crm-web.md) .. [08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md) |
| **`ERD-12`** | Đối soát ánh xạ cột nhập hộ `on_behalf_of` trên `checkpoint_observations`: `submitted_by` = `recorded_by`, `channel` = `intake_channel`, `(observer_type, person_id)` = `on_behalf_of`, kèm đề xuất chuẩn hóa DDL/view alias. | [05-erd-viec-lam-ho-tro.md](./erd/05-erd-viec-lam-ho-tro.md), [08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md), [04-luong-ho-chieu-viec-lam.md](./sad/04-luong-ho-chieu-viec-lam.md) |
| **`ERD-13`** | Chuẩn hóa cơ chế phê duyệt đa hình `approvals(object_type, object_id, object_version)` cho `web_publications`, `kpi_targets`, `role_assignments`/`scope_grants`, `costs`; bổ sung `role_permissions` vào `UC-38` tại Phụ lục `7.1`; ghi nhận đề xuất DDL thêm `kpi_targets.status`, `costs.case_id`/`approval_id`. | [08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md), [06-phu-luc-pii-sla.md](./use-cases/06-phu-luc-pii-sla.md), [07-erd-bao-mat-duyet-tich-hop.md](./erd/07-erd-bao-mat-duyet-tich-hop.md) |

### 3.2. Khắc phục thiếu sót & bất nhất liên tài liệu (`GAP-08` → `GAP-15`)
- **`GAP-08` (Đủ `100/100` bảng ở Write Owner SAD):** Bổ sung `3` bảng bị thiếu trong `PTTK 1.3`: `application_status_history` và `person_merge_items` vào **Phân hệ 3 (ATS)**; `role_permissions` vào **Phân hệ 8 (Dùng chung SEC/INT/OPS)** tại [01-kien-truc-tong-the.md](./sad/01-kien-truc-tong-the.md).
- **`GAP-09` (Đủ `38/38` Use Case trong SRS):** Bổ sung `UC-25`, `UC-26`, `UC-34` vốn bị thiếu trong danh mục tóm tắt `PTTK 2.1/2.2` vào [README.md](./README.md), [08-phi-chuc-nang-dl-sec-int-ops.md](./srs/08-phi-chuc-nang-dl-sec-int-ops.md) và [ma-tran-truy-vet.md](./traceability/ma-tran-truy-vet.md).
- **`GAP-10` (Hoàn thiện 4 lớp luồng cho `UC-31..33, UC-37, UC-38` & `UC-34`):** Biên soạn đầy đủ 4 lớp thiết kế (`Module User Flow`, `Module Workflow`, `Functional Flow`, `System Interaction Flow`) cho `UC-31`, `UC-32`, `UC-33`, `UC-37`, `UC-38` tại [05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) và chuỗi E2E `UC-34` tại [05-kich-ban-e2e-u16.md](./use-cases/05-kich-ban-e2e-u16.md).
- **`GAP-11` (Đồng bộ tác nhân trên Sơ đồ Use Case tổng quan):** Sửa sơ đồ Mermaid tại [00-tong-quan-actors-raci-lifecycle.md](./use-cases/00-tong-quan-actors-raci-lifecycle.md) khớp 100% với đặc tả chi tiết và RACI, gồm `7` UC lệch đã xác định (`UC-02` +`ACT-12`, `UC-06` +`ACT-02`, `UC-22` +`ACT-01`, `UC-26` +`ACT-02, ACT-04`, `UC-31` +`ACT-14`, `UC-34` +`ACT-11, ACT-16, ACT-17`, `UC-35` +`ACT-01, ACT-04`) đồng thời đồng bộ thêm `UC-08` (+`ACT-02`) và `UC-17` (+`ACT-12`) với RACI & chi tiết UC.
- **`GAP-12` (Đồng bộ `UC-34` & `DL-03`/`U12`):** Bổ sung dòng truy vết riêng cho `UC-34` (`U16`) và đồng bộ nhãn `U12`, `U13` cho `DL-03` (`UC-26`) tại [00-tong-quan-actors-raci-lifecycle.md](./use-cases/00-tong-quan-actors-raci-lifecycle.md) và [ma-tran-truy-vet.md](./traceability/ma-tran-truy-vet.md).
- **`GAP-13` (Làm rõ `event_outbox` ở `UC-05`):** Xác định `UC-05` ghi `consents` + `application_submissions` khi gọi đồng bộ API `INT-01`, và chỉ ghi thêm `event_outbox` (`SUBMISSION_RECEIVED`) nếu triển khai chế độ phát sự kiện bất đồng bộ sang ATS tại [02-luong-crm-web.md](./sad/02-luong-crm-web.md) và [06-phu-luc-pii-sla.md](./use-cases/06-phu-luc-pii-sla.md).
- **`GAP-15` (Làm rõ dữ liệu mẫu `UC-34` U16a/U16b):** Tách rõ tập 3 người đủ tuổi D30 của `KH-01` (`UV-01` qua Web, `UV-04`, `UV-05` — tổng phải thu `7.000.000 đ`, `K03A = 1/3`, `K03B = 2/3` + `1` chờ xác minh) và 2 hồ sơ ngoại lệ tại `KH-02` (`UV-02` đổi JD chưa D1, `UV-03` D1 ngày `20/03/2027` chưa đủ tuổi D30 `NOT_MATURE` — `DT-A` thắng `DT-B` cho đúng `1` dòng phải trả `500.000 đ`) tại [05-kich-ban-e2e-u16.md](./use-cases/05-kich-ban-e2e-u16.md) và [bo-test-case-nghiem-thu.md](./traceability/bo-test-case-nghiem-thu.md).

---

## 4. Danh mục Đầy đủ `26` Mã Luồng `FN-*` (`11` Kế thừa `PTTK` + `15` Định danh Cấu trúc Đề xuất Mới)

Để bảo đảm mọi Use Case (`UC-01..UC-38`) đều có luồng thực thi 4 lớp (`Input → Validate → Rules/Constraints → Output`) và truy vết được 100%, bộ tài liệu `sad/` sử dụng **26 mã `FN-*`**:
- **`11` mã kế thừa trực tiếp từ `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (`PTTK`):** giữ nguyên mã gốc (riêng `FN-TM-02` trước đây chỉ mới được gọi tên tại `FN-VMS-01` dòng 291 nên đã được bổ sung thân đặc tả 4 lớp đầy đủ).
- **`15` mã mới gắn thẻ `[Mã định danh cấu trúc đề xuất mới]`:** bổ sung để bao phủ toàn bộ các Use Case còn lại chưa có mã `FN-*` riêng trong `PTTK`.

| STT | Mã `FN-*` | Phân loại nguồn | Tài liệu SAD chứa đặc tả | Use Case phủ | Ghi chú chuẩn hóa |
| ---: | --- | --- | --- | --- | --- |
| 1 | `FN-CRM-01` | Kế thừa `PTTK` | [sad/02-luong-crm-web.md](./sad/02-luong-crm-web.md) | `UC-01`, `UC-02` | Mở rộng bao quát tạo Khách/Site/Campaign (`UC-01`) và vòng đời JD (`UC-02`) |
| 2 | `FN-CRM-02` | Kế thừa `PTTK` | [sad/02-luong-crm-web.md](./sad/02-luong-crm-web.md) | `UC-03` | Tách bản JD gốc nội bộ và tạo `publication_drafts` (`allowed_fields`) |
| 3 | `FN-CRM-03` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/02-luong-crm-web.md](./sad/02-luong-crm-web.md) | `UC-27`, `UC-36` | Quản trị danh mục nền (`UC-27`) & phê duyệt chỉ tiêu KPI SPD (`UC-36`) |
| 4 | `FN-WEB-01` | Kế thừa `PTTK` | [sad/02-luong-crm-web.md](./sad/02-luong-crm-web.md) | `UC-05` | Tiếp nhận hồ sơ công khai `INT-01`, làm rõ `GAP-13` & `ERD-10` |
| 5 | `FN-WEB-02` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/02-luong-crm-web.md](./sad/02-luong-crm-web.md) | `UC-04` | Biên tập song ngữ VI–EN, rà soát Pháp chế, duyệt, xuất bản & thu hồi (`UC-04`) |
| 6 | `FN-ATS-01` | Kế thừa `PTTK` | [sad/03-luong-ats-vms.md](./sad/03-luong-ats-vms.md) | `UC-06`, `UC-09` | Tiếp nhận đa kênh, xác minh, gộp/tách hồ sơ & kích hoạt `placements` D1 idempotent |
| 7 | `FN-ATS-02` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/03-luong-ats-vms.md](./sad/03-luong-ats-vms.md) | `UC-07`, `UC-08` | Sàng lọc, hẹn/hẹn lại PV, Offer (`applications.application_status`) & chuyển đổi JD |
| 8 | `FN-ATS-03` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/03-luong-ats-vms.md](./sad/03-luong-ats-vms.md) | `UC-09` | Lập đề nghị D1 đơn lẻ/theo lô `on_behalf_of`, kiểm tra chéo & tái tuyển |
| 9 | `FN-VMS-01` | Kế thừa `PTTK` | [sad/03-luong-ats-vms.md](./sad/03-luong-ats-vms.md) | `UC-10`, `UC-11` | Quản lý đối tác, phân bổ đơn, ghi nhận lượt gửi & phát hiện tranh chấp N bên |
| 10 | `FN-VMS-02` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/03-luong-ats-vms.md](./sad/03-luong-ats-vms.md) | `UC-11`, `UC-12` | Thẩm định tranh chấp nguồn, quyết định quy nguồn & chuyển sang Thương mại (`UC-20`) |
| 11 | `FN-HC-01` | Kế thừa `PTTK` | [sad/04-luong-ho-chieu-viec-lam.md](./sad/04-luong-ho-chieu-viec-lam.md) | `UC-13`, `UC-15` | Hộ chiếu Lao động & chấm Job Fit giải thích được qua View Whitelist (`HC-04`) |
| 12 | `FN-HC-02` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/04-luong-ho-chieu-viec-lam.md](./sad/04-luong-ho-chieu-viec-lam.md) | `UC-14` | Cấu hình Rubric 4 yếu tố 100 điểm, chấm giá trị công việc & phê duyệt phiên bản |
| 13 | `FN-HC-03` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/04-luong-ho-chieu-viec-lam.md](./sad/04-luong-ho-chieu-viec-lam.md) | `UC-35`, `UC-28` | Quản lý bộ quy tắc Job Fit (`UC-35`) & đánh giá Chất lượng tuyển dụng độc lập (`UC-28`) |
| 14 | `FN-VL-01` | Kế thừa `PTTK` | [sad/04-luong-ho-chieu-viec-lam.md](./sad/04-luong-ho-chieu-viec-lam.md) | `UC-16`, `UC-17` | Sinh lịch `Dx = D1+(x-1)`, sự kiện việc làm, chuyển việc & kiểm tra hiệu lực quan sát |
| 15 | `FN-VL-02` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/04-luong-ho-chieu-viec-lam.md](./sad/04-luong-ho-chieu-viec-lam.md) | `UC-17` | Đối soát hai phía, xử lý ngoại lệ & phê duyệt kết luận riêng `K03A` / `K03B` |
| 16 | `FN-VL-03` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/04-luong-ho-chieu-viec-lam.md](./sad/04-luong-ho-chieu-viec-lam.md) | `UC-18`, `UC-30` | Tiếp nhận/xử lý vụ việc hỗ trợ/khiếu nại (`SUPPORT_ONLY`) & duyệt chi dịch vụ riêng |
| 17 | `FN-TM-01` | Kế thừa `PTTK` | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-19`, `UC-20` | Cấu hình phụ lục/`fee_rules` (cấm `K03B`) & sinh đề nghị phải thu khách chống trùng |
| 18 | `FN-TM-02` | Kế thừa `PTTK` *(bổ sung thân đầy đủ)* | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-12`, `UC-20`, `UC-16`, `UC-17` | Tiếp nhận quyền nguồn VMS (`PAYABLE_PARTNER`), lệnh chi `PAYMENT_ORDERED`, hoàn/điều chỉnh |
| 19 | `FN-TM-03` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-21`, `UC-22`, `UC-29` | Ghi/phân bổ chi phí, khóa kỳ độc lập KPI/Thương mại (`LOCKED`) & truy vết `ACT-13` |
| 20 | `FN-SEC-01` | Kế thừa `PTTK` | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-23` | Kiểm soát truy cập 5 chiều tại máy chủ & nhật ký kiểm toán chuỗi băm bất biến |
| 21 | `FN-SEC-02` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-23`, `UC-37`, `UC-38` | Vòng đời phân quyền RBAC/kiêm nhiệm (`UC-38`), ngoại lệ (`UC-23`) & duyệt xuất (`UC-37`) |
| 22 | `FN-SEC-03` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-24`, `UC-32` | Thực thi chính sách PII `I18` trên 6 vị trí (`UC-24`) & chuyển dữ liệu thật có quay lui (`UC-32`) |
| 23 | `FN-INT-01` | Kế thừa `PTTK` | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-26` | Tiếp nhận sự kiện idempotent `event_inbox` (`INT-05`) & nhập lô theo dòng (`INT-03`) |
| 24 | `FN-INT-02` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-25`, `UC-26` | Đồng bộ chỉ mục Google Workspace (`INT-02`), phát hiện mất quyền & xử lý lại dòng lỗi |
| 25 | `FN-INT-03` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-31`, `UC-33` | Quản trị `exception_queue`, đo tải `OPS-01`, diễn tập RTO/RPO `OPS-03` & phát hành/rollback |
| 26 | `FN-OPS-01` | `[Mã định danh cấu trúc đề xuất mới]` | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) | `UC-31`, `UC-34` | Scheduler quét hạn nhắc việc/leo thang không PII (`UC-31`) & điều phối chuỗi E2E (`UC-34`) |

---

## 5. Tổng kết Cổng Giai đoạn 1 (`duyệt GD1`) & Các Mục `Chặn` Được Bảo lưu `[CHỜ XÁC NHẬN]`

Theo quyết định phê duyệt mở Giai đoạn 2 (`Stage 1 Gate Approved`), bộ tài liệu `docs_v1.0/` **không tự ý chốt ép** bất kỳ tham số pháp lý/PII, hạn mức phê duyệt/tài chính, SLA trọng yếu hay xung đột đổi logic nghiệp vụ nào. Toàn bộ **`34` mục** trong [quan-tri/danh-muc-muc-cho-chot.md](./quan-tri/danh-muc-muc-cho-chot.md) gồm:
- **`7` mục Nhóm 1 ĐÃ CHỐT chính thức (09/12/2026):**
    1. `A01-3` (`GAP-01`): **Phương án B** — Anh Hữu (`ACT-03`) xác nhận/duyệt JD trực tiếp không qua `ACT-12` (khớp `CRM-02`).
    2. `A05-4` (`GAP-02`): **Phương án A** — Tự xác nhận `K03A`/`K03B` khi hai phía khớp hoàn toàn + hậu kiểm mẫu; dòng lệch/K03B tự tìm đẩy `ACT-03`/`ACT-12`.
    3. `A05-3` (`GAP-03`): **Phương án A** — Giữ `K03A = Đạt` khi NLĐ chuyển sang `site_id` khác trong cùng `customer_id`.
    4. `A07-2` (`GAP-05`): **Phương án A (`I22`)** — Website GĐ1 chỉ công bố tin + form ứng tuyển công khai (`UC-05`), không đăng nhập `ACT-07`/`ACT-08`, dùng `on_behalf_of`.
    5. `A04-4` (`GAP-07`): **Anh Hữu (`ACT-03`)** thẩm định tranh chấp nguồn `UC-11`, SLA **`5–7` ngày**, và **Anh Hữu (`ACT-03`) được tự duyệt chi phí kèm phiếu báo cáo**.
    6. `A04-5` (`ERD-08`): **Phương án A** — Tách rõ `QUARTERLY_KPI` (theo Quý) và `CUSTOMER_BILLING`/`COMMERCIAL` (theo kỳ thanh toán từng khách).
    7. `A02-5` (`ERD-04`): **Đồng ý** — Bổ sung 4 cột `object_type`, `object_ref_id`, `fee_type`, `milestone` vào bảng `charges` để sinh `entitlement_key` xác định.
- **`24` mục Nhóm 2–6 ĐÃ CHỐT chính thức (11/12/2026 — hoàn tất `31/31` mục `Chặn`):**
  - **3 quyết định Phương án B trọng yếu:**
    1. `A01-4`: Khi anh Hữu (`ACT-03`) vắng mặt thì đẩy thẳng lên Trưởng dự án (`ACT-12`) duyệt thay (không lập tài khoản dự phòng riêng).
    2. `A08-3`: Lấy trực tiếp bảng phân quyền phê duyệt (`RACI`) trong hồ sơ dự án làm căn cứ ban hành, không cần văn bản ủy quyền riêng.
    3. `A02-1`: **Chốt tự xây mới toàn bộ hệ thống NEVANTA L3**, không cần kiểm kê tái sử dụng nền tảng NEVANTIS (đồng bộ `A08-2` lập dự toán tự xây L3).
  - **21 mục chọn Phương án A đề xuất:** `A01-1`, `A01-2`, `A01-5` (SLA D1 ≤ 24h + 24h), `A02-2` (Workspace 15–60 phút), `A02-3` (duyệt xuất PII/vượt ngưỡng), `A02-4` (đo tải 3 địa bàn), `A03-1..3` (mẫu tạm dev, bắt buộc Pháp chế duyệt `I18`/hạn luật trước dữ liệu thật), `A04-1` (giá giả lập UAT, nhập giá thật trước go-live), `A04-2` (ưu tiên gửi hợp lệ sớm nhất có bằng chứng), `A05-1` (Nhóm D1 = Hub + Đơn + Tháng D1), `A05-2` (≥ 1 bằng chứng xác thực K03B), `A05-5` (cửa sổ `due_date - 2` đến `+7` ngày), `A05-6` (số giả lập UAT, SPD nộp chỉ tiêu thật trước báo cáo chính thức), `A06-1` (tạm `25/25/25/25`, chốt thật trước tham chiếu lương), `A06-2` (3 phần Job Fit cấu hình theo JD), `A06-3` (SLA vụ việc `4–24h` / `2–3` ngày), `A07-1` (GMD/POD chốt tài sản trước UI), `A08-1` (Anh Hữu tự duyệt + phiếu báo cáo, vượt hạn mức trình `ACT-12`), `A08-2` (IT/Tài chính lập dự toán tự xây L3).
- **`1` mục mức `Tạm dùng`:** `TECH-02` (mốc `100` thực thể / `238` quan hệ trên sơ đồ ERD phân tách từ `215` gốc + `23` cạnh bổ sung `ERD-01/02`).
- **`2` mục mức `Dùng ngay`:** `A04-3` (VMS vận hành nội bộ 100% ở GĐ1 theo `D08`) và `TECH-01` (chuẩn hóa kỹ thuật `applications.application_status`, `PAYMENT_ORDERED`, `PENDING_CONFIRMATION`, `superseded_by_charge_id`, `consents.person_id` nullable, đồng bộ 3 bảng + 3 UC + 7 UC lệch tác nhân + 4 lớp luồng `UC-31..34, 37, 38`).
