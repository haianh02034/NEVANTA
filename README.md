# NEVANTA L3 — Dự án Hệ thống Tuyển dụng, Onsite & Quản trị Việc làm

**Phiên bản tài liệu chuẩn (Baseline):** `v1.0` · **Ngày chốt:** `11/12/2026` · **NECIMATECH GROUP**

Toàn bộ hồ sơ đặc tả, kiến trúc, Use Case, ERD, ràng buộc DDL và bộ test case nghiệm thu đã được chuẩn hóa, chốt đầy đủ `31/31` quyết định và đóng gói duy nhất tại thư mục **`docs/`**.

## Bắt đầu nhanh
- **Chỉ mục tổng thể bộ tài liệu chuẩn:** [docs/README.md](./docs/README.md)
- **Tổng quan & Ranh giới hệ thống:** [docs/01-tong-quan-va-ranh-gioi.md](./docs/01-tong-quan-va-ranh-gioi.md)
- **Kiến trúc tổng thể (SAD) & 4 lớp luồng:** [docs/sad/01-kien-truc-tong-the.md](./docs/sad/01-kien-truc-tong-the.md)
- **Đặc tả yêu cầu (SRS · 51 mã):** [docs/srs/01-crm-danh-muc.md](./docs/srs/01-crm-danh-muc.md)
- **Actors, RACI & 38 Use Cases:** [docs/use-cases/00-tong-quan-actors-raci-lifecycle.md](./docs/use-cases/00-tong-quan-actors-raci-lifecycle.md)
- **ERD phân tách (`100` thực thể, `238` quan hệ) & DDL PostgreSQL:** [docs/erd/00-erd-tong-quan.md](./docs/erd/00-erd-tong-quan.md) · [docs/erd/08-rang-buoc-csdl-ddl.md](./docs/erd/08-rang-buoc-csdl-ddl.md)
- **Ma trận truy vết & 73 Test Case UAT (`U01–U16`):** [docs/traceability/ma-tran-truy-vet.md](./docs/traceability/ma-tran-truy-vet.md) · [docs/traceability/bo-test-case-nghiem-thu.md](./docs/traceability/bo-test-case-nghiem-thu.md)
- **Sổ quyết định đã chốt (`31/31`) & Nhật ký thay đổi:** [docs/quan-tri/danh-muc-muc-cho-chot.md](./docs/quan-tri/danh-muc-muc-cho-chot.md) · [docs/CHANGELOG.md](./docs/CHANGELOG.md)

## Tóm tắt các quyết định nền tảng đã chốt
- **Hướng kỹ thuật (`A02-1`):** Tự xây mới toàn bộ hệ thống NEVANTA L3 (không phụ thuộc kiểm kê nền tảng NEVANTIS).
- **Phân quyền & Phê duyệt (`A01-3`, `A01-4`, `A08-3`, `A04-4`, `A08-1`):** Dùng trực tiếp bảng RACI làm căn cứ ban hành; Anh Hữu (`ACT-03`) duyệt JD trực tiếp, thẩm định tranh chấp nguồn (SLA `5–7` ngày) và tự duyệt chi kèm phiếu báo cáo; khi `ACT-03` vắng mặt đẩy thẳng lên Trưởng dự án (`ACT-12`) duyệt thay.
- **Vận hành & Thương mại (`A05-3`, `A05-4`, `A04-5`, `A02-5`, `A07-2`):** Giữ `K03A` khi chuyển nhà máy cùng khách; tự xác nhận K03 khi 2 phía khớp + hậu kiểm mẫu; Website GĐ1 không đăng nhập ứng viên; tách bản chốt `QUARTERLY_KPI` và `CUSTOMER_BILLING`/`COMMERCIAL`; bổ sung 4 cột nguồn `entitlement_key` vào `charges`.
