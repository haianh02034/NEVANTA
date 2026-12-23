# ADR-001: Kiến trúc Frontend Modular Monolith (`PLAN-ARC-01`)

- **Trạng thái:** Proposed (đã chốt định hướng tại `NEVANTA_L3_Ke_hoach_nang_cap.md` Phase 05, chờ duyệt chi tiết từng đợt di chuyển module)
- **Ngày:** `2026-12-23`
- **Quy tắc liên quan:** `RULE-ARC-01..09`, `RULE-PER-01..02`, `RULE-COD-03`

## 1. Bối cảnh
`web/src/` hiện tổ chức theo lớp kỹ thuật (`pages/`, `components/`, `store/`, `lib/`) với một Global Store tập trung (`useNevantaStore.tsx`, `1.147` dòng). Điều này khiến phạm vi ảnh hưởng khi thay đổi hoặc làm mới dữ liệu khó cô lập giữa CRM, ATS, VMS, Employment, Commercial và Admin.

## 2. Quyết định kiến trúc
Chuyển dần sang **Modular Monolith** (không tách Microservices) theo cấu trúc mục tiêu:
- `web/src/app/`: `providers/`, `router/`, `layouts/`
- `web/src/core/`: `auth/`, `permissions/`, `security/`, `api/`, `monitoring/`
- `web/src/shared/`: `components/`, `hooks/`, `types/`, `utils/`
- `web/src/config/`: cấu hình tập trung
- `web/src/modules/`: `crm/`, `careers/`, `ats/`, `vms/`, `job-fit/`, `workforce/`, `commercial/`, `reporting/`, `notification/`, `admin/`

## 3. Luật chiều phụ thuộc (`RULE-ARC-05`)
1. `shared/` và `core/` **không được** import ngược từ `modules/*`.
2. Mỗi `modules/<A>/` **chỉ giao tiếp** với `modules/<B>/` qua Typed Contract công khai (`index.ts` / `contracts.ts`), không truy cập state nội bộ của nhau.
3. Thay đổi dữ liệu trong một phân hệ (ví dụ CRM) **không được** kích hoạt tải lại các phân hệ không liên quan (`RULE-PER-01..02`).

## 4. Lộ trình di chuyển tăng dần (không phá vỡ nghiệp vụ hiện hành)
- `PLAN-ARC-02`: `crm/` & `careers/`
- `PLAN-ARC-03`: `ats/` & `vms/`
- `PLAN-ARC-04`: `job-fit/` & `workforce/`
- `PLAN-ARC-05`: `commercial/`, `reporting/`, `notification/`, `admin/`
- `PLAN-ARC-06`: Thu dọn legacy store & bổ sung kiểm tra tự động 0 circular dependencies.
