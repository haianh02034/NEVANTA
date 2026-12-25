export type RetryJobStatus = 'PENDING' | 'RETRY_SCHEDULED' | 'DEAD_LETTER' | 'SUCCEEDED';

export interface RetryJob {
  id: string;
  idempotencyKey: string;
  attempts: number;
  maxAttempts: number;
  status: RetryJobStatus;
  nextRunAt: string | null;
  lastError?: string;
}

export function computeBackoffMs(attempts: number, baseDelayMs = 1000, maxDelayMs = 60000): number {
  return Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.max(0, attempts - 1)));
}

export function recordJobFailure(job: RetryJob, errorMessage: string, nowIso = new Date().toISOString(), baseDelayMs = 1000): RetryJob {
  const attempts = job.attempts + 1;
  if (attempts >= job.maxAttempts) {
    return {
      ...job,
      attempts,
      status: 'DEAD_LETTER',
      nextRunAt: null,
      lastError: errorMessage,
    };
  }

  const delayMs = computeBackoffMs(attempts, baseDelayMs);
  const nextRunAt = new Date(Date.parse(nowIso) + delayMs).toISOString();

  return {
    ...job,
    attempts,
    status: 'RETRY_SCHEDULED',
    nextRunAt,
    lastError: errorMessage,
  };
}

export function recordJobSuccess(job: RetryJob): RetryJob {
  return {
    ...job,
    status: 'SUCCEEDED',
    nextRunAt: null,
  };
}
