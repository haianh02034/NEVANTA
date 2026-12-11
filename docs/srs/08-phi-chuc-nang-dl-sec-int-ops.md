# SRS 08 · Yêu cầu Phi Chức năng (`DL`, `SEC`, `INT`, `OPS`), Kiểm kê NEVANTIS & Trình tự Bàn giao IT

**Nguồn hợp nhất:** `NEVANTA_DAC_TA_HE_THONG_L3.md` (Mục 11–16, 18) · `NEVANTA_USE_CASES_L3.md` (`UC-23`, `UC-24`, `UC-25`, `UC-26`, `UC-31`, `UC-32`, `UC-33`, `UC-34`, `UC-37`, `UC-38`) · `NEVANTA_PHAN_TICH_THIET_KE_HE_THONG_L3.md` (Mục 1.4, 2.2, 3.8)  
**Tài liệu liên quan:** [Use Case Bảo mật & Tích hợp](../use-cases/04-nhom-thuong-mai-bao-mat-tich-hop.md) · [Kịch bản E2E U16 (`UC-34`)](../use-cases/05-kich-ban-e2e-u16.md) · [Phụ lục PII & SLA](../use-cases/06-phu-luc-pii-sla.md) · [SAD Kiến trúc Tổng thể](../sad/01-kien-truc-tong-the.md) · [SAD Luồng Bảo mật & Tích hợp](../sad/05-luong-thuong-mai-bao-mat-tich-hop.md) · [DDL & Ràng buộc CSDL](../erd/08-rang-buoc-csdl-ddl.md) · [Danh mục Mục chờ chốt](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Quản trị Dữ liệu, Vòng đời & Chuyển đổi Dữ liệu (`DL-01..04`)

*(Mô hình dữ liệu nghiệp vụ 8 nhóm và bảng nguồn có thẩm quyền chi tiết xem tại [DDL & Ràng buộc CSDL](../erd/08-rang-buoc-csdl-ddl.md))*

| Mã | Yêu cầu chi tiết | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **DL-01** | Mã nội bộ ổn định (`UUID` khóa chính), **không dùng số điện thoại làm khóa người**. Lưu mã nguồn ngoài (`person_external_ids`) kèm phạm vi nguồn để đối chiếu. Từ điển dữ liệu chi tiết do IT lập gồm kiểu, trường bắt buộc, danh mục, quyền, kiểm tra hợp lệ và ví dụ giả lập. | `UC-06` | `U02`, `U12` |
| **DL-02** | Phân biệt **ngày hiệu lực** (`effective_at`), **ngày tiếp nhận** (`received_at`), **thời điểm cập nhật** (`updated_at`) và **ngày chốt** (`as_of` / `locked_at`). Giữ phiên bản tài liệu, đối tượng bị sửa, nguồn, người thao tác, lý do và người duyệt. Phiên bản cũ vẫn tra được theo quyền và chính sách lưu giữ (`retention_policies`). | `UC-02`, `UC-07`, `UC-16`, `UC-17`, `UC-22`, `UC-24`, `UC-25` | `U12` |
| **DL-03** | Đưa dữ liệu sai định dạng, thiếu mã, mất liên kết tài liệu hoặc xung đột vào hàng chờ ngoại lệ (`exception_queue`). Ghi mã lỗi, bản ghi/lô (`integration_batches`, `integration_batch_lines`), người nhận, hạn (`due_at`), kết quả và khả năng xử lý lại. Không dùng kết luận chờ xác minh làm trạng thái chắc chắn. | `UC-26` | `U12`, `U13` |
| **DL-04** | Trước khi chuyển dữ liệu thật (`UC-32`): kiểm kê nguồn, lập ánh xạ sang mô hình L3, kiểm tra phân quyền, chạy thử trên tập mẫu phù hợp trong môi trường tách biệt và đối chiếu số dòng, lỗi, liên kết tài liệu Workspace, trùng lặp định danh. Chỉ chuyển dữ liệu thật sau khi Pháp chế duyệt `I18` và IT chốt phương án sao lưu điểm chốt / quay lui (`rollback`). | `UC-32` | `U12` |

---

## 2. Phân quyền & Bảo vệ Dữ liệu Cá nhân (`SEC-01..07`)

### 2.1. Yêu cầu phân quyền & bảo mật (`SEC-01..07`)

| Mã | Yêu cầu để IT và Pháp chế thẩm định | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **SEC-01** | Mỗi quyết định quyền phải xét **đồng thời 5 chiều**: (1) đối tượng, (2) cấp tài liệu (`classification_levels`), (3) phòng ban/chức vụ (`departments`/`positions`), (4) hành động (`xem`, `nhập`, `sửa`, `xác nhận`, `duyệt`, `khóa`, `xuất`) và (5) phạm vi được giao (`scope_grants`: hub, khách, hồ sơ, mục đích, thời hạn). Thiếu quyền thì từ chối (`DENY`). Kiểm tra tập trung tại **máy chủ** cho UI, API, tra cứu, tệp, báo cáo và xuất dữ liệu. | `UC-23`, `UC-27`, `UC-37`, `UC-38` | `U11` |
| **SEC-02** | Ma trận chi tiết phải xác lập riêng `7` hành động (`xem/nhập/sửa/xác nhận/duyệt/khóa/xuất`). Trường hợp kiêm vai trò phải có quyết định phê duyệt có thời hạn của `ACT-12`. Tiếp nhận, cấp, đổi và thu hồi quyền theo vòng đời tài khoản (`UC-38`); dấu vết quyền và phạm vi kiểm tra được ở `U11`. | `UC-37`, `UC-38` | `U11` |
| **SEC-03** | Xác thực tập trung khi khả thi, bắt buộc **MFA** với tài khoản đặc quyền (`users.mfa_enabled`), quyền tối thiểu và tài khoản riêng cho dịch vụ (`api_clients`, `account_type = SERVICE`). Kiểm tra hiệu lực quyền tức thì khi đổi nhiệm vụ hoặc thu hồi, kể cả liên kết tệp và phiên đang dùng. | `UC-23` | `U11` |
| **SEC-04** | Cấu hình mã hóa truyền/lưu (TLS & DB/Vault encryption), quản lý khóa và bí mật, tách môi trường phát triển/kiểm thử/vận hành. Dùng dữ liệu giả lập hoặc đã khử định danh đúng quy trình khi kiểm thử. Giới hạn dịch vụ công khai chỉ đọc dữ liệu xuất bản đã duyệt (`web_publications = PUBLISHED`). | `UC-23`, `UC-33` | `U12` |
| **SEC-05** | Nhật ký kiểm toán (`audit_logs`) ghi nhận người/dịch vụ, đối tượng, hành động, thời gian, phạm vi, kết quả (`ALLOW`/`DENY`), mã liên kết (`correlation_id`) và phiên bản quy tắc. Ghi việc duyệt, khóa, sửa, xuất dữ liệu (`UC-37`) và đổi quyền. Hạn chế/che dữ liệu nhạy cảm trong log (`masked_diff`, `payload_hash`), bảo vệ log khỏi sửa trái phép bằng chuỗi băm (`prev_hash` / `record_hash`). | `UC-23`, `UC-37` | `U12` |
| **SEC-06** | Quản lý phân loại, mục đích, nơi lưu (`person_pii`, `application_submissions`, `checkpoint_observations`, `support_cases`, `workspace_documents`, `Backups`), thời hạn (`retention_policies`), truy cập, yêu cầu xem/sửa/xóa/rút consent (`data_requests`) và xử lý bản sao theo nội dung `I18` sau phê duyệt (`UC-24`). Đối với dữ liệu đã nằm trong bản chốt kỳ bất biến, thực hiện **ẩn danh hóa** thay vì xóa để bảo toàn số liệu chốt. Ghi phiên bản chính sách áp dụng và bằng chứng xử lý. | `UC-05`, `UC-24` | `U12` |
| **SEC-07** | Lập sổ kiểm soát (`access_policies`) theo kênh: Web, API, tệp, tìm kiếm và báo cáo. Ghi chính sách, điểm thực thi và người sở hữu. Quản lý ngoại lệ có lý do, người duyệt (`ACT-12`), thời hạn và dấu vết, theo khả năng thực tế từng kênh. | `UC-23` | `U11` |

### 2.2. Khung ma trận vai trò đề xuất (`SEC-01`)

| Vai trò | Quyền nghiệp vụ đề xuất | Giới hạn |
| --- | --- | --- |
| **Tuyển dụng và onsite (`ACT-04`, `ACT-05`)** | Ghi ứng tuyển, phỏng vấn, đề nghị `D1`, tạo vụ việc | Chỉ hồ sơ được giao. Chỉ xem chứng cứ hỗ trợ khi có nhiệm vụ. |
| **Kinh doanh và điều phối (`ACT-01`, `ACT-02`)** | Quản lý khách/nguồn, ghi đối soát, đề nghị xác nhận | Theo khách, đối tác và hub. Xuất theo phạm vi được duyệt (`UC-37`). |
| **Tài chính (`ACT-10`)** | Đối soát phí, ghi chi phí, chứng từ, công nợ, trình khóa | Hiển thị dữ liệu cá nhân tối thiểu phục vụ giao dịch. |
| **GMD và biên tập (`ACT-09`)** | Soạn, trình duyệt và phát hành nội dung được cấp | Dữ liệu công bố đã duyệt. Bản JD nguồn và hồ sơ ứng viên có quyền riêng. |
| **Trưởng dự án và kiểm tra (`ACT-12`, `ACT-13`)** | Phê duyệt theo thẩm quyền (`D10`). Kiểm tra độc lập được cấp đọc (`Q12`) | Tài khoản kiểm tra độc lập (`ACT-13`) **chỉ đọc (`Read-only`)**, quyền truy bằng chứng theo phạm vi. |
| **IT và tài khoản tích hợp (`ACT-14`, `ACT-16`)** | Vận hành, cấu hình, giám sát hoặc gọi giao diện được cấp | Tách quản trị kỹ thuật với duyệt nghiệp vụ (`UC-38`). Dùng danh tính riêng và giới hạn phạm vi. |

### 2.3. Điều kiện dùng dữ liệu thật
Pháp chế hoàn thiện và phê duyệt nội dung `I18`. IT trình ma trận quyền chi tiết, kết quả kiểm thử truy cập chéo, thực thi thu hồi, sao lưu/khôi phục và hồ sơ xử lý lỗi. Lỗi làm lộ dữ liệu, mất dấu vết hoặc sai kết quả trọng yếu là **điều kiện dừng phát hành** theo đề xuất nghiệm thu tại `U11–U16`.

> **[ĐÃ CHỐT (11/12/2026) — A02-3, A03-1, A03-2 & A03-3]:**
> - `A02-3`: Chốt ma trận quyền chi tiết theo vai trò, quy tắc kiêm nhiệm (`SEC-02`) và ngưỡng số dòng/PII bắt buộc trình `ACT-12` duyệt khi xuất (`UC-37`).
> - `A03-1`: Pháp chế (`ACT-11`) ban hành bộ điều khoản `I18` (phân loại PII, `notice_version`, quy trình xử lý `Backups` và ẩn danh hóa bản chốt kỳ).
> - `A03-2`: Pháp chế chốt thời hạn phản hồi `data_requests.due_at` và phạm vi chặn xử lý khi rút consent.
> - `A03-3`: Pháp chế & Tài chính chốt số ngày lưu giữ (`retention_days`) và phương thức hủy/ẩn danh (`disposal_method`) trong `retention_policies`.

---

## 3. Tích hợp & Nhập dữ liệu (`INT-01..05`)

| Giao diện | Dữ liệu và kết quả cần có | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **INT-01 · Website ↔ L3** | Cấp tin công khai theo phiên bản/ngôn ngữ/trạng thái (`web_publications = PUBLISHED`). Nhận hồ sơ gắn `publication_id`, `locale`, `idempotency_key` và `notice_version`. Trả `receipt_id` hoặc mã lỗi có thể xử lý. Ghi mã tương quan để tra cứu từ biên nhận đến ATS. | `UC-05` | `U10`, `U13` |
| **INT-02 · Workspace ↔ L3** | Chỉ mục tài liệu (`workspace_documents`) gồm `external_document_id`, `doc_version`, loại, `classification`, `permission_status`, `owner` và liên kết. Kiểm tra quyền hai đầu, phát hiện tệp bị di chuyển, thu hồi hoặc mất quyền để đẩy cảnh báo sang `exception_queue` (`UC-25`, `UC-31`). | `UC-25` | `U13` |
| **INT-03 · Khách/đối tác → L3** | Mẫu nhập lô/API chuẩn (`integration_batches`, `integration_batch_lines`) có `batch_id`, `line_no`, `source_row_key`, bộ trường và `schema_version`. Trả kết quả nhận/từ chối theo dòng, số tổng hợp và mã lỗi; dòng lỗi đẩy vào `exception_queue`. Kết nối API khi định dạng và phạm vi được duyệt. | `UC-26` | `U13` |
| **INT-04 · L3 → báo cáo/Tài chính** | Phát hành tài liệu hoặc dữ liệu theo quyền qua `event_outbox` với `period_code`, `snapshot_id`, `rule_version_id`, đơn vị, `checksum` và liên kết căn cứ. **Giữ riêng feed KPI (`QUARTERLY_KPI`) và feed Thương mại (`COMMERCIAL` / `CUSTOMER_BILLING`).** | `UC-22` | `U09`, `U13` |
| **INT-05 · Sự kiện dùng chung** | `event_inbox` dùng khóa duy nhất `(source_system, event_id)` + `payload_hash`, `schema_version`, `effective_at` và `received_at`. Gửi lại cùng mã và cùng nội dung trả kết quả trước (idempotent). Cùng mã với nội dung khác phải đưa vào luồng xung đột trên `exception_queue`. Lỗi tạm thời được thử lại có giới hạn (`retry_count`); lỗi còn lại đưa vào hàng chờ có chủ xử lý và cơ chế đối chiếu. | `UC-26` | `U13`, `U15` |

**Quy ước thời gian & log giao nhận:**
- Ngày nghiệp vụ (`D1`, `Dx`, ngày hiệu lực) lưu dưới dạng `DATE` theo ngày tại Việt Nam.
- Dấu thời gian kỹ thuật ghi theo chuẩn `ISO 8601` có múi giờ.
- Hợp đồng API xác định rõ trạng thái `đã nhận để xử lý` và `đã ghi nghiệp vụ thành công`; nhật ký giao nhận dùng mã tham chiếu thay cho nội dung hồ sơ cá nhân.

> **[ĐÃ CHỐT (11/12/2026) — A02-2]:** Quy hoạch cấu trúc thư mục/nhãn Google Workspace NEVANTA theo `khách hàng / hub / nhóm tài liệu` và tần suất đồng bộ chỉ mục `INT-02` (đề xuất mỗi `15–60` phút hoặc webhook) trước tích hợp thật.

---

## 4. Đánh giá Tái sử dụng NEVANTIS (Mục 15)

`D06` xác lập hướng phát triển L3 dựa trên tham chiếu công nghệ NEVANTIS (hồ sơ `S4`). IT xác nhận từng năng lực qua môi trường, phiên bản, quyền sử dụng và kiểm thử tương thích với L3 trước khi chốt phương án tái sử dụng hoặc tự xây:

| Năng lực cần kiểm kê | Bằng chứng thử để quyết định |
| --- | --- |
| **1. Định danh và tổ chức** | Tạo người, phòng ban, chức vụ và phạm vi hub. Kiểm chứng đăng nhập, đổi vai trò và thu hồi. |
| **2. Phân loại và kiểm tra quyền** | Hai khách/hub có tài liệu khác cấp. Kiểm tra cho phép/từ chối thống nhất ở ứng dụng, API, tệp, tìm kiếm và xuất. |
| **3. Duyệt và phiên bản** | Duyệt, thay thế và thu hồi JD/tin công khai. Truy lại ai duyệt, phiên bản nào và ngày hiệu lực. |
| **4. Nhật ký và bằng chứng** | Truy một bản khóa kỳ về quyết định duyệt, dữ liệu nguồn và tài liệu có quyền. Kiểm tra tính toàn vẹn và thông tin bị che. |
| **5. Sự kiện và vận hành** | Thử giao nhận lỗi, gửi lại, xử lý sai lệch và cảnh báo. Đối chiếu tác vụ giao nhận với lịch sử nghiệp vụ. |

**Kết quả IT cần trả cho từng hạng mục:** Lập bảng quyết định gồm chủ sở hữu, thành phần và phiên bản, điểm tích hợp, kết quả thử, khoảng trống, quyền dùng, chi phí, trách nhiệm hỗ trợ và phương án `tái sử dụng` / `tích hợp` / `tự xây`. Kèm thử nghiệm nhỏ (POC) đối với phân quyền hai khách/hai hub và truy vết hồ sơ để định lượng riêng phần lõi dùng chung và phần nghiệp vụ đặc thù NEVANTA.

> **[ĐÃ CHỐT (11/12/2026) — A02-1]:** Hoàn tất kiểm kê thực tế 5 năng lực NEVANTIS và thử nghiệm phân quyền `2` khách / `2` hub trước khi chốt thiết kế chi tiết và dự toán.

---

## 5. Yêu cầu Vận hành Hệ thống (`OPS-01..06`, `UC-31`, `UC-33`)

| Mã | IT đề xuất ngưỡng và bằng chứng | Use Case phủ | Tiêu chí UAT |
| --- | --- | --- | --- |
| **OPS-01 · Hiệu năng** | Số hồ sơ/lô, đỉnh truy cập theo chiến dịch, người dùng đồng thời, độ trễ theo thao tác và thời gian khóa báo cáo. Đo bằng hồ sơ tải giả lập đại diện ba địa bàn (**Đông Hải Phòng, Tây Hải Phòng, Quảng Yên**). | `UC-33` | `U14` |
| **OPS-02 · Sẵn sàng** | Thời gian phục vụ, thời gian bảo trì, ngưỡng cảnh báo và trách nhiệm trực. Đo khả năng hoạt động khi nguồn ngoài hoặc Google Workspace gián đoạn. | `UC-33` | `U14` |
| **OPS-03 · Khôi phục** | Trình thời gian khôi phục mục tiêu (`RTO`) và mức mất dữ liệu tối đa chấp nhận được (`RPO`). Diễn tập phục hồi dữ liệu, liên kết bằng chứng, quyền và báo cáo rồi đối chiếu số liệu. | `UC-33` | `U15` |
| **OPS-04 · Giám sát** | Bảng theo dõi sức khỏe dịch vụ, lỗi nhập/sync, độ trễ, tuổi hàng chờ (`exception_queue`, `tasks`, `data_requests`, `evidences`/`web_assets` hết hạn), tình trạng sao lưu và xuất bản. Cảnh báo và leo thang đến người nhận (`UC-31`) và ghi quá trình xử lý sự cố. | `UC-31`, `UC-33` | `U14` |
| **OPS-05 · Phát hành** | Môi trường tách biệt, phát hành có phiên bản, kiểm thử trước phát hành, phương án quay lui (`rollback`) ứng dụng và dữ liệu, phê duyệt thay đổi, hướng dẫn xử lý sự cố. | `UC-33` | `U15` |
| **OPS-06 · Trải nghiệm** | Kiểm tra tác nghiệp theo vai trò, Website Việt–Anh và thiết bị phù hợp onsite. GMD/IT chốt trình duyệt, thiết bị, băng thông, phạm vi khả dụng và tiêu chí truy cập theo `I22`/`I23`. | `UC-33` | `U14` |

**Cách khóa ngưỡng:** IT đo đường cơ sở với dữ liệu giả lập đại diện và trình ngưỡng cùng giả định, phương pháp đo, môi trường và chi phí. Chốt trước khi dùng ngưỡng để nghiệm thu. Xây lịch hỗ trợ, đào tạo vai trò, hướng dẫn khôi phục, bàn giao quyền quản trị và đầu mối xử lý.

> **[ĐÃ CHỐT (11/12/2026) — A02-4]:** Không tự ý bịa con số RTO/RPO hoặc ngưỡng độ trễ khi chưa đo đường cơ sở đại diện 3 địa bàn; IT thực hiện đo tải giả lập và trình Trưởng dự án (`ACT-12`) phê duyệt ngưỡng `OPS-01..05` trước nghiệm thu `U14`/`U15`.

---

## 6. Nghiệm thu Xuyên suốt `UC-34` (`U16`) & Trình tự Bàn giao Hồ sơ IT (Mục 18)

### 6.1. Yêu cầu E2E xuyên hệ thống (`UC-34` / `U16`)
Toàn bộ 8 phân hệ phải phối hợp khép kín qua kịch bản xuyên suốt [UC-34 (U16a/U16b)](../use-cases/05-kich-ban-e2e-u16.md) từ JD khách hàng → xuất bản Web/phân đơn VMS → tiếp nhận, Job Fit, phỏng vấn, D1 → lịch Dx, K03A/K03B → đề nghị phí chống trùng `entitlement_key` → khóa riêng `QUARTERLY_KPI` & `COMMERCIAL`, điều chỉnh sau khóa và truy vết ngược của Kiểm tra độc lập (`UC-29`).

### 6.2. Trình tự 4 bước bàn giao & Mốc Ngày `90` / `180`

| Bước | Việc cần hoàn tất | Đầu ra nhận bàn giao |
| --- | --- | --- |
| **1. Chốt đầu vào** | Rà SOP RPO, biểu mẫu, danh mục quyền và quyết định còn mở (`A01–A08`). Kiểm kê NEVANTIS (`A02-1`). | Biên bản xác nhận phạm vi, sổ quyết định và tài liệu mẫu. |
| **2. Thiết kế lõi** | Định danh, quyền (`SEC-01`), mô hình dữ liệu (`100` thực thể), tích hợp (`INT-01..05`), CRM/ATS và luồng xuất bản. | Kiến trúc, từ điển dữ liệu, hợp đồng giao diện, mẫu màn hình, ước lượng. |
| **3. Hoàn tất luồng pilot** | Kết nối VMS, Hộ chiếu/Job Fit, việc làm/hỗ trợ, Website, đối soát và báo cáo cần dùng khi chạy thử. | Bản L3 diễn tập toàn luồng, dữ liệu mẫu, UAT (`U01–U16`), kế hoạch chuyển dữ liệu (`UC-32`). |
| **4. Vận hành và tối ưu** | Phát hành có duyệt (`OPS-05`), xử lý lỗi, đo chất lượng, đảm bảo lịch theo dõi còn mở sau ngày `180` và bàn giao hỗ trợ. | Biên bản nghiệm thu, hướng dẫn vận hành, bản chốt, danh sách cải tiến. |

- **Mốc dự án:** **Ngày `90`** là mốc đánh giá sẵn sàng thử nghiệm (pilot); IT lập lịch và phụ thuộc theo nguồn lực thực tế, cùng nghiệp vụ xác nhận phạm vi cần đạt trước pilot. **Ngày `180`** dùng để trình kết quả và quyết định mở rộng.

### 6.3. Bộ đầu ra IT cần phản hồi
1. Sơ đồ triển khai và dữ liệu, bảng tái sử dụng NEVANTIS, công nghệ được đề xuất, trách nhiệm vận hành và điểm lưu dữ liệu.
2. Danh sách công việc theo mã yêu cầu (`51` mã), thứ tự phụ thuộc, nhân lực, lịch, giả định tải, dự toán xây dựng, hạ tầng, bảo trì, hỗ trợ và dự phòng (`A08-2`).
3. Mô hình dữ liệu, ma trận quyền, tài liệu API, kịch bản chuyển dữ liệu, bộ kiểm thử, hướng dẫn sử dụng và vận hành, giám sát, sao lưu/khôi phục và chuyển giao quyền quản trị.

> **[ĐÃ CHỐT (11/12/2026) — A08-2]:** Sau kiểm kê NEVANTIS (`A02-1`), IT (`ACT-14`) và Tài chính (`ACT-10`) trình dự toán xây dựng/hạ tầng/vận hành, danh sách nhân sự vận hành từng phân hệ, tiêu chí mở rộng ngày `180` và văn bản phân cấp quyền ban hành (`D10`) để Trưởng dự án (`ACT-12`) duyệt trước cam kết triển khai & quyết định pilot.

*Nguồn đối chiếu gốc: S1 mục 6–7, 10–18; S2 `D06/D09/D10`, `I15–I23`; S3 `Q12`, `W08/W12`; S4 các lớp quản trị, điều khiển, thực thi, vận hành và kiểm chứng.*
