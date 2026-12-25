import { describe, it, expect } from 'vitest';
import {
  computeBackoffMs,
  recordJobFailure,
  recordJobSuccess,
  RetryJob,
} from '../../src/lib/retryQueue';

describe('retryQueue', () => {
  it('computes exponential backoff correctly', () => {
    expect(computeBackoffMs(1, 1000, 60000)).toBe(1000); // 1000 * 2^0
    expect(computeBackoffMs(2, 1000, 60000)).toBe(2000); // 1000 * 2^1
    expect(computeBackoffMs(3, 1000, 60000)).toBe(4000); // 1000 * 2^2
    expect(computeBackoffMs(10, 1000, 60000)).toBe(60000); // capped at maxDelayMs
  });

  it('records job failure and schedules retry when attempts < maxAttempts', () => {
    const job: RetryJob = {
      id: 'job-1',
      idempotencyKey: 'idem-1',
      attempts: 0,
      maxAttempts: 3,
      status: 'PENDING',
      nextRunAt: null,
    };

    const now = '2026-01-01T00:00:00.000Z';
    const failedJob = recordJobFailure(job, 'Network error', now, 1000);

    expect(failedJob.attempts).toBe(1);
    expect(failedJob.status).toBe('RETRY_SCHEDULED');
    expect(failedJob.lastError).toBe('Network error');
    // attempts=1, computeBackoffMs(1)=1000ms => 2026-01-01T00:00:01.000Z
    expect(failedJob.nextRunAt).toBe('2026-01-01T00:00:01.000Z');
  });

  it('records job failure and moves to DEAD_LETTER when attempts >= maxAttempts', () => {
    const job: RetryJob = {
      id: 'job-2',
      idempotencyKey: 'idem-2',
      attempts: 2,
      maxAttempts: 3,
      status: 'RETRY_SCHEDULED',
      nextRunAt: '2026-01-01T00:00:01.000Z',
    };

    const now = '2026-01-01T00:00:02.000Z';
    const deadJob = recordJobFailure(job, 'Fatal error', now, 1000);

    expect(deadJob.attempts).toBe(3);
    expect(deadJob.status).toBe('DEAD_LETTER');
    expect(deadJob.lastError).toBe('Fatal error');
    expect(deadJob.nextRunAt).toBeNull();
  });

  it('records job success correctly', () => {
    const job: RetryJob = {
      id: 'job-3',
      idempotencyKey: 'idem-3',
      attempts: 1,
      maxAttempts: 3,
      status: 'RETRY_SCHEDULED',
      nextRunAt: '2026-01-01T00:00:01.000Z',
      lastError: 'Temporary glitch',
    };

    const successJob = recordJobSuccess(job);
    expect(successJob.status).toBe('SUCCEEDED');
    expect(successJob.nextRunAt).toBeNull();
  });
});
