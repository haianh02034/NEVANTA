# SRS 02 · Website Việt–Anh & Luồng Ứng tuyển (`WEB-01..04`)

**Nguồn hợp nhất:** `NEVANTA_DAC_TA_HE_THONG_L3.md` (Mục 10) · `NEVANTA_USE_CASES_L3.md` (`UC-04`, `UC-05`, Mục 1 & Mục 3.3) · `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (Mục 2.1, 3.2)  
**Tài liệu liên quan:** [Use Case Nhóm CRM & Web](../use-cases/01-nhom-crm-web.md) · [SAD Luồng CRM & Web](../sad/02-luong-crm-web.md) · [ERD Nhóm A (CRM & Web)](../erd/01-erd-crm-web.md) · [Ma trận Truy vết](../traceability/ma-tran-truy-vet.md) · [Danh mục Mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Phạm vi & Ranh giới Kiến trúc Công khai

- **Vai trò mặt trước (`D09`, `I20–I23`):** Website song ngữ Việt–Anh là mặt trước công khai của Webapp L3, chỉ đọc tập dữ liệu đã xuất bản (`web_publications` ở trạng thái `PUBLISHED`).
- **Tách biệt dữ liệu cá nhân (`WEB-03`, `SEC-04`):** Tệp hồ sơ ứng viên (`CV`, ảnh giấy tờ) và dữ liệu cá nhân (`person_pii`) **tuyệt đối không lưu tại vùng công khai của Website**; phải lưu trong khu vực nghiệp vụ nội bộ có mã hóa và phân quyền.
- **Tác nhân chính:** GMD & Biên tập (`ACT-09`), Pháp chế (`ACT-11` — rà soát điều khoản pháp lý/dữ liệu cá nhân), Trưởng dự án (`ACT-12` — duyệt xuất bản/thu hồi), Ứng viên (`ACT-08`) và Website công khai (`ACT-16`).

---

## 2. Đặc tả Yêu cầu Chức năng (`WEB-01..04`)

| Mã | Hành vi hệ thống cần có | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **WEB-01** | Cung cấp nội dung và bản tin tuyển Việt–Anh tương ứng (`web_contents`). Ghi mã nội dung, nhóm nội dung (`content_group_id`), ngôn ngữ (`locale`: `vi`/`en`), phiên bản (`content_version`), liên kết hai bản Việt–Anh, tài sản (`web_assets`) và quyền sử dụng (`usage_rights`, `rights_expire_at`). GMD xác nhận danh mục trang và nội dung công bố; trang tĩnh không gắn JD (`draft_id` nullable) vẫn lưu và xuất bản độc lập. | `UC-04` | `U10` |
| **WEB-02** | Quy trình xuất bản kiểm soát chặt: `Biên tập (GMD)` → `Rà nghiệp vụ / Pháp chế (khi có điều khoản pháp lý)` → `Trưởng dự án (ACT-12) duyệt` → `Xuất bản (PUBLISHED)` → `Kiểm tra sau đăng` → `Lưu lịch sử (publication_events)`. Chỉ phát hành trường (`allowed_fields` từ `UC-03`) và phiên bản được cấp quyền. Hỗ trợ thu hồi (`REVOKED`) hoặc thay bản công khai (`SUPERSEDED`). | `UC-04` | `U10` |
| **WEB-03** | Tiếp nhận hồ sơ theo bản tin còn hiệu lực (`publication_status = PUBLISHED` và `now() <= valid_to`), xác nhận đã nhận bằng mã biên nhận (`receipt_id`), tạo lượt gửi ATS (`application_submissions`), ghi phiên bản thông báo xử lý dữ liệu cá nhân (`notice_version`) và căn cứ đồng ý (`consents`) theo `I18`. Thực hiện kiểm tra chống lạm dụng biểu mẫu công khai (giới hạn tần suất, chống bot, kiểm tra định dạng/dung lượng và quét mã độc tệp đính kèm). Khi nhận lại cùng giao dịch (`receipt_idempotency_key`), **trả kết quả trước (idempotent)**, không tạo bản ghi mới. Tệp cá nhân lưu trong khu vực nghiệp vụ có quyền. | `UC-05` | `U10`, `U13` |
| **WEB-04** | Báo trạng thái đóng (`CLOSED`/`REVOKED`) hoặc hết hạn (`EXPIRED`), không còn nhận hồ sơ mới. Cập nhật bản dịch có kiểm soát. Nếu phát hành bản mới bị lỗi (`PUBLISH_FAILED`), **giữ nguyên bản gần nhất còn được phép công bố**. Nếu bản cũ đã thu hồi hoặc hết hiệu lực (hoặc tài sản hết hạn bản quyền `rights_expire_at`, hoặc đơn tuyển đóng tại `UC-02`), ẩn ngay nội dung và cảnh báo GMD. | `UC-04` | `U10` |

---

## 3. Vòng đời Trạng thái & Hợp đồng Tiếp nhận (`INT-01`)

1. **Vòng đời bản công bố (`web_publications.publication_status`):**  
   `DRAFT` → `IN_REVIEW` → `APPROVED` → `PUBLISHED` → `SUPERSEDED` / `REVOKED` / `EXPIRED` *(hoặc `PUBLISH_FAILED` khi lỗi phát hành)*.
2. **Hợp đồng tiếp nhận Website ↔ L3 (`INT-01`):**
   - Đầu vào tối thiểu: `publication_id`, `locale`, `idempotency_key`, `notice_version`, `submitted_payload`, tệp đính kèm.
   - Đầu ra: `receipt_id` và trạng thái tiếp nhận (hoặc mã lỗi rõ ràng để Website hiển thị cho ứng viên).
   - Lưu ý kỹ thuật (`ERD-10`): Tại thời điểm `UC-05`, ứng viên chưa có `person_id` đã xác minh nên `consents.person_id` và `application_submissions.person_id` cho phép `nullable` cho tới khi ATS (`UC-06`) hoàn tất xác minh danh tính.
   - Lưu ý tích hợp (`GAP-13`): Ghi nhận `event_outbox` trong `UC-05` chỉ phát sinh nếu L3 dùng cơ chế phát sự kiện bất đồng bộ thông báo tiếp nhận; nếu Website gọi đồng bộ API `INT-01` thì ghi trực tiếp `consents` + `application_submissions` (xem chi tiết tại [SAD Luồng CRM & Web](../sad/02-luong-crm-web.md)).

---

## 4. Phạm vi Cần GMD, POD, Pháp chế và IT Xác nhận

> **[ĐÃ CHỐT (09/12/2026) — A07-2]:** Về chức năng đăng nhập, tự cập nhật và theo dõi hồ sơ của ứng viên trên Website (`I22`):
> - **Phương án đề xuất (Phương án A — theo `Use Case 0.3`):** Giai đoạn 1 Website chỉ thực hiện **công bố tin tuyển/trang nội dung và tiếp nhận form ứng tuyển công khai (`UC-05`)**, chưa mở cổng đăng nhập cho `ACT-07`/`ACT-08`. Mọi thao tác sau tuyển do nhân viên nội bộ nhập hộ theo quy tắc `on_behalf_of`.
> - **Phương án B:** Bổ sung cổng đăng nhập/tự cập nhật cho ứng viên ngay trong Giai đoạn 1 *(nếu chọn, phải bổ sung yêu cầu xác thực cho `WEB`, `ATS` và `SEC`)*.
> - Đồng thời chốt bộ tiêu chí khả dụng, trình duyệt, băng thông và thiết bị onsite (`I23`, `OPS-06`).

> **[ĐÃ CHỐT (11/12/2026) — A07-1 & A03-1]:**
> - `A07-1`: GMD (`ACT-09`) và POD cung cấp tên miền, tài sản hình ảnh/bản quyền (`web_assets`), danh mục trang tĩnh/động Việt–Anh, cách thể hiện quan hệ Tập đoàn NECIMATECH GROUP và danh sách trường JD được phép công bố (`allowed_fields`) trước thiết kế chi tiết UI và xuất bản Website.
> - `A03-1`: Pháp chế (`ACT-11`) phê duyệt nội dung thông báo dữ liệu cá nhân (`notice_version` theo `I18`) hiển thị trên biểu mẫu `UC-05`.

---

## 5. Nghiệm thu Ứng tuyển và Công bố (`U10`)

- Kiểm tra cả hai ngôn ngữ Việt–Anh (`vi`/`en`) liên kết đồng bộ qua `content_group_id`.
- Nộp hồ sơ thành công vào đúng đơn tuyển, đúng `jd_version_id` và đúng nguồn; trả `receipt_id` duy nhất khi gửi lại cùng `idempotency_key`.
- Chặn và ẩn hoàn toàn bản JD gốc nội bộ và dữ liệu/tệp cá nhân ứng viên khỏi vùng công khai.
- Hiển thị lỗi tiếp nhận rõ ràng khi tin hết hạn/thu hồi hoặc tệp vi phạm dung lượng/mã độc; kiểm chứng giữ bản cũ khi `PUBLISH_FAILED`, thu hồi bản tin và cập nhật liên kết khi thay phiên bản JD.

*Nguồn đối chiếu gốc: S1 mục 10–11 và 16; S2 `D09`, `I16`, `I18`, `I20–I23`; S3 `W15–W18`.*
