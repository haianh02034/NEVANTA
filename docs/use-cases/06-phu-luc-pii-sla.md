# Phụ lục Kỹ thuật: Ánh xạ UC ↔ ERD, Kiểm kê PII (`I18`) & Tham số SLA Chờ Chốt

**Tài liệu nguồn chuẩn hóa:** `NEVANTA_USE_CASES_L3.md` (Mục 7) · **Đối soát ERD:** `code-mermaid-diagram.md`  
**Tài liệu liên quan:** [Tổng quan Actors & RACI](./00-tong-quan-actors-raci-lifecycle.md) · [ERD Tổng quan](../erd/00-erd-tong-quan.md) · [Ràng buộc CSDL & DDL](../erd/08-rang-buoc-csdl-ddl.md) · [Danh mục mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 7.1. Ánh xạ Use Case (`UC-01..UC-38`) ↔ Bảng & Cột ERD

> **Các quy ước kỹ thuật đã đồng bộ với `code-mermaid-diagram.md`:**
> - **Cơ chế phê duyệt đa hình (`approvals`, `ERD-13`):** Các bảng có cột `approval_id FK` trực tiếp (`jd_versions`, `partner_terms`, `person_merge_history`, `application_jd_migrations`, `d1_proposals`, `attribution_decisions`, `job_rubrics`, `job_value_scores`, `job_fit_rule_sets`, `quality_rule_sets`, `checkpoint_conclusions`, `placement_transitions`, `contract_policies`, `contract_appendices`, `fee_rules`, `charges`, `charge_adjustments`, `cost_allocation_rules`, `period_snapshots`, `snapshot_adjustments`, `rule_versions`) và các đối tượng không có cột `approval_id` FK trực tiếp (`web_publications` tại `UC-04`, `kpi_targets` tại `UC-36`, `role_assignments`/`scope_grants` tại `UC-38`, `costs` tại `UC-30`) đều dùng chung bảng `approvals(object_type, object_id, object_version)` + `approval_steps(approver_id)`. Đề xuất bổ sung DDL (`kpi_targets.status`, `costs.case_id`/`approval_id`) được ghi nhận tại [Ràng buộc CSDL & DDL](../erd/08-rang-buoc-csdl-ddl.md).
> - **Cột nhập hộ `checkpoint_observations` (`ERD-12`):** Trên `code-mermaid-diagram.md`, nghiệp vụ nhập hộ `on_behalf_of` tại `UC-17` ánh xạ vào các cột hiện có: `submitted_by` = người nhập hộ (`recorded_by`), `channel` = kênh tiếp nhận (`intake_channel`), và cặp `(observer_type, person_id)` = nhập thay cho ai (`on_behalf_of`).
> - **Cấu trúc cột `entitlement_key` trên `charges` (`ERD-04` / ĐÃ CHỐT `A02-5` ngày 09/12/2026):** Bổ sung tường minh 4 cột nguồn (`object_type`, `object_ref_id`, `fee_type`, `milestone`) vào bảng `charges` để sinh `entitlement_key` xác định theo biểu thức `(direction, object_ref_id, fee_type, milestone) WHERE charge_status <> 'CANCELLED'`.

| Use Case | Bảng dữ liệu chính | Cột & Ràng buộc trọng yếu cần kiểm thử / Đồng bộ ERD |
| --- | --- | --- |
| **UC-01** | `hubs`, `customers`, `customer_contacts`, `sites`, `campaigns` | `customers.pilot_status`, `data_sharing_scope`, `verification_source`; `customer_contacts` tách khỏi `users`. |
| **UC-02** | `requisitions`, `jd_versions`, `jd_change_history`, `approvals`, `workspace_documents` | `jd_versions.lifecycle_status` (`DRAFT / PENDING_CONFIRMATION / CONFIRMED / SUPERSEDED / EXPIRED`, `ERD-07`) chỉ do `approvals` cập nhật; `superseded_by` chỉ gán khi bản mới đạt `CONFIRMED`. |
| **UC-03** | `jd_versions`, `publication_drafts`, `web_contents` | `publication_drafts.allowed_fields` lọc trường công khai; `web_contents.draft_id` FK. |
| **UC-04** | `web_contents`, `web_assets`, `web_publications`, `publication_events`, `approvals` | `web_contents.draft_id` nullable cho trang tĩnh; `web_publications.valid_to`, `revoked_at`, `SUPERSEDED`/`PUBLISH_FAILED`; phê duyệt dùng `approvals` đa hình (`ERD-13`). |
| **UC-05** | `web_publications`, `application_submissions`, `consents`, `event_outbox` *(tùy chọn bất đồng bộ)* | `application_submissions.publication_id`, `person_id` *(nullable trước xác minh `ERD-10`)*, `receipt_id`, `receipt_idempotency_key`, `consent_id`, `notice_version`. **Làm rõ `GAP-13`:** Khi gọi đồng bộ `INT-01`, L3 ghi `consents` + `application_submissions` và trả ngay `receipt_id`; `event_outbox` chỉ ghi nếu phát sự kiện thông báo tiếp nhận bất đồng bộ sau commit. |
| **UC-06** | `application_submissions`, `duplicate_candidates`, `persons`, `person_pii`, `person_external_ids`, `person_merge_history`, `person_merge_items` | `persons.identity_status = PENDING` trước xác minh, `merged_into_person_id`; `person_merge_history.is_reverted`, `reverted_by_approval_id` cho tách hồ sơ. |
| **UC-07** | `applications`, `application_screenings`, `application_status_history`, `interview_appointments`, `interview_results`, `offers`, `offer_responses` | `applications.application_status` (`ERD-05`), `application_status_history.jd_version_id`, `interview_appointments.jd_version_id`, `rescheduled_from_id`, `attendance_status`. |
| **UC-08** | `applications`, `jd_versions`, `application_jd_migrations`, `approvals`, `job_fit_results` | `application_jd_migrations` làm nguồn sự thật phiên bản hiện hành; chạy lại `job_fit_results` chỉ để tham khảo. |
| **UC-09** | `d1_proposals`, `customer_contacts`, `placements`, `cohorts`, `cohort_members`, `evidences`, `approvals` | `d1_proposals.d1_date (date)`, `shift`, `evidence_id`, `customer_confirmed_by -> customer_contacts`, `intake_channel`, `recorded_by`; trigger `approval_steps.approver_id <> recorded_by`. |
| **UC-10** | `partners`, `partner_terms`, `partner_capabilities`, `allocations`, `evidences`, `approvals` | `partner_capabilities.evidence_id`; `allocations.due_at`, `allocated_by`; exclusion constraint trên `partner_terms[effective_from, effective_to)`. |
| **UC-11** | `referrals`, `source_attributions`, `source_disputes`, `dispute_claims`, `attribution_decisions`, `rule_versions`, `approvals` | `referrals.jd_version_id`, `submission_id`, `intake_point`; `source_disputes(person_id, requisition_id)` + `dispute_claims`; `attribution_decisions.winning_attribution_id`, `approval_id`. |
| **UC-12** | `attribution_decisions`, `charges`, `partner_terms`, `rule_versions` | «include» `UC-20` để tạo `charges` với `direction = PAYABLE_PARTNER` và `partner_term_id` (kiểm soát chống trùng qua `entitlement_key`, đã chốt `A02-5`). |
| **UC-13** | `worker_passports`, `passport_skills`, `skills_catalog`, `evidences`, `evidence_links` | `passport_skills.evidence_id` FK, `verified_by`; `evidences.valid_to` kiểm tra hết hạn. |
| **UC-14** | `job_catalog`, `job_rubrics`, `job_value_scores`, `rule_versions`, `approvals` | `job_rubrics` (4 trọng số, exclusion constraint); `job_value_scores.effort_score`, `rubric_id`, `approval_id` (lấy người duyệt từ `approval_steps`). |
| **UC-15** | `job_fit_rule_sets`, `job_fit_results`, `job_fit_result_items`, `job_fit_reviews`, `evidences` | View đầu vào lọc `evidences.allowed_use = 'JOB_FIT_ELIGIBLE'` (mặc định `UNCLASSIFIED` bị loại). |
| **UC-16** | `cohort_members`, `placements`, `checkpoints`, `employment_events`, `placement_transitions`, `tasks`, `approvals` | `checkpoints.cohort_member_id`, `due_date (date)`, `UK(cohort_member_id, checkpoint_type, age_day)`; `placement_transitions.approval_id` chỉ cho chuyển nội bộ. |
| **UC-17** | `checkpoints`, `checkpoint_observations`, `checkpoint_conclusions`, `evidences`, `rule_versions`, `approvals` | `checkpoint_observations.employment_effective_date <= due_date`, `employment_end_date (NULL or >= due_date)`, `is_self_reported_unverified`; ánh xạ nhập hộ `ERD-12` (`submitted_by` = `recorded_by`, `channel` = `intake_channel`, `observer_type` + `person_id` = `on_behalf_of`); `checkpoint_conclusions.entered_by`, `approval_id` (`approval_steps.approver_id <> entered_by`). |
| **UC-18** | `support_cases`, `case_events`, `evidences`, `evidence_links` | `support_cases.intake_channel`, `recorded_by`; `evidences.allowed_use = 'SUPPORT_ONLY' / 'RESTRICTED'`. |
| **UC-19** | `contract_policies`, `contract_appendices`, `fee_rules`, `rule_versions`, `approvals` | `fee_rules.trigger_milestone`, `eligible_metric (START/K03A)`, `warranty_days`, `refund_rule`, `rehire_rule`, `transfer_rule`, `payment_cycle`. |
| **UC-20** | `charges`, `charge_documents`, `charge_adjustments`, `fee_rules`, `partner_terms`, `rule_versions`, `approvals` | `charges.fee_rule_id` (thu khách) / `partner_term_id` (trả đối tác), `charge_status` gồm `PAYMENT_ORDERED` (`ERD-06`), `D30.superseded_by_charge_id = D60.charge_id` (`ERD-09`), partial `UK(entitlement_key)` trên 4 cột nguồn đã chốt `A02-5` (`object_type`, `object_ref_id`, `fee_type`, `milestone`). |
| **UC-21** | `costs`, `cost_allocation_rules`, `cost_allocations`, `campaigns`, `rule_versions` | `costs.campaign_id`, `borne_by`, `period_code`, `evidence_id`, `cost_rule_id`; `cost_allocations.denominator_type (START/RETENTION)`. |
| **UC-22** | `period_snapshots`, `snapshot_lines`, `snapshot_adjustments`, `kpi_targets`, `rule_versions`, `approvals`, `event_outbox` | `period_snapshots.snapshot_type` đã chốt `A04-5` tách rõ `QUARTERLY_KPI` (Quý) và `CUSTOMER_BILLING` / `COMMERCIAL` (theo kỳ thanh toán từng khách), `parent_snapshot_id`, `snapshot_status = LOCKED` bất biến, `checksum`. |
| **UC-23** | `users`, `api_clients`, `access_policies`, `audit_logs` | `users.account_type (HUMAN/SERVICE)`, `mfa_enabled`; `audit_logs.masked_diff`, `payload_hash`, `result (ALLOW/DENY)`, `prev_hash`, `record_hash`. |
| **UC-24** | `consents`, `data_requests`, `retention_policies`, `person_pii`, `evidences` | `data_requests.intake_channel`, `recorded_by`, `due_at`, `handled_by`, `evidence_id`; ẩn danh hóa `person_pii` cho dữ liệu đã khóa kỳ. |
| **UC-25** | `workspace_documents`, `evidences`, `evidence_links`, `exception_queue` | `workspace_documents.doc_version`, `classification`, `permission_status`, `owner`, `last_checked_at`. |
| **UC-26** | `integration_batches`, `integration_batch_lines`, `event_inbox`, `event_outbox`, `exception_queue` | `event_inbox` `UK(source_system, event_id)`, `payload_hash`, `retry_count`; `exception_queue.entity_type`, `entity_id`. |
| **UC-27** | `job_catalog`, `skills_catalog`, `departments`, `positions`, `classification_levels`, `approvals` | Quản trị danh mục nền chuẩn, đánh dấu ngừng hiệu lực không xóa lịch sử. |
| **UC-28** | `quality_rule_sets`, `quality_results`, `rule_versions`, `approvals` | Tách biệt khỏi `job_fit_rule_sets`; `quality_results.rule_version_id`. |
| **UC-29** | `period_snapshots`, `snapshot_lines`, `approvals`, `approval_steps`, `rule_versions`, `audit_logs`, `workspace_documents` | Tài khoản `ACT-13` chỉ có quyền `READ` trong phạm vi được cấp. |
| **UC-30** | `support_cases`, `costs`, `evidences`, `evidence_links`, `approvals` | `costs.borne_by = 'NEVANTA'`, `evidence_id` / `evidence_links` gắn chứng từ duyệt chi vụ việc; phê duyệt dùng `approvals` đa hình (`ERD-13`). |
| **UC-31** | `tasks`, `exception_queue`, `data_requests`, `evidences`, `web_assets` | Quét `due_at`, `expires_at`, `rights_expire_at` phát thông báo và leo thang. |
| **UC-32** | Toàn bộ bảng lõi + `integration_batches`, `integration_batch_lines`, `exception_queue`, `audit_logs` | Kiểm kê, ánh xạ, chạy thử và đối soát tổng dòng/liên kết/quyền trước khi chuyển thật. |
| **UC-33** | Toàn bộ dịch vụ L3, `audit_logs`, `event_inbox`, `event_outbox` | Dữ liệu kiểm thử khử định danh (`SEC-04`), đo tải (`OPS-01`), diễn tập RTO/RPO (`OPS-03`) và rollback (`OPS-05`). |
| **UC-34** | Toàn bộ luồng `CRM → WEB/VMS → ATS/HC → VL → TM → SEC/DL` | Chuỗi mã liên kết xuyên suốt cho `U16a` và 4 hồ sơ `U16b` ([05-kich-ban-e2e-u16.md](./05-kich-ban-e2e-u16.md)). |
| **UC-35** | `job_fit_rule_sets`, `rule_versions`, `approvals` | Vòng đời `DRAFT → SANDBOX_TESTED → PENDING_APPROVAL → ACTIVE → SUPERSEDED`. |
| **UC-36** | `kpi_targets`, `approvals` | `kpi_targets(hub_id, customer_id, kpi_code, target_value, period_code)`; phê duyệt qua `approvals` đa hình và đề xuất `kpi_targets.status` (`ERD-13`). |
| **UC-37** | `audit_logs`, `approvals`, `scope_grants` | Kiểm tra quyền xuất theo phạm vi, duyệt xuất PII và ghi `audit_logs`. |
| **UC-38** | `departments`, `positions`, `classification_levels`, `roles`, `permissions`, `role_permissions`, `role_assignments`, `scope_grants`, `approvals` | Vòng đời cấp/đổi/thu hồi quyền qua `roles ↔ role_permissions ↔ permissions` (`ERD-13`), quyết định kiêm nhiệm (`SEC-02`) và rà soát định kỳ. |

---

## 7.2. Bảng Kiểm kê Nơi chứa Dữ liệu Cá nhân (PII) phục vụ `UC-24` & `I18`

> **[ĐÃ CHỐT (11/12/2026) — A03-1, A03-2, A03-3]:** Toàn bộ quy trình xóa, che (redact), ẩn danh hóa và thời hạn lưu giữ dưới đây áp dụng theo bộ điều khoản `I18` do Pháp chế (`ACT-11`) phê duyệt trước khi dùng dữ liệu thật (`UC-32`).

| Vị trí lưu trữ | Dữ liệu PII có thể tồn tại | Cách xử lý khi có yêu cầu Xóa / Rút consent |
| --- | --- | --- |
| **`person_pii`** | Họ tên (`full_name`), ngày sinh (`date_of_birth`), SĐT/CCCD mã hóa (`encrypted_phone`, `encrypted_national_id`) & băm (`phone_hash`, `national_id_hash`) | Xóa trường thô; giữ bản ghi đã ẩn danh hóa nếu đã gắn bản chốt kỳ bất biến (`LOCKED`). |
| **`application_submissions.submitted_payload`** | JSON biểu mẫu ứng tuyển gốc | Xóa hoặc che (`redact`) các trường PII trong payload sau khi hết hạn đối chiếu. |
| **`checkpoint_observations.observation_content`** | Ghi chú phản hồi có thể chứa SĐT/tên nơi làm | Che lọc/ẩn danh các đoạn chứa thông tin định danh cá nhân. |
| **`support_cases` & `case_events.event_note`** | Chi tiết vụ việc hỗ trợ/khiếu nại | Xử lý theo thời hạn lưu giữ pháp lý do Pháp chế quy định tại `A03-3`. |
| **`workspace_documents` & Tệp đính kèm** | CV, ảnh CCCD, bằng chứng xác minh | Thu hồi quyền/xóa tệp trên Google Workspace theo quy trình `I18` (`INT-02`, `UC-25`). |
| **Bản sao lưu (`Backups`)** | Snapshot CSDL định kỳ | Không sửa bản sao lưu quá khứ; ghi nhật ký danh sách đã xóa để tái áp dụng nếu phải khôi phục (`restore`). |

---

## 7.3. Bảng Tham số SLA & Phân quyền Đã Chốt (Liên kết `../quan-tri/danh-muc-muc-cho-chot.md`)

> Toàn bộ các tham số SLA & cơ chế phân quyền dưới đây đã được chốt phương án chính thức ngày `09/12/2026` và `11/12/2026` tại [Danh mục mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md).

| Tham số / Quy tắc | Áp dụng tại | Quyết định đã chốt | Trạng thái |
| --- | --- | --- | --- |
| Thời hạn xác nhận D1 & bằng chứng tối thiểu | `UC-09` | `A01-5` *(Phương án A)*: Onsite báo D1 ≤ `24h`, Điều phối Hub kiểm tra chéo ≤ `24h`; chứng cứ tối thiểu = email `customer_contacts` hoặc ảnh bảng điểm danh có xác nhận của `customer_contacts`. | **Đã chốt** |
| Cửa sổ thu phản hồi mốc D7/D30/D60/D90 | `UC-17`, `UC-31` | `A05-5` *(Phương án A)*: Mở thu từ `due_date - 2 ngày` đến `due_date + 7 ngày`; quá hạn chưa đủ chứng cứ chốt `Chờ xác minh` (bổ sung sau vào bản điều chỉnh). | **Đã chốt** |
| Vai trò thẩm định tranh chấp nguồn, hạn xử lý & duyệt chi phí | `UC-11`, `RACI` | `A04-4`: Anh Hữu (`ACT-03`) thẩm định tranh chấp nguồn, SLA `5–7` ngày, `ACT-03` tự duyệt chi phí + phiếu báo cáo. | **Đã chốt** |
| Hạn xử lý vụ việc hỗ trợ/khiếu nại & duyệt chi dịch vụ | `UC-18`, `UC-30`, `UC-31` | `A06-3` *(Phương án A)*: Khẩn cấp/Cao `4–24h`; Thường `2–3` ngày làm việc. `A08-1` *(Phương án A)*: Anh Hữu tự duyệt kèm phiếu báo cáo; vượt hạn mức trình `ACT-12`. | **Đã chốt** |
| Thời hạn phản hồi yêu cầu dữ liệu cá nhân & rút consent | `UC-24`, `UC-31` | `A03-2` *(Phương án A)*: Tuân theo hạn luật hiện hành (Pháp chế điền số ngày); rút consent → dừng chấm Job Fit mới, số liệu đã khóa sổ tài chính thì ẩn danh hóa. | **Đã chốt** |
| Căn cứ phân quyền phê duyệt & xử lý khi `ACT-03` vắng mặt | `Mục 2 (RACI)` | `A08-3` *(Phương án B)*: Dùng trực tiếp bảng RACI, không cần văn bản ủy quyền riêng. `A01-4` *(Phương án B)*: Khi `ACT-03` vắng đẩy thẳng lên Trưởng dự án (`ACT-12`) duyệt thay. | **Đã chốt** |
