import { describe, test, expect } from 'vitest';
import { createLogger, redactSensitiveData } from '../../src/core/monitoring';
import { VirtualList, computeVirtualWindow } from '../../src/shared/components/VirtualList';

describe('Logger and VirtualList', () => {
  test('logger redacts sensitive data including JWT, Phone, CCCD', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoyNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
    const phone = '0912345678';
    const cccd = '123456789012';
    
    expect(redactSensitiveData(jwt)).toBe('[REDACTED_JWT]');
    expect(redactSensitiveData(phone)).toBe('[REDACTED_PHONE]');
    expect(redactSensitiveData(cccd)).toBe('[REDACTED_CCCD]');

    const data = { 
      password: 'secretpassword', 
      email: 'test@example.com',
      personal: {
        phone: '0987654321',
        national_id: '987654321098'
      },
      token: jwt
    };
    const redacted = redactSensitiveData(data) as any;
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.email).toBe('[REDACTED]');
    expect(redacted.personal.phone).toBe('[REDACTED]');
    expect(redacted.personal.national_id).toBe('[REDACTED]');
    expect(redacted.token).toBe('[REDACTED]');
  });

  test('logger creates log entry with correlation id', () => {
    const logger = createLogger('test-scope');
    const entry = logger.info('test message');
    expect(entry.scope).toBe('test-scope');
    expect(entry.correlationId).toBeDefined();
    expect(entry.message).toBe('test message');
  });

  test('computeVirtualWindow calculates correct range', () => {
    const result = computeVirtualWindow({
      totalCount: 100,
      itemHeight: 20,
      containerHeight: 100,
      scrollTop: 100,
      overscan: 2
    });
    // scrollTop 100, itemHeight 20 -> visible start at index 5 (100/20)
    // containerHeight 100 -> 5 items visible -> visible end at index 5 + 100/20 = 10
    // overscan 2 -> startIndex = 5 - 2 = 3, endIndex = 10 + 2 = 12
    expect(result.startIndex).toBe(3);
    expect(result.endIndex).toBe(12);
  });
});
