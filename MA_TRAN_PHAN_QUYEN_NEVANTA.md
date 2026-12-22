# 🔐 MA TRẬN PHÂN QUYÊN CHI TIẾT — HỆ THỐNG NEVANTA L3

**Nguồn:** `supabase/seed.sql`, `supabase/migrations/202612110005_schema_completion_and_constraints.sql`, `supabase/migrations/202612110006_rbac_rls_and_rpcs.sql`, `docs/erd/07-erd-bao-mat-duyet-tich-hop.md`, các file FE trong `web/src/pages/`  
**Phiên bản:** v1.0 (chốt 11/12/2026)  
**Tổng số role:** 15 (ACT-01 → ACT-17, bỏ ACT-07, ACT-08)

---

## 1. TỔNG QUAN MÔ HÌNH PHÂN QUYỀN

Hệ thống NEVANTA sử dụng mô hình phân quyền lai **RBAC + ABAC 5 chiều**:

| Thành phần | Mô tả |
|------------|-------|
| **RBAC** (Role-Based Access Control) | `roles` ↔ `role_permissions` ↔ `permissions`. Mỗi user được gán 1 role qua `role_assignments`. |
| **ABAC 5 chiều** (Attribute-Based Access Control) | `access_policies` kết hợp: `classification_level` × `department` × `position` × `resource` × `policy_expression`. |
| **Scope Grants** | `scope_grants` cấp phạm vi dữ liệu theo `scope_type` (HUB/CUSTOMER/SITE/CASE/APPLICATION) và `scope_id`. |
| **7 Hành động chuẩn** (`SEC-02`) | `VIEW`, `CREATE`, `UPDATE`, `CONFIRM`, `APPROVE`, `LOCK`, `EXPORT`. |
| **4 Cấp phân loại dữ liệu** | `PUBLIC` (1), `INTERNAL` (2), `CONFIDENTIAL` (3), `RESTRICTED` (4). |

---

## 2. DANH SÁCH 7 QUYỀN CHUẨN (PERMISSIONS)

| Mã Permission | Mã Code | Tài nguyên (Resource) | Hành động (Action) | Mô tả |
|---------------|---------|----------------------|-------------------|-------|
| PRM-CRM-VIEW | `CRM:VIEW` | crm | VIEW | Xem dữ liệu CRM (khách hàng, requisition) |
| PRM-CRM-CREATE | `CRM:CREATE` | crm | CREATE | Tạo mới dữ liệu CRM |
| PRM-JD-CONFIRM | `JD:CONFIRM` | jd_versions | CONFIRM | Xác nhận phiên bản JD |
| PRM-D1-APPROVE | `D1:APPROVE` | d1_proposals | APPROVE | Duyệt đề xuất ngày đầu đi làm (D1) |
| PRM-LOCK | `SNAP:LOCK` | snapshots | LOCK | Khóa bản chốt kỳ (KPI/Commercial) |
| PRM-EXPORT | `DATA:EXPORT` | exports | EXPORT | Xuất dữ liệu ra ngoài hệ thống |
| PRM-RBAC-UPDATE | `RBAC:UPDATE` | rbac | UPDATE | Cập nhật phân quyền, role assignments |

---

## 3. MA TRẬN ROLE × PERMISSION (TỪ CSDL — `role_permissions`)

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
| ACT-15 Scheduler | | | | | | | | 0 |
| ACT-16 External System | | | | | | | | 0 |
| ACT-17 SPD Planning | | | | | | | | 0 |

**Lưu ý:** Nhiều quyền điều khiển ở frontend (FE) không được ghi vào bảng `role_permissions` mà được kiểm tra trực tiếp trong code React qua `currentRole.roleId` (xem phần 4).

---
