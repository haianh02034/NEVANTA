# ERD Nhóm A · CRM & Website Tuyển dụng (`01-erd-crm-web`)

**Phân hệ:** Nhóm A — Khách hàng, Nhà máy, Hub, Đơn tuyển, Phiên bản JD & Website Việt–Anh  
**Thống kê mô hình:** **13 thực thể bản địa** · **21 quan hệ** (`21` gốc + `0` bổ sung) · `3` thực thể biên tham chiếu (`External Stub`, không tính vào tổng thực thể Nhóm A)  
**Mã liên kết:** `CRM-01..04`, `WEB-01..04` · `UC-01..05`, `UC-27` · **Tài liệu liên quan:** [Tổng quan ERD](./00-erd-tong-quan.md) · [SRS CRM](../srs/01-crm-danh-muc.md) · [SRS Website](../srs/02-website-tuyen-dung.md) · [SAD Luồng CRM & Web](../sad/02-luong-crm-web.md) · [Ràng buộc DDL](./08-rang-buoc-csdl-ddl.md)

---

## 1. Sơ đồ ERD Chuẩn hóa (Mermaid `erDiagram`)

> **Lưu ý đọc sơ đồ:**
> - Nhóm **Native Entities** chứa đủ `13` thực thể thuộc Nhóm A với nguyên vẹn toàn bộ cột từ `code-mermaid-diagram.md` (đã đồng bộ chú thích `jd_versions.lifecycle_status` bổ sung `PENDING_CONFIRMATION` theo `ERD-07`).
> - Nhóm **External Stubs** (`job_catalog`, `workspace_documents`, `approvals`) chỉ đóng vai trò điểm nối khóa ngoại liên phân hệ để sơ đồ biên dịch độc lập, không tính vào số lượng thực thể của Nhóm A.

```mermaid
erDiagram

    %% =====================================================
    %% A - CRM & WEBSITE (13 NATIVE ENTITIES, 21 EDGES)
    %% =====================================================

    hubs {
        uuid hub_id PK
        string hub_code UK
        string hub_name
        string region
        string status
        datetime created_at
        datetime updated_at
    }

    customers {
        uuid customer_id PK
        string customer_code UK
        string customer_name
        string customer_type
        string pilot_status
        string data_sharing_scope
        string primary_contact
        string verification_source
        string status
        datetime created_at
        datetime updated_at
    }

    customer_contacts {
        uuid contact_id PK
        uuid customer_id FK
        uuid site_id FK
        string full_name
        string role_title
        string phone
        string email
        string status
        datetime created_at
        datetime updated_at
    }

    sites {
        uuid site_id PK
        uuid customer_id FK
        uuid hub_id FK
        string site_code
        string site_name
        string address
        string status
        datetime created_at
        datetime updated_at
    }

    campaigns {
        uuid campaign_id PK
        uuid customer_id FK
        uuid hub_id FK
        string campaign_code UK
        string campaign_name
        date start_date
        date end_date
        string status
        datetime created_at
        datetime updated_at
    }

    requisitions {
        uuid requisition_id PK
        uuid site_id FK
        uuid campaign_id FK
        uuid job_id FK
        string requisition_code UK
        string title
        string hiring_type
        int target_quantity
        date needed_by
        string status
        datetime opened_at
        datetime closed_at
        datetime created_at
        datetime updated_at
    }

    jd_versions {
        uuid jd_version_id PK
        uuid requisition_id FK
        uuid job_id FK
        uuid source_doc_id FK "workspace_documents"
        uuid superseded_by FK "jd_versions"
        uuid approval_id FK
        int version_no
        string job_title
        text mandatory_requirements
        string shift_pattern
        int headcount
        string work_location
        decimal salary_min
        decimal salary_max
        string lifecycle_status "DRAFT / PENDING_CONFIRMATION / CONFIRMED / SUPERSEDED / EXPIRED"
        json jd_content "snapshot"
        datetime approved_at
        datetime effective_at
        datetime effective_to
        datetime received_at
        datetime created_at
        datetime updated_at
    }

    jd_change_history {
        uuid change_id PK
        uuid requisition_id FK
        uuid jd_version_id FK
        uuid changed_by FK
        string change_type
        json old_value
        json new_value
        string reason
        datetime changed_at
    }

    publication_drafts {
        uuid draft_id PK
        uuid jd_version_id FK
        uuid created_by FK
        string draft_status
        json allowed_fields
        datetime submitted_at
        datetime created_at
        datetime updated_at
    }

    web_contents {
        uuid content_id PK
        uuid draft_id FK "nullable for static pages"
        string content_group_id
        string locale
        string title
        text body
        string status
        int content_version
        datetime created_at
        datetime updated_at
    }

    web_assets {
        uuid asset_id PK
        uuid content_id FK
        string asset_url
        string asset_type
        string usage_rights
        datetime rights_expire_at
        datetime created_at
        datetime updated_at
    }

    web_publications {
        uuid publication_id PK
        uuid content_id FK
        string locale
        string channel
        string publication_status
        datetime published_at
        datetime valid_to
        datetime revoked_at
        datetime created_at
        datetime updated_at
    }

    publication_events {
        uuid publication_event_id PK
        uuid publication_id FK
        uuid actor_id FK
        string event_type
        string reason
        datetime occurred_at
    }

    %% External Stubs (Tham chiếu liên phân hệ - không tính vào 13 thực thể Nhóm A)
    job_catalog {
        uuid job_id PK "External ref -> Nhóm D"
    }

    workspace_documents {
        uuid workspace_document_id PK "External ref -> Nhóm G"
    }

    approvals {
        uuid approval_id PK "External ref -> Nhóm G"
    }

    %% 21 Original Relationships
    hubs ||--o{ sites : operates
    hubs ||--o{ campaigns : runs
    customers ||--o{ sites : owns
    customers ||--o{ customer_contacts : has
    sites o|--o{ customer_contacts : stationed_at
    customers ||--o{ campaigns : sponsors
    sites ||--o{ requisitions : receives
    campaigns o|--o{ requisitions : groups
    job_catalog ||--o{ requisitions : classifies
    requisitions ||--o{ jd_versions : versions
    job_catalog ||--o{ jd_versions : standardizes
    workspace_documents o|--o{ jd_versions : sources
    jd_versions o|--o| jd_versions : superseded_by
    approvals o|--o{ jd_versions : authorizes
    requisitions ||--o{ jd_change_history : changes
    jd_versions ||--o{ jd_change_history : records
    jd_versions ||--o{ publication_drafts : creates
    publication_drafts o|--o{ web_contents : contains
    web_contents ||--o{ web_assets : uses
    web_contents ||--o{ web_publications : published_as
    web_publications ||--o{ publication_events : tracks
```

---

## 2. Quy ước Chuẩn hóa, Cột Audit `users` & Các Điểm Chờ Chốt

### 2.1. Điều chỉnh kỹ thuật & liên kết đa hình
- **`ERD-07` (`jd_versions.lifecycle_status`):** Bổ sung `PENDING_CONFIRMATION` vào chuỗi giá trị chuẩn (`DRAFT / PENDING_CONFIRMATION / CONFIRMED / SUPERSEDED / EXPIRED`) để khớp `UC-02` và `PTTK`.
- **`ERD-13` (Phê duyệt xuất bản `web_publications` tại `UC-04`):** Bảng `web_publications` không chứa cột `approval_id` trực tiếp mà sử dụng cơ chế phê duyệt đa hình `approvals(object_type = 'WEB_PUBLICATION', object_id = publication_id)` trước khi chuyển trạng thái công bố công khai.
- **`customer_contacts` tách biệt hoàn toàn khỏi `users`:** Đầu mối khách hàng (`ACT-16` / người xác nhận D1/Dx từ phía nhà máy) không dùng tài khoản nội bộ `users`; khi xác nhận `d1_proposals.customer_confirmed_by` hoặc `checkpoint_observations`, hệ thống đối chiếu với `customer_contacts.contact_id` (kèm bằng chứng Email/Bảng điểm danh).

### 2.2. Cột khóa ngoại kiểm toán trỏ `users` (`ERD-03`)
Theo quy ước chung (`ERD-03`), các cột nhân sự thao tác dưới đây có `FOREIGN KEY` tới `users(user_id)` trong PostgreSQL DDL nhưng được lược nét nối trên sơ đồ Mermaid Nhóm A để tránh chồng chéo:

| Bảng | Cột FK | Tham chiếu | Ý nghĩa nghiệp vụ |
| --- | --- | --- | --- |
| `jd_change_history` | `changed_by` | `users.user_id` | Người thực hiện sửa đổi hoặc đề xuất thay đổi JD |
| `publication_drafts` | `created_by` | `users.user_id` | Biên tập viên / GMD (`ACT-09`) tạo bản nháp tin tuyển |
| `publication_events` | `actor_id` | `users.user_id` | Người/dịch vụ thực hiện đăng, thu hồi hoặc thay thế bản tin |

### 2.3. Điểm `[CHỜ XÁC NHẬN]` liên quan Nhóm A
> **[ĐÃ CHỐT (09/12/2026) — A01-3 / GAP-01] Thẩm quyền chốt `jd_versions` (`UC-02`):**
> - **Phương án đề xuất (theo `SPEC.md` & `D10`):** Trưởng dự án (`ACT-12`) duyệt cuối tại `approvals` để chuyển `jd_versions.lifecycle_status` sang `CONFIRMED`, Đầu mối nghiệp vụ (`ACT-03`) thẩm định; hoặc `ACT-12` ban hành quyết định ủy quyền bằng văn bản cho `ACT-03` (`A08-3`).
>
> **[ĐÃ CHỐT (11/12/2026) — A01-2] Danh sách khách hàng pilot & phạm vi chia sẻ (`customers`):**
> - Cần chốt danh sách khách/nhà máy pilot (tối thiểu 2 khách, 2 hub), giá trị `customers.pilot_status` và `customers.data_sharing_scope` trước khi bật dữ liệu thật.
>
> **[ĐÃ CHỐT (09/12/2026) — A07-2 / GAP-05] Phạm vi Website Giai đoạn 1 (`I22`):**
> - Giai đoạn 1 giữ phạm vi Website là công bố tin (`web_publications`) + nhận hồ sơ công khai (`application_submissions`), chưa mở cổng đăng nhập ứng viên; mọi thao tác cập nhật sau tuyển do nhân viên nhập hộ (`on_behalf_of`).

---

## 3. Từ điển Dữ liệu Chi tiết (13 Thực thể)

### 3.1. `hubs`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `hub_id` | `uuid` | `PK` | Định danh nội bộ duy nhất của địa bàn/hub (`DL-01`) |
| `hub_code` | `string` | `UK` | Mã hub duy nhất (VD: `DONG_HP`, `TAY_HP`, `QUANG_YEN`) |
| `hub_name` | `string` | — | Tên địa bàn điều phối |
| `region` | `string` | — | Vùng/khu vực địa lý |
| `status` | `string` | — | Trạng thái hoạt động (`ACTIVE` / `INACTIVE`) |
| `created_at` | `datetime` | — | Thời điểm tạo (ISO 8601 có múi giờ) |
| `updated_at` | `datetime` | — | Thời điểm cập nhật gần nhất |

### 3.2. `customers`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `customer_id` | `uuid` | `PK` | Định danh nội bộ khách hàng |
| `customer_code` | `string` | `UK` | Mã khách hàng duy nhất (VD: `KH-01`, `KH-02`) |
| `customer_name` | `string` | — | Tên pháp lý / thương mại khách hàng |
| `customer_type` | `string` | — | Phân loại khách hàng doanh nghiệp |
| `pilot_status` | `string` | — | Trạng thái pilot (`PILOT` / `PRODUCTION` / `PENDING` — `[ĐÃ CHỐT (11/12/2026) — A01-2]`) |
| `data_sharing_scope` | `string` | — | Phạm vi được phép chia sẻ dữ liệu (`[ĐÃ CHỐT (11/12/2026) — A01-2]`) |
| `primary_contact` | `string` | — | Tên đầu mối liên hệ chính tóm tắt |
| `verification_source` | `string` | — | Nguồn xác minh thông tin khách hàng |
| `status` | `string` | — | Trạng thái khách hàng |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.3. `customer_contacts`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `contact_id` | `uuid` | `PK` | Định danh đầu mối phía khách hàng (tách khỏi `users`) |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` (bắt buộc) |
| `site_id` | `uuid` | `FK` | Tham chiếu `sites.site_id` (nullable — đầu mối cấp tổng công ty hoặc theo nhà máy) |
| `full_name` | `string` | — | Họ tên đầu mối khách hàng |
| `role_title` | `string` | — | Chức vụ tại khách hàng (HR/Quản đốc/Đầu mối D1) |
| `phone` | `string` | — | Số điện thoại liên hệ |
| `email` | `string` | — | Email công vụ dùng để gửi/nhận bằng chứng xác nhận D1/Dx |
| `status` | `string` | — | Trạng thái hiệu lực của đầu mối |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.4. `sites`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `site_id` | `uuid` | `PK` | Định danh nhà máy / địa điểm làm việc |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` — hub phụ trách vận hành |
| `site_code` | `string` | — | Mã nhà máy trong phạm vi khách hàng |
| `site_name` | `string` | — | Tên nhà máy / phân xưởng |
| `address` | `string` | — | Địa chỉ làm việc thực tế |
| `status` | `string` | — | Trạng thái hoạt động của nhà máy |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.5. `campaigns`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `campaign_id` | `uuid` | `PK` | Định danh chiến dịch tuyển dụng |
| `customer_id` | `uuid` | `FK` | Tham chiếu `customers.customer_id` |
| `hub_id` | `uuid` | `FK` | Tham chiếu `hubs.hub_id` |
| `campaign_code` | `string` | `UK` | Mã chiến dịch duy nhất |
| `campaign_name` | `string` | — | Tên chiến dịch |
| `start_date` | `date` | — | Ngày bắt đầu chiến dịch (ngày lịch VN) |
| `end_date` | `date` | — | Ngày kết thúc dự kiến (ngày lịch VN) |
| `status` | `string` | — | Trạng thái chiến dịch |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.6. `requisitions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `requisition_id` | `uuid` | `PK` | Định danh đơn tuyển dụng |
| `site_id` | `uuid` | `FK` | Tham chiếu `sites.site_id` |
| `campaign_id` | `uuid` | `FK` | Tham chiếu `campaigns.campaign_id` (nullable — đơn lẻ ngoài chiến dịch) |
| `job_id` | `uuid` | `FK` | Tham chiếu `job_catalog.job_id` (Nhóm D) |
| `requisition_code` | `string` | `UK` | Mã đơn tuyển duy nhất |
| `title` | `string` | — | Tiêu đề đơn tuyển |
| `hiring_type` | `string` | — | Hình thức tuyển dụng |
| `target_quantity` | `int` | — | Chỉ tiêu số lượng cần tuyển |
| `needed_by` | `date` | — | Thời hạn cần đủ quân (ngày VN) |
| `status` | `string` | — | Trạng thái đơn tuyển (`OPEN` / `PAUSED` / `CLOSED` / `CANCELLED`) |
| `opened_at` | `datetime` | — | Thời điểm mở đơn |
| `closed_at` | `datetime` | — | Thời điểm đóng đơn |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.7. `jd_versions`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `jd_version_id` | `uuid` | `PK` | Định danh phiên bản JD |
| `requisition_id` | `uuid` | `FK` | Tham chiếu `requisitions.requisition_id` |
| `job_id` | `uuid` | `FK` | Tham chiếu `job_catalog.job_id` (Nhóm D) |
| `source_doc_id` | `uuid` | `FK` | Tham chiếu `workspace_documents.workspace_document_id` (Nhóm G, nullable) |
| `superseded_by` | `uuid` | `FK` | Self-FK trỏ `jd_versions.jd_version_id` — chỉ gán khi bản mới đạt `CONFIRMED` |
| `approval_id` | `uuid` | `FK` | Tham chiếu `approvals.approval_id` (Nhóm G) |
| `version_no` | `int` | — | Số phiên bản tăng dần (`1, 2, ...`) theo `requisition_id` |
| `job_title` | `string` | — | Tên vị trí công việc trong phiên bản JD |
| `mandatory_requirements` | `text` | — | Yêu cầu bắt buộc của vị trí |
| `shift_pattern` | `string` | — | Quy cách ca làm việc |
| `headcount` | `int` | — | Số lượng tuyển trên phiên bản JD |
| `work_location` | `string` | — | Địa điểm làm việc |
| `salary_min` | `decimal` | — | Mức lương tối thiểu |
| `salary_max` | `decimal` | — | Mức lương tối đa |
| `lifecycle_status` | `string` | — | `DRAFT` / `PENDING_CONFIRMATION` / `CONFIRMED` / `SUPERSEDED` / `EXPIRED` (`ERD-07`) |
| `jd_content` | `json` | — | Ảnh chụp (`snapshot`) toàn bộ nội dung JD bất biến sau khi duyệt |
| `approved_at` | `datetime` | — | Thời điểm được phê duyệt `CONFIRMED` |
| `effective_at` | `datetime` | — | Thời điểm bắt đầu hiệu lực |
| `effective_to` | `datetime` | — | Thời điểm hết hiệu lực |
| `received_at` | `datetime` | — | Thời điểm tiếp nhận JD nguồn từ khách |
| `created_at` | `datetime` | — | Thời điểm tạo bản ghi |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.8. `jd_change_history`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `change_id` | `uuid` | `PK` | Định danh bản ghi lịch sử thay đổi JD |
| `requisition_id` | `uuid` | `FK` | Tham chiếu `requisitions.requisition_id` |
| `jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` |
| `changed_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `change_type` | `string` | — | Loại thay đổi (`CREATE` / `UPDATE` / `CONFIRM` / `SUPERSEDE` / `EXPIRE`) |
| `old_value` | `json` | — | Giá trị trước thay đổi |
| `new_value` | `json` | — | Giá trị sau thay đổi |
| `reason` | `string` | — | Lý do thay đổi |
| `changed_at` | `datetime` | — | Thời điểm phát sinh thay đổi |

### 3.9. `publication_drafts`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `draft_id` | `uuid` | `PK` | Định danh bản nháp xuất bản tin |
| `jd_version_id` | `uuid` | `FK` | Tham chiếu `jd_versions.jd_version_id` (chỉ từ bản đã `CONFIRMED`) |
| `created_by` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `draft_status` | `string` | — | Trạng thái bản nháp |
| `allowed_fields` | `json` | — | Danh sách trường được phép công khai, lọc bỏ trường nội bộ/giá cả (`WEB-02`) |
| `submitted_at` | `datetime` | — | Thời điểm gửi duyệt xuất bản |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.10. `web_contents`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `content_id` | `uuid` | `PK` | Định danh nội dung web theo ngôn ngữ |
| `draft_id` | `uuid` | `FK` | Tham chiếu `publication_drafts.draft_id` (nullable cho trang tĩnh Việt–Anh) |
| `content_group_id` | `string` | — | Mã nhóm nội dung liên kết cặp bản Việt (`vi`) – Anh (`en`) (`WEB-01`) |
| `locale` | `string` | — | Mã ngôn ngữ (`vi` / `en`) |
| `title` | `string` | — | Tiêu đề trang hoặc tin tuyển |
| `body` | `text` | — | Nội dung chi tiết đã biên tập |
| `status` | `string` | — | Trạng thái nội dung |
| `content_version` | `int` | — | Số phiên bản nội dung |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.11. `web_assets`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `asset_id` | `uuid` | `PK` | Định danh tài sản truyền thông gắn nội dung web |
| `content_id` | `uuid` | `FK` | Tham chiếu `web_contents.content_id` |
| `asset_url` | `string` | — | Đường dẫn lưu trữ tài sản công khai |
| `asset_type` | `string` | — | Loại tài sản (`IMAGE` / `BANNER` / `VIDEO` / `DOC`) |
| `usage_rights` | `string` | — | Quyền sử dụng bản quyền thương hiệu (`A07-1`) |
| `rights_expire_at` | `datetime` | — | Hạn hết quyền sử dụng (quét cảnh báo bởi `UC-31`) |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.12. `web_publications`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `publication_id` | `uuid` | `PK` | Định danh bản xuất bản công khai trên Website |
| `content_id` | `uuid` | `FK` | Tham chiếu `web_contents.content_id` |
| `locale` | `string` | — | Ngôn ngữ xuất bản (`vi` / `en`) |
| `channel` | `string` | — | Kênh xuất bản (`CAREER_SITE`, ...) |
| `publication_status` | `string` | — | Trạng thái (`DRAFT` / `PENDING_APPROVAL` / `PUBLISHED` / `SUPERSEDED` / `REVOKED` / `EXPIRED` / `PUBLISH_FAILED`) |
| `published_at` | `datetime` | — | Thời điểm công bố |
| `valid_to` | `datetime` | — | Thời điểm hết hạn nhận hồ sơ (`WEB-04`) |
| `revoked_at` | `datetime` | — | Thời điểm thu hồi khẩn cấp |
| `created_at` | `datetime` | — | Thời điểm tạo |
| `updated_at` | `datetime` | — | Thời điểm cập nhật |

### 3.13. `publication_events`
| Cột | Kiểu dữ liệu | Khóa | Ghi chú / Ràng buộc |
| --- | --- | --- | --- |
| `publication_event_id` | `uuid` | `PK` | Định danh sự kiện xuất bản |
| `publication_id` | `uuid` | `FK` | Tham chiếu `web_publications.publication_id` |
| `actor_id` | `uuid` | `FK` | Tham chiếu `users.user_id` (`ERD-03`) |
| `event_type` | `string` | — | Loại sự kiện (`PUBLISH` / `REVOKE` / `REPLACE` / `EXPIRE` / `FAIL`) |
| `reason` | `string` | — | Lý do thao tác hoặc thông báo lỗi xuất bản |
| `occurred_at` | `datetime` | — | Thời điểm phát sinh sự kiện |
