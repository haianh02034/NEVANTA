# AGENTS.md — Chỉ dẫn Bắt buộc cho AI Coding Agent (NEVANTA L3)

Tệp này được Cline CLI và các AI Coding Agent tự động nạp khi làm việc trên repository **NEVANTA**. Mọi quy tắc dưới đây có tính chất **MUST / MUST NOT** (bắt buộc tuyệt đối). Không AI Agent nào có quyền tự ý tạo ngoại lệ.

---

## Quy tắc thực hiện P0/P1 theo từng bước

- Codex làm trực tiếp, không dùng Cline hoặc giao việc cho agent khác.
- Đọc `docs/agent-log.md`, `git status` và `git log` trước khi làm. Khi báo cáo lệch với repo, lấy repo làm căn cứ và nêu rõ chênh lệch.
- Không chạy lệnh, test hoặc migration lên Production. Nếu cấu hình có tham chiếu Production, dừng lệnh liên quan; chỉ tiếp tục khi đã xác minh đích thực thi riêng là local loopback.
- Làm trên nhánh riêng; không sửa trực tiếp `dev`, không tự merge hoặc push.
- Không làm yếu test hoặc RLS. Không in secret.
- Chỉ ghi **ĐẠT** khi có lệnh đã chạy và output xác nhận. Ghi **KHÔNG ĐẠT** cho lần chạy thất bại và **CHƯA CHẠY** khi chưa thực thi.
- Dừng và báo cáo sau mỗi bước. Thứ tự: 0015, 0016 (chờ chốt kỳ phí), T2, T1, T5 (duyệt thiết kế trước khi code). T4, T6 và T7 chờ Staging.

---

## 1. Tài liệu Bắt buộc Đọc & Thứ tự Ưu tiên

Trước khi lập kế hoạch hoặc chỉnh sửa mã nguồn, Agent phải tham chiếu và tuân thủ 3 tài liệu gốc trong `docs/plan/` theo thứ tự ưu tiên sau:

1. **`docs/plan/NEVANTA_Engineering_Rules.md`** *(Ưu tiên cao nhất)* — Bộ 151 quy tắc kỹ thuật thuộc 12 nhóm chuyên môn, 15 Absolute Red Lines và 12 điều kiện Definition of Done.
2. **`docs/plan/NEVANTA_L3_Ke_hoach_nang_cap.md`** — Kế hoạch nâng cấp 8 Phase (82 công việc), mục tiêu kiến trúc Modular Monolith, bộ KPI kỹ thuật và điều kiện nghiệm thu từng Phase.
3. **`docs/plan/NEVANTA_L3_Bao_cao_danh_gia_ky_thuat.md`** — Báo cáo rà soát tĩnh hiện trạng kỹ thuật. **Lưu ý bắt buộc:** Mọi phát hiện trong báo cáo là kết quả rà soát tĩnh trên bản chụp trước đó; bắt buộc xác minh lại trên mã nguồn thực tế hiện tại trước khi đề xuất hoặc sửa đổi (`RULE-AI-02`, `RULE-AI-05`).

**Hồ sơ đặc tả nghiệp vụ & kiến trúc chuẩn L3 (`v1.0`):**
- Chỉ mục trung tâm: `docs/README.md`
- Đặc tả yêu cầu (SRS): `docs/srs/` · Kiến trúc (SAD): `docs/sad/` · Mô hình dữ liệu (ERD & DDL): `docs/erd/`
- Ma trận phân quyền: `MA_TRAN_PHAN_QUYEN_NEVANTA.md`, `MA_TRAN_PHAN_QUYEN_CHI_TIET.md`, `DANH_SACH_ROLE_NEVANTA.md`
- Truy vết & kiểm thử UAT: `docs/traceability/`

Nếu phát hiện mâu thuẫn giữa các tài liệu hoặc giữa tài liệu với mã nguồn thực tế: **DỪNG LẠI, ghi rõ điểm mâu thuẫn và báo cáo cho Technical Lead / Người phê duyệt — tuyệt đối không tự ý suy diễn hoặc tự chọn phương án** (`RULE-AI-01`, `RULE-AI-16`).

---

## 2. Quy ước Định danh Bắt buộc (Chống trùng Mã ID)

Do các tiền tố `SEC-`, `DAT-`, `PER-`, `OPS-`, `ARC-`, `INT-` xuất hiện ở cả kế hoạch nâng cấp, bộ quy tắc kỹ thuật và SRS, luôn ghi rõ tiền tố phân biệt:
- **`PLAN-<ID>`** cho công việc trong kế hoạch nâng cấp (ví dụ: `PLAN-AUD-01`, `PLAN-SEC-01`, `PLAN-DAT-01`, `PLAN-PER-01`, `PLAN-ARC-01`, `PLAN-OPS-01`, `PLAN-INT-01`, `PLAN-QA-01`).
- **`RULE-<ID>`** cho quy tắc trong `NEVANTA_Engineering_Rules.md` (ví dụ: `RULE-ARC-01`, `RULE-SEC-01`, `RULE-DB-01`, `RULE-DAT-01`, `RULE-PER-01`, `RULE-API-01`, `RULE-COD-01`, `RULE-BUS-01`, `RULE-TST-01`, `RULE-OPS-01`, `RULE-AI-01`, `RULE-DOC-01`).
- **`SRS-<ID>`** khi cần viện dẫn mã yêu cầu gốc trong `docs/srs/` bị trùng tên (ví dụ: `SRS-SEC-01`, `SRS-INT-01`, `SRS-OPS-01`).

---

## 3. Absolute Red Lines — Các Giới hạn Tuyệt đối Không Được Vi Phạm

### 3.1. 15 Giới hạn Kỹ thuật & Nghiệp vụ (`NEVANTA_Engineering_Rules.md` — Mục 13)
1. **Không** vô hiệu hóa RLS hoặc Authorization để xử lý lỗi.
2. **Không** đưa Service Role Key, mật khẩu hoặc Secret vào Frontend.
3. **Không** tin tưởng quyền truy cập hoặc phạm vi Hub do Client tự khai báo (`Frontend không phải là Security Boundary`).
4. **Không** đưa dữ liệu cá nhân thật của người lao động vào môi trường Development / Testing.
5. **Không** tự ý xóa, phá hủy hoặc ghi đè dữ liệu Production.
6. **Không** triển khai (deploy) lên Production khi chưa có phê duyệt.
7. **Không** bỏ qua Security Gate hoặc CI/CD Gate.
8. **Không** xóa Test, nới lỏng Assertion hoặc giả mạo kết quả kiểm thử.
9. **Không** sử dụng Global Refresh (`refreshAll()`) mặc định cho mọi thao tác nghiệp vụ mới/đã tối ưu.
10. **Không** tải toàn bộ bảng dữ liệu lớn về Client (bắt buộc phân trang & chỉ `SELECT` các cột cần thiết).
11. **Không** cho phép truy cập hoặc giải mã PII ngoài phạm vi được cấp quyền; luôn tuân thủ nguyên tắc **Fail-Closed** (`RULE-DAT-12`).
12. **Không** tự ý thay đổi Business Rules đã được phê duyệt (Maker–Checker, `Dx = D1 + (x - 1)`, `K03A/K03B`, `entitlement_key`, khóa kỳ bất biến).
13. **Không** cho phép các CMS / hệ thống tích hợp sử dụng chung tài khoản Database đặc quyền.
14. **Không** phát hành khi còn lỗ hổng bảo mật Critical/High đã xác nhận chưa xử lý.
15. **Không** đánh đổi tính bảo mật và toàn vẹn dữ liệu để lấy hiệu năng hoặc tiến độ.

### 3.2. Giới hạn Vận hành Bắt buộc cho Cline CLI (`docs/AGY_TASK.md` — Mục 3 & 6)
16. **Không** kết nối, deploy hay chạy migration lên Production hoặc môi trường từ xa. **Không** chạy `git push`, **không** `git merge` vào `main` (hoặc bất kỳ nhánh nào khác), **không** `git reset --hard` / `git checkout --` làm mất dấu vết khi chưa có lệnh rõ ràng.
17. **Không** thực thi `DROP`, `TRUNCATE`, `DELETE` không điều kiện, hoặc `supabase db reset` trên bất kỳ database nào ngoài database local dùng một lần đã được cấp phép rõ trong file task.
18. **Không** đưa API key, token, mật khẩu, `.env*` hoặc dữ liệu người lao động thật vào prompt, mã nguồn, file task, log hay dịch vụ ngoài.
19. **Không** xóa hoặc nới lỏng test, RLS policy, kiểm tra MFA, hay input validation để ép test/build vượt qua.
20. **Không** tự ý thêm tính năng ngoài phạm vi hoặc cài đặt dependency mới (`npm install <pkg>`) khi chưa được phê duyệt trong kế hoạch task.
21. **Không** tuyên bố hay đánh dấu `PASS` cho bất kỳ kiểm thử hoặc lệnh nào chưa thực sự chạy và xác minh kết quả.

---

## 4. Quy trình Thực thi Bắt buộc cho Từng Task (`docs/tasks/<TASK-ID>.md`)

1. **Đọc đặc tả Task:** Mọi phiên làm việc của Cline đều gắn với một tệp `docs/tasks/<TASK-ID>.md`. Phải đọc kỹ: Mục tiêu, File được phép sửa, File cấm sửa, các `RULE-*` liên quan, Tiêu chí nghiệm thu và Lệnh kiểm thử.
2. **Khi chạy ở chế độ Lập kế hoạch (`-p` / `--plan`):**
   - Khảo sát và xác minh mã nguồn thực tế liên quan.
   - Xuất bản **Implementation Plan** rõ ràng (hiện trạng xác minh được, danh sách file dự kiến sửa, thay đổi chi tiết, kế hoạch kiểm thử, đánh giá rủi ro/ảnh hưởng phân hệ khác).
   - **Tuyệt đối chưa sửa mã nguồn hoặc chạy lệnh làm thay đổi trạng thái repo.**
3. **Khi chạy ở chế độ Thực thi (sau khi Plan đã được duyệt):**
   - Bám sát 100% kế hoạch đã duyệt đính kèm trong `docs/tasks/<TASK-ID>.md`.
   - **Chỉ được sửa** các tệp liệt kê trong mục *File được phép sửa*.
   - **Tuyệt đối cấm sửa** các tệp điều phối và cấu hình bảo vệ: `AGENTS.md`, `GEMINI.md`, `docs/AGY_TASK.md`, `docs/plan/**`, `docs/tasks/**`, `docs/evidence/**`, `.cline/**`, `.env*`, `supabase/.temp/**` (trừ khi file task chỉ định đích danh và đã được người có thẩm quyền phê duyệt).
   - Tự chạy các lệnh kiểm thử/build theo yêu cầu của task.
   - Báo cáo kết quả cuối phiên gồm: (a) danh sách file đã sửa, (b) lệnh test/build đã chạy và kết quả thực tế, (c) lỗi hoặc giới hạn còn tồn tại (`RULE-AI-10`, `RULE-AI-11`, `RULE-AI-12`).

---

## 5. Definition of Done — 12 Điều kiện Hoàn thành Nhiệm vụ (`NEVANTA_Engineering_Rules.md` — Mục 15)

Một task chỉ được xem là hoàn thành khi đạt đủ **12/12** tiêu chí sau:

- [ ] **1.** Đúng phạm vi yêu cầu và Acceptance Criteria trong `docs/tasks/<TASK-ID>.md`.
- [ ] **2.** Không vi phạm bất kỳ quy tắc MUST / MUST NOT nào trong `NEVANTA_Engineering_Rules.md`.
- [ ] **3.** Không làm suy yếu cơ chế bảo mật hiện tại (RBAC, RLS, Hub scope, MFA, PII Vault, Audit hash chain).
- [ ] **4.** Không phát sinh lỗi TypeScript (`tsc -b`) hoặc ESLint (khi bộ lint được cấu hình).
- [ ] **5.** Đã kiểm tra ảnh hưởng (blast radius) tới các phân hệ liên quan.
- [ ] **6.** Đã viết hoặc cập nhật Test cần thiết (bao gồm cả Positive và Negative cases theo `RULE-TST-01..05`).
- [ ] **7.** Unit Test và Integration Test liên quan chạy thực tế và đạt yêu cầu.
- [ ] **8.** Build ứng dụng thành công (`npm run build` trong `web/`).
- [ ] **9.** Không phát sinh Secret, credential hoặc PII thật trong mã nguồn và log.
- [ ] **10.** Không làm vượt Performance Budget đã phê duyệt (`npm run perf:budget` trong `web/`: Initial JS Gzip ≤ 170 KB, Brotli ≤ 140 KB, Lazy Chunk Gzip ≤ 60 KB, CSS Gzip ≤ 20 KB).
- [ ] **11.** Đã cập nhật tài liệu kỹ thuật liên quan nếu có thay đổi API/Schema/Nghiệp vụ (`RULE-AI-13`, `RULE-DOC-01..08`).
- [ ] **12.** Có Code Review của Technical Lead (agy) và phê duyệt của Người có thẩm quyền theo mức độ rủi ro.
