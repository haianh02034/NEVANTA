# Mô hình Dữ liệu Nghiệp vụ, Nguồn Thẩm quyền & Ràng buộc CSDL PostgreSQL (`08-rang-buoc-csdl-ddl`)

**Phạm vi hợp nhất:** Mục `11` & `12` (`NEVANTA_DAC_TA_HE_THONG_L3.md`), Mục `%% H` (`code-mermaid-diagram.md`, đã sửa lỗi đánh số trùng `4.` thành `1..6`) và `Phần 4` (`NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md`)  
**Tài liệu liên quan:** [Tổng quan ERD](./00-erd-tong-quan.md) · [SRS Phi chức năng (`DL-01..04`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [Kiến trúc tổng thể](../sad/01-kien-truc-tong-the.md) · [Danh mục mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## Phần 1 · Mô hình Dữ liệu Nghiệp vụ & Nguồn có Thẩm quyền (Từ Đặc tả 0.1 Mục 11–12)

### 1.1. Bảng đối tượng dữ liệu nghiệp vụ cốt lõi (Mục 11 Đặc tả 0.1)

| Đối tượng | Khóa và trường chính | Quan hệ hoặc ràng buộc nghiệp vụ | Ánh xạ bảng ERD |
| --- | --- | --- | --- |
| **Khách, nhà máy, hub** | `customer_id`, `site_id`, `hub_id`, đầu mối, trạng thái | Một khách có nhiều nhà máy. Quyền theo khách và hub được gán riêng. | `customers`, `customer_contacts`, `sites`, `hubs` ([Nhóm A](./01-erd-crm-web.md)) |
| **Đơn và phiên bản JD** | `requisition_id`, `jd_version_id`, hiệu lực, số lượng, chỉ tiêu, mã chiến dịch | Một đơn có thể dùng nhiều phiên bản theo thời gian. Bản tin gắn phiên bản JD cụ thể. | `campaigns`, `requisitions`, `jd_versions`, `web_publications` ([Nhóm A](./01-erd-crm-web.md)) |
| **Người và ứng tuyển** | `person_id`, `application_id`, `jd_version_id`, kênh, trạng thái | Một người có nhiều ứng tuyển. Bản tiếp nhận có thể chờ xác minh người. | `persons`, `person_pii`, `application_submissions`, `applications` ([Nhóm C](./03-erd-ats.md)) |
| **Đối tác và lượt nguồn** | `partner_id`, `referral_id`, `allocation_id`, `evidence_id` | Nhiều lượt gửi có thể cùng trỏ một người. Quyền nguồn là quyết định riêng có lịch sử. | `partners`, `allocations`, `referrals`, `source_attributions`, `attribution_decisions` ([Nhóm B](./02-erd-vms.md)) |
| **Lần việc và nhóm D1** | `placement_id`, `cohort_id`, `person_id`, `site_id`, D1 | Lần việc mới có mã riêng. Giữ liên kết nhóm theo dõi gốc và mốc đã sinh. | `cohorts`, `cohort_members`, `placements`, `placement_transitions` ([Nhóm E](./05-erd-viec-lam-ho-tro.md)) |
| **Sự kiện, mốc và kết luận** | `event_id`, `checkpoint_id`, loại, ngày hiệu lực, `K03A`/`K03B` | Một mốc có nhiều quan sát. Kết luận đối soát có phiên bản và dẫn chiếu nguồn. | `employment_events`, `checkpoints`, `checkpoint_observations`, `checkpoint_conclusions` ([Nhóm E](./05-erd-viec-lam-ho-tro.md)) |
| **Bằng chứng và Hộ chiếu** | `evidence_id`, `object_ref`, nguồn, phiên bản, hiệu lực, quyền | Gắn đối tượng nghiệp vụ và tài liệu gốc. Rubric, đánh giá và Job Fit lưu riêng theo phiên bản. | `evidences`, `evidence_links`, `worker_passports`, `job_rubrics`, `job_value_scores`, `job_fit_results` ([Nhóm D](./04-erd-ho-chieu-job-fit.md)) |
| **Hỗ trợ, phí và khóa kỳ** | `case_id`, `charge_id`, `policy_version_id`, `snapshot_id` | Vụ việc có phạm vi riêng. Phí dẫn tới sự kiện và điều khoản. Bản chốt truy được dòng nguồn. | `support_cases`, `contract_policies`, `charges`, `period_snapshots`, `snapshot_lines` ([Nhóm E](./05-erd-viec-lam-ho-tro.md), [Nhóm F](./06-erd-thuong-mai-khoa-ky.md)) |

### 1.2. Nguyên tắc định danh & ràng buộc nghiệp vụ (`DL-01`)
- **Định danh lõi bất biến (`DL-01`):** Sử dụng mã nội bộ ổn định (`uuid`), **không dùng số điện thoại làm khóa người** (`person_id`). Lưu mã nguồn ngoài với phạm vi nguồn (`person_external_ids`) để đối chiếu. Từ điển chi tiết do IT hoàn thiện gồm kiểu, trường bắt buộc, danh mục, quyền, kiểm tra hợp lệ và ví dụ giả lập.
- **Ràng buộc nghiệp vụ đề xuất (Mục 11):**
  - Khi tạo lần việc (`placements`), kiểm tra ứng tuyển (`applications`), người (`persons`) và địa điểm (`sites`) cùng phạm vi đã xác nhận.
  - Giữ duy nhất một mốc (`checkpoints`) cho cùng đối tượng theo dõi (`cohort_member_id`), loại chỉ số (`checkpoint_type`) và tuổi mốc (`age_day`).
  - Lưu kết luận điều chỉnh (`checkpoint_conclusions`) dưới phiên bản mới (`conclusion_version`).
  - Khi gộp người (`person_merge_history` / `person_merge_items`), đối soát các mốc và dòng phí bị ảnh hưởng trước khi khóa kỳ.

### 1.3. Vòng đời dữ liệu, Nguồn có thẩm quyền & Quy tắc ghi/sửa (Mục 12 Đặc tả 0.1 · `DL-02..04`)

| Nhóm dữ liệu | Căn cứ nghiệp vụ | Nơi quản trị đề xuất |
| --- | --- | --- |
| **JD và tài liệu nguồn** | Khách cung cấp, đầu mối nghiệp vụ (`ACT-03` / `ACT-12` theo `A01-3`) xác nhận | Google Workspace lưu tài liệu nguồn (`workspace_documents`). CRM lưu phiên bản nghiệp vụ (`jd_versions`). Website đọc bản công bố (`web_publications`). |
| **Hồ sơ và tiến trình** | Người lao động, tuyển dụng, đối tác | ATS giữ hồ sơ nghiệp vụ (`persons`, `applications`, ...). VMS giữ lượt nguồn và kết quả quy nguồn (`referrals`, `source_attributions`, `attribution_decisions`). |
| **Ngày đi làm và mốc** | Xác nhận khách/NSDLĐ (`customer_contacts`), phản hồi người lao động | L3 lưu riêng từng quan sát (`checkpoint_observations`), chứng cứ (`evidences`), kết quả đã đối soát (`checkpoint_conclusions`) và bản sửa phiên bản mới. |
| **Bằng chứng và vụ việc** | Đối tác, khách hàng, người lao động, người xử lý | Google Workspace lưu tài liệu theo chính sách `I18`. L3 giữ chỉ mục (`workspace_documents`, `evidences`), lịch sử và quyền truy cập đối tượng (`evidence_links`, `support_cases`). |
| **Thương mại và báo cáo** | Điều khoản khách, chứng từ, số do Tài chính xác nhận | L3 giữ bản chốt (`period_snapshots`), công thức (`rule_versions`), kỳ, người duyệt (`approvals`) và liên kết chứng từ (`charge_documents`). |

- **Quy tắc thời gian & phiên bản (`DL-02`):** Phân biệt rạch ròi 4 mốc thời gian trên dữ liệu: `effective_at` / ngày hiệu lực (`DATE`), `received_at` (thời điểm tiếp nhận), `updated_at` (thời điểm cập nhật) và `locked_at` / `as_of` (ngày chốt). Giữ nguyên phiên bản tài liệu, đối tượng bị sửa, nguồn, người thao tác, lý do và người duyệt; phiên bản cũ vẫn tra được theo quyền và `retention_policies`.
- **Quy tắc hàng chờ ngoại lệ (`DL-03`):** Dữ liệu sai định dạng, thiếu mã, mất liên kết Workspace hoặc xung đột hash phải đưa vào `exception_queue` (kèm mã lỗi, bản ghi/lô, người nhận, hạn xử lý `due_at`, kết quả và khả năng xử lý lại). Không dùng kết luận chờ xác minh làm trạng thái chắc chắn.
- **Quy tắc chuyển đổi dữ liệu thật (`DL-04`):** Kiểm kê nguồn, lập ánh xạ, kiểm tra quyền, chạy thử trên tập mẫu đại diện và đối chiếu số dòng, lỗi, liên kết, trùng; chỉ chuyển dữ liệu thật sau khi Pháp chế duyệt `I18` (`A03-1`) và IT chốt phương án sao lưu/quay lui (`UC-32`). *(Xem đặc tả yêu cầu đầy đủ tại [../srs/08-phi-chuc-nang-dl-sec-int-ops.md](../srs/08-phi-chuc-nang-dl-sec-int-ops.md)).*

---

## Phần 2 · 6 Nhóm Ràng buộc PostgreSQL DDL Bắt buộc (Mục H ERD & Phần 4 PTTK)

> **Lưu ý đánh số chuẩn (`ERD-11`):** Tệp nguồn `code-mermaid-diagram.md` đánh số trùng `%% 4.` hai lần (dòng 1606 và 1610). Bộ tài liệu chuẩn đánh số liên tục **`1..6`** thống nhất với Phần 4 `PTTK`.  
> **Quy ước thời gian (`INT-05`):** Ngày nghiệp vụ (`d1_date`, `due_date`, `start_date`, `end_date`, `date_of_birth`) dùng `DATE` theo lịch Việt Nam (`Asia/Ho_Chi_Minh`); dấu thời gian kỹ thuật (`*_at`) dùng `TIMESTAMPTZ` chuẩn ISO 8601.

### Nhóm 1 · Ràng buộc `CHECK` cho toàn bộ cột Enum / Trạng thái
Áp dụng `CHECK` constraint (hoặc PostgreSQL `ENUM` có kiểm soát migration) cho mọi cột `*_status`, `direction`, `metric_code`, `result`, `actor_type`, bao gồm các cập nhật chuẩn hóa từ `TECH-01`:

```sql
-- ERD-07: Bổ sung PENDING_CONFIRMATION vào jd_versions.lifecycle_status
ALTER TABLE jd_versions
  ADD CONSTRAINT chk_jd_versions_lifecycle_status
  CHECK (lifecycle_status IN (
    'DRAFT', 'PENDING_CONFIRMATION', 'CONFIRMED', 'SUPERSEDED', 'EXPIRED'
  ));

-- ERD-06: Bổ sung PAYMENT_ORDERED vào charges.charge_status
ALTER TABLE charges
  ADD CONSTRAINT chk_charges_charge_status
  CHECK (charge_status IN (
    'DRAFT', 'ON_HOLD', 'DOCUMENT_REVIEW', 'APPROVED',
    'PAYMENT_ORDERED', 'INVOICED', 'SETTLED', 'CANCELLED'
  ));

ALTER TABLE charges
  ADD CONSTRAINT chk_charges_direction
  CHECK (direction IN ('RECEIVABLE_CUSTOMER', 'PAYABLE_PARTNER'));

ALTER TABLE checkpoint_conclusions
  ADD CONSTRAINT chk_checkpoint_conclusions_metric_code
  CHECK (metric_code IN ('K03A', 'K03B'));

ALTER TABLE audit_logs
  ADD CONSTRAINT chk_audit_logs_actor_result
  CHECK (
    actor_type IN ('HUMAN', 'SERVICE', 'SYSTEM')
    AND result IN ('ALLOW', 'DENY')
  );
```

> **[ĐÃ CHỐT — A04-5 / ERD-08 (09/12/2026)] Ràng buộc `CHECK` cho `period_snapshots.snapshot_type`:**
> Tách rõ 2 loại bản chốt — chốt KPI theo Quý (`QUARTERLY_KPI`) và chốt thương mại theo kỳ thanh toán từng khách (`CUSTOMER_BILLING` / `COMMERCIAL`):
> ```sql
> ALTER TABLE period_snapshots
>   ADD CONSTRAINT chk_period_snapshots_type
>   CHECK (snapshot_type IN ('QUARTERLY_KPI', 'CUSTOMER_BILLING', 'COMMERCIAL'));
> ```

### Nhóm 2 · Partial Unique Index chống trùng quyền hưởng (`TM-02`) & Cột `entitlement_key` (`ERD-04`, ĐÃ CHỐT `A02-5`)

```sql
-- Chống trùng quyền hưởng mức CSDL: chỉ 1 khoản phí hiệu lực (khác CANCELLED) cho mỗi entitlement_key
CREATE UNIQUE INDEX uq_charges_entitlement_active
  ON charges (entitlement_key)
  WHERE charge_status <> 'CANCELLED';
```

> **[ĐÃ CHỐT — A02-5 / ERD-04 (09/12/2026)] DDL chính thức bổ sung 4 cột cấu thành `entitlement_key` trên `charges`:**
> Đã thống nhất bổ sung 4 cột nguồn (`object_type`, `object_ref_id`, `fee_type`, `milestone`) vào bảng `charges` để sinh `entitlement_key` xác định và tạo Partial Unique Index chuẩn PostgreSQL:
>
> ```sql
> -- ĐÃ CHỐT (A02-5): Bổ sung 4 cột nguồn cấu thành entitlement_key
> ALTER TABLE charges
>   ADD COLUMN object_type   VARCHAR(32) NOT NULL, -- 'PLACEMENT' | 'PERSON_REFERRAL'
>   ADD COLUMN object_ref_id UUID        NOT NULL, -- placement_id hoặc person_id/attribution_id
>   ADD COLUMN fee_type      VARCHAR(32) NOT NULL, -- 'START' | 'BONUS_D30' | 'BONUS_D60' | 'BONUS_D90' | 'SOURCE_FEE'
>   ADD COLUMN milestone     VARCHAR(16) NOT NULL; -- 'D1' | 'D30' | 'D60' | 'D90'
>
> -- Tạo Partial Unique Index trực tiếp trên 4 cột thành phần (không gồm partner_id / bên hưởng)
> CREATE UNIQUE INDEX uq_charges_entitlement_tuple_active
>   ON charges (direction, object_type, object_ref_id, fee_type, milestone)
>   WHERE charge_status <> 'CANCELLED';
> ```

### Nhóm 3 · Trigger / Constraint kiểm soát Maker-Checker
Bảo đảm người phê duyệt tại `approval_steps.approver_id` **không được trùng** với `approvals.requested_by` và **không được trùng** với người nhập/lập bản ghi gốc (`entered_by`, `recorded_by`, `decided_by`...):

```sql
-- Hàm trigger kiểm tra Maker-Checker mức CSDL
CREATE OR REPLACE FUNCTION fn_enforce_maker_checker()
RETURNS TRIGGER AS $$
DECLARE
  v_requested_by UUID;
  v_object_type  VARCHAR;
  v_object_id    UUID;
  v_maker_id     UUID;
BEGIN
  SELECT requested_by, object_type, object_id
    INTO v_requested_by, v_object_type, v_object_id
    FROM approvals
   WHERE approval_id = NEW.approval_id;

  IF NEW.approver_id = v_requested_by THEN
    RAISE EXCEPTION 'Maker-Checker violation: approver_id (%) cannot equal requested_by', NEW.approver_id;
  END IF;

  IF v_object_type = 'D1_PROPOSAL' THEN
    SELECT recorded_by INTO v_maker_id FROM d1_proposals WHERE proposal_id = v_object_id;
  ELSIF v_object_type = 'CHECKPOINT_CONCLUSION' THEN
    SELECT entered_by INTO v_maker_id FROM checkpoint_conclusions WHERE conclusion_id = v_object_id;
  END IF;

  IF v_maker_id IS NOT NULL AND NEW.approver_id = v_maker_id THEN
    RAISE EXCEPTION 'Maker-Checker violation: approver_id (%) cannot equal source maker (%)', NEW.approver_id, v_maker_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_approval_steps_maker_checker
  BEFORE INSERT OR UPDATE ON approval_steps
  FOR EACH ROW EXECUTE FUNCTION fn_enforce_maker_checker();
```

### Nhóm 4 · Composite `UNIQUE` Constraints
```sql
-- 1. Mỗi thành viên nhóm D1 chỉ có duy nhất 1 mốc cho mỗi loại và tuổi mốc
ALTER TABLE checkpoints
  ADD CONSTRAINT uq_checkpoints_member_type_age
  UNIQUE (cohort_member_id, checkpoint_type, age_day);

-- 2. Đảm bảo idempotency sự kiện đến theo từng hệ thống nguồn (INT-05)
ALTER TABLE event_inbox
  ADD CONSTRAINT uq_event_inbox_source_event
  UNIQUE (source_system, event_id);

-- 3. Không trùng một người trong cùng một nhóm D1
ALTER TABLE cohort_members
  ADD CONSTRAINT uq_cohort_members_cohort_person
  UNIQUE (cohort_id, person_id);
```

### Nhóm 5 · Exclusion Constraints chống chồng khoảng hiệu lực (`EXCLUDE USING gist`)
Yêu cầu bật extension `btree_gist` (`CREATE EXTENSION IF NOT EXISTS btree_gist;`) để chặn hai phiên bản đang hoạt động có khoảng thời gian `[effective_from, effective_to)` giao nhau trên cùng khóa nghiệp vụ cho **8 bảng** sau:

1. `partner_terms` (theo `partner_id`, `tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)')`)
2. `fee_rules` (theo `appendix_id, fee_type, trigger_milestone`)
3. `job_rubrics` (theo `occupation_group`, `daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[)')`)
4. `job_fit_rule_sets` (theo `jd_version_id` — *lưu ý cần bổ sung `effective_to` khi khóa DDL nếu cho phép nhiều khoảng thời gian*)
5. `quality_rule_sets` (theo `job_id` — *lưu ý cần bổ sung `effective_to` khi khóa DDL nếu cho phép nhiều khoảng thời gian*)
6. `cost_allocation_rules` (theo `COALESCE(customer_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(hub_id, '00000000-0000-0000-0000-000000000000'::uuid)`)
7. `contract_policies` (theo `customer_id, policy_type`)
8. `contract_appendices` (theo `customer_id, service_line`)

```sql
-- Ví dụ chuẩn cho partner_terms (áp dụng tương tự cho 7 bảng còn lại)
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE partner_terms
  ADD CONSTRAINT excl_partner_terms_no_overlap
  EXCLUDE USING gist (
    partner_id WITH =,
    tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)') WITH &&
  )
  WHERE (status <> 'SUPERSEDED' AND status <> 'CANCELLED');
```

### Nhóm 6 · View Whitelist đầu vào Job Fit (`HC-04`)
Chặn triệt để việc sử dụng bằng chứng vụ việc khiếu nại/hỗ trợ (`SUPPORT_ONLY`), tài liệu nhạy cảm (`RESTRICTED`) hoặc chưa phân loại (`UNCLASSIFIED`) trong chấm điểm Job Fit (`UC-15`):

```sql
CREATE OR REPLACE VIEW v_job_fit_eligible_evidences AS
SELECT
  evidence_id,
  workspace_document_id,
  evidence_type,
  classification,
  object_ref,
  verification_status,
  verified_by,
  verified_at,
  valid_from,
  valid_to,
  received_at
FROM evidences
WHERE allowed_use = 'JOB_FIT_ELIGIBLE'
  AND verification_status = 'VERIFIED'
  AND (valid_to IS NULL OR valid_to >= CURRENT_DATE);
```

---

## Phần 3 · Đề xuất Hoàn thiện Schema & DDL trước khi Đóng băng (`ERD-03`, `ERD-09`, `ERD-10`, `ERD-12`, `ERD-13`)

| Mã đối soát | Đối tượng | Hiện trạng trong `code-mermaid-diagram.md` | Khuyến nghị áp dụng vào PostgreSQL DDL |
| --- | --- | --- | --- |
| **ERD-03** | `21` cột audit `users` FK trên `20` bảng | Có cột `FK` trong bảng nhưng không vẽ cạnh Mermaid để giữ sơ đồ sạch | Tạo đầy đủ `FOREIGN KEY (<col>) REFERENCES users(user_id)` trong DDL cho cả `21` cột (chi tiết danh sách tại [07-erd-bao-mat-duyet-tich-hop.md](./07-erd-bao-mat-duyet-tich-hop.md)). |
| **ERD-05** | `applications.application_status` | `PTTK` viết nhầm `applications.status` tại 2 dòng | Dùng chuẩn `applications.application_status` trên toàn bộ DDL, API và Service. |
| **ERD-09** | `charges.superseded_by_charge_id` | Dễ hiểu nhầm chiều trỏ trong lời văn `UC-20` | Chiều chuẩn: khoản cũ (VD: D30) ghi `superseded_by_charge_id` trỏ tới `charge_id` của khoản mới (VD: D60). |
| **ERD-10** | `consents.person_id` | Cạnh gốc dùng bắt buộc `persons \|\|--o{ consents` | Đặt cột `consents.person_id UUID NULL REFERENCES persons(person_id)` để `UC-05` ghi nhận consent trước khi `UC-06` xác minh danh tính. |
| **ERD-12** | `checkpoint_observations` (`on_behalf_of`, `recorded_by`, `intake_channel`) | `UC 0.3` & `PTTK` dùng tên nghiệp vụ `recorded_by`, `intake_channel`, `on_behalf_of`; ERD dùng `submitted_by`, `channel`, `observer_type` + `person_id` | Giữ ánh xạ chuẩn (`submitted_by` = `recorded_by`, `channel` = `intake_channel`, `observer_type` + `person_id` = `on_behalf_of`) hoặc bổ sung cột tường minh `is_on_behalf_of BOOLEAN` / alias view khi đóng băng DDL để đồng nhất với `d1_proposals` và `support_cases`. |
| **ERD-13** | Phê duyệt đa hình `approvals`, `kpi_targets.status`, `costs.case_id`/`approval_id`, `role_permissions` | `web_publications` (`UC-04`), `kpi_targets` (`UC-36`), `role_assignments`/`scope_grants` (`UC-38`) và `costs` (`UC-30`) không có cột `approval_id` trực tiếp | 1. Chuẩn hóa quy ước dùng `approvals(object_type, object_id)` cho phê duyệt đa hình.<br>2. Đề xuất DDL thêm `status VARCHAR(32) NOT NULL DEFAULT 'DRAFT'` + `approval_id UUID NULL` vào `kpi_targets` để ẩn chỉ tiêu chưa duyệt (`UC-36`).<br>3. Đề xuất DDL thêm `case_id UUID NULL REFERENCES support_cases(case_id)` và `approval_id UUID NULL REFERENCES approvals(approval_id)` vào `costs` cho luồng `UC-30` (hoặc liên kết qua `evidence_links` + `approvals`).<br>4. Đảm bảo `role_permissions` luôn nằm trong phạm vi kiểm thử `UC-38`. |
