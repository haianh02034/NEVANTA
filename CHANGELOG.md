# Changelog — NEVANTA L3

Tất cả các thay đổi đáng chú ý của hệ thống NEVANTA sẽ được ghi lại trong tệp này.
Định dạng dựa trên [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), tuân thủ định danh phiên bản ngữ nghĩa (Semantic Versioning).

---

## [2.0.0] — Dự kiến (Release Chính thức)
### Trạng thái & Nghiệm thu
- Hoàn thiện toàn bộ các hạng mục nâng cấp kiến trúc Modular Monolith, bảo mật nâng cao và hợp đồng tích hợp NEVANTIS.
- *Đang chờ hoàn tất kiểm thử tải cuối cùng và phê duyệt nghiệm thu chính thức từ Người có thẩm quyền.*

---

## [1.6.0] — 2026-03-30 (`PLAN-INT` & `PLAN-OPS`)
### Added
- Thêm hợp đồng tích hợp OIDC/SAML SSO với NEVANTIS (`docs/sad/nevantis-sso-contract.md`).
- Thêm hợp đồng đồng bộ vòng đời nhân sự qua Webhook ký số HMAC (`docs/sad/nevantis-lifecycle-sync-contract.md`).
- Thêm hợp đồng viễn trù và telemetry vận hành không PII (`docs/sad/nevantis-ops-telemetry-contract.md`).
- Thêm chính sách phân quyền dịch vụ tích hợp (`docs/sad/nevantis-service-access-policy.md`).
- Thêm hướng dẫn giám sát cơ sở dữ liệu (`docs/quan-tri/db-monitoring-guide.md`).
- Thêm quy tắc cảnh báo và quy trình leo thang sự cố (`docs/quan-tri/alerting-rules.md`).

---

## [1.5.0] — 2026-03-15 (DevSecOps & Audit hardening)
### Added
- Bổ sung cơ chế Hash Chain cho bảng `audit_logs` chống giả mạo nhật ký kiểm toán.
- Thiết lập tự động hóa kiểm tra bảo mật CI/CD Gate.

---

## [1.4.0] — 2026-03-01 (Modular Architecture Refactoring)
### Changed
- Tái cấu trúc mã nguồn sang mô hình Modular Monolith theo từng phân hệ nghiệp vụ độc lập.
- Chuẩn hóa ranh giới module và quy tắc giao tiếp nội bộ.

---

## [1.3.0] — 2026-02-15 (Performance Optimization)
### Added
- Tối ưu hóa truy vấn cơ sở dữ liệu và chỉ mục (Index) cho các bảng giao dịch lớn.
- Áp dụng nghiêm ngặt Performance Budget cho gói phân phối Frontend.

---

## [1.2.0] — 2026-02-01 (Data Protection & PII Vault)
### Added
- Triển khai mã hóa cột dữ liệu PII nhạy cảm (Vault pattern).
- Thiết lập quy tắc kiểm soát quyền truy cập dữ liệu nhân sự Fail-Closed.

---

## [1.1.0] — 2026-01-15 (Security & RBAC Enforcement)
### Added
- Chuẩn hóa ma trận phân quyền chi tiết cho tất cả các Role hệ thống NEVANTA.
- Củng cố cơ chế RLS (Row Level Security) 100% các bảng dữ liệu.

---

## [1.0.0] — 2026-01-01 (Baseline)
### Added
- Phát hành phiên bản nền tảng gốc (Baseline L3) của Hệ thống Quản trị Nội bộ NEVANTA.
