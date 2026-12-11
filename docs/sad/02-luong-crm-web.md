# Luồng Nghiệp vụ Xuyên Hệ thống & Thiết kế 4 Lớp Phân hệ 1 (CRM) – Phân hệ 2 (Website)

**Phiên bản:** 1.0 · **Giai đoạn 1 · NECIMATECH GROUP**  
**Tài liệu liên quan:**
- Kiến trúc tổng thể SAD: [01-kien-truc-tong-the.md](./01-kien-truc-tong-the.md)
- Đặc tả SRS CRM & Website: [01-crm-danh-muc.md](../srs/01-crm-danh-muc.md), [02-website-tuyen-dung.md](../srs/02-website-tuyen-dung.md)
- Đặc tả Use Case nhóm CRM & Web: [01-nhom-crm-web.md](../use-cases/01-nhom-crm-web.md) · Kịch bản E2E U16: [05-kich-ban-e2e-u16.md](../use-cases/05-kich-ban-e2e-u16.md)
- Mô hình dữ liệu ERD Nhóm A: [01-erd-crm-web.md](../erd/01-erd-crm-web.md)
- Danh mục đầu vào chờ chốt: [danh-muc-muc-cho-chot.md](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Luồng Nghiệp vụ Xuyên Hệ thống (Mục 03 Đặc tả 0.1)

Toàn bộ vòng đời nghiệp vụ của NEVANTA L3 vận hành xuyên suốt qua **6 bước liên hoàn** từ lúc nhận nhu cầu khách hàng đến khi khóa kỳ báo cáo và đối soát thương mại (được kiểm chứng đầu-cuối qua kịch bản [UC-34 — E2E U16a/U16b](../use-cases/05-kich-ban-e2e-u16.md)):

```mermaid
flowchart LR
    S1["1. Nhận và xác minh\n(CRM: Kinh doanh, ACT-03)"] --> S2["2. Phân đơn và công bố\n(VMS và Website: Hub, GMD)"]
    S2 --> S3["3. Tiếp nhận và sàng lọc\n(ATS và Job Fit: Tuyển dụng)"]
    S3 --> S4["4. Phỏng vấn và nhận việc\n(ATS và D1: Onsite, Khách)"]
    S4 --> S5["5. Theo dõi và hỗ trợ\n(Việc làm: Hub, KD, ACT-03)"]
    S5 --> S6["6. Đối soát và khóa kỳ\n(Thương mại: TC, PM, ACT-13)"]
```

| Bước | Chủ trì tác nghiệp | Đầu ra và điểm bàn giao liên phân hệ |
| --- | --- | --- |
| **1. Nhận và xác minh** | Kinh doanh (`ACT-01`), Đầu mối VH (`ACT-03` / Nguyễn Công Hữu) | CRM lưu tài liệu JD nguồn trên Workspace, yêu cầu, ca làm, địa điểm (`sites`), nhu cầu tuyển mới/thay thế và phiên bản JD đã xác nhận (`jd_versions.lifecycle_status = CONFIRMED`). |
| **2. Phân đơn và công bố** | Điều phối Hub (`ACT-02`), GMD (`ACT-09`) | VMS lưu phân bổ theo hub và nguồn (`allocations`). Website nhận bản nháp chỉ chứa trường được phép công bố (`publication_drafts`) và xuất bản đa ngữ (`web_publications`). |
| **3. Tiếp nhận và sàng lọc** | Tuyển dụng (`ACT-04`) | ATS lập hồ sơ ứng tuyển (`applications`) gắn mã người (`persons`), phiên bản JD (`jd_version_id`) và nguồn (`referrals`). Job Fit (`UC-15`) cho kết quả giải thích từng tiêu chí qua View Whitelist và hỗ trợ xét lại có lý do. |
| **4. Phỏng vấn và nhận việc** | Tuyển dụng (`ACT-04`), Onsite (`ACT-05`), Khách hàng (`ACT-07`) | ATS ghi lịch hẹn, tình trạng có mặt, kết quả từng vòng và Offer. Khách hàng (`customer_contacts`) xác nhận ngày D1 thực tế qua nhập hộ `on_behalf_of`; L3 tạo lần việc (`placements`), nhóm D1 (`cohort_members`) và lịch mốc Dx (`checkpoints`). |
| **5. Theo dõi và hỗ trợ** | Điều phối Hub (`ACT-02`), Kinh doanh (`ACT-01`), `ACT-03` | Thu phản hồi hai phía (`checkpoint_observations`), lưu chứng cứ và ghi kết luận riêng `K03A` / `K03B` (`checkpoint_conclusions`). Vụ việc hỗ trợ/khiếu nại (`support_cases`) được phân công, cách ly quyền và theo dõi đóng/mở lại. |
| **6. Đối soát và khóa kỳ** | Kinh doanh (`ACT-01`), Tài chính (`ACT-10`), Trưởng dự án (`ACT-12`) | Đối soát phí theo phụ lục hợp đồng (`charges` với `entitlement_key` chống trùng), khóa riêng bản chốt `KPI` và `COMMERCIAL` (`period_snapshots`), lưu điều chỉnh sau khóa có phê duyệt và cho phép Kiểm tra độc lập (`ACT-13`) truy vết ngược. |

### Ba ngoại lệ bắt buộc xử lý xuyên phân hệ (Mục 03 Đặc tả 0.1)

1. **JD thay phiên bản khi đang tuyển (`CRM` → `Web` / `ATS` / `Job Fit`):** Khi đơn tuyển cập nhật JD từ `v1` lên `v2`, toàn bộ hồ sơ đã xử lý trước đó giữ nguyên tham chiếu `v1` trên lịch sử (`application_status_history`, `interview_appointments`). Việc chuyển hồ sơ đang mở sang `v2` (`UC-08`) phải có người có thẩm quyền phê duyệt (`application_jd_migrations`) và chạy lại Job Fit chỉ ở chế độ tham khảo.
2. **Hai nguồn gửi cùng một người (`Web` / `VMS` → `ATS` → `Thương mại`):** ATS giữ định danh người lao động chung (`persons`) sau khi xác minh/gộp (`UC-06`), trong khi VMS giữ nguyên từng lượt giới thiệu riêng (`referrals`) và mở hồ sơ tranh chấp nguồn (`source_disputes`, `UC-11`), tạm dừng khoản phí liên quan (`ON_HOLD`) cho đến khi có quyết định quy nguồn trước đối soát thương mại (`UC-12` → `UC-20`).
3. **Đến mốc Dx nhưng thiếu chứng cứ hoặc hai phía bất đồng (`Việc làm` → `Thương mại`):** Hệ thống giao việc xác minh (`tasks`), lưu đầy đủ quan sát từ cả hai phía và hiển thị trạng thái chờ (`PENDING_VERIFICATION` / `DISCREPANCY`) trong mẫu số đủ tuổi (`UC-17`). Dữ liệu đến sau ngày khóa kỳ đi theo luồng bản chốt điều chỉnh (`parent_snapshot_id`) có phê duyệt tại `UC-22`.

---

> **Quy ước thiết kế 4 lớp cho mọi phân hệ:**
> 1. **Module User Flow:** Hành trình thao tác của người dùng trên màn hình.
> 2. **Module Workflow:** Trạng thái nghiệp vụ, nhánh rẽ, phê duyệt (`Maker-checker`) và các điểm chờ chốt.
> 3. **Functional Flow:** Đặc tả thực thi chi tiết từng chức năng (`Input → Validate → Rules/Constraints → Output`).
> 4. **System Interaction Flow:** Sơ đồ tuần tự `User ↔ Frontend ↔ Backend ↔ Database / Workspace`.

---

## 2. Phân hệ 1 · CRM & Danh mục nền (`UC-01`, `UC-02`, `UC-03`, `UC-27`, `UC-36`)

### A. Module User Flow (Luồng người dùng)

```mermaid
flowchart LR
    U1["Đăng nhập Workbench"] --> U2["Danh sách Khách hàng và Nhà máy"]
    U2 --> U3["Tạo Khách / Site / Customer Contacts / Chiến dịch"]
    U3 --> U4["Bảng Đơn tuyển theo Hub"]
    U4 --> U5["Tạo Đơn và Soạn JD v1 nháp"]
    U5 --> U6["Gửi trình duyệt xác nhận JD"]
    U6 --> U7{"Đã xác nhận?"}
    U7 -->|"Có"| U8["Tạo Nháp tin công bố (allowed_fields)"]
    U7 -->|"Chỉnh sửa"| U5
    U8 --> U9["Chuyển sang GMD biên tập song ngữ"]

    U1 --> C1["Quản trị Danh mục nền (UC-27)"]
    C1 --> C2["Trình ACT-12 duyệt danh mục"]
    U1 --> K1["SPD nhập Baseline và Chỉ tiêu KPI (UC-36)"]
    K1 --> K2["ACT-03 rà soát và trình ACT-12 duyệt"]
```

### B. Module Workflow (Luồng nghiệp vụ)

- **Quản lý Khách hàng, Nhà máy & Chiến dịch (`UC-01`):** Tạo `customers` (kèm `pilot_status`, `data_sharing_scope`, `verification_source`), `sites` gắn `hub_id`, `customer_contacts` (tách biệt hoàn toàn khỏi tài khoản `users` nội bộ) và `campaigns`. Mọi thao tác bị chặn nếu ngoài phạm vi hub/khách được giao (`SEC-01`).
- **Tạo & xác nhận JD (`UC-02`, `ERD-07`):** Vòng đời `jd_versions.lifecycle_status` là `DRAFT` → `PENDING_CONFIRMATION` → `CONFIRMED` → `SUPERSEDED` / `EXPIRED`. Chỉ bản ghi phê duyệt tại `approvals` (`Maker-checker`: `approver_id <> requested_by`) mới được quyền cập nhật trạng thái `CONFIRMED`.
- **Cập nhật phiên bản JD (`CRM-04`):** Tạo phiên bản mới `v(n+1)` ở trạng thái `DRAFT`; **chỉ khi `v(n+1)` đạt `CONFIRMED`** thì bản `v(n)` mới chuyển sang `SUPERSEDED` (cập nhật `v(n).superseded_by = v(n+1).jd_version_id`), đồng thời phát gợi ý chuyển hồ sơ tại ATS (`UC-08`). Nếu `v(n+1)` bị từ chối hoặc đang nháp, `v(n)` vẫn giữ hiệu lực.
- **Đóng / Tạm dừng đơn tuyển (`CRM-04`):** Khi `requisitions.status` (`OPEN` ↔ `PAUSED` → `CLOSED`) chuyển sang `PAUSED` hoặc `CLOSED` → hệ thống tự động gọi thu hồi tin Web (`UC-04`), đóng/tạm dừng phân đơn VMS (`UC-10`) và đẩy mọi `referrals` đến muộn vào `exception_queue` (`UC-26`).
- **Tách bản công bố (`UC-03`):** Chỉ khởi tạo `publication_drafts` từ `jd_versions` đã `CONFIRMED`, bắt buộc lọc chỉ giữ các trường nằm trong `allowed_fields` công khai; chặn gửi duyệt nếu chứa đơn giá, tên nhà máy nhạy cảm chưa được phép hoặc ghi chú nội bộ.
- **Danh mục nền (`UC-27`) & Chỉ tiêu KPI (`UC-36`):** Danh mục ngừng sử dụng chỉ đánh dấu ngừng hiệu lực cho bản ghi mới, không xóa dữ liệu lịch sử. Chỉ tiêu `kpi_targets` của SPD (`ACT-17`) bắt buộc qua thẩm định `ACT-03` và phê duyệt `ACT-12` (ghi chú kỹ thuật `ERD-13`: cần bổ sung cột `kpi_targets.status` hoặc liên kết `approvals` để ẩn hoàn toàn chỉ tiêu chưa duyệt khỏi báo cáo chính thức `UC-22`).

> **[ĐÃ CHỐT (09/12/2026) — A01-3 · Phương án B]:** Anh Hữu (`ACT-03`) xác nhận/duyệt trực tiếp phiên bản JD (`UC-02` / `CRM-02`) không cần qua bước Trưởng dự án (`ACT-12`).
> **[ĐÃ CHỐT (11/12/2026) — A01-1, A01-2, A01-4, A05-6]** *(Mức: Chặn)*  
>   - *Thiết kế luồng hiện tại:* Dùng `approvals` + `approval_steps` cấu hình theo văn bản ủy quyền hiệu lực (`A08-3`) để không tự ý khóa cứng một phương án khi chưa được chốt.  
> - **`A01-4` (`GAP-14` — Dự phòng `ACT-03`):** Bắt buộc chỉ định ít nhất 01 tài khoản dự phòng chính thức cho `ACT-03` trong ma trận phân quyền trước khi chạy pilot.  
> - **`A01-1` & `A01-2`:** Chốt bộ SOP RPO, mẫu JD gốc, danh sách khách pilot và `data_sharing_scope` từng khách trước khóa đặc tả/pilot.  
> - **`A05-6`:** SPD (`ACT-17`) cung cấp dữ liệu nền (baseline) và bộ chỉ tiêu `kpi_targets` thực tế để trình `ACT-12` duyệt trước khi xuất báo cáo quý.

### C. Functional Flow (Luồng thực thi chức năng chính)

#### `FN-CRM-01` — Tạo, trình xác nhận và thay thế phiên bản JD (`UC-01`, `UC-02`) *(Kế thừa từ PTTK)*
- **Input:** `requisition_id` (hoặc payload tạo `requisitions` gắn `site_id`, `campaign_id`, `job_id`, `hiring_type`, `target_quantity`, `needed_by`), `source_doc_id` (trên Google Workspace), các trường JD chuẩn (`job_title`, `mandatory_requirements`, `shift_pattern`, `headcount`, `work_location`, `salary_min`, `salary_max`, `effective_at`, `effective_to`) và snapshot JSON `jd_content`.
- **Validate:**
  - Kiểm tra quyền 5 chiều `SEC-01` theo `hub_id` và `customer_id` được giao.
  - Kiểm tra `source_doc_id` tồn tại trong `workspace_documents` với `permission_status` hợp lệ và `job_id` thuộc `job_catalog` đang hiệu lực.
  - Nếu là bước duyệt (`approvals`): kiểm tra `approval_steps.approver_id <> approvals.requested_by` (`Maker-checker`).
- **Rules / Constraints:**
  - Tạo `jd_versions` với `version_no` tăng tuần tự, `lifecycle_status = DRAFT`; khi gửi duyệt chuyển `PENDING_CONFIRMATION` và sinh `approvals (object_type = 'JD_VERSION', approval_status = 'PENDING')`.
  - Khi `approvals` chuyển `APPROVED`: cập nhật `jd_versions` mới sang `CONFIRMED`; nếu tồn tại phiên bản trước `v(n)` đang `CONFIRMED` thì chuyển `v(n)` sang `SUPERSEDED` và gán `v(n).superseded_by = v(n+1).jd_version_id`.
  - Khi `requisitions.status` chuyển `PAUSED`/`CLOSED`: phát sự kiện nội bộ gọi `FN-WEB-02` thu hồi `web_publications`, gọi `FN-VMS-01` đóng `allocations` và đánh dấu điều phối referral trễ sang `exception_queue`.
- **Output:** Trả về `jd_version_id`, ghi `jd_change_history` (lưu `old_value`, `new_value`, `reason`, `changed_by`) và `audit_logs`.

#### `FN-CRM-02` — Tách bản JD gốc nội bộ và tạo nháp tin công bố (`UC-03`) *(Kế thừa từ PTTK)*
- **Input:** `jd_version_id`, danh sách trường công khai cho phép (`allowed_fields`), `created_by`.
- **Validate:**
  - Bắt buộc `jd_versions.lifecycle_status = CONFIRMED`.
  - Đối chiếu whitelist trường công khai; từ chối ngay nếu payload cố đưa trường nội bộ bị cấm (đơn giá khách hàng, ghi chú nội bộ, tên nhà máy chưa cho phép công bố).
- **Rules / Constraints:**
  - Tách hoàn toàn bản ghi `publication_drafts` khỏi bản gốc `jd_versions` (`jd_version_id` FK cố định); không sao chép các trường nội bộ vào bản nháp.
- **Output:** Tạo `publication_drafts` (`draft_status = SUBMITTED`), ghi `audit_logs` và đưa vào hàng chờ biên tập của GMD (`ACT-09`) tại Phân hệ 2.

#### `FN-CRM-03` — Quản lý Danh mục nền & Phê duyệt Chỉ tiêu KPI SPD (`UC-27`, `UC-36`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:**
  - Nhánh Danh mục nền (`UC-27`): dữ liệu `job_catalog`, `skills_catalog`, `departments`, `positions`, `classification_levels` (kèm thao tác tạo mới hoặc ngừng hiệu lực).
  - Nhánh Chỉ tiêu SPD (`UC-36`): `hub_id`, `customer_id`, `kpi_code`, `target_value`, `period_code`, `effective_at`.
- **Validate:**
  - `UC-27`: Tách quyền thao tác danh mục nghề/kỹ năng (`ACT-03`) với danh mục tổ chức/cấp phân loại (`ACT-14`). Nếu đối tượng danh mục đã gắn dữ liệu lịch sử (`requisitions`, `passport_skills`, `users`), cấm xóa vật lý (`DELETE`), chỉ cho phép chuyển `status = INACTIVE`.
  - `UC-36`: Kiểm tra `ACT-17` nhập liệu, `ACT-03` thẩm định, `ACT-12` phê duyệt (`Maker-checker` không trùng tài khoản). Kiểm tra `hub_id`, `customer_id` và `period_code` hợp lệ.
- **Rules / Constraints:**
  - `UC-27` và `UC-36` tách biệt hoàn toàn hai luồng quản trị dữ liệu nền kỹ thuật/nghiệp vụ với chỉ tiêu kế hoạch SPD.
  - Chỉ tiêu `kpi_targets` chưa đạt trạng thái `APPROVED` qua `approvals` bị chặn hiển thị trên báo cáo chính thức và bản chốt kỳ `QUARTERLY_KPI` (`UC-22`).
- **Output:** Trả về mã danh mục / `target_id` đã phê duyệt, đồng bộ danh mục dùng chung cho ATS, VMS, Hộ chiếu, Thương mại và ghi `audit_logs`.

### D. System Interaction Flow (Tương tác hệ thống)

#### Luồng 1 · Tạo, xác nhận và thay thế phiên bản JD (`UC-02`)
```mermaid
sequenceDiagram
    actor BD as Kinh doanh - ACT-01
    actor REV as Đầu mối VH hoặc PM - ACT-03/12
    participant FE as Workbench UI
    participant BE as CRM và Approval Service
    participant DB as PostgreSQL

    BD->>FE: Tạo JD v2 từ tài liệu Workspace và bấm Gửi duyệt
    FE->>BE: POST /jd-versions/submit (requisition_id, source_doc_id)
    BE->>DB: Kiểm tra workspace_documents và quyền SEC-01
    BE->>DB: INSERT jd_versions (v2, PENDING_CONFIRMATION) và approvals (PENDING)
    BE-->>FE: Trả về v2 ở trạng thái PENDING_CONFIRMATION (v1 vẫn CONFIRMED)

    REV->>FE: Mở màn hình so sánh v1 vs v2 và bấm Duyệt
    FE->>BE: POST /approvals/decide (APPROVED)
    BE->>DB: Kiểm tra Maker-Checker (approver_id != requested_by)
    BE->>DB: UPDATE jd_versions v2 = CONFIRMED, v1 = SUPERSEDED
    BE->>DB: INSERT jd_change_history và audit_logs
    BE-->>FE: Xác nhận v2 thành công và phát gợi ý chuyển hồ sơ UC-08
```

#### Luồng 2 · Tách nháp công bố (`UC-03`) và Duyệt chỉ tiêu KPI (`UC-36`)
```mermaid
sequenceDiagram
    actor BD as Kinh doanh - ACT-01
    actor SPD as SPD - ACT-17
    actor OPS as Đầu mối VH - ACT-03
    actor PM as Trưởng dự án - ACT-12
    participant BE as CRM và Catalog Service
    participant DB as PostgreSQL

    BD->>BE: POST /publication-drafts (jd_version_id, allowed_fields)
    BE->>DB: Kiểm tra jd_versions = CONFIRMED và lọc trường nội bộ
    BE->>DB: INSERT publication_drafts và chuyển hàng chờ GMD

    SPD->>BE: POST /kpi-targets (hub_id, customer_id, period_code, target_value)
    BE->>DB: INSERT kpi_targets (chờ duyệt) và approvals (PENDING)
    OPS->>BE: POST /approval-steps/review (RECOMMENDED)
    PM->>BE: POST /approval-steps/approve (APPROVED)
    BE->>DB: Kiểm tra Maker-Checker và mở khóa hiển thị kpi_targets trên UC-22
```

---

## 3. Phân hệ 2 · Website Việt–Anh & Tiếp nhận Ứng tuyển (`UC-04`, `UC-05`)

### A. Module User Flow (Luồng người dùng)

```mermaid
flowchart LR
    subgraph GMD["Luồng GMD, Pháp chế và Trưởng dự án (UC-04)"]
        G1["Hàng chờ Nháp công bố (publication_drafts)"] --> G2["Soạn song ngữ VI-EN chung content_group_id"]
        G2 --> G3["Gắn tài sản web_assets có hạn bản quyền"]
        G3 --> G4{"Có điều khoản pháp lý / I18?"}
        G4 -->|"Có"| G5["Gửi Pháp chế (ACT-11) rà soát"]
        G4 -->|"Không"| G6["Trình Trưởng dự án (ACT-12) duyệt"]
        G5 --> G6
        G6 --> G7["Xuất bản web_publications và kiểm tra sau đăng"]
        G7 --> G8["Thu hồi / Thay thế / Tự động ẩn khi hết hạn"]
    end

    subgraph Cand["Luồng Ứng viên công khai (UC-05)"]
        W1["Truy cập Website và chọn VI hoặc EN"] --> W2["Xem tin tuyển đang PUBLISHED"]
        W2 --> W3["Đọc thông báo I18 và Tick Consent"]
        W3 --> W4["Điền form và đính kèm CV"]
        W4 --> W5["Nhận mã biên nhận receipt_id"]
    end
```

### B. Module Workflow (Luồng nghiệp vụ)

- **Biên tập, rà soát, duyệt & xuất bản/thu hồi (`UC-04`):**
  - Vòng đời `web_publications.publication_status`: `DRAFT` → `IN_REVIEW` → `APPROVED` → `PUBLISHED` → `SUPERSEDED` / `REVOKED` / `EXPIRED` (hoặc `PUBLISH_FAILED`).
  - Hỗ trợ cả tin tuyển gắn `publication_drafts` (`draft_id` FK) lẫn trang nội dung tĩnh Việt–Anh (`draft_id` nullable). Hai bản dịch VI và EN liên kết qua `content_group_id`.
  - Khi phát hành bản mới bị lỗi (`PUBLISH_FAILED`): hệ thống **giữ nguyên bản `PUBLISHED` gần nhất còn hiệu lực**; nếu bản cũ đã thu hồi hoặc quá `valid_to` / hết hạn bản quyền `web_assets.rights_expire_at`, hệ thống tự động ẩn nội dung và cảnh báo GMD (`UC-31`).
  - Khi đơn tuyển đóng/tạm dừng tại `UC-02`: tự động thu hồi (`REVOKED`) các `web_publications` tương ứng và ngừng nhận hồ sơ ngay lập tức.
- **Tiếp nhận ứng tuyển trực tuyến (`UC-05`, `INT-01`):**
  - Kiểm tra điều kiện tin `web_publications`: `publication_status = PUBLISHED` và `now() <= valid_to`.
  - Kiểm tra chống lạm dụng tại biên: Rate Limit, xác thực chống bot (CAPTCHA/token), kiểm tra định dạng/dung lượng và quét mã độc tệp đính kèm.
  - Lưu consent (`consents` với `notice_version`, `person_id` nullable trước xác minh theo `ERD-10`) và lưu hồ sơ tiếp nhận (`application_submissions` với `receipt_idempotency_key` chống trùng), lưu tệp vào vùng nội bộ Secure Vault (tuyệt đối không lưu tại vùng công khai).

> **[ĐÃ CHỐT (09/12/2026) — A07-1 & A07-2]** *(Mức: Chặn)*  
> - **`A07-2` (`GAP-05` — Phạm vi `I22` & `I23`):** Chưa chốt dứt điểm ranh giới cổng ứng viên:
>   - *Phương án A (nhất quán `UC 0.3`):* Giai đoạn 1 Website chỉ công bố nội dung/tin tuyển và nhận biểu mẫu ứng tuyển công khai (`UC-05`), **không có chức năng đăng nhập ứng viên/NLĐ**; mọi thao tác sau tuyển do nhân viên nhập hộ `on_behalf_of`.
>   - *Phương án B:* Bổ sung cổng đăng nhập để ứng viên tự tra cứu/cập nhật hồ sơ ngay trong Giai đoạn 1 (sẽ làm thay đổi kiến trúc xác thực cho đối tượng ngoài trên `WEB`, `ATS`, `SEC`).
>   - Đồng thời chốt bộ tiêu chí khả dụng, thiết bị, trình duyệt và băng thông cho thiết bị onsite và web song ngữ (`I23`, `OPS-06`).  
> - **`A07-1`:** GMD & POD (`ACT-09`) chốt tên miền, tài sản thương hiệu/bản quyền (`web_assets`), danh mục trang tĩnh/động, cách thể hiện quan hệ NECIMATECH GROUP và danh sách trường công khai `allowed_fields` trước thiết kế UI chi tiết và xuất bản.

> **Làm rõ kỹ thuật `GAP-13` (`event_outbox` ở `UC-05`) & `ERD-10` (`consents.person_id`):**  
> - **`GAP-13`:** `UC 0.3` Phụ lục 7.1 liệt kê bảng `event_outbox` ở `UC-05`, trong khi `PTTK` `FN-WEB-01` chỉ ghi trực tiếp `consents` + `application_submissions`. Thiết kế chuẩn hóa như sau: nếu Website gọi **đồng bộ API `INT-01`** trực tiếp tới ATS Intake thì không cần tạo `event_outbox`; nếu triển khai **bất đồng bộ** (phát sự kiện `SUBMISSION_RECEIVED` sang hàng đợi xử lý/thông báo ATS), backend ghi `event_outbox` trong cùng transaction DB với `consents` và `application_submissions`.  
> - **`ERD-10`:** Do `UC-05` diễn ra trước khi ATS xác minh/tạo `person_id` (`UC-06`), quan hệ `persons o|--o{ consents` là quan hệ tùy chọn (`consents.person_id` cho phép `NULL` cho đến khi `UC-06` hoàn tất đối chiếu định danh và gán lại `person_id`).

### C. Functional Flow (Luồng thực thi chức năng chính)

#### `FN-WEB-01` — Tiếp nhận hồ sơ ứng tuyển công khai `INT-01` (`UC-05`) *(Kế thừa từ PTTK, làm rõ `GAP-13` & `ERD-10`)*
- **Input:** `publication_id`, `locale` (`vi` / `en`), `receipt_idempotency_key`, `notice_version`, `submitted_payload` (JSON thông tin ứng viên), tệp đính kèm (CV/chứng chỉ).
- **Validate:**
  - Lớp biên Edge/WAF: kiểm tra Rate Limit, Bot Token/CAPTCHA, định dạng tệp, giới hạn dung lượng và quét mã độc.
  - Lớp nghiệp vụ `INT-01`: kiểm tra `web_publications.publication_status = PUBLISHED` và `now() <= valid_to`. Nếu tin đã đóng/thu hồi/hết hạn → từ chối ngay (`410/409`) với thông báo rõ ràng.
  - Kiểm tra `notice_version` khớp phiên bản thông báo `I18` hiện hành và người nộp đã tích đồng ý (`consent`).
- **Rules / Constraints:**
  - Kiểm tra `application_submissions.receipt_idempotency_key`: nếu đã tồn tại → trả ngay `receipt_id` trước đó (idempotent, không nhân bản bản ghi).
  - Nếu là giao dịch mới: lưu tệp cá nhân vào Secure Vault nội bộ (không lưu tại public storage); tạo `consents` (`person_id = NULL` trước khi xác minh danh tính theo `ERD-10`, ghi `notice_version`, `granted_at`); tạo `application_submissions` (gắn `publication_id`, `jd_version_id`, `consent_id`, `source_channel = WEB_PUBLIC`, `verification_status = PENDING`, sinh `receipt_id`).
  - *(Xử lý `GAP-13`)*: Tùy chế độ triển khai, nếu sử dụng phát sự kiện bất đồng bộ sang ATS/thông báo, ghi thêm bản ghi `event_outbox (event_type = 'SUBMISSION_RECEIVED', target_system = 'ATS')` trong cùng transaction.
- **Output:** Trả về `receipt_id` và mã tương quan (`correlation_id`) cho Website hiển thị tới ứng viên; đẩy lượt nộp vào hàng chờ tiếp nhận ATS (`UC-06`).

#### `FN-WEB-02` — Biên tập, duyệt, xuất bản và thu hồi tin Website song ngữ (`UC-04`) `[Mã định danh cấu trúc đề xuất mới]`
- **Input:** `draft_id` (từ `UC-03`, hoặc `NULL` nếu là trang tĩnh), `content_group_id`, cặp nội dung `locale` (`vi`, `en`), `title`, `body`, danh sách `web_assets` (`asset_url`, `usage_rights`, `rights_expire_at`), `valid_to`.
- **Validate:**
  - Kiểm tra `draft_id` (nếu có) chỉ chứa trường thuộc `allowed_fields` của `jd_versions` đã `CONFIRMED`.
  - Kiểm tra mọi `web_assets` gắn kèm còn thời hạn bản quyền (`rights_expire_at > now()`) và có `usage_rights` hợp lệ.
  - Kiểm tra luồng duyệt: nếu nội dung có điều khoản pháp lý/`I18`, bắt buộc qua bước thẩm định của Pháp chế (`ACT-11`) trước khi trình Trưởng dự án (`ACT-12`) duyệt phát hành (`Maker-checker`).
- **Rules / Constraints:**
  - Khi phát hành bản mới thành công (`PUBLISHED`): chuyển bản đang `PUBLISHED` trước đó của cùng `(content_group_id, locale)` sang `SUPERSEDED` và ghi `publication_events (event_type = 'PUBLISHED')`.
  - Nếu xuất bản lỗi (`PUBLISH_FAILED`): giữ nguyên bản `PUBLISHED` gần nhất còn hiệu lực; trường hợp bản cũ đã hết hạn hoặc bị thu hồi → ẩn ngay tin trên cổng công khai và gửi cảnh báo cho GMD (`ACT-09`).
  - Khi nhận lệnh thu hồi thủ công, lệnh đóng/tạm dừng đơn từ `UC-02`, hoặc Scheduler báo hết hạn (`valid_to` / `rights_expire_at`): cập nhật `publication_status = REVOKED` (hoặc `EXPIRED`), ghi `revoked_at`, tạo `publication_events` và vô hiệu hóa cache công khai ngay lập tức.
- **Output:** Trả về `publication_id`, trạng thái `web_publications` hiện hành và lưu đầy đủ vết trong `publication_events` + `audit_logs`.

### D. System Interaction Flow (Tương tác hệ thống)

#### Luồng 1 · Ứng viên nộp hồ sơ trực tuyến (`UC-05` — `FN-WEB-01`)
```mermaid
sequenceDiagram
    actor WKR as Ứng viên - ACT-08
    participant WEB as Website Public UI
    participant WAF as Edge / Anti-Abuse
    participant BE as L3 Intake API - INT-01
    participant DB as PostgreSQL và Secure Vault

    WKR->>WEB: Chọn VI hoặc EN, xem tin, tick Consent I18 và Gửi hồ sơ
    WEB->>WAF: POST /public/apply (publication_id, idempotency_key, notice_version, file)
    WAF->>WAF: Kiểm tra Rate Limit, Bot Token và Quét mã độc tệp
    WAF->>BE: Chuyển tiếp yêu cầu hợp lệ
    BE->>DB: Kiểm tra web_publications (PUBLISHED và now <= valid_to)
    BE->>DB: Kiểm tra application_submissions.receipt_idempotency_key
    alt Giao dịch mới chưa tồn tại
        BE->>DB: Lưu tệp vào Secure Vault (vùng nội bộ)
        BE->>DB: INSERT consents (person_id=NULL) và application_submissions (receipt_id)
        opt Chế độ bất đồng bộ GAP-13
            BE->>DB: INSERT event_outbox (SUBMISSION_RECEIVED)
        end
    end
    BE-->>WEB: 200 OK (receipt_id, correlation_id)
    WEB-->>WKR: Hiển thị xác nhận đã tiếp nhận và Mã biên nhận
```

#### Luồng 2 · Biên tập, duyệt, xuất bản và thu hồi tin Website (`UC-04` — `FN-WEB-02`)
```mermaid
sequenceDiagram
    actor GMD as GMD/Biên tập - ACT-09
    actor LEG as Pháp chế - ACT-11
    actor PM as Trưởng dự án - ACT-12
    participant BE as Web Publishing Service
    participant DB as PostgreSQL
    participant PUB as Public Read Cache

    GMD->>BE: Tạo nội dung VI-EN (content_group_id) và gắn web_assets
    BE->>DB: INSERT web_contents (DRAFT) và web_assets
    opt Nội dung có điều khoản pháp lý
        GMD->>BE: Gửi rà soát Pháp chế
        LEG->>BE: Xác nhận nội dung hợp lệ (IN_REVIEW)
    end
    GMD->>BE: Trình duyệt xuất bản
    BE->>DB: INSERT approvals (PENDING)
    PM->>BE: POST /approvals/decide (APPROVED)
    BE->>DB: Kiểm tra Maker-Checker và hiệu lực web_assets
    alt Xuất bản thành công
        BE->>DB: UPDATE bản cũ = SUPERSEDED, bản mới = PUBLISHED
        BE->>DB: INSERT publication_events (PUBLISHED) và audit_logs
        BE->>PUB: Đồng bộ tin công khai mới
    else Xuất bản lỗi PUBLISH_FAILED
        BE->>DB: Ghi publication_events (PUBLISH_FAILED) và cảnh báo GMD
        Note over PUB: Giữ nguyên bản PUBLISHED cũ nếu chưa hết hạn/thu hồi
    end
```
