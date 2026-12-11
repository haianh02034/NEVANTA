# Đặc tả Use Case: Nhóm 1 (CRM & Danh mục nền) & Nhóm 2 (Website Việt–Anh)

**Phạm vi:** `UC-01`, `UC-02`, `UC-03`, `UC-27`, `UC-36`, `UC-04`, `UC-05`  
**Tài liệu liên quan:** [Tổng quan Actors & RACI](./00-tong-quan-actors-raci-lifecycle.md) · [SRS CRM & Danh mục](../srs/01-crm-danh-muc.md) · [SRS Website](../srs/02-website-tuyen-dung.md) · [SAD Luồng CRM & Web](../sad/02-luong-crm-web.md) · [ERD CRM & Web](../erd/01-erd-crm-web.md)

---

## Nhóm 1 · CRM & Danh mục nền

### UC-01: Tạo & quản lý hồ sơ khách hàng, nhà máy, người liên hệ và chiến dịch
- **Mã liên kết:** `CRM-01` · **UAT:** `U01` · **Đầu vào mở:** `A01-2` (khách pilot, quyền chia sẻ dữ liệu)
- **Tác nhân:** Chính: Kinh doanh (`ACT-01`) · Phụ: Điều phối Hub (`ACT-02`)
- **Tiền điều kiện:** Tác nhân có quyền tạo/sửa dữ liệu khách hàng trong phạm vi hub được giao (`SEC-01`).
- **Luồng chính:**
  1. Kinh doanh lập hồ sơ khách hàng (`customers`) với mã riêng (`customer_code`), tình trạng pilot (`pilot_status`), phạm vi chia sẻ dữ liệu (`data_sharing_scope`), đầu mối liên hệ chính (`primary_contact`) và nguồn xác minh (`verification_source`).
  2. Khai báo các nhà máy/địa điểm thuộc khách hàng (`sites`) và gán hub (`hub_id`) phụ trách cho từng nhà máy.
  3. Lưu danh sách người liên hệ phía khách hàng (`customer_contacts`) được phép xác nhận D1 và mốc Dx.
  4. Tạo chiến dịch tuyển dụng (`campaigns`) gắn khách hàng, hub và thời gian chạy.
- **Luồng ngoại lệ:** Thiếu nguồn xác minh (`verification_source`) hoặc thao tác ngoài hub được gán → hệ thống từ chối lưu và ghi nhật ký (`audit_logs`).
- **Quy tắc nghiệp vụ:** Quyền xem hồ sơ khách bị giới hạn theo hub và khách hàng được phân công; người liên hệ khách hàng (`customer_contacts`) tách biệt hoàn toàn với tài khoản người dùng nội bộ (`users`).
- **Kết quả mong đợi:** Tạo được 2 khách hàng, 2 nhà máy thuộc 2 hub khác nhau; tài khoản của hub A không xem được dữ liệu của hub B nếu không được cấp quyền (`scope_grants`).
- **Hậu điều kiện:** Dữ liệu khách, nhà máy, đầu mối và chiến dịch sẵn sàng để tạo đơn tuyển.
- **Liên kết thiết kế & dữ liệu:** [SRS CRM](../srs/01-crm-danh-muc.md) · [SAD CRM & Web](../sad/02-luong-crm-web.md) · [ERD CRM & Web](../erd/01-erd-crm-web.md) · [Danh mục chờ chốt (`A01-2`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-02: Tạo, xác nhận, cập nhật & đóng/tạm dừng phiên bản JD
- **Mã liên kết:** `CRM-02`, `CRM-04`, `DL-02` · **UAT:** `U01` · **Đầu vào mở:** `A01-1` (JD mẫu, SOP RPO), `A01-3` (thẩm quyền duyệt JD), `A08-3` (văn bản ủy quyền `D10`)
- **Tác nhân:** Chính: Kinh doanh (`ACT-01`) · Duyệt/Xác nhận: Đầu mối nghiệp vụ — Anh Hữu (`ACT-03`) · Phụ: Khách hàng (`ACT-07` — gửi tài liệu gốc)
- **Tiền điều kiện:** Đã có nhà máy (`sites`), danh mục nghề (`UC-27`) và tài liệu JD gốc trên Google Workspace (`workspace_documents`).

> **[ĐÃ CHỐT — A01-3 · Phương án B (09/12/2026)]:** Anh Hữu (`ACT-03`) xác nhận/duyệt JD trực tiếp không cần qua bước Trưởng dự án (`ACT-12`), đúng theo `CRM-02`.

- **Luồng chính:**
  1. Kinh doanh tạo đơn tuyển (`requisitions`) gắn nhà máy, chiến dịch, nghề, loại tuyển (mới/thay thế), chỉ tiêu và ngày cần.
  2. Tạo phiên bản JD đầu tiên (`jd_versions`) ở trạng thái `DRAFT` (`Nháp`), liên kết tài liệu gốc trên Workspace (`source_doc_id`), điền vị trí, nhiệm vụ, điều kiện bắt buộc, ca làm, địa điểm, lương/phúc lợi và hiệu lực.
  3. Gửi yêu cầu xác nhận sang luồng duyệt (`Maker-checker`, trạng thái `PENDING_CONFIRMATION`).
  4. Đầu mối nghiệp vụ — Anh Hữu (`ACT-03`, khác tài khoản người lập) kiểm tra và xác nhận trực tiếp → luồng duyệt cập nhật phiên bản JD sang `CONFIRMED` (`Đã xác nhận`).
  5. Khi sửa nội dung JD: tạo phiên bản mới ở trạng thái `DRAFT` và trình duyệt lại. **Chỉ sau khi bản mới đạt `CONFIRMED`**, hệ thống mới đánh dấu bản cũ là `SUPERSEDED` (`Đã bị thay thế` qua `superseded_by`) và gợi ý chuyển hồ sơ tại `UC-08`.
  6. Khi **tạm dừng (`PAUSED`) hoặc đóng đơn tuyển (`CLOSED`)**: hệ thống tự động thu hồi tin công khai liên kết (`UC-04`), đóng các phân đơn VMS đang mở (`UC-10`) và đẩy mọi lượt giới thiệu gửi đến sau thời điểm đóng vào hàng chờ ngoại lệ (`UC-26`).
- **Luồng ngoại lệ:** Phiên bản mới bị từ chối hoặc còn ở trạng thái `DRAFT` / `PENDING_CONFIRMATION` → phiên bản cũ vẫn giữ nguyên hiệu lực `CONFIRMED`, không bị đánh dấu `SUPERSEDED`.
- **Quy tắc nghiệp vụ:** Trạng thái `jd_versions.lifecycle_status` chỉ do một nguồn duy nhất là luồng duyệt (`approvals`) cập nhật; chỉ JD `CONFIRMED` mới được dùng để tuyển dụng và phân đơn. Mọi thay đổi được ghi vào `jd_change_history`.
- **Kết quả mong đợi:** Khi sửa JD từ v1 sang v2 trong lúc có hồ sơ đang xử lý, hồ sơ cũ vẫn giữ điều kiện của v1; khi đóng đơn, tin tuyển trên Website tự động ngừng nhận hồ sơ và phân đơn VMS đóng theo.
- **Hậu điều kiện:** ATS, VMS và Website đồng bộ trạng thái đơn và phiên bản JD hiệu lực mới nhất.
- **Liên kết thiết kế & dữ liệu:** [SRS CRM](../srs/01-crm-danh-muc.md) · [SAD CRM & Web](../sad/02-luong-crm-web.md) · [ERD CRM & Web](../erd/01-erd-crm-web.md) · [Danh mục chờ chốt (`A01-3`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-03: Tách bản JD gốc nội bộ và lập nháp tin công bố
- **Mã liên kết:** `CRM-03` · **UAT:** `U01`, `U10` · **Đầu vào mở:** `A07-1` (trường được phép công bố)
- **Tác nhân:** Chính: Kinh doanh (`ACT-01`) · Phụ: GMD & Biên tập (`ACT-09`)
- **Tiền điều kiện:** Phiên bản JD (`jd_versions`) đã ở trạng thái `CONFIRMED`.
- **Luồng chính:**
  1. Kinh doanh khởi tạo bản nháp tin công bố (`publication_drafts`) từ phiên bản JD đã xác nhận.
  2. Hệ thống chỉ cho phép chọn các trường thuộc danh mục được phép công khai (`allowed_fields`), tách biệt hoàn toàn với bản JD gốc nội bộ.
  3. Chuyển bản nháp sang bộ phận GMD để biên tập song ngữ (`UC-04`).
- **Luồng ngoại lệ:** Cố tình đưa thông tin nội bộ (tên nhà máy chưa được phép công bố, đơn giá, ghi chú nội bộ) vào bản nháp → hệ thống chặn gửi duyệt.
- **Quy tắc nghiệp vụ:** Mỗi bản nháp tin công bố phải gắn cố định với một `jd_version_id` cụ thể.
- **Kết quả mong đợi:** Bản nháp chỉ chứa trường công khai; bản JD gốc không bị lộ sang luồng website.
- **Hậu điều kiện:** Bản nháp sẵn sàng cho quy trình biên tập và duyệt xuất bản (`UC-04`).
- **Liên kết thiết kế & dữ liệu:** [SRS CRM](../srs/01-crm-danh-muc.md) · [SAD CRM & Web](../sad/02-luong-crm-web.md) · [ERD CRM & Web](../erd/01-erd-crm-web.md)

### UC-27: Quản lý danh mục nền (IT & Nghiệp vụ)
- **Mã liên kết:** `HC-01`, `HC-02`, `SEC-01` · **UAT:** `U04`, `U09` · **Đầu vào mở:** `A02-3`, `A06-1` (nhóm nghề chuẩn)
- **Tác nhân:** Chính: IT Admin (`ACT-14`), Đầu mối nghiệp vụ (`ACT-03`) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Tác nhân có quyền quản trị danh mục hệ thống.
- **Luồng chính:**
  1. Đầu mối nghiệp vụ thiết lập danh mục nghề chuẩn (`job_catalog`) và danh mục kỹ năng (`skills_catalog`).
  2. IT Admin thiết lập danh mục phòng ban (`departments`), chức vụ (`positions`) và các cấp phân loại tài liệu (`classification_levels`).
  3. Trình Trưởng dự án phê duyệt ban hành danh mục chuẩn (`approvals`).
- **Luồng ngoại lệ:** Ngừng sử dụng một danh mục đã gắn với dữ liệu lịch sử → chỉ cho phép đánh dấu `Ngừng hiệu lực` với bản ghi mới, không xóa dữ liệu cũ.
- **Quy tắc nghiệp vụ:** Tách biệt quản trị danh mục nền kỹ thuật/nghiệp vụ với nhập chỉ tiêu KPI của SPD (`UC-36`).
- **Kết quả mong đợi:** Danh mục nghề, kỹ năng, phòng ban, chức vụ và cấp tài liệu đầy đủ cho toàn bộ các phân hệ sử dụng.
- **Hậu điều kiện:** Các UC về JD, Job Fit và phân quyền có dữ liệu nền hợp lệ.
- **Liên kết thiết kế & dữ liệu:** [SRS CRM](../srs/01-crm-danh-muc.md) · [SRS Hộ chiếu & Job Fit](../srs/05-ho-chieu-job-fit.md) · [SAD CRM & Web](../sad/02-luong-crm-web.md) · [ERD Hộ chiếu](../erd/04-erd-ho-chieu-job-fit.md) · [ERD Bảo mật](../erd/07-erd-bao-mat-duyet-tich-hop.md)

### UC-36: Quản lý & phê duyệt chỉ tiêu KPI (SPD)
- **Mã liên kết:** `TM-04`, `TM-05` · **UAT:** `U09` · **Đầu vào mở:** `A05-6` (baseline & chỉ tiêu SPD)
- **Tác nhân:** Chính: SPD (`ACT-17`) · Thẩm định: Đầu mối nghiệp vụ (`ACT-03`) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Đã có danh mục hub, khách hàng và kỳ báo cáo.
- **Luồng chính:**
  1. SPD nhập dữ liệu nền (`baseline`) và chỉ tiêu KPI (`kpi_targets`) theo kỳ, hub và khách hàng.
  2. Đầu mối nghiệp vụ rà soát tính hợp lý của bộ chỉ tiêu.
  3. Trình Trưởng dự án phê duyệt ban hành bộ chỉ tiêu chính thức (ghi nhận qua `approvals` theo cơ chế đa hình `ERD-13`).
- **Luồng ngoại lệ:** Chỉ tiêu chưa được duyệt → không hiển thị trên báo cáo chính thức theo quý (`UC-22`; đề xuất bổ sung cột `kpi_targets.status` ở tầng DDL theo `ERD-13`).
- **Quy tắc nghiệp vụ:** Tách riêng chỉ tiêu kế hoạch (`kpi_targets`) với số liệu thực đạt trong bản chốt kỳ (`snapshot_lines`).
- **Kết quả mong đợi:** Báo cáo quản trị và bản chốt KPI hiển thị đúng chỉ tiêu đã được Trưởng dự án phê duyệt.
- **Hậu điều kiện:** Sẵn sàng đối chiếu thực đạt so với chỉ tiêu tại `UC-22`.
- **Liên kết thiết kế & dữ liệu:** [SRS CRM](../srs/01-crm-danh-muc.md) · [SRS Thương mại](../srs/07-thuong-mai-bao-cao.md) · [SAD CRM & Web](../sad/02-luong-crm-web.md) · [ERD Thương mại](../erd/06-erd-thuong-mai-khoa-ky.md) · [Danh mục chờ chốt (`A05-6`)](../quan-tri/danh-muc-muc-cho-chot.md)

---

## Nhóm 2 · Website Việt–Anh & Ứng tuyển

### UC-04: Biên tập, rà soát, duyệt & xuất bản/thu hồi tin tuyển song ngữ Việt–Anh
- **Mã liên kết:** `WEB-01`, `WEB-02`, `WEB-04`, `CRM-04` · **UAT:** `U10` · **Đầu vào mở:** `A07-1` (tài sản, tên miền, danh mục trang)
- **Tác nhân:** Chính: GMD & Biên tập (`ACT-09`) · Thẩm định: Pháp chế (`ACT-11` — khi cần) · Duyệt: Trưởng dự án (`ACT-12`)
- **Tiền điều kiện:** Đã có bản nháp tin tuyển (`UC-03`) hoặc yêu cầu tạo trang nội dung giới thiệu tĩnh.
- **Luồng chính:**
  1. GMD soạn thảo nội dung tiếng Việt và tiếng Anh (`web_contents`) liên kết chung một `content_group_id`, gắn tài sản hình ảnh/tài liệu (`web_assets`) có thời hạn bản quyền (`rights_expire_at`).
  2. Gửi rà soát nghiệp vụ/Pháp chế (đối với nội dung có điều khoản pháp lý/dữ liệu cá nhân).
  3. Trình Trưởng dự án phê duyệt phát hành (`approvals` theo cơ chế đa hình `object_type = 'web_publication'`, `ERD-13`).
  4. Xuất bản lên Website công khai (`web_publications`) với thời hạn hiệu lực rõ ràng (`valid_to`) và kiểm tra hiển thị sau đăng (`publication_events`); nếu thay bản mới thì đánh dấu bản cũ là `SUPERSEDED` (`Đã bị thay thế`).
  5. Khi JD hết hiệu lực, đơn bị đóng (`UC-02`) hoặc hết hạn tài sản: thực hiện thu hồi (`REVOKED`) hoặc tự động ẩn tin công khai (`EXPIRED`).
- **Luồng ngoại lệ:** Phát hành bản dịch mới bị lỗi (`PUBLISH_FAILED`) → giữ nguyên bản `PUBLISHED` gần nhất còn hợp lệ đang công khai; nếu bản cũ đã thu hồi/hết hạn → ẩn ngay nội dung và cảnh báo GMD.
- **Quy tắc nghiệp vụ:** Trang web công khai chỉ đọc tập dữ liệu đã xuất bản; trang tĩnh không gắn JD vẫn lưu được độc lập (`web_contents.draft_id` nullable).
- **Kết quả mong đợi:** Tin tuyển hiển thị đồng bộ Việt–Anh; khi thu hồi tin, website ngừng hiển thị và chặn nhận hồ sơ mới ngay lập tức.
- **Hậu điều kiện:** Lưu đầy đủ lịch sử xuất bản, kiểm tra, thay thế và thu hồi trong `publication_events`.
- **Liên kết thiết kế & dữ liệu:** [SRS Website](../srs/02-website-tuyen-dung.md) · [SAD CRM & Web](../sad/02-luong-crm-web.md) · [ERD CRM & Web](../erd/01-erd-crm-web.md) · [Danh mục chờ chốt (`A07-1`)](../quan-tri/danh-muc-muc-cho-chot.md)

### UC-05: Ứng viên xem tin và nộp hồ sơ trực tuyến
- **Mã liên kết:** `WEB-03`, `INT-01`, `SEC-06` · **UAT:** `U10`, `U13` · **Đầu vào mở:** `A03-1` (thông báo dữ liệu cá nhân `I18`), `A07-1` (biểu mẫu), `A07-2` (phạm vi `I22`)
- **Tác nhân:** Chính: Ứng viên (`ACT-08`) · Phụ: Website công khai (`ACT-16`)
- **Tiền điều kiện:** Tin tuyển (`web_publications`) đang ở trạng thái `PUBLISHED` và còn trong thời hạn hiệu lực (`now() <= valid_to`).

> **[ĐÃ CHỐT (09/12/2026) — A07-2 (`GAP-05`, Phạm vi cổng ứng viên `I22`)]:**
> Giai đoạn 1 mặc định chỉ công bố tin và nhận biểu mẫu ứng tuyển công khai (`UC-05`), chưa có cổng đăng nhập ứng viên tự tra cứu/cập nhật sau nộp; nếu `I22` yêu cầu cổng đăng nhập trong GĐ1 phải cập nhật phạm vi `WEB`, `ATS`, `SEC`.

- **Luồng chính:**
  1. Ứng viên chuyển đổi ngôn ngữ Việt/Anh (`locale`), xem chi tiết tin tuyển và điền biểu mẫu ứng tuyển kèm tệp hồ sơ.
  2. Ứng viên xem thông báo xử lý dữ liệu cá nhân (ghi nhận đúng `notice_version`) và xác nhận đồng ý (`consents`, lưu `consent_id`).
  3. Website thực hiện **kiểm tra chống lạm dụng biểu mẫu công khai** (giới hạn tần suất gửi, xác thực chống bot, kiểm tra định dạng/dung lượng và quét mã độc tệp đính kèm) rồi gửi yêu cầu tiếp nhận kèm `publication_id`, `locale` và khóa chống trùng giao dịch (`receipt_idempotency_key`) sang L3 qua giao diện `INT-01`.
  4. L3 tạo lượt tiếp nhận (`application_submissions` với `person_id` nullable trước khi `UC-06` xác minh danh tính — `ERD-10`), lưu tệp cá nhân vào khu vực nội bộ có phân quyền và trả mã biên nhận (`receipt_id`) cho ứng viên.
- **Luồng ngoại lệ:**
  - Gửi lại cùng `receipt_idempotency_key` → trả lại đúng `receipt_id` trước đó, không tạo bản ghi mới.
  - Tin đã đóng/hết hạn hoặc tệp không đạt kiểm tra an toàn → từ chối tiếp nhận và hiển thị thông báo rõ ràng.
- **Quy tắc nghiệp vụ & Làm rõ `event_outbox` (`GAP-13`):**
  - Tệp hồ sơ ứng viên không bao giờ lưu tại vùng công khai của Website.
  - **Cơ chế `event_outbox` tại `UC-05` (`GAP-13`):** Khi Website gọi đồng bộ API `INT-01`, L3 ghi trực tiếp `consents` + `application_submissions` và trả ngay `receipt_id`. Bảng `event_outbox` chỉ được ghi thêm nếu hệ thống phát sự kiện thông báo tiếp nhận/chỉ mục bất đồng bộ sau khi giao dịch tiếp nhận đã commit (không làm chậm phản hồi biên nhận cho ứng viên).
- **Kết quả mong đợi:** Hồ sơ vào đúng đơn tuyển và phiên bản JD tương ứng; có `receipt_id` và bản ghi `consents` hợp lệ; bot/tệp quá dung lượng bị chặn trước khi vào ATS.
- **Hậu điều kiện:** Lượt tiếp nhận xuất hiện tại hàng chờ tiếp nhận của ATS (`UC-06`).
- **Liên kết thiết kế & dữ liệu:** [SRS Website](../srs/02-website-tuyen-dung.md) · [SRS Phi chức năng (`INT-01`, `SEC-06`)](../srs/08-phi-chuc-nang-dl-sec-int-ops.md) · [SAD CRM & Web](../sad/02-luong-crm-web.md) · [ERD ATS](../erd/03-erd-ats.md) · [ERD Bảo mật (`consents`, `event_outbox`)](../erd/07-erd-bao-mat-duyet-tich-hop.md)
