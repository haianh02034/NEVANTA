# PRD-R16: Retry & Exception Queue Helper (P1)

## Mục tiêu
Tạo pure TypeScript helper `retryQueue.ts` và unit test cho hàng chờ retry (exponential backoff) và dead-letter/exception queue của Workflow Automation Engine.

## File được phép sửa / tạo
- Tạo mới: `web/src/lib/retryQueue.ts`
- Tạo mới: `web/tests/unit/retry-queue.test.ts`

## File cấm sửa
- Tất cả các file khác (không đọc/sửa `useNevantaStore.tsx`, `AppShell.tsx`, `package.json`, v.v.).

## Yêu cầu kỹ thuật
- Export `type RetryJobStatus = 'PENDING' | 'RETRY_SCHEDULED' | 'DEAD_LETTER' | 'SUCCEEDED'`
- Export `interface RetryJob`:
  - `id: string`
  - `idempotencyKey: string`
  - `attempts: number`
  - `maxAttempts: number`
  - `status: RetryJobStatus`
  - `nextRunAt: string | null` (ISO string)
  - `lastError?: string`
- Export `function computeBackoffMs(attempts: number, baseDelayMs = 1000, maxDelayMs = 60000): number`
  - Tính `Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.max(0, attempts - 1)))`
- Export `function recordJobFailure(job: RetryJob, errorMessage: string, nowIso = new Date().toISOString(), baseDelayMs = 1000): RetryJob`
  - Tăng `attempts` lên 1, gán `lastError: errorMessage`.
  - Nếu `attempts >= maxAttempts`: `status = 'DEAD_LETTER'`, `nextRunAt = null`.
  - Ngược lại: `status = 'RETRY_SCHEDULED'`, `nextRunAt = new Date(Date.parse(nowIso) + computeBackoffMs(attempts, baseDelayMs)).toISOString()`.
- Export `function recordJobSuccess(job: RetryJob): RetryJob`
  - Trả về bản sao với `status: 'SUCCEEDED'`, `nextRunAt: null`.
- Viết unit test trong `web/tests/unit/retry-queue.test.ts` kiểm tra backoff, chuyển sang `RETRY_SCHEDULED`, chuyển sang `DEAD_LETTER` khi đạt `maxAttempts`, và `recordJobSuccess`.

## Kiểm thử & Hoàn thành
- Chạy trong `web/` (dùng `;` trên PowerShell): `npm run test:unit; npm run build`
- Gọi `submit_and_exit` khi xong.
