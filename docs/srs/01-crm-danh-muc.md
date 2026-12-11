# SRS 01 · Khách hàng, Đơn tuyển CRM & Danh mục nền (`CRM-01..04`)

**Nguồn hợp nhất:** `NEVANTA_DAC_TA_HE_THONG_L3.md` (Mục 04) · `NEVANTA_USE_CASES_L3.md` (`UC-01`, `UC-02`, `UC-03`, `UC-08`, `UC-27`, `UC-36`, Mục 2–3) · `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (Mục 2.1, 3.1)  
**Tài liệu liên quan:** [Use Case Nhóm CRM & Web](../use-cases/01-nhom-crm-web.md) · [SAD Luồng CRM & Web](../sad/02-luong-crm-web.md) · [ERD Nhóm A (CRM & Web)](../erd/01-erd-crm-web.md) · [Ma trận Truy vết](../traceability/ma-tran-truy-vet.md) · [Danh mục Mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phạm vi & Người dùng chính

- **Người dùng chính:** Kinh doanh (`ACT-01`), Điều phối Hub (`ACT-02`), Đầu mối nghiệp vụ / Vận hành (`ACT-03` — hiện gán ông Nguyễn Công Hữu), Trưởng dự án (`ACT-12`), cùng IT Admin (`ACT-14`) & SPD (`ACT-17`) cho danh mục nền và chỉ tiêu KPI.
- **Sở hữu dữ liệu (Write Owner):** CRM sở hữu hồ sơ khách hàng (`customers`), nhà máy/địa điểm (`sites`), người liên hệ xác nhận phía khách (`customer_contacts`), chiến dịch (`campaigns`), đơn tuyển (`requisitions`), phiên bản JD (`jd_versions`), lịch sử thay đổi JD (`jd_change_history`), danh mục nghề/kỹ năng (`job_catalog`, `skills_catalog`) và bản nháp công bố (`publication_drafts`).
- **Use Case liên kết:** `UC-01`, `UC-02`, `UC-03`, `UC-08` *(khi JD đổi phiên bản)*, `UC-27` *(danh mục nền IT & nghiệp vụ)*, `UC-36` *(quản lý & phê duyệt chỉ tiêu KPI của SPD)*.

---

## 2. Đặc tả Yêu cầu Chức năng (`CRM-01..04`)

| Mã | Hành vi hệ thống cần có | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **CRM-01** | Tạo khách (`customers`), nhà máy (`sites`) và chiến dịch (`campaigns`) theo mã riêng. Ghi hub, đầu mối (`customer_contacts`), nguồn xác minh (`verification_source`), tình trạng khách pilot (`pilot_status`) và khả năng chia sẻ dữ liệu (`data_sharing_scope`). Quyền xem theo phạm vi được giao; `customer_contacts` tách biệt hoàn toàn với tài khoản người dùng nội bộ (`users`). | `UC-01` | `U01` |
| **CRM-02** | Tạo phiên bản JD (`jd_versions`) từ tài liệu khách gửi (lưu tài liệu nguồn trên Google Workspace `workspace_documents`). Ghi vị trí, nhiệm vụ, điều kiện bắt buộc, ca, nơi làm, lương/phúc lợi, số lượng, tuyển mới/thay thế, ngày cần và hiệu lực (`effective_at` / `effective_to`). Phê duyệt xác nhận trước khi dùng để tuyển theo quy trình `Maker-checker`. | `UC-02` | `U01` |
| **CRM-03** | Duy trì bản gốc nội bộ (`jd_versions`) và bản tin dự kiến công bố (`publication_drafts`) riêng. Chỉ chuyển các trường được phép công khai (`allowed_fields`) sang luồng duyệt Website (`UC-04`). Lưu liên kết bản tin với đúng `jd_version_id` cụ thể; chặn gửi duyệt nếu bản nháp chứa thông tin nội bộ chưa được phép công bố. | `UC-03` | `U01`, `U10` |
| **CRM-04** | Ghi thay đổi chỉ tiêu, tạm dừng, đóng hoặc thay phiên bản JD (`jd_change_history`). ATS/VMS/Website đồng bộ thấy trạng thái mới: khi `requisitions.status` chuyển `PAUSED`/`CLOSED`, tự động thu hồi tin công khai (`UC-04`), đóng các phân đơn VMS đang mở (`UC-10`) và đẩy mọi lượt giới thiệu gửi đến sau thời điểm đóng vào hàng chờ ngoại lệ (`UC-26`). Hồ sơ trước đó vẫn truy được trạng thái và điều kiện hiệu lực (`jd_version_id`) tại thời điểm tác nghiệp; chuyển sang điều kiện mới đi qua `UC-08`. | `UC-02`, `UC-04`, `UC-08`, `UC-10` | `U01` |

> **[ĐÃ CHỐT (09/12/2026) — A01-3 · Phương án B]:** Anh Hữu (`ACT-03`) xác nhận/duyệt JD (`CRM-02` / `UC-02`) trực tiếp không cần qua bước Trưởng dự án (`ACT-12`).

> **[ĐÃ CHỐT (11/12/2026) — A01-1, A01-2 & A01-4]:**
> - `A01-1`: Chuẩn hóa bộ SOP RPO và mẫu JD gốc trước khóa đặc tả cuối.
> - `A01-2`: Chốt danh sách tối thiểu `2` khách hàng / `2` nhà máy / `2` hub pilot, `pilot_status` và `data_sharing_scope` trước khi bật dữ liệu thật.
> - `A01-4`: Bắt buộc chỉ định ít nhất `01` nhân sự dự phòng chính thức cho `ACT-03` (ông Nguyễn Công Hữu) trong ma trận phân quyền trước khi vận hành pilot.

---

## 3. Danh mục nền (`UC-27`) & Chỉ tiêu KPI SPD (`UC-36`)

- **Quản trị danh mục nền (`UC-27`):** Tách biệt hoàn toàn quản trị danh mục nền kỹ thuật/nghiệp vụ (`job_catalog`, `skills_catalog`, `departments`, `positions`, `classification_levels` do `ACT-14` và `ACT-03` lập, `ACT-12` duyệt) với nhập chỉ tiêu KPI của SPD (`UC-36`). Danh mục đã gắn dữ liệu lịch sử chỉ đánh dấu `Ngừng hiệu lực` với bản ghi mới, không xóa lịch sử.
- **Quản lý & phê duyệt chỉ tiêu KPI (`UC-36`):** SPD (`ACT-17`) nhập dữ liệu nền (`baseline`) và `kpi_targets` theo kỳ, hub và khách hàng → Đầu mối nghiệp vụ (`ACT-03`) thẩm định → Trưởng dự án (`ACT-12`) phê duyệt. Chỉ tiêu chưa được duyệt tuyệt đối không hiển thị trên báo cáo chính thức theo quý (`UC-22`).

---

## 4. Trạng thái và Trình tự Thao tác Chuẩn

1. **Vòng đời phiên bản JD (`jd_versions.lifecycle_status`):**  
   `DRAFT` → `PENDING_CONFIRMATION` → `CONFIRMED` → `SUPERSEDED` / `EXPIRED` *(đồng bộ thêm `PENDING_CONFIRMATION` từ `Use Case 0.3` và `PTTK` vào enum chuẩn ERD)*.
   - Chỉ luồng duyệt tập trung (`approvals`) được phép cập nhật `jd_versions.lifecycle_status`.
   - Khi sửa nội dung JD: tạo phiên bản mới `v(n+1)` ở trạng thái `DRAFT` và đi qua cùng luồng xác nhận. **Chỉ khi `v(n+1)` đạt `CONFIRMED`**, hệ thống mới đánh dấu bản `v(n)` cũ là `SUPERSEDED` (`superseded_by = v(n+1)`) và gợi ý chuyển hồ sơ tại `UC-08`. Nếu bản mới bị từ chối hoặc còn `DRAFT`/`PENDING_CONFIRMATION`, bản cũ vẫn giữ nguyên hiệu lực.
2. **Vòng đời đơn tuyển (`requisitions.status`):**  
   `OPEN` ↔ `PAUSED` → `CLOSED`.
3. **Kiểm soát bản công bố (`CRM-03` & `WEB-02`):**  
   Quyền công bố bản tin lên Website được kiểm soát riêng tại [SRS 02 · Website Tuyển dụng](./02-website-tuyen-dung.md) (`WEB-02`, `UC-04`).

---

## 5. Màn hình & Bằng chứng Bàn giao

- **Màn hình đề xuất:** Danh sách khách hàng & nhà máy (`customers`, `sites`, `customer_contacts`), bảng đơn tuyển theo hub (`requisitions`), chi tiết JD có lịch sử phiên bản (`jd_versions`, `jd_change_history`), màn hình so sánh `v1` vs `v2`, màn hình rà soát trường công bố (`publication_drafts`), quản trị danh mục nền (`UC-27`) và bảng chỉ tiêu KPI (`UC-36`).
- **Bằng chứng nghiệm thu (`U01`):** Thử thay JD từ `v1` sang `v2` khi có hồ sơ đang xử lý (hồ sơ cũ giữ tham chiếu `v1`, chuyển `v2` qua phê duyệt `UC-08`), đóng/tạm dừng đơn làm tự động thu hồi tin Website và đóng phân đơn VMS, đồng thời đối chiếu bản tin công bố với đúng phiên bản JD được duyệt mà không lộ trường nội bộ. Xem chi tiết test case tại [Bộ Test Case Nghiệm thu](../traceability/bo-test-case-nghiem-thu.md).

*Nguồn đối chiếu gốc: S1 mục 3, 11–12 và 16; S2 `I06–I09`, `I16`; S3 `W01/W03/W08`.*
