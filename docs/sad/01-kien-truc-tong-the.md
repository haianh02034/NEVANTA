# Kiến trúc Tổng thể Hệ thống (SAD) — NEVANTA L3

**Phiên bản:** 1.0 · **Giai đoạn 1 · NECIMATECH GROUP**  
**Tài liệu liên quan:**
- Tổng quan & Ranh giới hệ thống: [01-tong-quan-va-ranh-gioi.md](../01-tong-quan-va-ranh-gioi.md)
- Mô hình dữ liệu ERD tổng quan: [00-erd-tong-quan.md](../erd/00-erd-tong-quan.md) · Ràng buộc DDL: [08-rang-buoc-csdl-ddl.md](../erd/08-rang-buoc-csdl-ddl.md)
- Actors, RACI & Vòng đời: [00-tong-quan-actors-raci-lifecycle.md](../use-cases/00-tong-quan-actors-raci-lifecycle.md)
- Yêu cầu phi chức năng (`DL`, `SEC`, `INT`, `OPS`): [08-phi-chuc-nang-dl-sec-int-ops.md](../srs/08-phi-chuc-nang-dl-sec-int-ops.md)
- Danh mục đầu vào chờ chốt: [danh-muc-muc-cho-chot.md](../quan-tri/danh-muc-muc-cho-chot.md)

---

## 1. Sáu Nguyên tắc Kiến trúc Cốt lõi (SAD Principles)

1. **Kiểm soát quyền tập trung tại máy chủ (`SEC-01`):** Mọi yêu cầu từ Website công khai, Bàn làm việc nội bộ, API tích hợp, tìm kiếm, tải tệp và xuất dữ liệu đều phải đi qua lớp kiểm tra 5 chiều tại máy chủ: `đối tượng × cấp tài liệu × phòng ban/chức vụ × hành động × phạm vi`. Thiếu bất kỳ chiều nào đều từ chối (`DENY`) và ghi nhật ký.
2. **Một nguồn sự thật cho phê duyệt & quy tắc (`D10`, `UC-02`, `UC-14`, `UC-35`):** Trạng thái phê duyệt được quản lý duy nhất qua cặp `approvals` + `approval_steps`; mọi quy tắc tính toán và ngưỡng nghiệp vụ (`job_rubrics`, `job_fit_rule_sets`, `quality_rule_sets`, `fee_rules`, `cost_allocation_rules`, `retention_policies`) đều đăng ký phiên bản tập trung tại `rule_versions`.
3. **Maker-Checker cưỡng chế ở tầng dữ liệu:** Người tạo hoặc nhập liệu (`requested_by`, `entered_by`, `recorded_by`) bắt buộc khác tài khoản người phê duyệt (`approval_steps.approver_id`). Nguyên tắc này được cưỡng chế bằng ràng buộc/trigger ở tầng PostgreSQL bên cạnh kiểm tra ở tầng dịch vụ.
4. **Tính bất biến & Truy vết toàn chuỗi (`DL-02`, `TM-05`):** Bản chốt kỳ (`period_snapshots` ở trạng thái `LOCKED`) và nhật ký kiểm toán (`audit_logs` với chuỗi băm `prev_hash`/`record_hash` cùng `masked_diff`) tuyệt đối không cho phép sửa đè. Mọi điều chỉnh sau khóa phải tạo bản ghi mới tham chiếu ngược bản gốc (`parent_snapshot_id`).
5. **Chống trùng giao dịch & Bất đồng bộ an toàn (`INT-05`):** Tiếp nhận hồ sơ công khai (`WEB-03` dùng `receipt_idempotency_key`), xác nhận D1 (`ATS-04` dùng `placements.idempotency_key`), đề nghị phí (`TM-02` dùng `entitlement_key` không chứa bên hưởng) và luồng sự kiện (`event_inbox` dùng `UK(source_system, event_id)` + `payload_hash`, `event_outbox`) đều bảo đảm idempotent.
6. **Tách biệt vùng công khai và dữ liệu cá nhân (`WEB-03`, `SEC-04`):** Website công khai chỉ đọc dữ liệu tin tuyển đã duyệt xuất bản (`web_publications.publication_status = PUBLISHED`). Toàn bộ tệp đính kèm và thông tin định danh cá nhân (`person_pii`, Secure Vault) lưu tại vùng nội bộ được mã hóa và tách quyền truy cập.

---

## 2. Sơ đồ Kiến trúc Tổng thể (Mermaid)

```mermaid
flowchart TB
    subgraph Channels["Kênh truy cập và Hệ thống ngoài"]
        WEB_PUB["Website Việt-Anh công khai"]
        WORKBENCH["Bàn làm việc nội bộ Webapp L3"]
        EXT_API["API Khách hàng / Đối tác"]
        GWS["Google Workspace NEVANTA"]
    end

    subgraph Edge["Lớp Biên và Bảo mật"]
        WAF["Rate Limit / Bot Protection / File Scan"]
        AUTH["Xác thực tập trung và MFA / API Clients"]
        RBAC["Policy Engine: 5 chiều SEC-01 và Scope Grants"]
    end

    subgraph Core["Lớp Nghiệp vụ L3 - 7 Phân hệ Chính"]
        M_CRM["1. CRM và Danh mục"]
        M_WEB["2. Cổng xuất bản Web"]
        M_ATS["3. ATS và Onsite"]
        M_VMS["4. VMS Nguồn tuyển"]
        M_HC["5. Hộ chiếu, Giá trị và Job Fit"]
        M_VL["6. Việc làm, Mốc Dx và Hỗ trợ"]
        M_TM["7. Thương mại, Chi phí và Khóa kỳ"]
    end

    subgraph Shared["Dịch vụ dùng chung (Phân hệ 8 SEC/INT/OPS)"]
        S_APP["Luồng duyệt và Maker-Checker"]
        S_RULE["Sổ đăng ký Quy tắc rule_versions"]
        S_SCH["Scheduler Dx / Nhắc hạn / Sync"]
        S_INT["Batch / Event Inbox-Outbox / Hàng chờ"]
        S_AUD["Audit Hash Chain và PII Redaction"]
    end

    subgraph Data["Tầng Dữ liệu và Lưu trữ"]
        PG[("PostgreSQL L3 Core + PII Vault")]
        VIEW_JF["View Whitelist Job Fit"]
        IDX["Chỉ mục Workspace và Tệp nội bộ"]
    end

    WEB_PUB --> WAF --> M_WEB
    WORKBENCH --> AUTH --> RBAC --> Core
    EXT_API --> AUTH
    Core --> Shared
    Core --> PG
    M_HC --> VIEW_JF --> PG
    S_INT <--> GWS
    S_INT --> IDX --> PG
    S_AUD --> PG
```

---

## 3. Bản đồ Phân hệ & Dịch vụ Dùng chung (Mục 02 Đặc tả 0.1)

> **Đường đi dữ liệu chuẩn:** Website công khai và Bàn làm việc nội bộ → Lớp xác thực và kiểm tra quyền 5 chiều → Các phân hệ nghiệp vụ → Dữ liệu giao dịch, bằng chứng Google Workspace và nhật ký kiểm toán → Bản công bố công khai hoặc Bản chốt kỳ bất biến.

### 3.1. Vai trò tổng quan 7 phân hệ nghiệp vụ (Mục 02 Đặc tả 0.1)

| Phân hệ | Nắm quyền ghi dữ liệu nghiệp vụ chính | Bàn giao dữ liệu sang |
| --- | --- | --- |
| **1. CRM · Khách và JD** | Khách hàng, nhà máy, chiến dịch, đơn tuyển, phiên bản JD, danh mục nghề/kỹ năng | ATS, VMS, Website |
| **2. Website và cổng** | Nháp công bố, nội dung song ngữ đã duyệt, tài sản, bản tin, sự kiện xuất bản, tiếp nhận hồ sơ | CRM, ATS, GMD |
| **3. ATS · Tuyển dụng và Onsite** | Định danh người lao động, PII, ứng tuyển, lịch phỏng vấn, kết quả, offer, đề nghị D1 | Hộ chiếu, Việc làm, VMS |
| **4. VMS nội bộ** | Đối tác, điều khoản nguồn, năng lực, phân đơn, lượt giới thiệu, tranh chấp và quyết định quy nguồn | ATS, Thương mại |
| **5. Hộ chiếu và Job Fit** | Hộ chiếu kỹ năng, bằng chứng (`allowed_use`), rubric, điểm giá trị công việc, Job Fit và chất lượng | ATS, Vận hành |
| **6. Việc làm và hỗ trợ** | Nhóm D1, lần việc, sự kiện việc làm, mốc Dx, quan sát, kết luận K03A/K03B, vụ việc hỗ trợ | Thương mại, Báo cáo |
| **7. Thương mại và báo cáo** | Phụ lục hợp đồng, quy tắc phí, đề nghị phí, chứng từ, chi phí, phân bổ, bản chốt kỳ và chỉ tiêu KPI | Tài chính, Điều hành, Kiểm tra ĐL |

### 3.2. Mười Dịch vụ Dùng chung cần thiết kế (Mục 02 Đặc tả 0.1)

Mỗi phân hệ sở hữu trạng thái nghiệp vụ của mình; các phân hệ khác trao đổi qua giao diện định danh và đọc theo quyền. Mười dịch vụ lõi dùng chung phục vụ toàn Webapp L3 gồm:

| STT | Dịch vụ dùng chung | Thực thể nền tảng chính | Trách nhiệm kiến trúc |
| --- | --- | --- | --- |
| 1 | **Định danh và phân quyền** | `users`, `api_clients`, `roles`, `permissions`, `role_assignments`, `role_permissions`, `scope_grants`, `access_policies` | Xác thực tập trung, MFA tài khoản đặc quyền, tách tài khoản người/dịch vụ, kiểm tra quyền 5 chiều tại máy chủ (`SEC-01`). |
| 2 | **Danh mục và phiên bản quy tắc** | `departments`, `positions`, `classification_levels`, `rule_versions` | Quản lý cấu trúc tổ chức, cấp phân loại tài liệu và sổ đăng ký phiên bản quy tắc tập trung có khoảng hiệu lực không chồng lấn. |
| 3 | **Luồng duyệt (Workflow & Maker-Checker)** | `approvals`, `approval_steps` | Một nguồn sự thật duy nhất cho trạng thái phê duyệt, ghi vết quyết định từng bước và cưỡng chế `approver_id <> requested_by/entered_by/recorded_by`. |
| 4 | **Lịch tạo việc (Scheduler)** | `tasks`, `checkpoints`, `evidences`, `web_assets` | Kích hoạt tác vụ theo ngày lịch Việt Nam (sinh mốc `Dx`), nhắc hạn xử lý, quét hết hạn bằng chứng/tài sản và chạy đồng bộ định kỳ (`UC-16`, `UC-31`). |
| 5 | **Cổng API & Tích hợp sự kiện** | `event_inbox`, `event_outbox` | Cung cấp giao diện `INT-01..INT-05`, bảo đảm idempotency bằng `UK(source_system, event_id)` + `payload_hash` và phát sự kiện bất đồng bộ. |
| 6 | **Quản lý bằng chứng & Chỉ mục Workspace** | `workspace_documents`, `evidences`, `evidence_links` | Giữ chỉ mục, phiên bản, cấp phân loại, trạng thái quyền từ Google Workspace (`INT-02`), phát hiện mất quyền và áp dụng `allowed_use`. |
| 7 | **Nhập / Xuất dữ liệu (Batch & Export)** | `integration_batches`, `integration_batch_lines`, `exception_queue` | Nhập lô chuẩn hóa `INT-03` theo từng dòng, đẩy dòng lỗi/xung đột vào hàng chờ có chủ xử lý và kiểm soát xuất dữ liệu có duyệt (`UC-37`). |
| 8 | **Nhật ký kiểm toán & Bảo vệ PII** | `audit_logs`, `consents`, `data_requests`, `retention_policies` | Ghi nhật ký bất biến với `masked_diff` và chuỗi băm `prev_hash`/`record_hash`, quản lý consent và xử lý yêu cầu PII theo chính sách `I18` (`UC-24`). |
| 9 | **Giám sát vận hành & Cảnh báo** | `exception_queue`, `audit_logs`, `integration_batches`, `event_outbox` | Theo dõi sức khỏe dịch vụ, tuổi hàng chờ, tỷ lệ lỗi nhập/sync, trạng thái sao lưu/xuất bản và cảnh báo leo thang không lộ PII (`OPS-04`, `UC-31`). |
| 10 | **Quản trị bản phát hành & Vận hành** | Cấu hình phát hành, môi trường tách biệt | Quản trị phát hành theo phiên bản, kiểm thử trước phát hành, phương án quay lui ứng dụng/dữ liệu (`OPS-05`, `UC-33`). |

---

## 4. Quyền Sở hữu Dữ liệu — Bao phủ 100/100 Thực thể (Data Ownership Matrix)

Bảng dưới đây phân bổ **100/100 thực thể** của mô hình dữ liệu chuẩn (`code-mermaid-diagram.md`) về đúng phân hệ sở hữu quyền ghi (**Write Owner**). Thực hiện hiệu chỉnh kỹ thuật **`GAP-08`**: bổ sung `application_status_history` và `person_merge_items` vào **Phân hệ 3 (ATS)** và `role_permissions` vào nhóm **Dùng chung (SEC/INT)** để đạt độ phủ trọn vẹn `100/100` (không sót, không trùng lặp quyền ghi).

> **Ghi chú đối chiếu với 7 nhóm ERD (`A–G`):** Hai bảng danh mục chuẩn `job_catalog` và `skills_catalog` nằm trong sơ đồ ERD nhóm D ([04-erd-ho-chieu-job-fit.md](../erd/04-erd-ho-chieu-job-fit.md)) do liên kết trực tiếp với `job_value_scores` và `passport_skills`, nhưng về mặt nghiệp vụ (`UC-27`) được phân hệ **1. CRM & Danh mục nền** giữ quyền ghi và quản trị phát hành.

| Phân hệ (Write Owner) | Số lượng | Danh sách thực thể sở hữu quyền ghi (100/100 bảng) | Dữ liệu chia sẻ đọc cho phân hệ khác |
| --- | ---: | --- | --- |
| **1. CRM & Danh mục nền** | **10** | `hubs`, `customers`, `customer_contacts`, `sites`, `campaigns`, `requisitions`, `jd_versions`, `jd_change_history`, `job_catalog`, `skills_catalog` | Cung cấp `jd_versions` (`CONFIRMED`) cho ATS, VMS, Website, Job Fit; `customer_contacts` cho ATS/VL; `campaigns` cho Thương mại. |
| **2. Website & Cổng** | **5** | `publication_drafts`, `web_contents`, `web_assets`, `web_publications`, `publication_events` | Đọc trường công khai từ `jd_versions`; đẩy lượt nộp `application_submissions` + `consents` sang ATS (`INT-01`). |
| **3. ATS & Onsite** | **16** | `persons`, `person_pii`, `person_external_ids`, `person_merge_history`, `person_merge_items`, `application_submissions`, `duplicate_candidates`, `applications`, `application_jd_migrations`, `application_screenings`, `application_status_history`, `interview_appointments`, `interview_results`, `offers`, `offer_responses`, `d1_proposals` | Kích hoạt `placements` & `cohort_members` khi `d1_proposals` được duyệt; cung cấp `person_id`, `application_id` cho VMS và Hộ chiếu. |
| **4. VMS Nguồn tuyển** | **9** | `partners`, `partner_terms`, `partner_capabilities`, `allocations`, `referrals`, `source_attributions`, `source_disputes`, `dispute_claims`, `attribution_decisions` | Chuyển quyền hưởng hợp lệ (`winning_attribution_id`, `partner_term_id`) sang Thương mại (`UC-12` → `UC-20`). |
| **5. Hộ chiếu & Job Fit** | **12** | `worker_passports`, `passport_skills`, `job_rubrics`, `job_value_scores`, `job_fit_rule_sets`, `job_fit_results`, `job_fit_result_items`, `job_fit_reviews`, `quality_rule_sets`, `quality_results`, `evidences`, `evidence_links` | Cung cấp kết quả Job Fit giải thích được cho ATS; thực thi cách ly `evidences.allowed_use` qua View Whitelist. |
| **6. Việc làm & Hỗ trợ** | **11** | `cohorts`, `cohort_members`, `placements`, `checkpoints`, `checkpoint_observations`, `checkpoint_conclusions`, `tasks`, `support_cases`, `case_events`, `employment_events`, `placement_transitions` | Cung cấp `placements`, kết luận `K03A`/`K03B` và sự kiện nghỉ trong bảo hành cho Thương mại và Báo cáo kỳ. |
| **7. Thương mại & Báo cáo** | **13** | `contract_policies`, `contract_appendices`, `fee_rules`, `charges`, `charge_documents`, `charge_adjustments`, `costs`, `cost_allocation_rules`, `cost_allocations`, `period_snapshots`, `snapshot_lines`, `snapshot_adjustments`, `kpi_targets` | Phát hành hai luồng dữ liệu chốt tách biệt (`QUARTERLY_KPI` và `COMMERCIAL`/`CUSTOMER_BILLING`) qua `event_outbox` (`INT-04`). |
| **8. Dùng chung (SEC/INT/OPS)** | **24** | `departments`, `positions`, `classification_levels`, `users`, `api_clients`, `roles`, `permissions`, `role_assignments`, `role_permissions`, `scope_grants`, `access_policies`, `approvals`, `approval_steps`, `audit_logs`, `rule_versions`, `event_inbox`, `event_outbox`, `integration_batches`, `integration_batch_lines`, `exception_queue`, `consents`, `data_requests`, `retention_policies`, `workspace_documents` | Phục vụ toàn hệ thống; `ACT-13` (Kiểm tra độc lập) truy vết read-only qua `approvals`, `approval_steps`, `rule_versions`, `audit_logs`, `workspace_documents`. |
| **Tổng cộng** | **100** | **10 + 5 + 16 + 9 + 12 + 11 + 13 + 24 = 100 thực thể** | **100% khớp chuẩn `code-mermaid-diagram.md`** |

---

## 5. Kiến trúc Tái sử dụng NEVANTIS (Mục 15 Đặc tả 0.1)

Quyết định `D06` xác lập hướng phát triển L3 dựa trên nền tảng công nghệ **NEVANTIS**, tham chiếu kiến trúc DLP tại tài liệu nguồn `S4`. Do đặc thù nghiệp vụ RPO/Onsite/VMS/Hộ chiếu của NEVANTA, kiến trúc phân tách rạch ròi **phần lõi dùng chung có thể tái sử dụng** (định danh, phân quyền theo ngữ cảnh, duyệt, nhật ký, sự kiện) với **phần nghiệp vụ đặc thù NEVANTA**.

> **[ĐÃ CHỐT (11/12/2026) — A02-1 · Phương án B]:** **Chốt tự xây mới toàn bộ hệ thống NEVANTA L3**, không thực hiện kiểm kê tái sử dụng nền tảng NEVANTIS. Bảng 5 nhóm năng lực dưới đây giữ vai trò danh mục yêu cầu kiến trúc lõi mà đội IT Tập đoàn (`ACT-14`) thiết kế và tự xây mới trực tiếp cho L3 (đồng bộ lập dự toán tự xây tại `A08-2`).

| Năng lực cần kiểm kê | Bằng chứng thử nghiệm để quyết định kiến trúc | Ánh xạ sang thành phần L3 |
| --- | --- | --- |
| **1. Định danh và tổ chức** | Tạo người dùng, phòng ban, chức vụ và phạm vi hub. Kiểm chứng đăng nhập, MFA tài khoản đặc quyền, đổi vai trò và thu hồi quyền tức thì. | `users`, `departments`, `positions`, `role_assignments`, `scope_grants` |
| **2. Phân loại và kiểm tra quyền** | Thiết lập 2 khách hàng/2 hub có cấp tài liệu khác nhau. Kiểm tra cho phép/từ chối thống nhất tại cả 5 điểm thực thi: UI, API, tải tệp, tìm kiếm và xuất dữ liệu. | `classification_levels`, `access_policies`, `permissions`, `role_permissions` |
| **3. Duyệt và phiên bản** | Thử duyệt, thay thế và thu hồi JD/tin công khai. Truy vết lại ai duyệt, phiên bản nào và ngày hiệu lực, bảo đảm Maker-Checker. | `approvals`, `approval_steps`, `rule_versions` |
| **4. Nhật ký và bằng chứng** | Truy vết ngược một bản chốt kỳ đã khóa về quyết định duyệt, dữ liệu nguồn và tài liệu có quyền. Kiểm tra tính toàn vẹn chuỗi băm và che thông tin nhạy cảm. | `audit_logs`, `workspace_documents`, `evidences` |
| **5. Sự kiện và vận hành** | Thử giao nhận lỗi, gửi lại idempotent, xử lý sai lệch hash và phát cảnh báo hàng chờ. Đối chiếu tác vụ giao nhận với lịch sử nghiệp vụ. | `event_inbox`, `event_outbox`, `integration_batches`, `exception_queue` |

### Bộ đầu ra kiến trúc IT cần trả cho từng hạng mục kiểm kê
Với mỗi năng lực trong 5 nhóm trên, hồ sơ thẩm định IT cần trả đủ bảng quyết định gồm:
1. Chủ sở hữu kỹ thuật, thành phần và phiên bản thực tế của NEVANTIS.
2. Điểm tích hợp, kết quả thử nghiệm phân quyền 2 khách/2 hub và truy vết hồ sơ.
3. Khoảng trống (gap) so với yêu cầu `51` mã đặc tả L3, quyền sử dụng mã nguồn/giấy phép.
4. Quyết định kiến trúc cho từng hạng mục (`Tái sử dụng`, `Tích hợp`, hay `Tự xây`), kèm chi phí, trách nhiệm hỗ trợ vận hành và định lượng tách biệt giữa lõi dùng chung và nghiệp vụ đặc thù NEVANTA.

---

## 6. Hợp đồng Giao diện Tích hợp (`INT-01` → `INT-05`)

Các giao diện tích hợp giữa Website công khai, Google Workspace, hệ thống khách hàng/đối tác và hệ thống báo cáo/tài chính tuân thủ chặt chẽ quy ước tại Mục 14 Đặc tả 0.1 và Phần 1.4 PTTK:

| Mã | Kênh tích hợp | Hợp đồng dữ liệu, Trường khóa & Cơ chế an toàn | Quy ước lỗi & Idempotency |
| --- | --- | --- | --- |
| **INT-01** | **Website Việt–Anh ↔ L3** | **Đọc tin:** Đọc từ `web_publications` có `publication_status = PUBLISHED` và `now() <= valid_to` theo `locale` (`vi`/`en`) và `content_version`.<br>**Gửi hồ sơ:** Gửi `publication_id`, `locale`, `idempotency_key`, `notice_version`, `submitted_payload` và tệp đính kèm qua lớp Edge WAF/Scan; nhận về `receipt_id`, `correlation_id` và trạng thái tiếp nhận. | Gửi lại cùng `receipt_idempotency_key` trả về đúng `receipt_id` cũ (idempotent). Tệp/tin hết hạn trả mã lỗi xử lý được, không tạo bản ghi rác. |
| **INT-02** | **Google Workspace ↔ L3** | Đồng bộ chỉ mục `workspace_documents`: `external_document_id`, `doc_version`, `document_type`, `classification`, `permission_status`, `owner`, `document_uri`, `last_checked_at`. Kiểm tra quyền hai đầu giữa Workspace và L3. | Phát hiện tệp bị di chuyển, xóa hoặc thu hồi quyền → cập nhật `permission_status` và đẩy vào `exception_queue` (`UC-25`, `UC-31`). Gián đoạn tạm thời thử lại theo lịch, không làm hỏng dữ liệu L3. |
| **INT-03** | **Khách / Đối tác → L3 (Batch / API)** | Tiếp nhận mẫu chuẩn hoặc API có `batch_id`, `integration_code`, `batch_type`, `schema_version`, cùng chi tiết từng dòng (`line_no`, `source_row_key`). Trả kết quả nhận/từ chối theo từng dòng (`integration_batch_lines`) và tổng hợp (`total_records = success_records + failed_records`). | Dòng sai định dạng, thiếu mã hoặc xung đột ghi `error_code` và đẩy sang `exception_queue` có chủ xử lý và `due_at`; dòng hợp lệ ghi nghiệp vụ bình thường (`UC-26`). |
| **INT-04** | **L3 → Báo cáo / Tài chính** | Phát hành **2 luồng feed tách biệt** qua `event_outbox`: (1) `QUARTERLY_KPI` (theo D05) và (2) `COMMERCIAL` / `CUSTOMER_BILLING` (theo kỳ thanh toán). Payload bắt buộc có `period_code`, `snapshot_id`, `rule_version_id`, `as_of`, `checksum` và liên kết căn cứ. | Chỉ phát hành sau khi `period_snapshots.snapshot_status = LOCKED`. Hỗ trợ đối chiếu checksum và phát hành bản điều chỉnh tham chiếu `parent_snapshot_id`. |
| **INT-05** | **Sự kiện dùng chung (Event Bus)** | Mỗi sự kiện ghi tại `event_inbox` phải có `event_id`, `source_system`, `schema_version`, `effective_at`, `received_at`, `payload_hash`. Áp dụng ràng buộc duy nhất `UK(source_system, event_id)`. | **Cùng mã + cùng `payload_hash`** → trả kết quả cũ (idempotent). **Cùng mã + khác `payload_hash`** → đẩy luồng xung đột trên `exception_queue`. Lỗi tạm thời retry có giới hạn (`retry_count`). |

### Quy ước kỹ thuật bắt buộc cho mọi giao diện tích hợp
1. **Định danh & Bảo mật kênh gọi:** Mọi bên gọi tích hợp dùng danh tính dịch vụ riêng (`api_clients` gắn `users` có `account_type = SERVICE`) với phạm vi `allowed_scopes` giới hạn theo hợp đồng; không dùng tài khoản người thật.
2. **Ngày nghiệp vụ vs Dấu thời gian kỹ thuật:** Ngày nghiệp vụ (`d1_date`, `start_date`, `due_date`, ngày hiệu lực) lưu kiểu `DATE` theo lịch Việt Nam (không dịch múi giờ); dấu thời gian kỹ thuật (`received_at`, `occurred_at`, `published_at`) lưu chuẩn ISO 8601 có múi giờ.
3. **Phân tách trạng thái giao nhận & Bảo vệ PII:** Phân biệt rõ trạng thái *đã nhận để xử lý* (`RECEIVED`) với *đã ghi nghiệp vụ thành công* (`PROCESSED`). Nhật ký giao nhận chỉ dùng mã tham chiếu (`submission_id`, `correlation_id`), không lưu nội dung PII thô trong log vận hành.

> **[ĐÃ CHỐT (11/12/2026) — A02-2 & A02-4 · Phương án A]:**  
> - **`A02-2`:** Sắp xếp thư mục Google Workspace theo `Khách hàng / Khu vực / Loại tài liệu`; tự động kiểm tra quyền tệp mỗi `15–60 phút/lần` (hoặc webhook).  
> - **`A02-4`:** IT chạy đo tải giả lập đại diện `3` địa bàn (Đông HP, Tây HP, Quảng Yên) rồi trình ngưỡng hiệu năng, bảo trì và RTO/RPO phù hợp chi phí hạ tầng trước nghiệm thu `U14`/`U15`.

---

## 7. Danh mục Chuẩn Hóa Mã Luồng Chức năng (`FN-*`) trong Bộ Tài liệu `sad/`

Để bảo đảm truy vết khép kín giữa `51` yêu cầu SRS, `38` Use Case (`UC-01..UC-38`) và thiết kế 4 lớp luồng trong `sad/02` → `sad/05`, toàn bộ bộ tài liệu sử dụng **26 mã `FN-*`**: **11 mã kế thừa trực tiếp từ `PTTK` gốc** và **15 mã bổ sung** (gắn nhãn `[Mã định danh cấu trúc đề xuất mới]` tại nơi định nghĩa và ghi nhận trong [CHANGELOG.md](../CHANGELOG.md)).

| Tài liệu SAD | Phân hệ | Mã kế thừa từ `PTTK` (11 mã) | Mã bổ sung `[Mã định danh cấu trúc đề xuất mới]` (15 mã) | Use Case phủ |
| --- | --- | --- | --- | --- |
| [02-luong-crm-web.md](./02-luong-crm-web.md) | 1. CRM & Danh mục<br>2. Website Việt–Anh | `FN-CRM-01`, `FN-CRM-02`, `FN-WEB-01` | `FN-CRM-03`, `FN-WEB-02` | `UC-01..05`, `UC-27`, `UC-36` |
| [03-luong-ats-vms.md](./03-luong-ats-vms.md) | 3. ATS & Onsite<br>4. VMS Nguồn tuyển | `FN-ATS-01`, `FN-VMS-01` | `FN-ATS-02`, `FN-ATS-03`, `FN-VMS-02` | `UC-06..12` |
| [04-luong-ho-chieu-viec-lam.md](./04-luong-ho-chieu-viec-lam.md) | 5. Hộ chiếu & Job Fit<br>6. Việc làm & Hỗ trợ | `FN-HC-01`, `FN-VL-01` | `FN-HC-02`, `FN-HC-03`, `FN-VL-02`, `FN-VL-03` | `UC-13..18`, `UC-28`, `UC-30`, `UC-35` |
| [05-luong-thuong-mai-bao-mat-tich-hop.md](./05-luong-thuong-mai-bao-mat-tich-hop.md) | 7. Thương mại & Khóa kỳ<br>8. Bảo mật, I18 & Tích hợp | `FN-TM-01`, `FN-TM-02` *(đủ 4 lớp)*, `FN-SEC-01`, `FN-INT-01` | `FN-TM-03`, `FN-SEC-02`, `FN-SEC-03`, `FN-INT-02`, `FN-INT-03`, `FN-OPS-01` | `UC-19..26`, `UC-29`, `UC-31..34`, `UC-37`, `UC-38` |
