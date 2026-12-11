# Hồ sơ Đặc tả & Thiết kế Hệ thống NEVANTA L3 (`BẢN CHỐT TRIỂN KHAI v1.0`)

**Giai đoạn 1 · NECIMATECH GROUP**  
**Phiên bản chuẩn hóa:** `1.0 (Baseline — Đã chốt 11/12/2026)`  
**Trạng thái:** **ĐÃ CHỐT `31/31` MỤC QUYẾT ĐỊNH — SẴN SÀNG TRIỂN KHAI TỰ XÂY MỚI L3 (`A02-1`)**. Toàn bộ tài liệu cũ đã được loại bỏ; thư mục `docs/` là nguồn sự thật duy nhất cho phát triển, kiểm thử và nghiệm thu.

> **Mục đích bộ hồ sơ.** Tài liệu gốc duy nhất cho Bộ phận IT NECIMATECH GROUP và các bộ phận nghiệp vụ NEVANTA triển khai thiết kế kỹ thuật, xây dựng CSDL/API, lập trình Webapp L3 (tự xây mới hoàn toàn theo `A02-1`), kiểm thử và nghiệm thu UAT (`U01–U16`).

---

## 1. Thông tin Dự án & Kết quả Hệ thống Cần Tạo ra

| Thông tin | Nội dung |
| --- | --- |
| **Hệ thống mục tiêu** | Webapp L3 phục vụ tuyển dụng theo kết quả (RPO), điều phối onsite, quản trị nguồn tuyển nội bộ (VMS), Hộ chiếu Lao động & Job Fit, theo dõi việc làm D7/D30/D60/D90, đối soát thương mại và Website Việt–Anh |
| **Địa bàn triển khai** | Đông Hải Phòng, Tây Hải Phòng và Quảng Yên |
| **Căn cứ chính** | Kế hoạch dự án NEVANTA Giai đoạn 01 năm 2027 (mục 3, 9–16) · Hồ sơ quyết định có ý kiến ngày 13/11/2026 (`D04–D10`, `I09`, `I15–I24`) · Ma trận dữ kiện & công việc (`Q06`, `Q10–Q13`, `W19`) |
| **Đơn vị tiếp nhận & phối hợp** | Bộ phận IT NECIMATECH GROUP phối hợp Trưởng dự án, Vận hành (Đầu mối: ông Nguyễn Công Hữu), Kinh doanh, Tài chính, Pháp chế, GMD, SPD và POD |

**Kết quả hệ thống cần tạo ra:** Một luồng nghiệp vụ khép kín có thể truy vết từ JD khách hàng, tin tuyển đã duyệt và lượt ứng tuyển đến ngày thực tế đi làm (`D1`), kết quả `K03A`/`K03B` tại các mốc `Dx` và bản chốt theo kỳ (`QUARTERLY_KPI` và `COMMERCIAL`). Mỗi kết quả đều truy ngược được về phiên bản quy tắc (`rule_versions`), quyết định phê duyệt (`approvals`/`approval_steps`), bằng chứng (`evidences`/`workspace_documents`) và người xác nhận.

---

## 2. Quy ước Đọc Tài liệu & Thứ tự Ưu tiên Chuẩn

1. **Thứ tự ưu tiên khi xử lý điểm khác biệt giữa tài liệu nguồn:**
   - Nghiệp vụ, Use Case, RACI & Vòng đời trạng thái: **`Use Case 0.3` > `PTTK 0.1` > `Đặc tả 0.1`**.
   - Tên thực thể, tên cột và quan hệ CSDL: **`code-mermaid-diagram.md` (ERD)** là chuẩn gốc (`100` thực thể, `215` quan hệ gốc + `23` quan hệ bổ sung FK kỹ thuật = `238` quan hệ trong bộ ERD tách lớp; xem giải trình chi tiết tại [CHANGELOG.md](./CHANGELOG.md)).
2. **Trạng thái các quyết định chốt (`31/31` đã chốt ngày 09/12 & 11/12/2026):**
   - Toàn bộ 31 mục `Chặn` trước đây đã được chốt phương án chính thức và ghi nhận đầy đủ tại [quan-tri/danh-muc-muc-cho-chot.md](./quan-tri/danh-muc-muc-cho-chot.md) và [CHANGELOG.md](./CHANGELOG.md). Các quyết định nền tảng: **tự xây mới toàn bộ L3** (`A02-1`), **Anh Hữu (`ACT-03`) duyệt JD trực tiếp** (`A01-3`), **vắng mặt đẩy Trưởng dự án (`ACT-12`) duyệt thay** (`A01-4`), **dùng trực tiếp bảng RACI** (`A08-3`), **Anh Hữu thẩm định tranh chấp nguồn SLA 5–7 ngày & tự duyệt chi kèm phiếu báo cáo** (`A04-4`, `A08-1`), **tách bản chốt `QUARTERLY_KPI` và `CUSTOMER_BILLING`** (`A04-5`), **thêm 4 cột `entitlement_key` vào `charges`** (`A02-5`).
3. **Hướng dẫn đọc nhanh theo vai trò:**
   - **Ban quản lý dự án & Nghiệp vụ (`ACT-01..05, ACT-12, ACT-17`):** Bắt đầu từ [01-tong-quan-va-ranh-gioi.md](./01-tong-quan-va-ranh-gioi.md) → [use-cases/00-tong-quan-actors-raci-lifecycle.md](./use-cases/00-tong-quan-actors-raci-lifecycle.md) → các tệp `srs/` và `use-cases/` theo phân hệ → [quan-tri/danh-muc-muc-cho-chot.md](./quan-tri/danh-muc-muc-cho-chot.md).
   - **Kiến trúc sư & Lập trình viên IT (`ACT-14`):** Bắt đầu từ [sad/01-kien-truc-tong-the.md](./sad/01-kien-truc-tong-the.md) → `srs/01..08` → `sad/02..05` → `erd/00..08` → [srs/08-phi-chuc-nang-dl-sec-int-ops.md](./srs/08-phi-chuc-nang-dl-sec-int-ops.md) (kiểm kê NEVANTIS & trình tự bàn giao).
   - **Pháp chế & Kiểm tra độc lập (`ACT-11, ACT-13`):** Xem [srs/08-phi-chuc-nang-dl-sec-int-ops.md](./srs/08-phi-chuc-nang-dl-sec-int-ops.md), [use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md](./use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md), [use-cases/06-phu-luc-pii-sla.md](./use-cases/06-phu-luc-pii-sla.md) và [quan-tri/danh-muc-muc-cho-chot.md](./quan-tri/danh-muc-muc-cho-chot.md).
   - **QA / UAT (`U01–U16`):** Xem [use-cases/05-kich-ban-e2e-u16.md](./use-cases/05-kich-ban-e2e-u16.md), [traceability/ma-tran-truy-vet.md](./traceability/ma-tran-truy-vet.md) và [traceability/bo-test-case-nghiem-thu.md](./traceability/bo-test-case-nghiem-thu.md).

---

## 3. Tóm tắt Độ phủ Yêu cầu (`51` mã SRS) & Use Case (`38` UC)

| Nhóm | Mã yêu cầu (`51` mã) | Use Case tương ứng (`UC-01..UC-38`) | Tài liệu SRS |
| --- | --- | --- | --- |
| **CRM & Danh mục** | `CRM-01..04` (`4`) | `UC-01`, `UC-02`, `UC-03`, `UC-08`, `UC-27`, `UC-36` | [srs/01-crm-danh-muc.md](./srs/01-crm-danh-muc.md) |
| **Website Việt–Anh** | `WEB-01..04` (`4`) | `UC-04`, `UC-05` | [srs/02-website-tuyen-dung.md](./srs/02-website-tuyen-dung.md) |
| **ATS & Onsite** | `ATS-01..04` (`4`) | `UC-06`, `UC-07`, `UC-08`, `UC-09` | [srs/03-ats-onsite.md](./srs/03-ats-onsite.md) |
| **VMS Nguồn tuyển** | `VMS-01..04` (`4`) | `UC-10`, `UC-11`, `UC-12` | [srs/04-vms-nguon-tuyen.md](./srs/04-vms-nguon-tuyen.md) |
| **Hộ chiếu & Job Fit** | `HC-01..04` (`4`) | `UC-13`, `UC-14`, `UC-15`, `UC-28`, `UC-35` | [srs/05-ho-chieu-job-fit.md](./srs/05-ho-chieu-job-fit.md) |
| **Việc làm & Hỗ trợ** | `VL-01..04` (`4`) | `UC-16`, `UC-17`, `UC-18`, `UC-30` | [srs/06-viec-lam-k03-ho-tro.md](./srs/06-viec-lam-k03-ho-tro.md) |
| **Thương mại & Báo cáo** | `TM-01..05` (`5`) | `UC-19`, `UC-20`, `UC-21`, `UC-22`, `UC-29`, `UC-36` | [srs/07-thuong-mai-bao-cao.md](./srs/07-thuong-mai-bao-cao.md) |
| **Dữ liệu, Bảo mật, Tích hợp, Vận hành & E2E** | `DL-01..04` (`4`), `SEC-01..07` (`7`), `INT-01..05` (`5`), `OPS-01..06` (`6`) | `UC-23`, `UC-24`, `UC-25`, `UC-26`, `UC-31`, `UC-32`, `UC-33`, `UC-34` *(E2E U16)*, `UC-37`, `UC-38` | [srs/08-phi-chuc-nang-dl-sec-int-ops.md](./srs/08-phi-chuc-nang-dl-sec-int-ops.md) |

> *Ghi chú đồng bộ (`GAP-09`):* `PTTK 0.1` trước đây liệt kê thiếu `UC-25`, `UC-26`, `UC-34` trong bảng tóm tắt Mục 2.1/2.2. Bộ tài liệu `docs_v1.0` đã khôi phục đầy đủ cả `38/38` Use Case tại bảng trên và trong [srs/08-phi-chuc-nang-dl-sec-int-ops.md](./srs/08-phi-chuc-nang-dl-sec-int-ops.md).

---

## 4. Chỉ mục Toàn bộ 37 Tệp Trong `docs_v1.0`

### 4.1. Tài liệu Gốc & Tổng quan (`3` tệp)
1. [README.md](./README.md) — Chỉ mục điều hướng trung tâm, tổng quan & quy ước đọc tài liệu *(tệp hiện tại)*.
2. [CHANGELOG.md](./CHANGELOG.md) — Nhật ký thay đổi so với 5 tệp gốc (mốc `100` thực thể / `215 → 238` quan hệ ERD, bổ sung mã `FN-*` và hiệu chỉnh kỹ thuật).
3. [01-tong-quan-va-ranh-gioi.md](./01-tong-quan-va-ranh-gioi.md) — Mục đích, căn cứ quyết định (`D04–D10`, `I09`, `I15–I24`, `Q06`, `Q10–Q13`, `W19`), biên triển khai Giai đoạn 1, nguồn & thuật ngữ.

### 4.2. Đặc tả Yêu cầu Hệ thống — SRS (`8` tệp)
4. [srs/01-crm-danh-muc.md](./srs/01-crm-danh-muc.md) — `CRM-01..04`, danh mục nền (`UC-27`) & chỉ tiêu SPD (`UC-36`).
5. [srs/02-website-tuyen-dung.md](./srs/02-website-tuyen-dung.md) — `WEB-01..04`, phạm vi `I20–I23` & luồng ứng tuyển công khai.
6. [srs/03-ats-onsite.md](./srs/03-ats-onsite.md) — `ATS-01..04`, định danh, phỏng vấn, offer & xác nhận `D1`.
7. [srs/04-vms-nguon-tuyen.md](./srs/04-vms-nguon-tuyen.md) — `VMS-01..04`, đối tác, phân đơn, trùng nguồn & tranh chấp N bên.
8. [srs/05-ho-chieu-job-fit.md](./srs/05-ho-chieu-job-fit.md) — `HC-01..04`, Hộ chiếu Lao động, Rubric 4 yếu tố `100` điểm, Job Fit whitelist & Chất lượng.
9. [srs/06-viec-lam-k03-ho-tro.md](./srs/06-viec-lam-k03-ho-tro.md) — `VL-01..04`, công thức `Dx = D1 + (x − 1)`, tính `K03A`/`K03B`, ví dụ `A/B/C` & vụ việc hỗ trợ.
10. [srs/07-thuong-mai-bao-cao.md](./srs/07-thuong-mai-bao-cao.md) — `TM-01..05`, phụ lục phí, chống trùng `entitlement_key`, chi phí & khóa kỳ độc lập.
11. [srs/08-phi-chuc-nang-dl-sec-int-ops.md](./srs/08-phi-chuc-nang-dl-sec-int-ops.md) — `DL-01..04`, `SEC-01..07`, `INT-01..05`, `OPS-01..06`, kiểm kê tái sử dụng NEVANTIS & trình tự bàn giao IT.

### 4.3. Kiến trúc Hệ thống & Thiết kế 4 Lớp Luồng — SAD (`5` tệp)
12. [sad/01-kien-truc-tong-the.md](./sad/01-kien-truc-tong-the.md) — 6 nguyên tắc kiến trúc SAD, sơ đồ kiến trúc Mermaid, sở hữu dữ liệu `100/100` bảng, dịch vụ dùng chung & giao diện `INT-01..05`.
13. [sad/02-luong-crm-web.md](./sad/02-luong-crm-web.md) — Luồng nghiệp vụ xuyên hệ thống (Mục 03) + 4 lớp luồng Phân hệ 1 (CRM) & Phân hệ 2 (Website).
14. [sad/03-luong-ats-vms.md](./sad/03-luong-ats-vms.md) — 4 lớp luồng Phân hệ 3 (ATS & Onsite) & Phân hệ 4 (VMS Nguồn tuyển).
15. [sad/04-luong-ho-chieu-viec-lam.md](./sad/04-luong-ho-chieu-viec-lam.md) — 4 lớp luồng Phân hệ 5 (Hộ chiếu/Job Fit) & Phân hệ 6 (Việc làm/Dx/Hỗ trợ).
16. [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](./sad/05-luong-thuong-mai-bao-mat-tich-hop.md) — 4 lớp luồng Phân hệ 7 (Thương mại/Khóa kỳ) & Phân hệ 8 (Bảo mật/I18/Tích hợp/Vận hành gồm `UC-31..33, 37, 38`).

### 4.4. Bộ Đặc tả Use Case Chuẩn hóa (`7` tệp)
17. [use-cases/00-tong-quan-actors-raci-lifecycle.md](./use-cases/00-tong-quan-actors-raci-lifecycle.md) — Tác nhân `ACT-01..17`, quy tắc `on_behalf_of`, RACI, vòng đời trạng thái, sơ đồ Use Case tổng quan & ma trận phủ ngược.
18. [use-cases/01-nhom-crm-web.md](./use-cases/01-nhom-crm-web.md) — `UC-01`, `UC-02`, `UC-03`, `UC-27`, `UC-36`, `UC-04`, `UC-05`.
19. [use-cases/02-nhom-ats-vms.md](./use-cases/02-nhom-ats-vms.md) — `UC-06`, `UC-07`, `UC-08`, `UC-09`, `UC-10`, `UC-11`, `UC-12`.
20. [use-cases/03-nhom-ho-chieu-viec-lam.md](./use-cases/03-nhom-ho-chieu-viec-lam.md) — `UC-13`, `UC-14`, `UC-35`, `UC-15`, `UC-28`, `UC-16`, `UC-17`, `UC-18`, `UC-30`.
21. [use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md](./use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md) — `UC-19..22`, `UC-29`, `UC-38`, `UC-23`, `UC-37`, `UC-24`, `UC-25`, `UC-26`, `UC-31..33`.
22. [use-cases/05-kich-ban-e2e-u16.md](./use-cases/05-kich-ban-e2e-u16.md) — `UC-34` (`U16a` & `U16b` — dữ liệu giả lập chuẩn & kết quả kiểm chứng) + 4 lớp luồng E2E.
23. [use-cases/06-phu-luc-pii-sla.md](./use-cases/06-phu-luc-pii-sla.md) — Ánh xạ `UC-01..38` ↔ bảng/cột ERD, kiểm kê nơi lưu PII (`I18`) & bảng tham số SLA chờ chốt.

### 4.5. Mô hình Dữ liệu ERD & Ràng buộc DDL (`9` tệp)
24. [erd/00-erd-tong-quan.md](./erd/00-erd-tong-quan.md) — Sơ đồ ERD tổng quan 7 phân hệ, bảng chỉ mục `100` thực thể & quy ước liên kết chéo.
25. [erd/01-erd-crm-web.md](./erd/01-erd-crm-web.md) — Nhóm A: `13` thực thể, `21` quan hệ gốc + chú thích thực thể biên ngoài.
26. [erd/02-erd-vms.md](./erd/02-erd-vms.md) — Nhóm B: `9` thực thể, `24` quan hệ gốc + `7` cạnh FK bổ sung (`ERD-02`).
27. [erd/03-erd-ats.md](./erd/03-erd-ats.md) — Nhóm C: `16` thực thể, `31` quan hệ gốc + `5` cạnh FK bổ sung (`ERD-02`).
28. [erd/04-erd-ho-chieu-job-fit.md](./erd/04-erd-ho-chieu-job-fit.md) — Nhóm D: `14` thực thể, `28` quan hệ gốc + `1` cạnh FK bổ sung (`ERD-02`).
29. [erd/05-erd-viec-lam-ho-tro.md](./erd/05-erd-viec-lam-ho-tro.md) — Nhóm E: `11` thực thể, `30` quan hệ gốc + `5` cạnh FK bổ sung (`ERD-02`).
30. [erd/06-erd-thuong-mai-khoa-ky.md](./erd/06-erd-thuong-mai-khoa-ky.md) — Nhóm F: `13` thực thể, `54` quan hệ gốc + `4` cạnh FK bổ sung (`ERD-02`).
31. [erd/07-erd-bao-mat-duyet-tich-hop.md](./erd/07-erd-bao-mat-duyet-tich-hop.md) — Nhóm G: `24` thực thể, `27` quan hệ gốc + `1` cạnh `event_outbox` (`ERD-01`).
32. [erd/08-rang-buoc-csdl-ddl.md](./erd/08-rang-buoc-csdl-ddl.md) — Mô hình dữ liệu nghiệp vụ (Mục 11–12 ĐT 0.1) & ràng buộc PostgreSQL DDL (`1..6`).

### 4.6. Ma trận Truy vết & Kiểm thử Nghiệm thu (`2` tệp)
33. [traceability/ma-tran-truy-vet.md](./traceability/ma-tran-truy-vet.md) — Chuỗi xuyên suốt 6 mắt xích: Yêu cầu (`51`) → Use Case (`38`) → Thực thể (`100`) → Luồng (`FN-*`) → Tiêu chí (`U01–U16`) → Test case.
34. [traceability/bo-test-case-nghiem-thu.md](./traceability/bo-test-case-nghiem-thu.md) — Đặc tả chi tiết `TC-U01`..`TC-U16` (dương/âm, bảo mật, idempotency, maker-checker, rollback).

### 4.7. Quản trị Đầu vào Mở, Ánh xạ & Nghiệm thu (`3` tệp)
35. [quan-tri/danh-muc-muc-cho-chot.md](./quan-tri/danh-muc-muc-cho-chot.md) — Toàn bộ 34 mục chờ chốt (`A01-1..A08-3`, `TECH-01..02`) đủ 5 trường chuẩn.
36. [quan-tri/bang-anh-xa-nguon-dich.md](./quan-tri/bang-anh-xa-nguon-dich.md) — Bảng ánh xạ 100% từng mục của 5 tệp nguồn → vị trí mới trong `docs_v1.0`.
37. [quan-tri/BAO_CAO_NGHIEM_THU_KIEM_TRA_CHEO.md](./quan-tri/BAO_CAO_NGHIEM_THU_KIEM_TRA_CHEO.md) — Báo cáo kiểm tra chéo Giai đoạn 3 (SHA-256, mã, liên kết, Mermaid, mục chờ chốt).
