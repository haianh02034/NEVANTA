# Task Package D: Hoàn thiện Real Module Barrels (`PLAN-ARC-02`, `PLAN-ARC-03`, `PLAN-ARC-04`, `PLAN-ARC-05`)

## 1. Mục tiêu
Thay thế các file stub `export {}` trong 7 module còn lại của `web/src/modules/` bằng export thật tới đúng action hook hiện có trong `web/src/store/actions/` và các helper từ `../../core/api` (đúng mẫu `modules/ats/index.ts`, `modules/crm/index.ts`, `modules/vms/index.ts`).

## 2. File được phép sửa
- `web/src/modules/careers/index.ts` → export `useCrmWebActions` từ `../../store/actions/useCrmWebActions` + `core/api`
- `web/src/modules/workforce/index.ts` → export `useEmploymentActions` từ `../../store/actions/useEmploymentActions` + `core/api`
- `web/src/modules/job-fit/index.ts` → export `useQualityActions` từ `../../store/actions/useQualityActions` + `core/api`
- `web/src/modules/commercial/index.ts` → export `useFinanceActions` từ `../../store/actions/useFinanceActions` + `core/api`
- `web/src/modules/reporting/index.ts` → export `fetchDashboardKpi`, `type DashboardKpiSummary` từ `../../lib/dashboardKpi` + `core/api`
- `web/src/modules/notification/index.ts` → export `useNotificationActions` từ `../../store/actions/useNotificationActions` + `core/api`
- `web/src/modules/admin/index.ts` → export `useGovernanceActions` từ `../../store/actions/useGovernanceActions` + `core/api`

Mỗi file cũng export hằng số `MODULE_ID` (ví dụ `export const MODULE_ID = 'workforce' as const;`).

## 3. File cấm sửa
- Tất cả file khác ngoài 7 file mục 2. Tuyệt đối không cài package, không sửa `package.json`, không push/merge.

## 4. Quy tắc bắt buộc
- Đọc nhanh `web/src/modules/ats/index.ts` và kiểm tra tên export thực tế trong `web/src/store/actions/*.ts` và `web/src/lib/dashboardKpi.ts` trước khi viết.
- Giữ `0` boundary violation và `0` circular dependency (`node scripts/check-module-deps.mjs` trong `web/`).

## 5. Lệnh kiểm tra bắt buộc (trong `web/`)
- `npx tsc -b --noEmit`
- `node scripts/check-module-deps.mjs`
