# Chiến lược Phát hành & Rollback — NEVANTA L3 (`PLAN-OPS-14`)

- **Phiên bản:** `v1.0` · **Ngày:** `2026-12-23`
- **Quy tắc liên quan:** `RULE-OPS-08`, `RULE-OPS-09`, `RULE-OPS-13`, `RULE-DB-03..04`, `RULE-DB-15`

## 1. Quy trình Phát hành Chuẩn (Promotion Flow)
1. **Nhánh nhiệm vụ (`task/<TASK-ID>`):** Phát triển và kiểm thử cục bộ (`npm run test:unit`, `npm run build`, `npm run perf:budget`).
2. **Pull Request → `dev-deploy`:** Tự động chạy toàn bộ 3 cổng trong `.github/workflows/ci-release-gates.yml` (Quality/Perf, SCA `npm audit --audit-level=high`, Gitleaks).
3. **Staging Verification:** Áp dụng SQL migrations trên **project Staging tách biệt** trước Production; chạy integration tests và `EXPLAIN (ANALYZE, BUFFERS)`.
4. **Production Approval (`main`):** Chỉ merge và deploy `main` (`https://nevanta.neciam.vn`) khi có phê duyệt của Trưởng dự án (`ACT-12`).

## 2. Phương án Rollback Đồng bộ
- **Frontend (Vercel):** Sử dụng **Instant Rollback** về bản deployment Production ổn định gần nhất trong dashboard Vercel (`< 1 phút`).
- **Database (PostgreSQL / Supabase):**
  - Luôn viết migration theo mẫu **Expand-and-Contract** (thêm cột/bảng/index mới trước, tương thích ngược với bản code cũ).
  - Không thực thi `DROP COLUMN` / `DROP TABLE` trực tiếp trong cùng bản release thay đổi code.
  - Nếu migration gây lỗi: ưu tiên **forward-fix migration** mới có kiểm thử; chỉ khôi phục PITR khi xảy ra hỏng dữ liệu nghiêm trọng có phê duyệt của `ACT-12` (`PLAN-OPS-07`).

## 3. Quy ước Versioning
Tuân thủ SemVer đề xuất: `v1.1.0` (Security), `v1.2.0` (Data Protection), `v1.3.0` (Performance), `v1.4.0` (Modular Architecture), `v1.5.0` (DevSecOps), `v1.6.0` (NEVANTIS Contract), `v2.0.0` (Production Release).
