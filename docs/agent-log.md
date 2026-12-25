# Nhật ký Điều phối & Giám sát Agent (`docs/agent-log.md`)

Cập nhật lần cuối: `2026-12-24` · Tech Lead: Antigravity (AGY) · Worker CLI: Cline CLI `3.0.77`

---

## 1. Xác minh Thực nghiệm Cơ chế Kiểm soát Cline CLI (`3.0.77`)

Worktree thử nghiệm cô lập: `e:\NEVANTA-cline-sandbox` (nhánh `chore/cline-sandbox-test` tách từ `a0cf2a7`).

| Mã phiên / Lệnh thử nghiệm | Cấu hình cờ | Kết quả thực tế | Kết luận Tech Lead |
| :--- | :--- | :--- | :--- |
| `conv_1798105710751_se34rtr` | `--auto-approve false --json -t 30` (Act mode, `stdin = $null`) | Tool `run_commands` (`echo CLINE_AUTO_APPROVE_TEST_999`) bị chặn ngay ở iteration 1 với lỗi: `"Tool approval requires an interactive session, but this session is non-interactive."` | **XÁC NHẬN CHẶN LỆNH 100%** khi chạy non-TTY. |
| `conv_1798105759431_3q3156m` | `-p --auto-approve false --json -t 30` (Plan mode + tắt auto-approve) | Cả `read_files` lẫn `run_commands` đều bị chặn bởi `"Tool approval requires an interactive session, but this session is non-interactive."` | Trong non-TTY, `--auto-approve false` chặn **toàn bộ** tool (kể cả đọc file). |
| `conv_1798105737248_ms3myli` | `-p --json -t 30` (Plan mode mặc định, không có `--auto-approve false`) | Chặn ghi file (`test_file_created=False`), cho phép `read_files`, **nhưng VẪN CHO CHẠY `run_commands`** (`echo PLAN_MODE_CMD_TEST` trả stdout). | **CẢNH BÁO QUAN TRỌNG:** `-p` đơn lẻ không chặn shell commands! |
| Kiểm tra chặn `git push` ở worktree | `git config extensions.worktreeConfig true` + `git -C e:\NEVANTA-cline-sandbox config --worktree remote.origin.pushurl BLOCKED_IN_CLINE_WORKTREE` | `git -C e:\NEVANTA-cline-sandbox push --dry-run origin HEAD` thất bại với `exit code 128` (`fatal: 'BLOCKED_IN_CLINE_WORKTREE' does not appear to be a git repository`). | Chặn được `git push origin` mặc định trong worktree. |

### Giới hạn biên bảo mật mức OS (Báo cáo trung thực theo Mục 6)
1. `e:\NEVANTA-cline-sandbox\web\.env.local` không tồn tại (`False`), nhưng 9 file trong `supabase/.temp/*` (gồm `project-ref`, `linked-project.json`, `pooler-url` không chứa mật khẩu nhưng chứa `project_ref` Production `cqhdivxbfupocoidmjqx`) **đang được git track** nên tự xuất hiện trong mọi worktree mới.
2. Vì tiến trình `cline` chạy dưới cùng tài khoản Windows (`Msi`) không có container/VM sandbox, nếu bật `--auto-approve true` (hoặc `-p` đơn lẻ), lệnh shell bên trong Cline về mặt kỹ thuật vẫn có quyền OS đọc đường dẫn ngoài worktree (`e:\NEVANTA\web\.env.local` — chứa `ANON_KEY` Production, không có `service_role`) hoặc truy cập Windows Credential Manager (`git credential-manager`).
3. **Quyết định vận hành:** Tạm dừng gọi Cline ở chế độ có thực thi shell tự động cho đến khi Người phê duyệt chốt phương án (Docker container / OS user riêng / hoặc chỉ giao Cline ở phạm vi đã chấp nhận rủi ro).

---

## 2. Nhật ký Review các Phiếu Việc Đã Giao cho Cline (Trước & Trong Đợt Chuẩn bị)

| Phiếu việc | Nội dung | Trạng thái Review | Lý do / Hành động của Tech Lead |
| :--- | :--- | :--- | :--- |
| `PRD-R4-P0-ENV-AND-SYNC-SAFETY.md` | Allowlist môi trường Playwright E2E, `mobile-chrome` project, log lỗi đồng bộ `refreshAll()` | **DUYỆT** | Đã đọc `git diff`, chạy lại `npm run test:unit` & `npm run build` PASS. Không lộ secret. |
| `PRD-R5-P2-GLOBAL-SEARCH.md` | Tạo `GlobalSearchBar.tsx` gắn vào `AppShell.tsx` | **TRẢ LẠI -> ĐÃ SỬA & DUYỆT** | Cline truy cập `p.phone` không tồn tại trên `Person` (`TS2339`) và tiềm ẩn lộ PII; Tech Lead đã xóa nhánh `p.phone`, verify `tsc -b && vite build` PASS. |
| `PRD-R6` .. `PRD-R10` | 5 pure helpers + unit tests (`slaSummary`, `csvBatchValidator`, `savedFilters`, `workerTimeline`, `myWorkQueue`) | **DUYỆT** | Đã kiểm tra diff & assertions thực chất, không skip/mock rỗng; `vitest` + `vite build` PASS. |
| `PRD-R11-P1-MYWORK-PANEL.md` | Tạo `MyWorkPanel.tsx` | **TRẢ LẠI -> AGY TỰ HOÀN THIỆN** | Cline chạm trần 6.000 ký tự của editor tool và quota 250k RPM Free Tier, để lại file lỗi cú pháp TS; Tech Lead viết lại hoàn chỉnh và verify build PASS. |
| `PRD-R12-P1-WORKER360-PANEL.md` | Tạo `WorkerTimelinePanel.tsx` (Fail-Closed `includeCommercial = false`) | **DUYỆT** | Code sạch, đúng RBAC Fail-Closed, verify build PASS. |
| `PRD-R15-P1-SLA-WORKFLOW-RULES.md` | Tạo `workflowEngine.ts` + `workflow-engine.test.ts` | **DUYỆT** | Test đủ 5 loại sự kiện, `idempotencyKey` và `dueDate`; `15/15` test files & build PASS. |
| `PRD-R16-P1-RETRY-QUEUE.md` | Tạo `retryQueue.ts` + `retry-queue.test.ts` | **DUYỆT** | Kiểm chứng exponential backoff, `RETRY_SCHEDULED`, `DEAD_LETTER`, `SUCCEEDED`; `58/58` tests & build PASS. |

---

## 3. Bảng Ánh xạ Toàn bộ 62 RPC Frontend → Bảng SQL Bị Ghi → Module & Bảng Cần Invalidate (Chờ Duyệt T1)

### 3.1. Phát hiện quan trọng về `MODULE_TABLES` hiện tại (`web/src/store/scopedRefresh.ts`)
`refreshAll()` đang tải **78 bảng**, nhưng `MODULE_TABLES` mới khai báo **56 bảng**, bỏ sót **22 bảng** trong store:
`hubs`, `skills_catalog`, `kpi_targets`, `publication_events`, `persons`, `consents`, `person_merge_history`, `d1_proposals`, `partner_capabilities`, `evidences`, `passport_skills`, `job_fit_result_items`, `checkpoint_observations`, `checkpoint_conclusions`, `tasks`, `support_cases`, `case_events`, `approvals`, `data_requests`, `exception_queue`, `integration_batches`, `integration_batch_lines` (+ `notification_preferences` tải riêng).

Ngoài ra, 4 cặp bảng cha–con bắt buộc phải làm mới cùng nhau do mapper ghép dữ liệu:
1. `worker_passports` + `passport_skills` (`M.mapWorkerPassport(r, pSkillsR)`)
2. `job_fit_results` + `job_fit_result_items` (`M.mapJobFitResult(r, jfItemsR)`)
3. `checkpoints` + `checkpoint_observations` (`M.mapCheckpoint(r, cpObsR)`)
4. `period_snapshots` + `snapshot_lines` (`M.mapPeriodSnapshot(r, snapLinesR)`)

### 3.2. Bảng chi tiết 62 RPC (đối chiếu thân hàm SQL cuối + hàm helper `_fn_*` + trigger `_fn_trg_*`)

> Ghi chú:
> - Hầu hết RPC ghi `audit_logs` qua `_fn_append_audit`. Trong T1 đề xuất **không** tải lại toàn bộ `audit_logs` sau mỗi thao tác nghiệp vụ thường (chỉ invalidate `audit_logs` khi đang ở module `admin`/`reporting` hoặc thao tác quản trị), và `notifications` đã có kênh Realtime `ntf:${userId}` (chỉ fallback refresh bảng `notifications` khi cần).
> - `Read-only RPC` không ghi bảng nghiệp vụ nên **không cần invalidate** bảng nào (`0` request thay vì `78` request).

| # | Tên RPC | File gọi ở Frontend | Bảng ghi trực tiếp / helper SQL | Bảng ghi qua Trigger | Module `MODULE_TABLES` liên quan | Bảng Store cần bổ sung vào `MODULE_TABLES` / Invalidate đích danh |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `rpc_get_my_actor_context` | `lib/auth.ts` | *(Read-only)* | - | *(Không invalidate)* | - |
| 2 | `rpc_get_dashboard_kpi` | `lib/dashboardKpi.ts` | *(Read-only)* | - | *(Không invalidate)* | - |
| 3 | `rpc_list_notifications` | `useNotificationActions.ts` | *(Read-only)* | - | *(Không invalidate)* | - |
| 4 | `rpc_reveal_person_pii` | `useNevantaStore.tsx` | `audit_logs` *(hiện không gọi `refreshAll`)* | - | `reporting` (lazy) | - |
| 5 | `rpc_ingest_person_pii` | `useNevantaStore.tsx` | `person_pii`, `persons`, `audit_logs` | - | `ats`, `reporting` (lazy) | `persons` |
| 6 | `rpc_set_app_setting` | `useNevantaStore.tsx` | `app_settings`, `audit_logs` | - | `admin` | - |
| 7 | `rpc_upsert_crm_entity` | `useCrmWebActions.ts` | `customers`, `customer_contacts`, `sites`, `campaigns`, `requisitions`, `audit_logs` | `notifications` (`trg_ntf_requisition`) | `crm`, `ats` | - |
| 8 | `rpc_create_jd_version` | `useCrmWebActions.ts` | `jd_versions`, `jd_change_history`, `audit_logs` | `notifications` (`trg_ntf_jd_version`) | `ats` | - |
| 9 | `rpc_confirm_jd_version` | `useCrmWebActions.ts` | `jd_versions`, `jd_change_history`, `requisitions`, `approvals`, `approval_steps`, `audit_logs` | `notifications` | `ats` | `approvals` |
| 10 | `rpc_toggle_requisition_status` | `useCrmWebActions.ts` | `requisitions`, `web_publications`, `allocations`, `audit_logs` | `notifications` | `ats`, `careers`, `vms` | - |
| 11 | `rpc_create_publication_draft` | `useCrmWebActions.ts` | `publication_drafts`, `audit_logs` | - | `careers` | - |
| 12 | `rpc_publish_web_listing` | `useCrmWebActions.ts` | `web_contents`, `web_publications`, `publication_events`, `approvals`, `approval_steps`, `audit_logs` | - | `careers` | `publication_events`, `approvals` |
| 13 | `rpc_submit_public_application` | `useCrmWebActions.ts` | `public_rate_limits`, `consents`, `application_submissions`, `workspace_documents`, `event_outbox`, `audit_logs` | - | `careers` (`publicOnly`) / `ats` | `consents` |
| 14 | `rpc_upsert_catalog` | `useCrmWebActions.ts` | `job_catalog`, `skills_catalog`, `departments`, `positions`, `classification_levels`, `audit_logs` | - | `crm` | `skills_catalog` |
| 15 | `rpc_approve_kpi_target` | `useCrmWebActions.ts` | `kpi_targets`, `approvals`, `approval_steps`, `audit_logs` | - | `reporting` | `kpi_targets`, `approvals` |
| 16 | `rpc_verify_person_and_application` | `useAtsActions.ts` | `persons`, `person_pii`, `consents`, `application_submissions`, `applications`, `duplicate_candidates`, `audit_logs` | - | `ats` | `persons`, `consents` |
| 17 | `rpc_resolve_duplicate` | `useAtsActions.ts` | `duplicate_candidates`, `persons`, `person_merge_history`, `person_merge_items`, `applications`, `referrals`, `source_disputes`, `charges`, `approvals`, `approval_steps`, `audit_logs` | `notifications` (`trg_ntf_source_dispute`) | `ats`, `vms`, `commercial` | `persons`, `person_merge_history`, `approvals` |
| 18 | `rpc_revert_merge` | `useAtsActions.ts` | `person_merge_history`, `persons`, `applications`, `referrals`, `approvals`, `approval_steps`, `audit_logs` | - | `ats`, `vms` | `person_merge_history`, `persons`, `approvals` |
| 19 | `rpc_advance_application` | `useAtsActions.ts` | `applications`, `application_screenings`, `interview_appointments`, `offers`, `offer_responses`, `application_status_history`, `audit_logs` | - | `ats` | - |
| 20 | `rpc_migrate_application_jd` | `useAtsActions.ts` | `applications`, `application_jd_migrations`, `approvals`, `audit_logs` | - | `ats` | `approvals` |
| 21 | `rpc_create_d1_proposal` | `useAtsActions.ts` | `d1_proposals`, `audit_logs` | `notifications` (`trg_ntf_d1_proposal`) | `ats` | `d1_proposals` |
| 22 | `rpc_decide_d1_proposal` | `useAtsActions.ts` | `d1_proposals`, `applications`, `requisitions`, `cohorts`, `cohort_members`, `placements`, `checkpoints`, `tasks`, `approvals`, `approval_steps`, `audit_logs` | `notifications` | `ats`, `workforce` | `d1_proposals`, `tasks`, `approvals`, `checkpoint_observations` |
| 23 | `rpc_create_partner_term` | `usePartnerActions.ts` | `partners`, `partner_terms`, `approvals`, `audit_logs` | - | `vms` | `approvals` |
| 24 | `rpc_create_allocation` | `usePartnerActions.ts` | `allocations`, `audit_logs` | - | `vms` | - |
| 25 | `rpc_record_referral` | `usePartnerActions.ts` | `referrals`, `allocations`, `source_attributions`, `source_disputes`, `dispute_claims`, `charges`, `exception_queue`, `audit_logs` | `notifications` | `vms`, `commercial` | `exception_queue` |
| 26 | `rpc_open_source_dispute` | `usePartnerActions.ts` | `source_disputes`, `referrals`, `charges`, `audit_logs` | `notifications` | `vms`, `commercial` | - |
| 27 | `rpc_decide_source_dispute` | `usePartnerActions.ts` | `source_disputes`, `attribution_decisions`, `referrals`, `source_attributions`, `approvals`, `approval_steps`, `audit_logs` | `notifications` | `vms` | `approvals` |
| 28 | `rpc_transfer_attribution_to_commercial` | `usePartnerActions.ts` | `charges`, `charge_adjustments`, `audit_logs` | - | `commercial` | - |
| 29 | `rpc_upsert_passport_skill` | `useQualityActions.ts` | `evidences`, `worker_passports`, `passport_skills`, `audit_logs` | - | `workforce` | `evidences`, `passport_skills` |
| 30 | `rpc_update_rubric` | `useQualityActions.ts` | `job_rubrics`, `job_value_scores`, `approvals`, `approval_steps`, `audit_logs` | - | `job-fit` | `approvals` |
| 31 | `rpc_run_job_fit` | `useQualityActions.ts` | `job_fit_results`, `job_fit_result_items`, `applications`, `audit_logs` | - | `job-fit`, `ats` | `job_fit_result_items` |
| 32 | `rpc_review_job_fit` | `useQualityActions.ts` | `job_fit_reviews`, `job_fit_results`, `audit_logs` | - | `job-fit` | `job_fit_result_items` |
| 33 | `rpc_record_quality_result` | `useQualityActions.ts` | `quality_results`, `audit_logs` | - | `job-fit` | - |
| 34 | `rpc_generate_dx_schedule` | `useEmploymentActions.ts` | `checkpoints`, `tasks`, `audit_logs` | - | `workforce` | `tasks`, `checkpoint_observations` |
| 35 | `rpc_record_employment_event` | `useEmploymentActions.ts` | `employment_events`, `placements`, `tasks`, `charge_adjustments`, `audit_logs` | - | `workforce`, `commercial` | `tasks` |
| 36 | `rpc_transfer_placement` | `useEmploymentActions.ts` | `placements`, `placement_transitions`, `checkpoints`, `approvals`, `approval_steps`, `audit_logs` | - | `workforce` | `approvals`, `checkpoint_observations` |
| 37 | `rpc_record_checkpoint_observation` | `useEmploymentActions.ts` | `checkpoint_observations`, `checkpoints`, `checkpoint_conclusions`, `exception_queue`, `audit_logs` | `notifications` (`trg_ntf_exception_queue`) | `workforce` | `checkpoint_observations`, `checkpoint_conclusions`, `exception_queue` |
| 38 | `rpc_conclude_checkpoint_manual` | `useEmploymentActions.ts` | `checkpoints`, `checkpoint_conclusions`, `charge_adjustments`, `approvals`, `approval_steps`, `audit_logs` | - | `workforce`, `commercial` | `checkpoint_observations`, `checkpoint_conclusions`, `approvals` |
| 39 | `rpc_manage_support_case` | `useEmploymentActions.ts` | `support_cases`, `case_events`, `evidences`, `audit_logs` | `notifications` (`trg_ntf_support_case`) | `workforce` | `support_cases`, `case_events`, `evidences` |
| 40 | `rpc_approve_support_service_cost` | `useEmploymentActions.ts` | `support_cases`, `case_events`, `cost_records`, `approvals`, `audit_logs` | `notifications` | `workforce`, `commercial` | `support_cases`, `case_events`, `approvals` |
| 41 | `rpc_create_fee_rule` | `useFinanceActions.ts` | `contract_policies`, `contract_appendices`, `fee_rules`, `approvals`, `audit_logs` | - | `commercial` | `approvals` |
| 42 | `rpc_create_charge` | `useFinanceActions.ts` | `charges`, `charge_adjustments`, `audit_logs` | - | `commercial` | - |
| 43 | `rpc_update_charge_status` | `useFinanceActions.ts` | `charges`, `charge_documents`, `audit_logs` | - | `commercial` | - |
| 44 | `rpc_record_cost` | `useFinanceActions.ts` | `cost_records`, `audit_logs` | - | `commercial` | - |
| 45 | `rpc_allocate_costs` | `useFinanceActions.ts` | `cost_allocation_rules`, `cost_allocations`, `audit_logs` | - | `commercial` | - |
| 46 | `rpc_create_period_snapshot` | `useFinanceActions.ts` | `period_snapshots`, `snapshot_lines`, `audit_logs` | - | `commercial`, `reporting` | `snapshot_lines` |
| 47 | `rpc_lock_period_snapshot` | `useFinanceActions.ts` | `period_snapshots`, `approvals`, `approval_steps`, `event_outbox`, `audit_logs` | - | `commercial`, `reporting`, `notification` | `snapshot_lines`, `approvals` |
| 48 | `rpc_create_snapshot_adjustment` | `useFinanceActions.ts` | `period_snapshots`, `snapshot_lines`, `snapshot_adjustments`, `approvals`, `approval_steps`, `event_outbox`, `audit_logs` | - | `commercial`, `reporting`, `notification` | `snapshot_lines`, `approvals` |
| 49 | `rpc_manage_role_assignment` | `useGovernanceActions.ts` | `role_assignments`, `scope_grants`, `approvals`, `approval_steps`, `audit_logs` | - | `admin`, `reporting` | `approvals` |
| 50 | `rpc_create_access_exception` | `useGovernanceActions.ts` | `access_policies`, `approvals`, `audit_logs` | - | `admin`, `reporting` | `approvals` |
| 51 | `rpc_request_and_decide_export` | `useGovernanceActions.ts` | `data_export_requests`, `approvals`, `audit_logs` | `notifications` (`trg_ntf_export_request`) | `reporting` | `approvals` |
| 52 | `rpc_process_data_request` | `useGovernanceActions.ts` | `data_requests`, `consents`, `persons`, `person_pii`, `application_submissions`, `checkpoint_observations`, `support_cases`, `case_events`, `workspace_documents`, `event_outbox`, `audit_logs` | `notifications` (`trg_ntf_data_request`) | `admin`, `ats`, `workforce`, `notification` | `data_requests`, `consents`, `persons`, `checkpoint_observations`, `support_cases`, `case_events` |
| 53 | `rpc_sync_workspace_doc` | `useGovernanceActions.ts` | `workspace_documents`, `exception_queue`, `notifications`, `audit_logs` | `notifications` | `admin`, `notification` | `exception_queue` |
| 54 | `rpc_ingest_batch` | `useGovernanceActions.ts` | `integration_batches`, `integration_batch_lines`, `exception_queue`, `audit_logs` | `notifications` | `admin`, `notification` | `integration_batches`, `integration_batch_lines`, `exception_queue` |
| 55 | `rpc_ingest_event` | `useGovernanceActions.ts` | `event_inbox`, `exception_queue`, `audit_logs` | `notifications` | `notification` | `exception_queue` |
| 56 | `rpc_resolve_exception` | `useGovernanceActions.ts` | `exception_queue`, `audit_logs` | `notifications` | `admin` | `exception_queue` |
| 57 | `rpc_run_scheduler_scan` | `useGovernanceActions.ts` | `checkpoints`, `tasks`, `evidences`, `web_assets`, `data_requests`, `notifications`, `audit_logs` | - | `workforce`, `careers`, `notification` | `tasks`, `evidences`, `data_requests`, `checkpoint_observations` |
| 58 | `rpc_verify_migration_gate` | `useGovernanceActions.ts` | `integration_batches`, `app_settings`, `audit_logs` | - | `admin` | `integration_batches` |
| 59 | `rpc_mark_notification_read` | `useNotificationActions.ts` | `notifications` *(đã dùng optimistic state update, không gọi `refreshAll`)* | - | *(Optimistic local)* | - |
| 60 | `rpc_mark_all_notifications_read` | `useNotificationActions.ts` | `notifications` *(đã dùng optimistic state update, không gọi `refreshAll`)* | - | *(Optimistic local)* | - |
| 61 | `rpc_archive_notification` | `useNotificationActions.ts` | `notifications` *(đã dùng optimistic state update, không gọi `refreshAll`)* | - | *(Optimistic local)* | - |
| 62 | `rpc_upsert_notification_preferences` | `useNotificationActions.ts` | `notification_preferences` *(đã dùng optimistic state update, không gọi `refreshAll`)* | - | *(Optimistic local)* | - |

*(Lưu ý: Một số hàm như `useCrmWebActions.ts` có nhiều nhánh gọi cùng `rpc_upsert_crm_entity` cho `CUSTOMER`, `CONTACT`, `SITE`, `CAMPAIGN`, `REQUISITION` — tổng số vị trí gọi trong code là 62 lượt trên 57 tên RPC duy nhất; bảng trên liệt kê đủ toàn bộ các RPC được gọi).*

---

## 4. Bằng chứng Chạy Sớm T2 & T3 trên Local Docker Supabase (`http://127.0.0.1:54321`)

- **Đích xác nhận trước khi chạy:** `API_URL=http://127.0.0.1:54321`, `DB_HOST=127.0.0.1:54322` (`container=supabase_db_nevanta`, `project_id=nevanta`, `14/14` migrations). Tuyệt đối không chạm Production (`cqhdivxbfupocoidmjqx`).
- **T2 (Local Dynamic RLS / RPC / MFA Matrix bằng JWT thật `anon`, `aal1`, `aal2`):** **`21/21 ĐẠT (local)`** *(chưa tính ĐẠT cho Pilot)*.
- **T3 (Local Dynamic Concurrency & Financial Integrity — `10` request HTTP song song thật):** **`3/8 ĐẠT (local)`, `5/8 KHÔNG ĐẠT (local)`**:
  1. `CONCURRENT_10X_APPROVE_D1_DISTINCT_KEYS`: **KHÔNG ĐẠT** — 10 request `rpc_decide_d1_proposal('APPROVE')` song song tạo ra **`10` dòng `placements` trùng** cho cùng 1 ứng viên và cộng `requisitions.filled_count` lên **`13`** (thay vì `4`).
  2. `CONCURRENT_10X_K03_MANUAL_CONCLUSION`: **KHÔNG ĐẠT** — 10 request `rpc_conclude_checkpoint_manual` song song tạo **`20` dòng `checkpoint_conclusions`** (`rpc_ok=10`).
  3. `SRS07_RECEIVABLE_AND_PAYABLE_COEXIST_ON_SAME_PLACEMENT`: **KHÔNG ĐẠT** — `uq_charges_entitlement_active` chặn tạo `PAYABLE_PARTNER` (`HTTP 409 / 23505`) khi đã có `RECEIVABLE_CUSTOMER` trên cùng `placement_id` do `v_ent_key` trong `rpc_create_charge` thiếu `direction:` (mâu thuẫn với `SRS 07` mục 3.1 và index `uq_charges_entitlement_tuple_active`).
  4. `WRITE_COST_INTO_LOCKED_PERIOD_Q1_2027_BLOCKED`: **KHÔNG ĐẠT** — `rpc_record_cost(..., p_period_code='Q1/2027')` trả `HTTP 200 {"ok":true}` dù kỳ `Q1/2027` đã `LOCKED`.
  5. `CREATE_CHARGE_ON_Q1_2027_LOCKED_PERIOD_CHECK`: **KHÔNG ĐẠT** — `rpc_create_charge` trên `PLC-01` (thuộc kỳ `Q1/2027` đã `LOCKED`) trả `HTTP 200 {"ok":true}`.
