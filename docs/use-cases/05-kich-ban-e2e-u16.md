# Đặc tả Kịch bản E2E Nghiệm thu Xuyên Hệ thống (`UC-34` — `U16a` & `U16b`)

**Phạm vi:** `UC-34` (Chuỗi xuyên suốt `CRM → WEB/VMS → ATS/HC → VL → TM → SEC/DL`)  
**Tài liệu liên quan:** [Tổng quan Actors & RACI](./00-tong-quan-actors-raci-lifecycle.md) · [SAD Kiến trúc Tổng thể](../sad/01-kien-truc-tong-the.md) · [SAD CRM & Web](../sad/02-luong-crm-web.md) · [SAD ATS & VMS](../sad/03-luong-ats-vms.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [Bộ test case nghiệm thu (`TC-U16`)](../traceability/bo-test-case-nghiem-thu.md)

---

## 1. Đặc tả Chi tiết `UC-34`

### UC-34: Kịch bản nghiệp vụ xuyên suốt từ JD khách hàng đến Khóa kỳ (E2E)
- **Mã liên kết:** Toàn luồng `CRM → WEB/VMS → ATS/HC → VL → TM → SEC/DL` (`CRM-01..04`, `WEB-01..04`, `ATS-01..04`, `VMS-01..04`, `HC-01..04`, `VL-01..04`, `TM-01..05`, `DL-01..03`, `SEC-01..06`, `INT-01..05`, `D10`, `Q12`)
- **UAT:** `U16` (`U16a` & `U16b`)
- **Đầu vào mở:** `A01–A08` *(sử dụng bộ dữ liệu giả lập chuẩn dưới đây để chốt UAT `TC-U16` trước khi khóa thông số thương mại thật)*
- **Tác nhân:** Tất cả các vai trò nghiệp vụ (`ACT-01..ACT-13`, `ACT-17`) và Hệ thống ngoài (`ACT-16`)
- **Dữ liệu giả lập đầu vào chuẩn:**
  - **2 Khách hàng & 2 Hub:**
    - `KH-01` (thuộc `Hub Đông HP`): Phí Start = `2.000.000 đ`, Bonus D30 `K03A` = `1.000.000 đ`, bảo hành `15 ngày`.
    - `KH-02` (thuộc `Hub Quảng Yên`): Phí Start = `2.000.000 đ` (dùng để kiểm chứng cô lập dữ liệu chéo hub và tách nhánh ngoại lệ `UV-02`/`UV-03`).
  - **2 Đối tác nguồn:** `DT-A` và `DT-B` (phí nguồn = `500.000 đ` khi đạt `D1`).
  - **Ngày cắt báo cáo chốt kỳ (`as_of`):** `31/03/2027` (kỳ `Q1/2027`).

---

## 2. Làm rõ Dữ liệu Giả lập Chuẩn hóa cho UAT `TC-U16` (Khắc phục `GAP-15`)

> **Bối cảnh chuẩn hóa (`GAP-15`):** Trong `NEVANTA_USE_CASES_L3.md` gốc, mô tả `UV-01` (nộp Web và có `DT-A` giới thiệu tại `KH-01`) nếu đồng thời tính thêm `UV-03` (`DT-A` thắng `DT-B` → `500.000 đ`) sẽ phát sinh 2 dòng phí nguồn `DT-A` (`1.000.000 đ`), mâu thuẫn với kết quả tổng kết gốc *"phí phải trả `DT-A` cho `UV-03` = `500.000 đ` (tổng 1 dòng phí nguồn duy nhất)"*; đồng thời chưa ghi rõ khách hàng và ngày D1 của `UV-02`, `UV-03` để tách khỏi tập 3 người đủ tuổi D30 tại `KH-01` (`7.000.000 đ`).
>
> **Quy ước chuẩn hóa bộ dữ liệu UAT `TC-U16` (giữ nguyên toàn bộ kết quả số mục tiêu `K03A = 1/3`, `K03B = 2/3`, Phải thu `KH-01 = 7.000.000 đ`, Phải trả `DT-A = 500.000 đ`):**
> - **Tập đủ tuổi D30 của `KH-01` (`Hub Đông HP`) tại `as_of = 31/03/2027`:** Gồm đúng **3 lao động `UV-01`, `UV-04`, `UV-05`** đều có `origin_d1_date = 01/03/2027` (`D30 = 30/03/2027`), tuyển qua **kênh Website trực tiếp (`UC-05`)** hoặc nguồn nội bộ (không tính phí đối tác ngoài) để tách biệt kiểm chứng phí nguồn đối tác ở nhánh `UV-03`.
> - **2 hồ sơ ngoại lệ tách riêng ở `KH-02` (`Hub Quảng Yên`) / chưa đủ tuổi D30:**
>   - `UV-02` (Ngoại lệ 1 — Đổi JD): Thuộc `KH-02` (`Hub Quảng Yên`), đang ở giai đoạn phỏng vấn (chưa đạt D1 tại `31/03/2027`) → kiểm chứng chuyển JD (`UC-08`) và không lọt vào mẫu số D30 của `KH-01`.
>   - `UV-03` (Ngoại lệ 2 — Tranh chấp nguồn): Thuộc `KH-02` (`Hub Quảng Yên`), có `DT-A` và `DT-B` cùng gửi, đạt D1 ngày `20/03/2027` (chưa đủ tuổi D30 tại `31/03/2027` → không nằm trong mẫu số D30; kiểm chứng riêng nhóm `NOT_MATURE`) → `DT-A` thắng tranh chấp (`UC-11`) → sinh **duy nhất 1 khoản `PAYABLE_PARTNER` = `500.000 đ` cho `DT-A`** (`UC-12` → `UC-20`). *(Ghi chú: Nếu biến thể UAT khác cho `UV-01` cũng đi qua `DT-A`, hệ thống vẫn hợp lệ vì `entitlement_key` phân biệt theo `placement_id`/`person_id` nên tổng phải trả `DT-A` khi đó sẽ là `1.000.000 đ`; tuy nhiên bộ chuẩn `TC-U16` mặc định dùng `UV-01` qua kênh Web trực tiếp để đối soát đúng con số `500.000 đ` duy nhất).*

| Mã hồ sơ | Nhánh | Khách hàng & Hub | Kênh / Nguồn | Ngày D1 & Mốc D30 (`as_of = 31/03/2027`) | Trạng thái tại D30 / Ngoại lệ kiểm chứng | Phải thu `KH-01` (`RECEIVABLE_CUSTOMER`) | Phải trả `DT-A` (`PAYABLE_PARTNER`) |
| --- | --- | --- | --- | --- | --- | ---: | ---: |
| **`UV-01`** | **U16a** | `KH-01` (`Hub Đông HP`) | Website (`UC-05`) | D1 = `01/03/2027` · D30 = `30/03/2027` *(Đủ tuổi)* | Hai phía xác nhận còn làm tại `KH-01` → `K03A = ACHIEVED`, `K03B = ACHIEVED` | `3.000.000 đ` *(Start `2M` + D30 `1M`)* | `0 đ` |
| **`UV-02`** | **U16b-1** | `KH-02` (`Hub Quảng Yên`) | Tuyển dụng nội bộ | Chưa đạt D1 tại `31/03/2027` *(Đang phỏng vấn)* | JD nâng v1 → v2 (`UC-02`), chuyển `UV-02` sang v2 (`UC-08`), giữ lịch sử v1 | — *(Thuộc `KH-02`)* | `0 đ` |
| **`UV-03`** | **U16b-2** | `KH-02` (`Hub Quảng Yên`) | `DT-A` vs `DT-B` (`UC-11`) | D1 = `20/03/2027` *(Chưa đủ tuổi D30 `NOT_MATURE`)* | Tranh chấp nguồn → `ON_HOLD` → `DT-A` thắng → `entitlement_key` chặn `DT-B` | — *(Thuộc `KH-02`)* | **`500.000 đ`** *(Duy nhất 1 dòng)* |
| **`UV-04`** | **U16b-3** | `KH-01` (`Hub Đông HP`) | Tuyển dụng nội bộ | D1 = `01/03/2027` · D30 = `30/03/2027` *(Đủ tuổi)* | Nghỉ `KH-01` ngày `20/03/2027` (sau bảo hành 15 ngày), làm nơi khác ngày `25/03/2027` (đã xác minh) → `K03A = NOT_ACHIEVED`, `K03B = ACHIEVED` | `2.000.000 đ` *(Chỉ Start; không bonus D30)* | `0 đ` |
| **`UV-05`** | **U16b-4** | `KH-01` (`Hub Đông HP`) | Tuyển dụng nội bộ | D1 = `01/03/2027` · D30 = `30/03/2027` *(Đủ tuổi)* | Tự khai có việc chưa xác minh ở D30 (`I17`) → `K03A = NOT_ACHIEVED`, `K03B = PENDING_VERIFICATION`; sau khóa kỳ nhận chứng từ bổ sung → lập bản chốt điều chỉnh (`parent_snapshot_id`) | `2.000.000 đ` *(Chỉ Start; không bonus D30)* | `0 đ` |
| **Tổng cộng (`KH-01` & `DT-A`)** | — | — | — | **Mẫu số D30 `KH-01` = 3 (`UV-01`, `UV-04`, `UV-05`)** | **`K03A = 1/3` (`UV-01`) · `K03B = 2/3` (`UV-01`, `UV-04`) + `1 chờ xác minh` (`UV-05`)** | **`7.000.000 đ`** | **`500.000 đ`** |

---

## 3. Diễn biến Luồng chính (`U16a`, `U16b` & Truy vết `UC-29`)

- **Nhánh U16a (Hồ sơ hợp lệ chuẩn — Ứng viên `UV-01` tại `KH-01`):**
  1. Kinh doanh (`ACT-01`) lập JD v1 (`UC-02`), Đầu mối nghiệp vụ (`ACT-03`) thẩm định và Trưởng dự án (`ACT-12`, hoặc `ACT-03` theo ủy quyền) xác nhận → Kinh doanh tách bản công bố (`UC-03`) → GMD (`ACT-09`) biên tập và trình duyệt xuất bản Web Việt–Anh (`UC-04`).
  2. `UV-01` nộp hồ sơ qua Website (`UC-05`, ghi `consents` + `application_submissions`) → Tuyển dụng (`ACT-04`) xác minh danh tính (`UC-06`), chấm Job Fit đạt theo View Whitelist (`UC-15`), phỏng vấn đạt và phát hành Offer chấp nhận (`UC-07`).
  3. Onsite (`ACT-05`) nhập hộ xác nhận của `customer_contacts` (`KH-01`) cho D1 ngày `01/03/2027` + Điều phối Hub (`ACT-02`) kiểm tra chéo duyệt (`UC-09`) → Scheduler (`ACT-15`) sinh mốc D30 ngày `30/03/2027` (`UC-16`).
  4. Tại D30 (`30/03/2027`), hai phía xác nhận `UV-01` còn làm tại `KH-01` (`UC-17`) → Thương mại (`ACT-01`/`ACT-10`) tạo phí phải thu `KH-01` = `3.000.000 đ` (Start `2.000.000 đ` + Bonus D30 `1.000.000 đ`) (`UC-20`).
  5. Khóa kỳ `QUARTERLY_KPI` và `COMMERCIAL` / `CUSTOMER_BILLING` độc lập tại `as_of = 31/03/2027` (`UC-22`).
- **Nhánh U16b (4 kịch bản ngoại lệ tách trên 4 hồ sơ độc lập để không chồng trạng thái):**
  1. *Ngoại lệ 1 (`UV-02` tại `KH-02` — Đổi JD):* JD nâng lên v2 (`UC-02`), `UV-02` được duyệt chuyển sang v2 (`UC-08`), giữ nguyên `jd_version_id = v1` trên lịch sử bước cũ, chạy lại Job Fit tham khảo.
  2. *Ngoại lệ 2 (`UV-03` tại `KH-02` — Tranh chấp nguồn):* `DT-A` và `DT-B` cùng gửi `UV-03` (`UC-11`), giữ nguyên 2 lượt gửi (`referrals`), tạm dừng phí `ON_HOLD`, chốt `DT-A` thắng → `UC-12` gọi `UC-20` tạo duy nhất `1` khoản `PAYABLE_PARTNER` = `500.000 đ` cho `DT-A` (`entitlement_key` chặn `DT-B`).
  3. *Ngoại lệ 3 (`UV-04` tại `KH-01` — Rời khách cũ làm nơi khác):* `UV-04` nghỉ `KH-01` ngày `20/03/2027` (sau bảo hành 15 ngày nên không hoàn phí Start), sang doanh nghiệp khác ngày `25/03/2027` (có bằng chứng xác minh). Tại D30: `UV-04` đạt `K03B` nhưng không đạt `K03A`, **không sinh bonus D30** tại `KH-01` (`UC-17`, `UC-20`).
  4. *Ngoại lệ 4 (`UV-05` tại `KH-01` — Tự khai chưa xác minh & Chứng từ đến muộn):* `UV-05` tự khai có việc chưa xác minh ở D30 (`I17`) → `K03B = PENDING_VERIFICATION`; sau khi khóa kỳ gốc `LOCKED`, nhận chứng từ bổ sung → lập bản chốt điều chỉnh mới trỏ `parent_snapshot_id` về bản gốc (`UC-22`).
- **Kiểm tra truy vết (`UC-29`):** Kiểm tra độc lập (`ACT-13`, `read-only`) truy ngược từ bản chốt kỳ (`period_snapshots` / `snapshot_lines`) về từng `jd_versions`, `referrals`, `d1_proposals`, `checkpoint_conclusions`, `charges`, `approvals`/`approval_steps` và `workspace_documents`.
- **Kết quả số mong đợi (tại `as_of = 31/03/2027`):**
  - **Chỉ số D30 tại `KH-01` (3 người đủ tuổi `UV-01`, `UV-04`, `UV-05`):** `K03A = 1/3` (`UV-01`), `K03B = 2/3` (`UV-01`, `UV-04`), cộng `1 trường hợp chờ xác minh` ở `K03B` (`UV-05`). (`UV-03` tại `KH-02` được báo ở nhóm chưa đủ tuổi `NOT_MATURE`).
  - **Thương mại:** Phí phải thu `KH-01` = `7.000.000 đ` (`UV-01`: `3.000.000 đ`; `UV-04`: `2.000.000 đ` Start; `UV-05`: `2.000.000 đ` Start); phí phải trả `DT-A` cho `UV-03` = `500.000 đ` (tổng 1 dòng phí nguồn duy nhất).
  - **Kiểm tra bảo mật & toàn vẹn:** Tổng dòng bản chốt khớp 100%, tái tạo được cả bản gốc lẫn bản điều chỉnh, tài khoản `Hub Đông HP` không xem được dữ liệu `UV-02`/`UV-03` của `Hub Quảng Yên`.
- **Hậu điều kiện:** Đạt toàn bộ tiêu chí `U16` để trình Trưởng dự án quyết định pilot.

---

## 4. Tóm tắt Thiết kế 4 Lớp Luồng E2E (Liên kết `sad/`)

Kịch bản `UC-34` kết nối xuyên suốt 4 lớp thiết kế của 8 phân hệ trong thư mục `sad/`:

| Lớp thiết kế | Luồng xuyên hệ thống E2E (`UC-34`) | Tài liệu SAD tham chiếu |
| --- | --- | --- |
| **1. Module User Flow** | Kinh doanh tạo Khách/Site/JD → GMD xuất bản Web → Ứng viên nộp hồ sơ / VMS nhận giới thiệu → Tuyển dụng xác minh, Job Fit, Phỏng vấn, Offer → Onsite + Hub chốt D1 → Theo dõi D30 & đối soát K03A/B → Tài chính tạo phí & khóa kỳ → Kiểm tra ĐL truy vết. | [SAD CRM & Web](../sad/02-luong-crm-web.md) · [SAD ATS & VMS](../sad/03-luong-ats-vms.md) |
| **2. Module Workflow** | Chuỗi máy trạng thái liên hoàn: `jd_versions (CONFIRMED)` → `web_publications (PUBLISHED)` → `applications (PENDING_VERIFICATION → RECEIVED → OFFER_ACCEPTED → D1_CONFIRMED)` → `placements` + `cohorts` → `checkpoints (DUE → CONCLUDED)` → `charges (APPROVED → INVOICED / PAYMENT_ORDERED)` → `period_snapshots (LOCKED)` + bản điều chỉnh `parent_snapshot_id`. | [Tổng quan Lifecycle](./00-tong-quan-actors-raci-lifecycle.md) · [SAD Hộ chiếu & Việc làm](../sad/04-luong-ho-chieu-viec-lam.md) |
| **3. Functional Flow (`FN-*`)** | Chuỗi hàm thực thi cốt lõi: `FN-CRM-01` (tạo JD) → `FN-CRM-02` (tách công bố) → `FN-WEB-01` (`INT-01` tiếp nhận idempotent) → `FN-ATS-01` (xác minh & D1) → `FN-VMS-01` (quy nguồn & tranh chấp) → `FN-HC-01` (Job Fit whitelist) → `FN-VL-01` (Dx & đối soát K03A/B) → `FN-TM-01`/`FN-TM-02` (`entitlement_key` & khóa kỳ) → `FN-SEC-01` & `FN-INT-01` (5 chiều RBAC, `audit_logs`, `event_outbox`). | [SAD Kiến trúc Tổng thể](../sad/01-kien-truc-tong-the.md) · [SAD Thương mại & Bảo mật](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) |
| **4. System Interaction Flow** | Tương tác tuần tự qua lớp biên bảo mật (`WAF` / `AUTH` / `RBAC 5 chiều`) → Dịch vụ phân hệ → PostgreSQL Core + `approvals` + `rule_versions` + `audit_logs` (hash chain) → `event_outbox` (`INT-04`) & Google Workspace (`INT-02`). | [SAD Kiến trúc Tổng thể](../sad/01-kien-truc-tong-the.md) · [Bộ test case `TC-U16`](../traceability/bo-test-case-nghiem-thu.md) |

```mermaid
sequenceDiagram
    actor BD as "Kinh doanh / GMD (ACT-01/09)"
    actor WKR as "UV-01 & DT-A (ACT-08/06)"
    actor OPS as "ATS / Onsite / Hub (ACT-02/04/05)"
    actor FIN as "Tài chính / PM (ACT-10/12)"
    actor AUD as "Kiểm tra ĐL (ACT-13)"
    participant L3 as "NEVANTA L3 Core & PostgreSQL"

    BD->>L3: "UC-02/03/04: Duyệt JD v1 & Xuất bản Web"
    WKR->>L3: "UC-05/11: UV-01 nộp Web & DT-A/B gửi UV-03"
    OPS->>L3: "UC-06/15/07/09: Xác minh, Job Fit, Offer & Chốt D1"
    L3->>L3: "UC-16: Tạo placements, cohorts & lịch D30"
    OPS->>L3: "UC-17: Đối soát K03A/K03B tại D30"
    FIN->>L3: "UC-11/12/20: Chốt DT-A thắng, sinh phí chống trùng & khóa kỳ UC-22"
    AUD->>L3: "UC-29: Truy vết ngược read-only từ snapshot về chứng cứ gốc"
```
