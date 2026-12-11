# Bảng Ánh xạ 100% Nguồn → Đích (`bang-anh-xa-nguon-dich.md`)

**Mục đích:** Chứng minh **100% đề mục, tiểu mục, bảng biểu, sơ đồ và phụ lục** của toàn bộ `5` tệp nguồn gốc tại `e:\NEVANTA\` đều được chuyển giao đầy đủ vào bộ tài liệu chuẩn hóa `e:\NEVANTA\docs_v1.0\` (**0 mục bị bỏ sót**).  
**Tài liệu liên quan:** [Chỉ mục trung tâm](../README.md) · [Nhật ký thay đổi](../CHANGELOG.md) · [Danh mục mục chờ chốt](./danh-muc-muc-cho-chot.md) · [Ma trận truy vết](../traceability/ma-tran-truy-vet.md)

---

## 1. Kiểm kê Tổng quát 5 Tệp Nguồn & 37 Tệp Đích

- **5 tệp nguồn chỉ đọc (`e:\NEVANTA\`):**
  1. `NEVANTA_DAC_TA_HE_THONG_L3.md` (`480` dòng · `20` mục chính + `3` mục `(tiếp)` + `19` tiểu mục · SHA-256: `B471AB12C2C32429CC334274912CAD895E4E7FC0671A7CE34259DC159078CD1D`)
  2. `NEVANTA_DAC_TA_HE_THONG_L3_BAN_GIAO_IT_NECIMATECH_GROUP.docx` (`150` đoạn văn + `28` bảng · SHA-256: `DFEF98E530E50445B205650D3AA85A43A2E8B1FA349BDE98831500FCA1AD6D3B`)
  3. `code-mermaid-diagram.md` (`1.614` dòng · `7` nhóm thực thể `A–G` gồm `100` thực thể / `215` quan hệ gốc + `1` khối DDL `H` · SHA-256: `62960A97642926F3146C4C1556A8231DC5E79095190ED9E219728DB663D1DB3A`)
  4. `NEVANTA_USE_CASES_L3.md` (`925` dòng · Mục `1–7`, `UC-01..UC-38`, `1` sơ đồ Mermaid tổng quan · SHA-256: `D75A159046EF6C33CE887202DDB79A13432B45974E14E503CBD404971CE239D6`)
  5. `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (`508` dòng · `Phần 1–4`, `8` phân hệ 4 lớp luồng `3.1–3.8`, `11` mã `FN-*` gốc, `12` sơ đồ Mermaid · SHA-256: `EB10A1972384BCDF7161AEE3D008498AC7328402B4194EC2FD5B58DD259FCAE9`)
- **37 tệp đích tại `e:\NEVANTA\docs_v1.0\`:** `3` tệp gốc (`README.md`, `CHANGELOG.md`, `01-tong-quan-va-ranh-gioi.md`) + `8` tệp `srs/` + `5` tệp `sad/` + `7` tệp `use-cases/` + `9` tệp `erd/` + `2` tệp `traceability/` + `3` tệp `quan-tri/`.

---

## 2. Ánh xạ từ `NEVANTA_DAC_TA_HE_THONG_L3.md` (Đặc tả 0.1) & Bản `.docx` Bàn giao IT

### 2.1. Kết quả đối chiếu toàn văn `.docx` vs `.md` 0.1
Qua giải nén và đối chiếu toàn bộ `word/document.xml`, `word/footer1.xml` và `docProps/core.xml` của `NEVANTA_DAC_TA_HE_THONG_L3_BAN_GIAO_IT_NECIMATECH_GROUP.docx` (`150` đoạn văn, `28` bảng) với `NEVANTA_DAC_TA_HE_THONG_L3.md`:
- **Nội dung nghiệp vụ, quy tắc, bảng biểu và toàn bộ mã (`51` mã yêu cầu, `U01–U16`, `A01–A08`):** **Khớp 100%** (`0` khác biệt nội dung).
- **Khác biệt thuần túy về trình bày bản in Word:** (1) Trang bìa 3 dòng (`HỒ SƠ BÀN GIAO IT` / `Đặc tả hệ thống NEVANTA L3` / `Giai đoạn 1 • NECIMATECH GROUP`), khối `ĐIỀU HƯỚNG HỒ SƠ` và bảng `Phần | Trang` (`03..25`) gộp 3 mục `(tiếp)` vào cùng số phần; (2) `23` nhãn tiêu đề phụ in hoa (*eyebrow banners*) phía trên từng mục; (3) Ký tự đầu dòng `•`, footer `NEVANTA L3 / Đặc tả hệ thống / v0.1` và metadata `python-docx`. Không có nội dung nào ở `.docx` bị thiếu trong `.md` 0.1.

### 2.2. Bảng ánh xạ từng mục & tiểu mục của Đặc tả 0.1 (`.md` + `.docx`)

| Tệp nguồn | Mục / Đề mục nguồn | Vị trí đích trong `docs_v1.0/` | Trạng thái & Ghi chú hợp nhất |
| --- | --- | --- | --- |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | Đầu đề, Bảng thông tin, *Kết quả hệ thống cần tạo ra*, *Cách dùng hồ sơ*, *Mục lục* (và trang bìa / `ĐIỀU HƯỚNG HỒ SƠ` trong `.docx`) | [README.md](../README.md) · [01-tong-quan-va-ranh-gioi.md](../01-tong-quan-va-ranh-gioi.md) | Hợp nhất đầy đủ 100%; điều hướng toàn bộ 37 tệp chuẩn chuyển sang `README.md`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `01 Căn cứ quyết định và ranh giới` + *Biên triển khai Giai đoạn 1* | [01-tong-quan-va-ranh-gioi.md](../01-tong-quan-va-ranh-gioi.md) | Giữ nguyên `D04–D10`, `I09`, `I15–I24`, `Q06`, `Q10–Q13`, `W19` và phạm vi loại trừ; gắn cờ `A01-4`, `A08-3`, `A07-2`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `02 Kiến trúc và bản đồ phân hệ` + *Dịch vụ dùng chung cần thiết kế* | [sad/01-kien-truc-tong-the.md](../sad/01-kien-truc-tong-the.md) | Hợp nhất cùng Phần 1 PTTK (6 nguyên tắc SAD, 7 phân hệ, 10 dịch vụ dùng chung, sở hữu 100/100 bảng). |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `03 Luồng nghiệp vụ xuyên hệ thống` + *Ngoại lệ phải xử lý xuyên phân hệ* | [sad/02-luong-crm-web.md](../sad/02-luong-crm-web.md) *(Mục 1)* · [use-cases/05-kich-ban-e2e-u16.md](../use-cases/05-kich-ban-e2e-u16.md) | Giữ đủ 6 bước xuyên hệ thống và 3 ngoại lệ xuyên phân hệ; đối chiếu E2E qua `UC-34`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `04 Khách hàng và đơn tuyển CRM` (`CRM-01..04`, *Trạng thái và trình tự thao tác đề xuất*, *Màn hình và bằng chứng bàn giao*) | [srs/01-crm-danh-muc.md](../srs/01-crm-danh-muc.md) | Gắn cờ `[ĐÃ CHỐT (09/12/2026) — A01-3]` (`GAP-01` thẩm quyền duyệt JD), đồng bộ `PENDING_CONFIRMATION` (`ERD-07`) và `UC-27`, `UC-36`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `05 Tuyển dụng và onsite ATS` (`ATS-01..04`, *Quy tắc trạng thái đề xuất*, *Màn hình và bằng chứng bàn giao*) | [srs/03-ats-onsite.md](../srs/03-ats-onsite.md) | Hợp nhất quy tắc `Maker-checker` D1, tách/gộp người, tái tuyển và chuẩn hóa cột `applications.application_status` (`ERD-05`). |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `06 Quản trị nguồn tuyển VMS` (`VMS-01..04`, *Trạng thái và màn hình đề xuất*, *Điểm cần xác nhận để bật nghiệp vụ*) | [srs/04-vms-nguon-tuyen.md](../srs/04-vms-nguon-tuyen.md) | Giữ ranh giới VMS nội bộ GĐ1 (`A04-3`), gắn cờ `A04-2` (`I12`) và `A04-4` (`GAP-07`). |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `07 Hộ chiếu Lao động và Job Fit` (`HC-01..04`, *Mô hình chấm và cập nhật*, *Màn hình và bằng chứng bàn giao*) | [srs/05-ho-chieu-job-fit.md](../srs/05-ho-chieu-job-fit.md) | Ghi rõ bộ `25/25/25/25` chỉ dùng mô phỏng UAT (`U04`), nhấn mạnh View Whitelist `HC-04` và gắn cờ `A06-1`, `A06-2`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `08 Việc làm và hỗ trợ người lao động` (`VL-01..04`, *Lịch sử và cách xử lý vụ việc*, *Màn hình và nghiệm thu*) + `08 (tiếp) · Tính K03A và K03B` *(Ví dụ A/B/C)* | [srs/06-viec-lam-k03-ho-tro.md](../srs/06-viec-lam-k03-ho-tro.md) | Giữ nguyên công thức `Dx = D1 + (x−1)`, ví dụ `A/B/C` (`K03A=1/3`, `K03B=2/3` + 1 chờ) và gắn cờ `A05-1..A05-5`, `A06-3`, `A08-1`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `09 Thương mại và báo cáo quản trị` (`TM-01..05`, *Quy trình đối soát và màn hình*) | [srs/07-thuong-mai-bao-cao.md](../srs/07-thuong-mai-bao-cao.md) | Làm rõ `entitlement_key`, cấm `K03B` tạo phí khách cũ, `PAYMENT_ORDERED` (`ERD-06`), `superseded_by_charge_id` (`ERD-09`), khóa kỳ độc lập (`A04-5`). |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `10 Website Việt–Anh và luồng ứng tuyển` (`WEB-01..04`, *Phạm vi cần GMD và IT xác nhận*, *Nghiệm thu ứng tuyển và công bố*) | [srs/02-website-tuyen-dung.md](../srs/02-website-tuyen-dung.md) | Gắn cờ `A07-1` và `A07-2` (`GAP-05` phạm vi `I22`/`I23`), ghi nhận `ERD-10` & `GAP-13`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `11 Mô hình dữ liệu nghiệp vụ` (`DL-01`) + `12 Vòng đời và nguồn có thẩm quyền` (`DL-02..04`, *Quy tắc ghi và sửa*) | [erd/08-rang-buoc-csdl-ddl.md](../erd/08-rang-buoc-csdl-ddl.md) *(Phần 1)* · [srs/08-phi-chuc-nang-dl-sec-int-ops.md](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) *(Mục 1)* | Bảng đối tượng dữ liệu nghiệp vụ và nguồn thẩm quyền đặt tại `erd/08`; đặc tả yêu cầu `DL-01..04` đặt tại `srs/08`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `13 Phân quyền và bảo vệ dữ liệu` (`SEC-01..02`, bảng vai trò) + `13 (tiếp) · Kiểm soát bảo mật và hồ sơ cá nhân` (`SEC-03..07`, *Điều kiện dùng dữ liệu thật*) | [srs/08-phi-chuc-nang-dl-sec-int-ops.md](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) *(Mục 2)* | Giữ nguyên ma trận 5 chiều, 7 hành động, vai trò đề xuất, điều kiện dùng dữ liệu thật và gắn cờ `A02-3`, `A03-1..03`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `14 Tích hợp và nhập dữ liệu` (`INT-01..05`, *Hợp đồng tích hợp IT cần hoàn thiện*) | [srs/08-phi-chuc-nang-dl-sec-int-ops.md](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) *(Mục 3)* · [sad/01-kien-truc-tong-the.md](../sad/01-kien-truc-tong-the.md) *(Mục 6)* | Yêu cầu `INT-01..05` tại `srs/08`; hợp đồng dữ liệu và idempotency chi tiết tại `sad/01`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `15 Đánh giá tái sử dụng NEVANTIS` (*5 năng lực* + *Kết quả IT cần trả cho từng hạng mục*) | [srs/08-phi-chuc-nang-dl-sec-int-ops.md](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) *(Mục 4)* · [sad/01-kien-truc-tong-the.md](../sad/01-kien-truc-tong-the.md) *(Mục 5)* | Giữ đủ 5 năng lực kiểm kê, bộ đầu ra IT cần trả và gắn cờ `A02-1`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `16 Yêu cầu vận hành hệ thống` (`OPS-01..06`, *Cách khóa ngưỡng*) | [srs/08-phi-chuc-nang-dl-sec-int-ops.md](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) *(Mục 5)* | Giữ nguyên quy tắc đo đường cơ sở 3 địa bàn trước khi khóa ngưỡng và gắn cờ `A02-4`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `17 Ma trận kiểm thử và nghiệm thu` (`U01..U10`) + `17 (tiếp) · Kiểm thử liên thông và vận hành` (`U11..U15`) + *Ca nghiệm thu xuyên hệ thống* (`U16`) + *Điều kiện đề xuất trình duyệt pilot* | [traceability/ma-tran-truy-vet.md](../traceability/ma-tran-truy-vet.md) · [traceability/bo-test-case-nghiem-thu.md](../traceability/bo-test-case-nghiem-thu.md) | Mở rộng `U01..U16` thành bộ test case chi tiết `TC-U01-01..TC-U16-06` kèm điều kiện dừng/duyệt pilot. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `18 Trình tự bàn giao và hồ sơ IT` (4 bước, mốc ngày 90/180, *Bộ đầu ra IT phản hồi*) | [srs/08-phi-chuc-nang-dl-sec-int-ops.md](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) *(Mục 6)* | Giữ đủ 4 bước bàn giao, mốc ngày 90/180, danh mục đầu ra IT và gắn cờ `A08-2`. |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `19 Đầu vào cần chốt` (`A01..A08`) | [quan-tri/danh-muc-muc-cho-chot.md](./danh-muc-muc-cho-chot.md) | Tách chi tiết thành `34` mục (`A01-1..A08-3`, `TECH-01..02`) đủ 5 trường chuẩn (Mã, Đề xuất, Lý do, Mức, Người xác nhận). |
| `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `20 Nguồn và thuật ngữ` (`S1..S5`, *Thuật ngữ dùng trong tài liệu*) | [01-tong-quan-va-ranh-gioi.md](../01-tong-quan-va-ranh-gioi.md) *(Mục 3)* | Bảo toàn nguyên văn bảng nguồn `S1..S5` và toàn bộ thuật ngữ `L3, RPO, CRM, ATS, VMS, D1, Dx, JD, UAT, DLP`. |

---

## 3. Ánh xạ từ `code-mermaid-diagram.md` (ERD Chuẩn `100` Thực thể / `215` Quan hệ)

| Tệp nguồn | Mục / Đề mục nguồn | Vị trí đích trong `docs_v1.0/` | Trạng thái & Ghi chú hợp nhất |
| --- | --- | --- | --- |
| `code-mermaid-diagram.md` | Tổng thể kiến trúc `erDiagram` (`100` thực thể, `215` quan hệ gốc) & sơ đồ liên kết liên phân hệ | [erd/00-erd-tong-quan.md](../erd/00-erd-tong-quan.md) · [CHANGELOG.md](../CHANGELOG.md) | Tạo sơ đồ khối 7 phân hệ, bảng chỉ mục `100/100` thực thể và giải trình delta `215 → 238 (+23)`. |
| `code-mermaid-diagram.md` | `%% A - CRM & WEBSITE` (`13` thực thể, `21` quan hệ) | [erd/01-erd-crm-web.md](../erd/01-erd-crm-web.md) | Bọc khối ```` ```mermaid ```` (`ERD-11`); giữ nguyên `21` quan hệ gốc + `3` cột audit `users` (`ERD-03`) + `ERD-07` (`PENDING_CONFIRMATION`) + `ERD-13`. |
| `code-mermaid-diagram.md` | `%% B - VMS / PARTNER MANAGEMENT` (`9` thực thể, `24` quan hệ) | [erd/02-erd-vms.md](../erd/02-erd-vms.md) | Bọc khối ```` ```mermaid ````; giữ `24` quan hệ gốc + vẽ bổ sung **`7` cạnh FK** (`ERD-02`) → `31` quan hệ + `2` cột audit `users` (`ERD-03`). |
| `code-mermaid-diagram.md` | `%% C - ATS / PEOPLE / RECRUITMENT` (`16` thực thể, `31` quan hệ) | [erd/03-erd-ats.md](../erd/03-erd-ats.md) | Bọc khối ```` ```mermaid ````; giữ `31` quan hệ gốc + vẽ bổ sung **`5` cạnh FK** (`ERD-02`) → `36` quan hệ + `7` cột audit `users` (`ERD-03`). |
| `code-mermaid-diagram.md` | `%% D - WORKER PASSPORT / JOB VALUE / JOB FIT / QUALITY` (`14` thực thể, `28` quan hệ) | [erd/04-erd-ho-chieu-job-fit.md](../erd/04-erd-ho-chieu-job-fit.md) | Bọc khối ```` ```mermaid ````; giữ `28` quan hệ gốc + vẽ bổ sung **`1` cạnh FK** (`job_fit_results` → `jd_versions`, `ERD-02`) → `29` quan hệ + `2` cột audit `users`. |
| `code-mermaid-diagram.md` | `%% E - EMPLOYMENT / PLACEMENT / CHECKPOINT / SUPPORT` (`11` thực thể, `30` quan hệ) | [erd/05-erd-viec-lam-ho-tro.md](../erd/05-erd-viec-lam-ho-tro.md) | Bọc khối ```` ```mermaid ````; giữ `30` quan hệ gốc + vẽ bổ sung **`5` cạnh FK** (`ERD-02`) → `35` quan hệ + `6` cột audit `users` + đối soát `ERD-12`. |
| `code-mermaid-diagram.md` | `%% F - COMMERCIAL / COST / PERIOD SNAPSHOTS` (`13` thực thể, `54` quan hệ) | [erd/06-erd-thuong-mai-khoa-ky.md](../erd/06-erd-thuong-mai-khoa-ky.md) | Bọc khối ```` ```mermaid ````; giữ `54` quan hệ gốc + vẽ bổ sung **`4` cạnh FK** (`ERD-02`) → `58` quan hệ + `1` cột audit `users` + `ERD-04/06/08/09/13`. |
| `code-mermaid-diagram.md` | `%% G - SHARED INFRASTRUCTURE / SECURITY / INTEGRATION` (`24` thực thể, `27` quan hệ) | [erd/07-erd-bao-mat-duyet-tich-hop.md](../erd/07-erd-bao-mat-duyet-tich-hop.md) | Bọc khối ```` ```mermaid ````; giữ `27` quan hệ gốc + bổ sung **`1` cạnh** `period_snapshots ||--o{ event_outbox` (`ERD-01`) → `28` quan hệ + `persons o\|--o{ consents` (`ERD-10`). |
| `code-mermaid-diagram.md` | `%% H - SQL / DDL CONSTRAINTS & VIEWS (IMPLEMENTATION NOTES)` | [erd/08-rang-buoc-csdl-ddl.md](../erd/08-rang-buoc-csdl-ddl.md) *(Phần 2 & 3)* | Sửa lỗi đánh số trùng `%% 4.` thành `1..6` (`ERD-11`), hợp nhất với Phần 4 PTTK và bổ sung đề xuất DDL `ERD-03/04/08/12/13`. |

---

## 4. Ánh xạ từ `NEVANTA_USE_CASES_L3.md` (Bản 0.3)

| Tệp nguồn | Mục / Đề mục nguồn | Vị trí đích trong `docs_v1.0/` | Trạng thái & Ghi chú hợp nhất |
| --- | --- | --- | --- |
| `NEVANTA_USE_CASES_L3.md` | `1. Danh mục Tác nhân (Actors)` (`ACT-01..ACT-17` + quy tắc `on_behalf_of`) | [use-cases/00-tong-quan-actors-raci-lifecycle.md](../use-cases/00-tong-quan-actors-raci-lifecycle.md) *(Mục 1)* | Giữ đủ `17` tác nhân và 4 trường bắt buộc `on_behalf_of`; gắn cờ `A07-2` (`I22`) và `A01-4` (dự phòng `ACT-03`). |
| `NEVANTA_USE_CASES_L3.md` | `2. Ma trận Phê duyệt (RACI), Ủy quyền & Maker-Checker` | [use-cases/00-tong-quan-actors-raci-lifecycle.md](../use-cases/00-tong-quan-actors-raci-lifecycle.md) *(Mục 2)* | Giữ nguyên RACI và gắn cờ `A01-3`, `A04-4`, `A05-3`, `A05-4`, `A08-1`, `A08-3`. |
| `NEVANTA_USE_CASES_L3.md` | `3. Bảng Vòng đời Trạng thái & Quy tắc biên` (`3.1` Từ vựng trạng thái, `3.2` `applications`, `3.3` Các đối tượng khác, `3.4` Quy tắc biên K03A/B, Nhóm D1 & Khóa kỳ) | [use-cases/00-tong-quan-actors-raci-lifecycle.md](../use-cases/00-tong-quan-actors-raci-lifecycle.md) *(Mục 3)* | Chuẩn hóa `applications.application_status` (`ERD-05`), `PAYMENT_ORDERED` (`ERD-06`), `PENDING_CONFIRMATION` (`ERD-07`), gắn cờ `A05-1`, `A05-5`, `A04-5`. |
| `NEVANTA_USE_CASES_L3.md` | `4. Sơ đồ Use Case tổng quan (Mermaid)` | [use-cases/00-tong-quan-actors-raci-lifecycle.md](../use-cases/00-tong-quan-actors-raci-lifecycle.md) *(Mục 4)* | Đã đồng bộ `7` UC lệch tác nhân (`GAP-11`: `UC-02, 06, 22, 26, 31, 34, 35`) khớp 100% với Mục 6 & RACI. |
| `NEVANTA_USE_CASES_L3.md` | `5. Ma trận Phủ ngược (Yêu cầu đặc tả & UAT → Use Case)` | [use-cases/00-tong-quan-actors-raci-lifecycle.md](../use-cases/00-tong-quan-actors-raci-lifecycle.md) *(Mục 5)* · [traceability/ma-tran-truy-vet.md](../traceability/ma-tran-truy-vet.md) | Đã bổ sung `UC-34` và đồng bộ `DL-03`/`U12` (`GAP-12`). |
| `NEVANTA_USE_CASES_L3.md` | `6. Đặc tả Use Case` · `Nhóm 1 · CRM & Danh mục nền` (`UC-01`, `UC-02`, `UC-03`, `UC-27`, `UC-36`) | [use-cases/01-nhom-crm-web.md](../use-cases/01-nhom-crm-web.md) *(Nhóm 1)* | Chuyển đầy đủ `5` Use Case kèm liên kết `srs/` và `sad/`, gắn cờ `A01-3`, `A05-6`. |
| `NEVANTA_USE_CASES_L3.md` | `6. Đặc tả Use Case` · `Nhóm 2 · Website Việt–Anh & ứng tuyển` (`UC-04`, `UC-05`) | [use-cases/01-nhom-crm-web.md](../use-cases/01-nhom-crm-web.md) *(Nhóm 2)* | Chuyển đầy đủ `UC-04`, `UC-05`; ghi nhận `ERD-10` (`consents.person_id` nullable) và `GAP-13`. |
| `NEVANTA_USE_CASES_L3.md` | `6. Đặc tả Use Case` · `Nhóm 3 · ATS & Onsite` (`UC-06`, `UC-07`, `UC-08`, `UC-09`) | [use-cases/02-nhom-ats-vms.md](../use-cases/02-nhom-ats-vms.md) *(Nhóm 3)* | Chuyển đầy đủ `UC-06..09`, chuẩn hóa `applications.application_status` (`ERD-05`), gắn cờ `A01-5`. |
| `NEVANTA_USE_CASES_L3.md` | `6. Đặc tả Use Case` · `Nhóm 4 · VMS (Quản trị nguồn tuyển)` (`UC-10`, `UC-11`, `UC-12`) | [use-cases/02-nhom-ats-vms.md](../use-cases/02-nhom-ats-vms.md) *(Nhóm 4)* | Chuyển đầy đủ `UC-10..12`, giữ `GAP-06` (`A04-3`) và ghi rõ mâu thuẫn thẩm định `UC-11` (`GAP-07` / `A04-4`). |
| `NEVANTA_USE_CASES_L3.md` | `6. Đặc tả Use Case` · `Nhóm 5 · Hộ chiếu Lao động, Giá trị công việc, Job Fit & Chất lượng` (`UC-13`, `UC-14`, `UC-35`, `UC-15`, `UC-28`) | [use-cases/03-nhom-ho-chieu-viec-lam.md](../use-cases/03-nhom-ho-chieu-viec-lam.md) *(Nhóm 5)* | Chuyển đầy đủ `5` Use Case, nhấn mạnh View Whitelist `HC-04` và gắn cờ `A06-1`, `A06-2`. |
| `NEVANTA_USE_CASES_L3.md` | `6. Đặc tả Use Case` · `Nhóm 6 · Việc làm, Mốc Dx (K03A/K03B) & Hỗ trợ` (`UC-16`, `UC-17`, `UC-18`, `UC-30`) | [use-cases/03-nhom-ho-chieu-viec-lam.md](../use-cases/03-nhom-ho-chieu-viec-lam.md) *(Nhóm 6)* | Chuyển đầy đủ `4` Use Case, giữ ghi chú `A05-1..5`, `A06-3`, `A08-1` và ánh xạ `ERD-12`. |
| `NEVANTA_USE_CASES_L3.md` | `6. Đặc tả Use Case` · `Nhóm 7 · Thương mại, Chi phí, Khóa kỳ & Kiểm tra độc lập` (`UC-19`, `UC-20`, `UC-21`, `UC-22`, `UC-29`) | [use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md](../use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md) *(Nhóm 7)* | Sửa chiều diễn giải `D30.superseded_by_charge_id = D60.charge_id` (`ERD-09`), giữ cờ `A02-5`, `A04-1`, `A04-5`. |
| `NEVANTA_USE_CASES_L3.md` | `6. Đặc tả Use Case` · `Nhóm 8 · Bảo mật, Phân quyền, Dữ liệu cá nhân, Tích hợp & Vận hành` (`UC-38`, `UC-23`, `UC-37`, `UC-24`, `UC-25`, `UC-26`, `UC-31`, `UC-32`, `UC-33`) | [use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md](../use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md) *(Nhóm 8)* | Chuyển đầy đủ `9` Use Case; đồng bộ `role_permissions` tại `UC-38` (`ERD-13`) và `A02-2..4`, `A03-1..3`. |
| `NEVANTA_USE_CASES_L3.md` | `6. Đặc tả Use Case` · `Nhóm 9 · Kịch bản nghiệm thu xuyên hệ thống (U16a & U16b)` (`UC-34`) | [use-cases/05-kich-ban-e2e-u16.md](../use-cases/05-kich-ban-e2e-u16.md) | Làm rõ dữ liệu giả lập `GAP-15` (`UV-01`, `UV-04`, `UV-05` tại `KH-01`; `UV-02`, `UV-03` tại `KH-02`), đối chiếu khớp số `K03A=1/3`, `K03B=2/3`, `7.000.000 đ` & `500.000 đ`. |
| `NEVANTA_USE_CASES_L3.md` | `7.1 Ánh xạ Use Case ↔ Bảng & Cột ERD` | [use-cases/06-phu-luc-pii-sla.md](../use-cases/06-phu-luc-pii-sla.md) *(Mục 7.1)* | Đầy đủ `UC-01..UC-38`; bổ sung `role_permissions` (`ERD-13`), giải thích `event_outbox` (`GAP-13`) và cột `charges` (`ERD-04`). |
| `NEVANTA_USE_CASES_L3.md` | `7.2 Bảng kiểm kê nơi chứa dữ liệu cá nhân (PII) phục vụ UC-24 & I18` | [use-cases/06-phu-luc-pii-sla.md](../use-cases/06-phu-luc-pii-sla.md) *(Mục 7.2)* | Giữ nguyên `6` vị trí lưu PII và cách xử lý ẩn danh hóa bản chốt `LOCKED`. |
| `NEVANTA_USE_CASES_L3.md` | `7.3 Bảng Tham số SLA & Ngưỡng chờ chốt (liên kết A01–A08)` | [use-cases/06-phu-luc-pii-sla.md](../use-cases/06-phu-luc-pii-sla.md) *(Mục 7.3)* · [quan-tri/danh-muc-muc-cho-chot.md](./danh-muc-muc-cho-chot.md) | Đồng bộ `SLA-01..06` với các mã `A01-5`, `A03-2`, `A04-4`, `A05-5`, `A06-3`, `A08-1`, `A08-3` đủ 5 trường chuẩn. |

---

## 5. Ánh xạ từ `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (PTTK `0.1`)

| Tệp nguồn | Mục / Đề mục nguồn | Vị trí đích trong `docs_v1.0/` | Trạng thái & Ghi chú hợp nhất |
| --- | --- | --- | --- |
| `PTTK` | Đầu đề & Tóm tắt mục tiêu tài liệu | [README.md](../README.md) · [sad/01-kien-truc-tong-the.md](../sad/01-kien-truc-tong-the.md) | Hợp nhất làm khung kiến trúc & thiết kế cho bộ tài liệu chuẩn. |
| `PTTK` | `Phần 1 · Thiết kế Kiến trúc Hệ thống (SAD)` (`1.1` Nguyên tắc, `1.2` Sơ đồ Mermaid, `1.3` Sở hữu dữ liệu, `1.4` `INT-01..INT-05`) | [sad/01-kien-truc-tong-the.md](../sad/01-kien-truc-tong-the.md) *(Mục 1–4, 6)* | Khắc phục `GAP-08` (bổ sung `3` bảng thiếu để đủ `100/100` bảng Write Owner); chuẩn hóa quy ước `FN-*`. |
| `PTTK` | `Phần 2 · Đặc tả Yêu cầu Hệ thống (SRS)` (`2.1` FR `CRM/WEB/ATS/VMS/HC/VL/TM`, `2.2` NFR `DL/SEC/INT/OPS`) | [README.md](../README.md) *(Mục 3)* · [srs/01..08](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) | Khắc phục `GAP-09`: bổ sung đủ `UC-25`, `UC-26`, `UC-34` vào bảng tổng hợp và `srs/08`. |
| `PTTK` | `Phần 3 · 3.1 Phân hệ 1 · CRM & Danh mục nền` (`FN-CRM-01`, `FN-CRM-02`, 2 sơ đồ Mermaid) | [sad/02-luong-crm-web.md](../sad/02-luong-crm-web.md) *(Mục 2)* | Giữ `FN-CRM-01..02`; bổ sung `FN-CRM-03` (`UC-27`, `UC-36`) để đủ 4 lớp cho mọi UC. |
| `PTTK` | `Phần 3 · 3.2 Phân hệ 2 · Website Việt–Anh & Tiếp nhận` (`FN-WEB-01`, 2 sơ đồ Mermaid) | [sad/02-luong-crm-web.md](../sad/02-luong-crm-web.md) *(Mục 3)* | Giữ `FN-WEB-01` (làm rõ `GAP-13`, `ERD-10`); bổ sung `FN-WEB-02` cho `UC-04`. |
| `PTTK` | `Phần 3 · 3.3 Phân hệ 3 · ATS & Onsite` (`FN-ATS-01`, 2 sơ đồ Mermaid) | [sad/03-luong-ats-vms.md](../sad/03-luong-ats-vms.md) *(Mục 1)* | Sửa `applications.status` → `applications.application_status` (`ERD-05`); bổ sung `FN-ATS-02`, `FN-ATS-03` cho `UC-06..09`. |
| `PTTK` | `Phần 3 · 3.4 Phân hệ 4 · VMS Quản trị nguồn tuyển` (`FN-VMS-01`, 2 sơ đồ Mermaid) | [sad/03-luong-ats-vms.md](../sad/03-luong-ats-vms.md) *(Mục 2)* | Giữ `FN-VMS-01`; bổ sung `FN-VMS-02` cho thẩm định tranh chấp & chuyển giao `UC-12` → `FN-TM-02`. |
| `PTTK` | `Phần 3 · 3.5 Phân hệ 5 · Hộ chiếu Lao động, Giá trị công việc & Job Fit` (`FN-HC-01`, 2 sơ đồ Mermaid) | [sad/04-luong-ho-chieu-viec-lam.md](../sad/04-luong-ho-chieu-viec-lam.md) *(Mục 1)* | Giữ `FN-HC-01` (View Whitelist `HC-04`); bổ sung `FN-HC-02` (`UC-14`) và `FN-HC-03` (`UC-35`, `UC-28`). |
| `PTTK` | `Phần 3 · 3.6 Phân hệ 6 · Việc làm, Mốc Dx & Hỗ trợ` (`FN-VL-01`, 2 sơ đồ Mermaid) | [sad/04-luong-ho-chieu-viec-lam.md](../sad/04-luong-ho-chieu-viec-lam.md) *(Mục 2)* | Giữ `FN-VL-01`; bổ sung `FN-VL-02` (`UC-17`) và `FN-VL-03` (`UC-18`, `UC-30`), làm rõ `ERD-12` & `A05-3/4`. |
| `PTTK` | `Phần 3 · 3.7 Phân hệ 7 · Thương mại, Chi phí & Khóa kỳ` (`FN-TM-01`, tham chiếu `FN-TM-02`, 2 sơ đồ Mermaid) | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) *(Mục 1)* | Giữ `FN-TM-01`; hoàn thiện thân 4 lớp cho `FN-TM-02` và bổ sung `FN-TM-03` (`UC-21, 22, 29`), sửa `ERD-06/09`. |
| `PTTK` | `Phần 3 · 3.8 Phân hệ 8 · Bảo mật, Dữ liệu cá nhân & Tích hợp` (`FN-SEC-01`, `FN-INT-01`, sơ đồ sequence) | [sad/05-luong-thuong-mai-bao-mat-tich-hop.md](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) *(Mục 2)* · [use-cases/05-kich-ban-e2e-u16.md](../use-cases/05-kich-ban-e2e-u16.md) | Khắc phục `GAP-10`: bổ sung đủ 4 lớp cho `UC-31..33`, `UC-37`, `UC-38` (`FN-SEC-02/03`, `FN-INT-02/03`, `FN-OPS-01`) và E2E `UC-34`. |
| `PTTK` | `Phần 4 · Tham chiếu Mô hình Dữ liệu (ERD) & Ràng buộc CSDL Trọng yếu` (7 nhóm ERD + 6 ràng buộc DDL) | [erd/00-erd-tong-quan.md](../erd/00-erd-tong-quan.md) · [erd/08-rang-buoc-csdl-ddl.md](../erd/08-rang-buoc-csdl-ddl.md) *(Phần 2)* | Hợp nhất với Mục H `code-mermaid-diagram.md` thành 6 nhóm DDL chuẩn PostgreSQL. |

---

## 6. Xác nhận Độ phủ Toàn phần (`100% Coverage Check`)

| Tiêu chí đối soát | Số lượng nguồn | Số lượng đã ánh xạ vào `docs_v1.0/` | Mục bị bỏ sót |
| --- | ---: | ---: | ---: |
| Đề mục/tiểu mục `NEVANTA_DAC_TA_HE_THONG_L3.md` & `.docx` | `20` mục chính + `3` `(tiếp)` + `19` tiểu mục (`150` P / `28` TBL) | `100%` | **`0`** |
| Nhóm thực thể & khối DDL `code-mermaid-diagram.md` | `7` nhóm (`100` thực thể / `215` quan hệ) + khối `H` | `100%` (`100` thực thể / `238` quan hệ + `H`) | **`0`** |
| Mục & Use Case `NEVANTA_USE_CASES_L3.md` | Mục `1–7` + `38` Use Case (`UC-01..UC-38`) | `100%` (`38/38` UC) | **`0`** |
| Phần & Phân hệ `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` | `4` Phần + `8` phân hệ `3.1..3.8` + `11` `FN-*` | `100%` (`26/26` `FN-*`) | **`0`** |
