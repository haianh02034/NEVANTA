import { describe, it, expect } from 'vitest';
import { validateCandidateCsv } from '../../src/lib/csvBatchValidator';

describe('csvBatchValidator', () => {
  it('should handle empty or whitespace-only CSV', () => {
    const result = validateCandidateCsv('');
    expect(result.validRows).toEqual([]);
    expect(result.errors).toEqual([]);
    expect(result.duplicatePhones).toEqual([]);

    const result2 = validateCandidateCsv('   \n  ');
    expect(result2.validRows).toEqual([]);
    expect(result2.errors).toEqual([]);
  });

  it('should successfully parse valid CSV with header', () => {
    const csv = `full_name,phone,source_row_key
Nguyen Van A,0901234567,row-1
Tran Thi B,0912345678,row-2`;

    const result = validateCandidateCsv(csv);
    expect(result.errors).toEqual([]);
    expect(result.duplicatePhones).toEqual([]);
    expect(result.validRows).toHaveLength(2);
    expect(result.validRows[0]).toEqual({
      rowNumber: 2,
      fullName: 'Nguyen Van A',
      phone: '0901234567',
      sourceRowKey: 'row-1',
    });
  });

  it('should detect missing full name', () => {
    const csv = `fullName,phone,sourceRowKey
,0901234567,row-1`;

    const result = validateCandidateCsv(csv);
    expect(result.validRows).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toEqual({
      rowNumber: 2,
      field: 'fullName',
      reason: 'Họ tên ứng viên không được để trống',
    });
  });

  it('should detect invalid phone format (too short or too long or non-digits)', () => {
    const csv = `fullName,phone,sourceRowKey
Candidate One,123,row-1
Candidate Two,abc1234567890123,row-2`;

    const result = validateCandidateCsv(csv);
    expect(result.validRows).toHaveLength(0);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[0].field).toBe('phone');
    expect(result.errors[1].field).toBe('phone');
  });

  it('should detect duplicate phones within the same file', () => {
    const csv = `fullName,phone,sourceRowKey
Candidate One,0901234567,row-1
Candidate Two,090-123-4567,row-2
Candidate Three,0987654321,row-3`;

    const result = validateCandidateCsv(csv);
    expect(result.duplicatePhones).toEqual(['0901234567']);
    expect(result.validRows).toHaveLength(1); // Only Candidate Three is valid
    expect(result.validRows[0].fullName).toBe('Candidate Three');
    expect(result.errors).toHaveLength(2); // Two errors for the duplicate rows
  });
});
