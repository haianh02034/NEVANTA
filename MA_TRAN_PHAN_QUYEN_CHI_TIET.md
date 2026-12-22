# 🔐 MA TRẬN PHÂN QUYÊN CHI TIẾT — HỆ THỐNG NEVANTA L3

**Nguồn:** `supabase/seed.sql`, `supabase/migrations/202612110006_rbac_rls_and_rpcs.sql`, `supabase/migrations/202612110007_gate2_fixes.sql`, `docs/erd/07-erd-bao-mat-duyet-tich-hop.md`, `web/src/pages/`, `web/src/store/seedData.ts`  
**Phiên bản:** v1.0 (chốt 11/12/2026)  
**Tổng số role:** 15 (`ACT-01` → `ACT-17`, bỏ `ACT-07`, `ACT-08`)  
**Tổng số subsystem:** 8 (SUB-01 → SUB-08)

---

## 1. TỔNG QUAN MÔ HÌNH PHÂN QUYỀN

Hệ thống NEVANTA sử dụng mô hình phân quyền lai **RBAC + ABAC 5 chiều**:

| Thành phần | Mô tả |
|------------|-------|
| **RBAC** | `roles` ↔ `role_permissions` ↔ `permissions`. Mỗi user được gán 1 role qua `role_assignments`. |
| **ABAC 5 chiều** | `access_policies` kết hợp: `classification_level` × `department` × `position` × `resource` × `policy_expression`. |
| **Scope Grants** | `scope_grants` cấp phạm vi dữ liệu theo `scope_type` (HUB/CUSTOMER/SITE/CASE/APPLICATION) và `scope_id`. |
| **7 Hành động chuẩn** (`SEC-02`) | `VIEW`, `CREATE`, `UPDATE`, `CONFIRM`, `APPROVE`, `LOCK`, `EXPORT`. |
| **4 Cấp phân loại dữ liệu** | `PUBLIC` (1), `INTERNAL` (2), `CONFIDENTIAL` (3), `RESTRICTED` (4). |

**Luồng kiểm tra quyền (theo thứ tự):**
1. Xác thực Supabase Auth → `auth.uid()`
2. Giải quyết user_id qua `auth_nevanta_user_id()` (không fallback JWT)
3. Giải quyết role qua `auth_nevanta_role()` (qua `role_assignments`, status ACTIVE, trong khoảng hiệu lực)
4. Giải quyết hub scope qua `auth_nevanta_hubs()` (qua `scope_grants`, type HUB)
5. Kiểm tra RLS policy trên bảng (SELECT-only trực tiếp; mọi ghi phải qua RPC validated)
6. Kiểm tra quy tắc role trong hàm RPC (ví dụ: `v_role NOT IN (...)`)
7. Kiểm tra ABAC `access_policies` (nếu có)
8. Ghi nhật ký kiểm toán `audit_logs` qua `_fn_append_audit`

---

## 2. DANH SÁCH 7 QUYỀN CHUẨN (PERMISSIONS)

| Mã Permission | Mã Code | Tài nguyên (Resource) | Hành động | Mô tả |
|---------------|---------|----------------------|-----------|-------|
| PRM-CRM-VIEW | `CRM:VIEW` | crm | VIEW | Xem dữ liệu CRM (khách hàng, requisition) |
| PRM-CRM-CREATE | `CRM:CREATE` | crm | CREATE | Tạo mới dữ liệu CRM |
| PRM-JD-CONFIRM | `JD:CONFIRM` | jd_versions | CONFIRM | Xác nhận phiên bản JD |
## 3. MA TRẬN ROLE × PERMISSION (TỪ BẢNG `role_permissions`)

| Role | CRM:VIEW | CRM:CREATE | JD:CONFIRM | D1:APPROVE | SNAP:LOCK | DATA:EXPORT | RBAC:UPDATE | Tổng quyền |
|------|:--------:|:----------:|:----------:|:----------:|:---------:|:-----------:|:-----------:|:----------:|
| ACT-01 Kinh doanh | | ✅ | | | | | | 1 |
| ACT-02 Điều phối Hub | | | | ✅ | | | | 1 |
| ACT-03 Đầu mối vận hành | | | ✅ | | | | | 1 |
| ACT-04 Tuyển dụng | | | | | | | | 0 |
| ACT-05 Onsite | | | | | | | | 0 |
| ACT-06 VMS Manager | | | | | | | | 0 |
| ACT-09 Biên tập & Đăng tin | | | | | | | | 0 |
| ACT-10 Tài chính | | | | | | | | 0 |
| ACT-11 Pháp chế | | | | | | | | 0 |
| ACT-12 Trưởng dự án | | | | | ✅ | ✅ | | 2 |
| ACT-13 Kiểm toán (RO) | ✅ | | | | | | | 1 |
| ACT-14 IT Admin | | | | | | | ✅ | 1 |

**Lưu ý:** Nhiều quyền điều khiển ở frontend (FE) không được ghi vào bảng `role_permissions` mà được kiểm tra trực tiếp trong code React qua `currentRole.roleId` (xem phần 4–5).
---

## 4. MA TRẬN PHÂN QUYÊN CHI TIẾT THEO SUBSYSTEM

Bảng dưới tóm tắt quyền truy cập của mỗi role trong 8 subsystem. Ký hiệu:  
✅ = Có quyền, ⭕ = Giới hạn (chỉ trong phạm vi hub/có điều kiện), ❌ = Không có quyền, — = Không liên quan.

### 4.1 Tóm tắt quyền truy cập theo subsystem

| Role | SUB-01 CRM | SUB-02 Web | SUB-03 ATS/D1 | SUB-04 VMS | SUB-05 Passport/JF | SUB-06 Employment | SUB-07 Commercial | SUB-08 Admin/RBAC |
|------|:----------:|:----------:|:-------------:|:----------:|:------------------:|:-----------------:|:-----------------:|:-----------------:|
| ACT-01 Kinh doanh | ✅ | ⭕ | ⭕ | ❌ | ❌ | ❌ | ⭕ | ❌ |
| ACT-02 Điều phối Hub | ⭕ | ⭕ | ✅ (D1) | ❌ | ❌ | ⭕ | ❌ | ❌ |
| ACT-03 Đầu mối vận hành | ✅ | ⭕ | ✅ (JD/D1) | ⭕ | ❌ | ✅ | ⭕ | ❌ |
| ACT-04 Tuyển dụng | ❌ | ❌ | ✅ | ❌ | ✅ (PII) | ⭕ | ❌ | ❌ |
| ACT-05 Onsite | ❌ | ❌ | ⭕ (D1) | ❌ | ❌ | ✅ (Hỗ trợ) | ❌ | ❌ |
| ACT-06 VMS Manager | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| ACT-09 Biên tập & Đăng tin | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| ACT-10 Tài chính | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ⭕ |
| ACT-11 Pháp chế | ⭕ | ⭕ | ❌ | ❌ | ❌ | ⭕ (I18) | ⭕ | ❌ |
| ACT-12 Trưởng dự án | ✅ | ✅ | ✅ (thay ACT-03) | ✅ | ✅ (PII) | ✅ | ✅ (LOCK) | ✅ (RBAC) |
| ACT-13 Kiểm toán (RO) | ✅ (RO) | ✅ (RO) | ✅ (RO) | ✅ (RO) | ✅ (RO) | ✅ (RO) | ✅ (RO) | ✅ (RO) |
| ACT-14 IT Admin | ⭕ | ⭕ | ⭕ | ⭕ | ⭕ | ⭕ | ⭕ | ✅ (RBAC) |
### 4.2 Chi tiết từng Subsystem

#### SUB-01: CRM & Danh mục nền (Khách hàng, Đơn tuyển, Site, Chiến dịch)

| Hành động | ACT-01 | ACT-02 | ACT-03 | ACT-12 | ACT-13 | ACT-14 | ACT-15 | ACT-16 | ACT-17 | Lưu ý |
|-----------|:------:|:------:|:------:|:------:|:------:|:------:|:------:|:------:|:------:|-------|
| VIEW | ✅ | ⭕ (hub) | ✅ (ALL) | ✅ | ✅ (RO) | ⭕ | ⭕ | ⭕ (API) | ❌ | RLS: `is_hub_allowed(hub_id)` |
| CREATE | ✅ | ⭕ (hub) | ✅ | ✅ | ❌ | ❌ | ❌ | ⭕ (API) | ❌ | RPC `rpc_upsert_crm_entity`: ACT-01/02/12 |
| UPDATE | ✅ | ⭕ (hub) | ✅ | ✅ | ❌ | ❌ | ❌ | ⭕ (API) | ❌ | Cùng RPC upsert |
| DELETE | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | Không có RPC xóa trực tiếp |

#### SUB-02: Website Tuyển dụng VI–EN (JD, Công bố, Nội dung web)

| Hành động | ACT-01 | ACT-03 | ACT-09 | ACT-11 | ACT-12 | ACT-13 | ACT-14 | ACT-16 (ANON) | Lưu ý |
|-----------|:------:|:------:|:------:|:------:|:------:|:------:|:------:|:-------------:|-------|
| VIEW (public) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (PUBLISHED) | ANON chỉ xem PUBLISHED & active |
| VIEW (internal) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⭕ | ❌ | RLS: role trong danh sách hoặc `is_hub_allowed` |
| CREATE nháp công bố | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | RPC `rpc_create_publication_draft`: ACT-01/02/09/12 |
| Biên tập tin tuyển dụng | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ACT-09 là chủ trách nhiệm |
| Rà soát pháp lý Web | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ACT-11 duyệt I18 & cổng dữ liệu thật |



#### SUB-03: ATS & Xác nhận D1 (Ứng viên, Hồ sơ, JD, D1)

| Hành động | ACT-01 | ACT-02 | ACT-03 | ACT-04 | ACT-05 | ACT-12 | ACT-13 | ACT-14 | ACT-16 | Lưu ý |
|-----------|:------:|:------:|:------:|:------:|:------:|:------:|:------:|:------:|:------:|-------|
| VIEW ứng viên | ⭕ (hub) | ⭕ (hub) | ✅ (ALL) | ✅ (ALL) | ⭕ (hub) | ✅ | ✅ (RO) | ⭕ | ⭕ (API) | RLS qua `applications.hub_id` |
| Tạo phiên bản JD | ✅ | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | RPC `rpc_create_jd_version`: ACT-01/02/12 |
| Xác nhận JD (CONFIRM) | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ (thay ACT-03) | ❌ | ❌ | ❌ | RPC `rpc_confirm_jd_version`: ACT-03 (mặc định), ACT-12 nếu `act03_absent=true` |
| Maker-checker JD | ACT-01 tạo, ACT-03 duyệt | — | — | — | — | — | — | — | — | Người lập JD không được tự duyệt (maker-checker) |
| Xác nhận D1 (APPROVE) | ❌ | ✅ | ❌ | ❌ | ✅ (on-behalf) | ✅ | ❌ | ❌ | ❌ | RPC D1: ACT-02, ACT-05 (on_behalf_of), ACT-12 thay thế |
| Nhập hộ D1 (onsite) | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ACT-05 nhập hộ kèm chứng cứ khách hàng |

#### SUB-04: VMS Đối tác nguồn (Đối tác, Chỉ tiêu, Tranh chấp nguồn)

| Hành động | ACT-03 | ACT-04 | ACT-06 | ACT-12 | ACT-13 | ACT-14 | ACT-16 | Lưu ý |
|-----------|:------:|:------:|:------:|:------:|:------:|:------:|:------:|-------|
| VIEW đối tác nguồn | ⭕ | ❌ | ✅ | ✅ | ✅ (RO) | ⭕ | ⭕ (API) | RLS: `is_hub_allowed` |
| Quản lý đối tác / chỉ tiêu | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ACT-06 là chủ trách nhiệm |
| Mở tranh chấp nguồn | ⭕ (thẩm định) | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ACT-03 thẩm định (A04-4) |
| Quyết định trùng nguồn | ⭕ | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | ACT-06+/ACT-12 quyết định |

#### SUB-05: Hộ chiếu Lao động & Job Fit (PII Vault, Đánh giá phù hợp)

| Hành động | ACT-04 | ACT-12 | ACT-13 | ACT-14 | ACT-16 | Lưu ý |
|-----------|:------:|:------:|:------:|:------:|:------:|-------|
| Ghi PII Vault (ingest) | ✅ | ✅ | ❌ | ✅ | ❌ | RPC `rpc_ingest_person_pii`: ACT-04/12/14 |
| Giải mã PII Vault (reveal) | ✅ | ✅ | ❌ | ❌ | ❌ | RPC `rpc_reveal_person_pii`: ACT-04/12 (chỉ 2 role) |
| Xem PII masked | ✅ | ✅ | ✅ | ⭕ | ⭕ | Các trường masked trong `persons` |
| Đánh giá Job Fit | ✅ | ❌ | ✅ (RO) | ⭕ | ⭕ (API) | Qua `job_fit_results`, `passport_skills` |

#### SUB-06: Theo dõi Dx / K03 & Hỗ trợ (Checkpoint, Support cases)

| Hành động | ACT-02 | ACT-03 | ACT-05 | ACT-11 | ACT-12 | ACT-13 | ACT-14 | ACT-15 | ACT-16 | Lưu ý |
|-----------|:------:|:------:|:------:|:------:|:------:|:------:|:------:|:------:|:------:|-------|
| VIEW Dx/K03 | ⭕ (hub) | ✅ (ALL) | ⭕ (hub) | ⭕ | ✅ | ✅ (RO) | ⭕ | ⭕ | ⭕ (API) | RLS qua `placements.hub_id` |
| Ghi quan sát mốc Dx | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | Scheduler tự động sinh Dx |
| Mở vụ hỗ trợ (support case) | ❌ | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ACT-05 mở vụ hỗ trợ |
| Xem evidence SUPPORT_ONLY | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ (RO) | ❌ | ❌ | ❌ | Chỉ ACT-04 có exception qua `access_policies` |
| Xử lý yêu cầu dữ liệu I18 | ❌ | ⭕ | ❌ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ACT-11 xác minh/thực thi; ACT-12 phê duyệt cao nhất |


---

#### SUB-07: Thương mại, Chi phí & Chốt kỳ (Charges, Cost, Snapshot)

| Hành động | ACT-01 | ACT-03 | ACT-10 | ACT-12 | ACT-13 | ACT-14 | ACT-15 | ACT-17 | Lưu ý |
|-----------|:------:|:------:|:------:|:------:|:------:|:------:|:------:|:------:|-------|
| VIEW phí & charges | ⭕ (hub) | ⭕ (hub) | ✅ | ✅ | ✅ (RO) | ⭕ | ⭕ | ⭕ | RLS: `is_hub_allowed` |
| Tạo chỉ tiêu KPI | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | RPC: ACT-17/03/12 tạo KPI targets |
| Phân bổ chi phí | ❌ | ❌ | ✅ | ✅ | ❌ | ✅ | ✅ | ❌ | Gate2: ACT-01/10/12/15 |
| Khóa chốt kỳ (LOCK) | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | Chỉ ACT-12 (`SNAP:LOCK`) |
| Xuất dữ liệu nhạy cảm | ⭕ (yêu cầu) | ⭕ (yêu cầu) | ⭕ (yêu cầu) | ✅ (chạy) | ❌ | ✅ (chạy) | ❌ | ❌ | ACT-01/10/12/03 yêu cầu; ACT-12/14 thực thi |

#### SUB-08: Bảo mật RBAC, I18 & Tích hợp (Phân quyền, PII, Audit, Integration)

| Hành động | ACT-12 | ACT-13 | ACT-14 | ACT-03 | ACT-11 | ACT-15 | ACT-16 | Lưu ý |
|-----------|:------:|:------:|:------:|:------:|:------:|:------:|:------:|-------|
| Xem RBAC (roles/assignments) | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | RLS: user tự xem hoặc ACT-12/13/14/03 |
| Yêu cầu phân quyền (RBAC REQUEST) | ✅ | ❌ | ✅ | ✅ | ❌ | ❌ | ❌ | Gate2 `rpc_rbac_manage`: ACT-14/12/03 |
| Thực thi phân quyền (RBAC EXECUTE) | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | Chỉ ACT-14/12 thực thi |
| Thu hồi phân quyền (RBAC REVOKE) | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | Chỉ ACT-14/12 thu hồi |
| Quét hết hạn phân quyền | ✅ | ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ACT-14/12/15 |
| Xem audit_logs | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | RLS: ACT-12/13/14/03 |
| Duyệt I18 / cổng dữ liệu thật | ✅ | ❌ | ❌ | ⭕ | ✅ | ❌ | ❌ | ACT-11 duyệt I18; ACT-12 phê duyệt cao nhất |
| Nhập lô tích hợp (INT-03) | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ | Gate2: ACT-02/04/14/12/15/16 |


---

## 5. QUYỀN VIẾT CHI TIẾT THEO RPC (VALIDATED WRITE)

Mọi thao tác ghi (CREATE/UPDATE/DELETE) phải đi qua hàm RPC `SECURITY DEFINER` có kiểm tra role. Bảng dưới liệt kê các RPC chính và role được phép thực thi.

| RPC Function | Hành động | Role được phép | Mô tả |
|--------------|-----------|----------------|-------|
| `rpc_upsert_crm_entity` | CREATE/UPDATE CRM (customer, site, contact, campaign, requisition) | ACT-01, ACT-02, ACT-12 | Chỉ 3 role tạo/sửa dữ liệu CRM |
| `rpc_create_jd_version` | Tạo phiên bản JD | ACT-01, ACT-02, ACT-12 | ACT-01 tạo, ACT-03 duyệt (maker-checker) |
| `rpc_confirm_jd_version` | Xác nhận JD (CONFIRM) | ACT-03 (mặc định), ACT-12 (nếu `act03_absent=true`) | Người tạo JD không được tự duyệt |
| `rpc_toggle_requisition_status` | Đổi trạng thái đơn tuyển | ACT-01, ACT-03, ACT-12 | |
| `rpc_create_publication_draft` | Tạo nháp công bố web | ACT-01, ACT-02, ACT-09, ACT-12 | |
| `rpc_ingest_person_pii` | Ghi PII Vault (mã hóa) | ACT-04, ACT-12, ACT-14 | Cần `is_hub_allowed` |
| `rpc_reveal_person_pii` | Giải mã PII Vault | ACT-04, ACT-12 | Chỉ 2 role được giải mã |
| `rpc_upsert_catalog` | Quản trị danh mục nền | ACT-03, ACT-14, ACT-12 | |
| `rpc_upsert_kpi_target` | Tạo chỉ tiêu KPI | ACT-17, ACT-03, ACT-12 | |
| `rpc_set_app_setting` | Cập nhật tham số hệ thống | ACT-11, ACT-12, ACT-14, ACT-03 | `i18_legal_approved`: chỉ ACT-11/12 |
| `rpc_create_static_content` | Tạo nội dung tĩnh Web | ACT-09, ACT-11, ACT-12 | |
| `rpc_rbac_manage` (REQUEST/EXECUTE/REVOKE/EXPIRE_SCAN) | Phân quyền RBAC | REQUEST: ACT-14/12/03; EXECUTE/REVOKE: ACT-14/12; EXPIRE_SCAN: ACT-14/12/15 | Gate2 migration |
| `rpc_export_manage` (REQUEST/RUN_EXPORT) | Xuất dữ liệu | REQUEST: ACT-01/10/12/03; RUN_EXPORT: ACT-01/10/12/03/14 | ACT-13 chỉ đọc, không xuất |

**Nguyên tắc maker-checker:** Người lập yêu cầu (maker) không được tự phê duyệt (checker) cùng đối tượng. Ví dụ: ACT-01 tạo JD thì ACT-03 (hoặc ACT-12 khi vắng mặt) duyệt.


---

## 6. QUYỀN XEM THEO RLS (SELECT POLICIES)

Mọi bảng đều bật Row Level Security (RLS). Quyền SELECT được kiểm soát qua chính sách RLS, không qua `role_permissions`.

| Bảng / Nhóm bảng | Điều kiện xem (RLS) | Role có quyền xem |
|------------------|---------------------|-------------------|
| `hubs`, `web_publications`, `web_contents`, `web_assets` | ANON: chỉ PUBLISHED & active; Auth: tất cả roles (trừ REVOKED/UNMAPPED) | Tất cả role auth + ANON (public) |
| `customers`, `sites`, `campaigns`, `requisitions`, `persons`, `applications`, `d1_proposals`, `allocations`, `referrals`, `source_disputes`, `cohorts`, `placements`, `checkpoints`, `tasks`, `charges`, `cost_records`, `exception_queue` | `is_hub_allowed(hub_id)` | Tất cả role auth có hub scope khớp |
| `support_cases`, `case_events` | `is_hub_allowed` AND (role <> ACT-04 OR `has_active_support_exception`) | ACT-04 bị trừ trừ khi có exception |
| `evidences` | role không phải ANON/REVOKED/UNMAPPED; nếu `allowed_use` là SUPPORT_ONLY/RESTRICTED thì ACT-04 cần exception | Tất cả role auth; ACT-04 hạn chế |
| `kpi_targets` | `is_hub_allowed` AND (status = APPROVED OR role IN ACT-17/03/12/14) | ACT-17/03/12/14 xem DRAFT; các role khác chỉ APPROVED |
| `audit_logs` | role IN (ACT-12, ACT-13, ACT-03, ACT-14) | 4 role quản trị/kiemtoan |
| `nevanta_users`, `role_assignments`, `scope_grants` | user tự xem HOẶC role IN (ACT-12, ACT-13, ACT-14, ACT-03, ACT-02, ACT-05) | Các role quản trị + đối tác |
| `access_policies` | role IN (ACT-12, ACT-13, ACT-14) OR user_id = auth_nevanta_user_id() | Quản trị + chủ sở hữu |
| `api_clients` | role IN (ACT-12, ACT-13, ACT-14) | 3 role quản trị |
| `data_export_requests` | requested_by = user OR role IN (ACT-12, ACT-13, ACT-14, ACT-10, ACT-01) | Chủ sở hữu + quản trị + tài chính + KD |
| `notifications` | recipient_id = user OR role IN (ACT-12, ACT-14, ACT-03) | Người nhận + quản trị |
| Bảng tham chiếu toàn cục (`departments`, `positions`, `classification_levels`, `roles`, `permissions`, `partners`, `job_catalog`, ...) | role không phải ANON/REVOKED/UNMAPPED | Tất cả role auth |
| `person_pii` | KHÔNG có chính sách SELECT trực tiếp (ZERO policy) | Không ai truy cập trực tiếp; chỉ qua RPC `rpc_reveal_person_pii` |


---

## 7. PHÂN LOẠI ROLE THEO NHÓM

### Nhóm Nghiệp vụ (10 role)
`ACT-01, ACT-02, ACT-03, ACT-04, ACT-05, ACT-06, ACT-09, ACT-10, ACT-11, ACT-17`

### Nhóm Quản lý & Phê duyệt (2 role)
`ACT-12` (Trưởng dự án — phê duyệt cao nhất), `ACT-13` (Kiểm toán — chỉ xem)

### Nhóm Kỹ thuật & Hệ thống (3 role)
`ACT-14` (IT Admin), `ACT-15` (Scheduler), `ACT-16` (External System)

### Role chỉ đọc (Read-only)
Chỉ có `ACT-13` (is_read_only = TRUE). Mọi thao tác ghi từ ACT-13 bị chặn ở cấp FE banner "Chế độ chỉ xem" và cấp BE RLS/RPC.

### Role có hub scope = 'ALL' (toàn hệ thống)
`ACT-01, ACT-03, ACT-04, ACT-06, ACT-09, ACT-10, ACT-11, ACT-12, ACT-13, ACT-14, ACT-15, ACT-16, ACT-17`

### Role có hub scope giới hạn (theo Hub)
`ACT-02` (3 profile: HUB-DHP / HUB-QY / HUB-THP), `ACT-05` (HUB-DHP + HUB-QY)

---

## 8. TÀI KHOẢN TEST MẪU (UAT)

| Role | User ID | Email | Full Name | Hub Scope | MFA | Ghi chú |
|------|---------|-------|-----------|-----------|-----|---------|
| ACT-01 | usr-bd-01 | bd@nevanta.vn | Trần Minh Quang | ALL | ✅ | Kinh doanh |
| ACT-02-DHP | usr-hub-dhp | hub-dhp@nevanta.vn | Lê Thị Hương | HUB-DHP | ✅ | Điều phối Đông HP |
| ACT-02-QY | usr-hub-qy | hub-qy@nevanta.vn | Nguyễn Văn Hải | HUB-QY | ✅ | Điều phối Quảng Yên |
| ACT-02-THP | usr-hub-thp | hub-thp@nevanta.vn | Phạm Thị Lan | HUB-THP | ✅ | Điều phối Tây HP |
| ACT-03 | usr-ops-huu | ops-huu@nevanta.vn | Nguyễn Công Hữu | ALL | ✅ | Đầu mối vận hành |
| ACT-04 | usr-rec-01 | recruiter@nevanta.vn | Phạm Thu Trang | ALL | ✅ | Tuyển dụng, PII ingest/reveal |
| ACT-05 | usr-ons-01 | onsite@nevanta.vn | Đỗ Văn Nam | DHP+QY | ✅ | Onsite, nhập hộ D1 |
| ACT-06 | usr-vms-01 | vms@nevanta.vn | Vũ Hoàng Long | ALL | ✅ | VMS Manager |
| ACT-09 | usr-gmd-01 | gmd@nevanta.vn | Nguyễn Lan Anh | ALL | ✅ | Biên tập & đăng tin |
| ACT-10 | usr-fin-01 | finance@nevanta.vn | Hoàng Thanh Mai | ALL | ✅ | Tài chính |
| ACT-11 | usr-leg-01 | legal@nevanta.vn | Lê Bảo Ngọc | ALL | ✅ | Pháp chế |
| ACT-12 | usr-pm-01 | pm@nevanta.vn | Trần Quốc Bảo | ALL | ✅ | Trưởng dự án, thay ACT-03 |
| ACT-13 | usr-aud-01 | auditor@nevanta.vn | Ngô Minh Đức | ALL | ✅ | Kiểm toán (chỉ xem) |
| ACT-14 | usr-it-01 | it-admin@nevanta.vn | Bùi Tuấn Anh | ALL | ✅ | IT Admin |
| ACT-15 | sys-scheduler | scheduler@nevanta.internal | NEVANTA Scheduler | ALL | ❌ | SYSTEM |
| ACT-16 | svc-external | external@nevanta.internal | External Gateway Service | ALL | ❌ | SERVICE |
| ACT-17 | usr-spd-01 | spd@nevanta.vn | Đinh Thu Hà | ALL | ✅ | SPD Planning |

**Mã role không tồn tại:** `ACT-07`, `ACT-08` (bỏ qua, không định nghĩa).

---

## 9. GHI CHÚ ABAC 5 CHIỀU & RÀNG BUỘC QUAN TRỌM

1. **Classification_level × Department × Position × Resource × Policy_expression:** Bảng `access_policies` lưu các ngoại lệ truy cập (ví dụ: ACT-04 xem evidence SUPPORT_ONLY). Quản trị bởi ACT-12/13/14.

2. **Hub Scope:** Mọi dữ liệu nghiệp vụ gắn `hub_id`. Xem được iff `is_hub_allowed(hub_id)` = TRUE, tức là `scope_id = 'ALL'` hoặc hub_id nằm trong danh sách scope_grants của user.

3. **Maker-Checker (A01-3):** Người tạo JD (ACT-01) không được tự xác nhận JD. Xác nhận do ACT-03, hoặc ACT-12 khi `act03_absent = true`.

4. **PII Vault (person_pii):** Không có RLS SELECT/INSERT/UPDATE/DELETE trực tiếp. Chỉ truy cập qua RPC `rpc_ingest_person_pii` (ACT-04/12/14) và `rpc_reveal_person_pii` (ACT-04/12). Tất cả thao tác được ghi nhật ký `_fn_append_audit`.

5. **Bản chốt kỳ (LOCKED):** Khi `period_snapshots` đã khóa, dữ liệu bất biến. Không thể UPDATE/DELETE. Chỉ tạo bản điều chỉnh qua `parent_snapshot_id`.

6. **Thu hồi quyền tức thời:** Không fallback JWT claims. Role được giải quyết trực tiếp từ `role_assignments` qua `auth_nevanta_role()`. Khi gán/thu hồi role, hiệu lực ngay.

---

*Tài liệu được xuất từ codebase NEVANTA L3 (phiên bản v1.0, chốt ngày 11/12/2026)*

