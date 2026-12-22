# 📋 Danh sách Role Hệ Thống NEVANTA L3

**Nguồn:** `supabase/seed.sql` (dòng 50–66)  
**Tổng số role:** 15  
**Mã định danh:** `ACT-01` → `ACT-17` (không có `ACT-07`, `ACT-08`)

---

## Bảng tóm tắt toàn bộ Role

| # | Mã Role | Tên Role (Tiếng Việt) | Tên Role (Tiếng Anh) | Phòng ban / Đơn vị | Chỉ đọc? | Mô tả chi tiết |
|---|---------|----------------------|---------------------|-------------------|----------|----------------|
| 1 | ACT-01 | Kinh doanh | Business Development | Phòng Kinh doanh | Không | Quản lý khách hàng, JD đầu vào, phụ lục phí và đề nghị tính phí. |
| 2 | ACT-02 | Điều phối khu vực | Hub Coordinator | Khối Điều phối Hub | Không | Kiểm tra chéo D1, phân bổ đối tác nguồn và đối soát Dx theo Hub. |
| 3 | ACT-03 | Anh Hữu — Đầu mối vận hành | Ops Lead — Mr. Huu | Khối Vận hành NEVANTA | Không | Duyệt JD trực tiếp (A01-3), thẩm định tranh chấp nguồn (A04-4) & duyệt chi <= 5M (A08-1). |
| 4 | ACT-04 | Chuyên viên tuyển dụng | Recruiter | Phòng Tuyển dụng | Không | Xác minh danh tính, sàng lọc, phỏng vấn, offer, Hộ chiếu & Job Fit. |
| 5 | ACT-05 | Nhân sự tại nhà máy | Onsite Coordinator | Đội Onsite | Không | Nhập hộ D1 kèm chứng cứ khách hàng, mở vụ việc hỗ trợ. |
| 6 | ACT-06 | Quản lý đối tác nguồn | VMS Manager | Phòng Quản trị Nguồn | Không | Quản lý đối tác nguồn, phân bổ chỉ tiêu và mở tranh chấp nguồn. |
| 7 | ACT-09 | Biên tập & Đăng tin | GMD & Web Editor | Phòng Truyền thông GMD | Không | Biên tập & trình duyệt tin tuyển dụng Việt–Anh. |
| 8 | ACT-10 | Tài chính — Kế toán | Finance | Phòng Tài chính Kế toán | Không | Kiểm soát khoản phí, hóa đơn/lệnh chi, chi phí và lập chốt kỳ. |
| 9 | ACT-11 | Pháp chế | Legal & Compliance | Phòng Pháp chế | Không | Rà soát pháp lý Web, xử lý yêu cầu dữ liệu I18 & duyệt cổng dữ liệu thật. |
| 10 | ACT-12 | Trưởng dự án | Project Director | Ban Quản lý Dự án NEVANTA | Không | Phê duyệt tối cao, duyệt thay ACT-03 khi vắng mặt, khóa kỳ & duyệt PII/RBAC. |
| 11 | ACT-13 | Kiểm tra độc lập (Chỉ xem) | Independent Auditor (Read-only) | Ban Kiểm tra Tập đoàn | **Có** | Chỉ xem 100% — truy vết ngược từ bản chốt kỳ LOCKED về chứng từ gốc. |
| 12 | ACT-14 | Quản trị IT | IT Admin | Phòng Công nghệ Thông tin | Không | Thực thi phân quyền sau duyệt, đồng bộ Workspace, xử lý lô/sự kiện & phát hành. |
| 13 | ACT-15 | Scheduler (Hệ thống) | Scheduler | Hệ thống Tự động | Không | Tác nhân kích hoạt theo lịch: sinh Dx, quét hết hạn & nhắc việc. |
| 14 | ACT-16 | Hệ thống ngoài (INT) | External System Service | Tích hợp Hệ thống | Không | Tài khoản dịch vụ đại diện Website công khai, Workspace & Batch API. |
| 15 | ACT-17 | SPD — Dữ liệu & Chỉ tiêu | SPD Planning | Bộ phận Dữ liệu & Chỉ tiêu | Không | Cung cấp dữ liệu nền và chỉ tiêu KPI theo kỳ. |

---

## Chi tiết từng Role

### ACT-01 — Kinh doanh (Business Development)
- **Phòng ban:** Phòng Kinh doanh (`DEPT-BD`)
- **Chỉ đọc:** Không
- **Mô tả:** Quản lý khách hàng, JD đầu vào, phụ lục phí và đề nghị tính phí.
- **Quyền liên quan:** `CRM:CREATE` (tạo CRM)
- **Tài khoản test mẫu:** `bd@nevanta.vn` (`usr-bd-01`)

### ACT-02 — Điều phối khu vực (Hub Coordinator)
- **Phòng ban:** Khối Điều phối Hub (`DEPT-OPS`)
- **Chỉ đọc:** Không
- **Mô tả:** Kiểm tra chéo D1, phân bổ đối tác nguồn và đối soát Dx theo Hub.
- **Quyền liên quan:** `D1:APPROVE` (duyệt D1)
- **Tài khoản test mẫu:** `hub-dhp@nevanta.vn`, `hub-qy@nevanta.vn`, `hub-thp@nevanta.vn`

### ACT-03 — Anh Hữu — Đầu mối vận hành (Ops Lead — Mr. Huu)
- **Phòng ban:** Khối Vận hành NEVANTA (`DEPT-OPS`)
- **Chỉ đọc:** Không
- **Mô tả:** Duyệt JD trực tiếp (A01-3), thẩm định tranh chấp nguồn (A04-4) & duyệt chi <= 5M (A08-1).
- **Quyền liên quan:** `JD:CONFIRM` (xác nhận JD)
- **Tài khoản test mẫu:** `ops-huu@nevanta.vn` (`usr-ops-huu`)

### ACT-04 — Chuyên viên tuyển dụng (Recruiter)
- **Phòng ban:** Phòng Tuyển dụng (`DEPT-REC`)
- **Chỉ đọc:** Không
- **Mô tả:** Xác minh danh tính, sàng lọc, phỏng vấn, offer, Hộ chiếu & Job Fit.
- **Tài khoản test mẫu:** `recruiter@nevanta.vn` (`usr-rec-01`)

### ACT-05 — Nhân sự tại nhà máy (Onsite Coordinator)
- **Phòng ban:** Đội Onsite (`DEPT-OPS`)
- **Chỉ đọc:** Không
- **Mô tả:** Nhập hộ D1 kèm chứng cứ khách hàng, mở vụ việc hỗ trợ.
- **Tài khoản test mẫu:** `onsite@nevanta.vn` (`usr-ons-01`)

### ACT-06 — Quản lý đối tác nguồn (VMS Manager)
- **Phòng ban:** Phòng Quản trị Nguồn (`DEPT-VMS`)
- **Chỉ đọc:** Không
- **Mô tả:** Quản lý đối tác nguồn, phân bổ chỉ tiêu và mở tranh chấp nguồn.
- **Tài khoản test mẫu:** `vms@nevanta.vn` (`usr-vms-01`)

### ACT-09 — Biên tập & Đăng tin (GMD & Web Editor)
- **Phòng ban:** Phòng Truyền thông GMD (`DEPT-GMD`)
- **Chỉ đọc:** Không
- **Mô tả:** Biên tập & trình duyệt tin tuyển dụng Việt–Anh.
- **Tài khoản test mẫu:** `gmd@nevanta.vn` (`usr-gmd-01`)

### ACT-10 — Tài chính — Kế toán (Finance)
- **Phòng ban:** Phòng Tài chính Kế toán (`DEPT-FIN`)
- **Chỉ đọc:** Không
- **Mô tả:** Kiểm soát khoản phí, hóa đơn/lệnh chi, chi phí và lập chốt kỳ.
- **Tài khoản test mẫu:** `finance@nevanta.vn` (`usr-fin-01`)

### ACT-11 — Pháp chế (Legal & Compliance)
- **Phòng ban:** Phòng Pháp chế (`DEPT-LEG`)
- **Chỉ đọc:** Không
- **Mô tả:** Rà soát pháp lý Web, xử lý yêu cầu dữ liệu I18 & duyệt cổng dữ liệu thật.
- **Tài khoản test mẫu:** `legal@nevanta.vn` (`usr-leg-01`)

### ACT-12 — Trưởng dự án (Project Director)
- **Phòng ban:** Ban Quản lý Dự án NEVANTA (`DEPT-PMO`)
- **Chỉ đọc:** Không
- **Mô tả:** Phê duyệt tối cao, duyệt thay ACT-03 khi vắng mặt, khóa kỳ & duyệt PII/RBAC.
- **Quyền liên quan:** `SNAP:LOCK` (khóa kỳ), `DATA:EXPORT` (xuất dữ liệu)
- **Tài khoản test mẫu:** `pm@nevanta.vn` (`usr-pm-01`)

### ACT-13 — Kiểm tra độc lập (Independent Auditor — Read-only)
- **Phòng ban:** Ban Kiểm tra Tập đoàn (`DEPT-AUD`)
- **Chỉ đọc:** **Có** ✅
- **Mô tả:** Chỉ xem 100% — truy vết ngược từ bản chốt kỳ LOCKED về chứng từ gốc.
- **Quyền liên quan:** `CRM:VIEW` (xem CRM)
- **Tài khoản test mẫu:** `auditor@nevanta.vn` (`usr-aud-01`)

### ACT-14 — Quản trị IT (IT Admin)
- **Phòng ban:** Phòng Công nghệ Thông tin (`DEPT-IT`)
- **Chỉ đọc:** Không
- **Mô tả:** Thực thi phân quyền sau duyệt, đồng bộ Workspace, xử lý lô/sự kiện & phát hành.
- **Quyền liên quan:** `RBAC:UPDATE` (cập nhật phân quyền)
- **Tài khoản test mẫu:** `it-admin@nevanta.vn` (`usr-it-01`)

### ACT-15 — Scheduler (Hệ thống)
- **Phòng ban:** Hệ thống Tự động
- **Chỉ đọc:** Không
- **Mô tả:** Tác nhân kích hoạt theo lịch: sinh Dx, quét hết hạn & nhắc việc.
- **Loại tài khoản:** `SYSTEM` (tự động, không phải nhân viên thực tế)
- **Tài khoản test mẫu:** `sys-scheduler` (`sys-scheduler@nevanta.internal`)

### ACT-16 — Hệ thống ngoài (External System Service)
- **Phòng ban:** Tích hợp Hệ thống
- **Chỉ đọc:** Không
- **Mô tả:** Tài khoản dịch vụ đại diện Website công khai, Workspace & Batch API.
- **Loại tài khoản:** `SERVICE` (dịch vụ hệ thống)
- **Tài khoản test mẫu:** `svc-external` (`external@nevanta.internal`)

### ACT-17 — SPD — Dữ liệu & Chỉ tiêu (SPD Planning)
- **Phòng ban:** Bộ phận Dữ liệu & Chỉ tiêu (`DEPT-SPD`)
- **Chỉ đọc:** Không
- **Mô tả:** Cung cấp dữ liệu nền và chỉ tiêu KPI theo kỳ.
- **Tài khoản test mẫu:** `spd@nevanta.vn` (`usr-spd-01`)

---

## Mã Role không tồn tại (đã loại bỏ / chưa sử dụng)

| Mã | Trạng thái | Ghi chú |
|----|-----------|---------|
| ACT-07 | ❌ Không tồn tại | Bỏ qua, không được định nghĩa trong hệ thống |
| ACT-08 | ❌ Không tồn tại | Bỏ qua, không được định nghĩa trong hệ thống |

---

## Phân loại Role theo nhóm

### Nhóm Nghiệp vụ (10 role)
ACT-01, ACT-02, ACT-03, ACT-04, ACT-05, ACT-06, ACT-09, ACT-10, ACT-11, ACT-17

### Nhóm Quản lý & Phê duyệt (2 role)
ACT-12 (Trưởng dự án), ACT-13 (Kiểm toán — chỉ xem)

### Nhóm Kỹ thuật & Hệ thống (3 role)
ACT-14 (IT Admin), ACT-15 (Scheduler), ACT-16 (External System)

---

## File nguồn tham khảo

- `supabase/seed.sql` — dòng 50–66: Định nghĩa 15 role trong bảng `roles`
- `supabase/scripts/provision-uat-auth.mjs` — Danh sách 15 tài khoản UAT tương ứng
- `web/tests/integration/setup.ts` — Định nghĩa `UAT_ACCOUNTS` cho test automation
- `docs/erd/07-erd-bao-mat-duyet-tich-hop.md` — ERD mô hình phân quyền RBAC

---

*Tài liệu được xuất từ codebase NEVANTA L3 (phiên bản v1.0, chốt ngày 11/12/2026)*