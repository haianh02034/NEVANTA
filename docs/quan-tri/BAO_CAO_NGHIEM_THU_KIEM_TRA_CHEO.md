# Báo cáo Nghiệm thu & Kiểm tra Chéo Giai đoạn 3 (`BAO_CAO_NGHIEM_THU_KIEM_TRA_CHEO.md`)

**Dự án:** Hệ thống Webapp NEVANTA L3 — Giai đoạn 1 (NECIMATECH GROUP)  
**Bộ tài liệu kiểm chứng:** `e:\NEVANTA\docs_v1.0\` (`37` tệp Markdown chuẩn hóa)  
**Trạng thái cổng nghiệm thu (Gate 1):** **`PASS`** — Đạt 100% các tiêu chí kiểm tra chéo Giai đoạn 3 (`SPEC.md` Mục 6.2)  
**Tài liệu liên quan:** [Chỉ mục trung tâm](../README.md) · [Nhật ký thay đổi](../CHANGELOG.md) · [Danh mục mục chờ chốt](./danh-muc-muc-cho-chot.md) · [Bảng ánh xạ 100% nguồn → đích](./bang-anh-xa-nguon-dich.md) · [Ma trận truy vết](../traceability/ma-tran-truy-vet.md) · [Bộ test case nghiệm thu](../traceability/bo-test-case-nghiem-thu.md)

---

## 1. Tóm tắt Kết luận Nghiệm thu

Quá trình chuẩn hóa, đối soát chéo và tái cấu trúc bộ tài liệu NEVANTA L3 từ `5` tệp nguồn chỉ đọc tại `e:\NEVANTA\` sang `37` tệp Markdown mô-đun tại `e:\NEVANTA\docs_v1.0\` đã hoàn tất **Giai đoạn 3 (Kiểm tra Chéo & Nghiệm thu)** với kết quả **ĐẠT TOÀN PHẦN (`PASS`)**:

| STT | Hạng mục kiểm chứng (`SPEC.md` Mục 6.2) | Tiêu chuẩn đạt | Kết quả thực đo | Trạng thái |
| ---: | --- | --- | --- | :---: |
| 1 | Toàn vẹn `5` tệp nguồn chỉ đọc (`SHA-256`) | Khớp 5/5 mã băm gốc, `0` sửa đổi | Khớp `5/5` mã SHA-256 baseline | **PASS** |
| 2 | Cấu trúc đầu ra `e:\NEVANTA\docs_v1.0\` | Đủ `37` tệp `.md`, `0` tệp `.docx`, không rác tạm | `37` tệp `.md`, `0` tệp `.docx`, `0` tệp khác | **PASS** |
| 3 | Độ phủ mã Yêu cầu (`SRS`) | `51/51` mã trong `srs/` & `ma-tran-truy-vet.md` | `51/51` (`0` thiếu) | **PASS** |
| 4 | Độ phủ Use Case (`UC-01..UC-38`) | `38/38` UC khớp giữa `use-cases/`, `srs/`, `sad/`, ma trận & sơ đồ | `38/38` (`0` thiếu, đồng bộ `GAP-11`) | **PASS** |
| 5 | Độ phủ Thực thể & Quan hệ (`ERD`) | `100/100` bảng; cạnh `erd/01..07` = `238` (`215 + 23`) | `100/100` thực thể, `238` quan hệ | **PASS** |
| 6 | Độ phủ Luồng Chức năng (`FN-*`) | `26/26` mã (`11` kế thừa + `15` đề xuất mới) | `26/26` trong `sad/02..05`, ma trận & `CHANGELOG` | **PASS** |
| 7 | Độ phủ Nghiệm thu (`U01..U16` & `TC-U*`) | `16/16` nhóm `U01..U16`, tham chiếu khép kín | `16/16` nhóm, `73/73` test case khớp 100% | **PASS** |
| 8 | Chuẩn hóa tên cột & Enum (`TECH-01`) | `0` lỗi `applications.status` dùng sai; đủ `PAYMENT_ORDERED`, `PENDING_CONFIRMATION` | `0` lỗi sử dụng sai; xuất hiện đủ tại `14` & `13` tệp | **PASS** |
| 9 | Liên kết nội bộ & Anchor Markdown | `0` liên kết tuyệt đối `e:\`, `0` liên kết/anchor gãy, `README.md` trỏ đủ `36` tệp còn lại | `100%` liên kết tương đối & anchor hợp lệ | **PASS** |
| 10 | Cú pháp & Cấu trúc Mermaid | `0` lỗi fence, `0` `<br>`, `0` thực thể chưa khai báo, lồng block hợp lệ | `36/36` khối Mermaid (`12` flowchart, `7` erDiagram, `17` sequence) hợp lệ | **PASS** |
| 11 | Danh mục mục chờ chốt & cờ `Chặn` | `100%` đủ 5 cột, `Mức` hợp lệ, không tự chốt ép mục `Chặn` | `34/34` mục (`31` `Chặn`, `2` `Dùng ngay`, `1` `Tạm dùng`), `31/31` gắn cờ | **PASS** |
| 12 | Ánh xạ 100% Nguồn → Đích & Chống mẫu ngoài | `0` đề mục nguồn sót, `0` chuỗi giữ chỗ chưa hoàn thiện | `100%` đề mục nguồn ánh xạ đủ, `0` mẫu ngoài | **PASS** |

---

## 2. Kết quả Kiểm tra Toàn vẹn 5 Tệp Nguồn Chỉ Đọc (SHA-256)

Kiểm chứng trực tiếp bằng Python (`hashlib.sha256`) trên 5 tệp gốc tại `e:\NEVANTA\`:

| STT | Tệp nguồn chỉ đọc (`e:\NEVANTA\`) | SHA-256 Baseline | SHA-256 Thực đo GĐ3 | Kết quả |
| ---: | --- | --- | --- | :---: |
| 1 | `NEVANTA_DAC_TA_HE_THONG_L3.md` | `B471AB12C2C32429CC334274912CAD895E4E7FC0671A7CE34259DC159078CD1D` | `B471AB12C2C32429CC334274912CAD895E4E7FC0671A7CE34259DC159078CD1D` | **PASS** |
| 2 | `NEVANTA_DAC_TA_HE_THONG_L3_BAN_GIAO_IT_NECIMATECH_GROUP.docx` | `DFEF98E530E50445B205650D3AA85A43A2E8B1FA349BDE98831500FCA1AD6D3B` | `DFEF98E530E50445B205650D3AA85A43A2E8B1FA349BDE98831500FCA1AD6D3B` | **PASS** |
| 3 | `code-mermaid-diagram.md` | `62960A97642926F3146C4C1556A8231DC5E79095190ED9E219728DB663D1DB3A` | `62960A97642926F3146C4C1556A8231DC5E79095190ED9E219728DB663D1DB3A` | **PASS** |
| 4 | `NEVANTA_USE_CASES_L3.md` | `D75A159046EF6C33CE887202DDB79A13432B45974E14E503CBD404971CE239D6` | `D75A159046EF6C33CE887202DDB79A13432B45974E14E503CBD404971CE239D6` | **PASS** |
| 5 | `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` | `EB10A1972384BCDF7161AEE3D008498AC7328402B4194EC2FD5B58DD259FCAE9` | `EB10A1972384BCDF7161AEE3D008498AC7328402B4194EC2FD5B58DD259FCAE9` | **PASS** |

- **Kiểm kê thư mục `e:\NEVANTA\docs_v1.0\`:** Tổng `37` tệp Markdown (`3` tệp gốc + `8` `srs/` + `5` `sad/` + `7` `use-cases/` + `9` `erd/` + `2` `traceability/` + `3` `quan-tri/`), **`0` tệp `.docx`**, **`0` tệp rác tạm**.

---

## 3. Kết quả Kiểm tra Độ phủ Mã Định danh, Thực thể & Chuẩn hóa Kỹ thuật

### 3.1. Độ phủ Yêu cầu, Use Case, Luồng `FN-*` và UAT
- **51/51 Mã Yêu cầu SRS:** `CRM-01..04` (`4`), `WEB-01..04` (`4`), `ATS-01..04` (`4`), `VMS-01..04` (`4`), `HC-01..04` (`4`), `VL-01..04` (`4`), `TM-01..05` (`5`), `DL-01..04` (`4`), `SEC-01..07` (`7`), `INT-01..05` (`5`), `OPS-01..06` (`6`) — có mặt `100%` trong `srs/01..08` và [ma-tran-truy-vet.md](../traceability/ma-tran-truy-vet.md).
- **38/38 Use Case (`UC-01..UC-38`):** Có mặt `100%` tại các tệp đặc tả `use-cases/01..05`, bảng phụ lục `use-cases/06-phu-luc-pii-sla.md`, `srs/`, `sad/`, `ma-tran-truy-vet.md`, và khớp `38/38` nút trong sơ đồ Use Case tổng quan tại [00-tong-quan-actors-raci-lifecycle.md](../use-cases/00-tong-quan-actors-raci-lifecycle.md) *(đã sửa đủ 7 UC lệch tác nhân theo `GAP-11`, đồng thời đồng bộ `UC-08` +`ACT-02` và `UC-17` +`ACT-12` khớp RACI & đặc tả chi tiết)*.
- **17/17 Tác nhân (`ACT-01..ACT-17`):** Không phát sinh mã UC hoặc mã tác nhân vượt biên danh mục (`0` mã ngoài phạm vi `UC-01..UC-38` / `ACT-01..ACT-17`).
- **26/26 Mã Luồng `FN-*`:** Bao gồm `11` mã kế thừa trực tiếp từ `PTTK` (`FN-CRM-01`, `FN-CRM-02`, `FN-WEB-01`, `FN-ATS-01`, `FN-VMS-01`, `FN-HC-01`, `FN-VL-01`, `FN-TM-01`, `FN-TM-02` *(bổ sung thân đầy đủ)*, `FN-SEC-01`, `FN-INT-01`) và `15` mã gắn thẻ `[Mã định danh cấu trúc đề xuất mới]` (`FN-CRM-03`, `FN-WEB-02`, `FN-ATS-02`, `FN-ATS-03`, `FN-VMS-02`, `FN-HC-02`, `FN-HC-03`, `FN-VL-02`, `FN-VL-03`, `FN-TM-03`, `FN-SEC-02`, `FN-SEC-03`, `FN-INT-02`, `FN-INT-03`, `FN-OPS-01`) — khớp `100%` giữa `sad/02..05`, `ma-tran-truy-vet.md` và [CHANGELOG.md](../CHANGELOG.md).
- **16/16 Nhóm Nghiệm thu (`U01..U16`) & 73 Test Case (`TC-U01-01..TC-U16-06`):** Khớp hai chiều `73/73` mã giữa `ma-tran-truy-vet.md` và [bo-test-case-nghiem-thu.md](../traceability/bo-test-case-nghiem-thu.md) (`0` mã mồ côi).

### 3.2. Bảo toàn `100` Thực thể ERD & Kiểm đếm `238` Quan hệ (`215 + 23`)
Script đã trích xuất tự động `100` thực thể gốc từ `code-mermaid-diagram.md` và đối chiếu từng nhóm với `erd/01..07`, `erd/00-erd-tong-quan.md`, bảng sở hữu dữ liệu (`Write Owner`) tại [sad/01-kien-truc-tong-the.md](../sad/01-kien-truc-tong-the.md) và `ma-tran-truy-vet.md`:

| Nhóm ERD | Tệp đích (`erd/`) | Thực thể gốc | Thực thể kiểm đếm | Quan hệ gốc | Quan hệ sau chuẩn hóa | Chênh lệch (Giải trình `CHANGELOG`) |
| :---: | --- | ---: | ---: | ---: | ---: | :---: |
| **A** | [01-erd-crm-web.md](../erd/01-erd-crm-web.md) | `13` | `13/13` *(+3 stub ngoài)* | `21` | `21` | `0` |
| **B** | [02-erd-vms.md](../erd/02-erd-vms.md) | `9` | `9/9` *(+10 stub ngoài)* | `24` | `31` | `+7` (`ERD-02`) |
| **C** | [03-erd-ats.md](../erd/03-erd-ats.md) | `16` | `16/16` *(+8 stub ngoài)* | `31` | `36` | `+5` (`ERD-02`) |
| **D** | [04-erd-ho-chieu-job-fit.md](../erd/04-erd-ho-chieu-job-fit.md) | `14` | `14/14` *(+7 stub ngoài)* | `28` | `29` | `+1` (`ERD-02`) |
| **E** | [05-erd-viec-lam-ho-tro.md](../erd/05-erd-viec-lam-ho-tro.md) | `11` | `11/11` *(+10 stub ngoài)* | `30` | `35` | `+5` (`ERD-02`) |
| **F** | [06-erd-thuong-mai-khoa-ky.md](../erd/06-erd-thuong-mai-khoa-ky.md) | `13` | `13/13` *(+14 stub ngoài)* | `54` | `58` | `+4` (`ERD-02`) |
| **G** | [07-erd-bao-mat-duyet-tich-hop.md](../erd/07-erd-bao-mat-duyet-tich-hop.md) | `24` | `24/24` *(+3 stub ngoài)* | `27` | `28` | `+1` (`ERD-01`) |
| **Tổng** | **`erd/01..07`** | **`100`** | **`100/100`** | **`215`** | **`238`** | **`+23`** |

### 3.3. Kiểm tra Sửa lỗi Từ vựng & Enum (`TECH-01`)
- **`applications.status` → `applications.application_status` (`ERD-05`):** **`0` lỗi sử dụng sai** trong toàn bộ đặc tả `srs/`, `sad/`, `use-cases/`, `traceability/` và các sơ đồ Mermaid/DDL. Chỉ còn `5` dòng nhắc lại chuỗi cũ với mục đích ghi nhận lịch sử sửa lỗi trong `CHANGELOG.md`, `erd/03-erd-ats.md` *(khuyến cáo không dùng)*, `erd/08-rang-buoc-csdl-ddl.md`, `quan-tri/bang-anh-xa-nguon-dich.md` và `quan-tri/danh-muc-muc-cho-chot.md`.
- **`PAYMENT_ORDERED` (`ERD-06`):** Có mặt nhất quán trong `14` tệp (gồm `erd/00`, `erd/06`, `erd/08`, `sad/05`, `srs/07`, `use-cases/00`, `use-cases/04`, `use-cases/06`, `traceability/bo-test-case-nghiem-thu.md`, `CHANGELOG.md`, `quan-tri/*`).
- **`PENDING_CONFIRMATION` (`ERD-07`):** Có mặt nhất quán trong `13` tệp (gồm `erd/00`, `erd/01`, `erd/08`, `sad/02`, `srs/01`, `use-cases/00`, `use-cases/01`, `traceability/bo-test-case-nghiem-thu.md`, `CHANGELOG.md`, `quan-tri/*`).
- **Chống sao chép mẫu ngoài / Chuỗi giữ chỗ:** `0` ký tự hoặc chuỗi đánh dấu chưa hoàn thiện trong toàn bộ `37` tệp.

---

## 4. Kết quả Kiểm tra Liên kết Nội bộ & Cú pháp Mermaid

### 4.1. Liên kết Markdown & Anchor (`target#anchor`)
- **Tổng số liên kết quét trên toàn bộ `37` tệp:** `1132` liên kết *(bao gồm tệp báo cáo này)*.
- **Liên kết tuyệt đối (`e:\...` hoặc `file:///`):** **`0`** (`PASS`).
- **Liên kết ngoài (`http/https`):** **`0`** (`PASS`).
- **Liên kết tương đối gãy hoặc sai `#anchor`:** **`0`** (`PASS`).
- **Độ phủ điều hướng từ [README.md](../README.md):** Trỏ đầy đủ tới **`36/36`** tệp còn lại trong `e:\NEVANTA\docs_v1.0\` (`0` tệp bị cô lập).

### 4.2. Kiểm tra Cú pháp & Cấu trúc Mermaid (`36` sơ đồ)
Môi trường máy trạm chưa cài đặt CLI `mmdc`, nên bộ kiểm chứng sử dụng **Python Mermaid Strict Validator** kiểm tra: cân bằng dấu rào ```` ```mermaid ```` / ```` ``` ````, khai báo loại sơ đồ hợp lệ, cân bằng ngoặc kép `"` và cặp ngoặc `[]` / `()` / `{}`, đóng mở `subgraph ... end` / `alt ... else ... end` / `opt ... end` / `loop ... end`, không chứa thẻ HTML `<br>` thô và không có thực thể chưa khai báo trong `erDiagram`:

| Thư mục | Số khối Mermaid | Phân loại sơ đồ | Lỗi cú pháp / `<br>` / Thực thể chưa khai báo | Trạng thái |
| --- | ---: | --- | ---: | :---: |
| `erd/` (`00..07`) | `8` | `1` `flowchart` (`00`), `7` `erDiagram` (`01..07`) | `0` | **PASS** |
| `sad/` (`01..05`) | `26` | `10` `flowchart`, `16` `sequenceDiagram` | `0` | **PASS** |
| `use-cases/` (`00`, `05`) | `2` | `1` `flowchart` (`00`), `1` `sequenceDiagram` (`05`) | `0` | **PASS** |
| **Tổng cộng** | **`36`** | **`12` `flowchart` · `7` `erDiagram` · `17` `sequenceDiagram`** | **`0` lỗi** | **PASS** |

---

## 5. Kết quả Kiểm tra Mục Chờ Chốt (`5` Trường) & Ánh xạ 100% Nguồn → Đích

### 5.1. Danh mục mục chờ chốt ([danh-muc-muc-cho-chot.md](./danh-muc-muc-cho-chot.md))
- **Tổng số mục tại Mục 3:** `34` dòng (`A01-1..A08-3`, `TECH-01..02`).
- **Kiểm tra cấu trúc 5 trường (`Mã`, `Giá trị / Phương án đề xuất`, `Lý do`, `Mức`, `Người xác nhận`):** **`34/34` hợp lệ (`0` dòng thiếu cột hoặc rỗng)**.
- **Phân bố `Mức`:**
  - `Chặn`: **`31`** mục (gồm `7` mục Nhóm 1 `A01-3`, `A05-4`, `A05-3`, `A07-2`, `A04-4`, `A04-5`, `A02-5` và `24` mục Nhóm 2 thuộc pháp lý/PII `I18`, hạn mức tài chính/phê duyệt, SLA trọng yếu, cấu hình pilot).
  - `Dùng ngay`: **`2`** mục (`A04-3` giữ VMS nội bộ 100% ở GĐ1, `TECH-01` sửa lỗi kỹ thuật thuần túy).
  - `Tạm dùng`: **`1`** mục (`TECH-02` mốc `100` thực thể / `238` quan hệ trên bộ ERD phân tách).
- **Kiểm chứng cờ bảo lưu `[CHỜ XÁC NHẬN]`:** `31/31` mã `Chặn` đều được gắn thẻ và tham chiếu rõ trong các phân hệ tài liệu liên quan ngoài thư mục `quan-tri/` (`0` mục `Chặn` bị tự ý chốt cứng).

### 5.2. Bảng Ánh xạ 100% Nguồn → Đích ([bang-anh-xa-nguon-dich.md](./bang-anh-xa-nguon-dich.md))
- Đối chiếu toàn bộ `23` đề mục `## NN` của `NEVANTA_DAC_TA_HE_THONG_L3.md` (cùng bản đối soát `.docx` `150` đoạn văn / `28` bảng), `7` nhóm `A–G` + khối `H` của `code-mermaid-diagram.md`, `38/38` Use Case & Mục `1–7` của `NEVANTA_USE_CASES_L3.md`, và `4` Phần / `8` phân hệ của `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md`: **`100%` được ánh xạ sang vị trí mới (`0` mục bỏ sót)**.
- Kiểm tra toàn bộ liên kết đích trong bảng ánh xạ: **`75/75` liên kết tồn tại hợp lệ**.

---

## 6. Khuyến nghị Hành động Tiếp theo (Sau Cổng Gate 1)

1. **Giữ nguyên trạng `5` tệp nguồn gốc** tại `e:\NEVANTA\` làm hồ sơ đối chứng lịch sử; mọi cập nhật thiết kế và đặc tả từ phiên bản `1.0` trở đi thực hiện trực tiếp trên `e:\NEVANTA\docs_v1.0\` kèm cập nhật [CHANGELOG.md](../CHANGELOG.md).
2. **Trình ký duyệt `31` mục mức `Chặn`** tại [danh-muc-muc-cho-chot.md](./danh-muc-muc-cho-chot.md) theo 3 mốc cổng:
   - *Trước Khóa Đặc tả / Thiết kế:* `A01-1`, `A01-3`, `A02-1..5`, `A07-1..2`.
   - *Trước Dùng Dữ liệu Thật:* `A03-1..3` (`I18` & `UC-32`).
   - *Trước Pilot (`Ngày 90`):* `A01-2`, `A01-4`, `A01-5`, `A04-1..5`, `A05-1..6`, `A06-1..3`, `A08-1..3`.
3. **Khi đưa vào pipeline CI/CD kỹ thuật (khuyến nghị bổ sung cho IT):** Có thể chạy thêm `@mermaid-js/mermaid-cli` (`mmdc`) khi dựng môi trường phát triển để xuất ảnh SVG/PNG cho `36` sơ đồ đã qua kiểm tra cú pháp tại báo cáo này.
