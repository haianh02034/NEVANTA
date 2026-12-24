export interface CsvCandidateRow {
  rowNumber: number;
  fullName: string;
  phone: string;
  sourceRowKey: string;
}

export interface CsvRowError {
  rowNumber: number;
  field: 'fullName' | 'phone';
  reason: string;
}

export interface CsvValidationResult {
  validRows: CsvCandidateRow[];
  errors: CsvRowError[];
  duplicatePhones: string[];
}

/**
 * Parses and validates raw CSV text for candidate imports.
 * Supports headers like full_name,phone,source_row_key or fullName,phone,sourceRowKey,
 * or positional columns if no header is present (fullName, phone, sourceRowKey).
 */
export function validateCandidateCsv(csvText: string): CsvValidationResult {
  const errors: CsvRowError[] = [];
  const validRowsMap = new Map<string, CsvCandidateRow>();
  const allPhonesCount = new Map<string, number>();
  const duplicatePhonesSet = new Set<string>();

  if (!csvText || typeof csvText !== 'string') {
    return { validRows: [], errors: [], duplicatePhones: [] };
  }

  // Split lines robustly supporting \r\n, \n, \r
  const lines = csvText.split(/\r?\n/);
  if (lines.length === 0) {
    return { validRows: [], errors: [], duplicatePhones: [] };
  }

  let startIndex = 0;
  let hasHeader = false;

  // Detect header line
  const firstLineRaw = lines[0].trim();
  if (firstLineRaw) {
    const firstCols = parseCsvLine(firstLineRaw).map(c => c.toLowerCase().replace(/[\s_-]/g, ''));
    if (
      firstCols.includes('fullname') ||
      firstCols.includes('firstname') ||
      firstCols.includes('phone') ||
      firstCols.includes('sourcerowkey') ||
      firstCols.includes('name')
    ) {
      hasHeader = true;
      startIndex = 1;
    }
  }

  // First pass: parse lines and collect raw candidate data
  interface RawRow {
    rowNumber: number;
    fullName: string;
    phoneRaw: string;
    sourceRowKey: string;
  }

  const rawRows: RawRow[] = [];

  for (let i = startIndex; i < lines.length; i++) {
    const lineNum = i + 1;
    const line = lines[i];
    if (!line || !line.trim()) {
      continue;
    }

    const cols = parseCsvLine(line);
    const fullName = (cols[0] || '').trim();
    const phoneRaw = (cols[1] || '').trim();
    const sourceRowKey = (cols[2] || '').trim() || `row-${lineNum}`;

    rawRows.push({
      rowNumber: lineNum,
      fullName,
      phoneRaw,
      sourceRowKey,
    });
  }

  // Count phone occurrences for duplicate detection across valid phones
  const phoneToRows = new Map<string, number[]>();

  for (const r of rawRows) {
    let rowHasError = false;

    if (!r.fullName) {
      errors.push({
        rowNumber: r.rowNumber,
        field: 'fullName',
        reason: 'Họ tên ứng viên không được để trống',
      });
      rowHasError = true;
    }

    const cleanedPhone = r.phoneRaw.replace(/\D/g, '');
    if (!cleanedPhone || cleanedPhone.length < 9 || cleanedPhone.length > 12) {
      errors.push({
        rowNumber: r.rowNumber,
        field: 'phone',
        reason: 'Số điện thoại không hợp lệ (phải có từ 9 đến 12 chữ số)',
      });
      rowHasError = true;
    }

    if (!rowHasError) {
      const existingRows = phoneToRows.get(cleanedPhone) || [];
      existingRows.push(r.rowNumber);
      phoneToRows.set(cleanedPhone, existingRows);
    }
  }

  // Identify duplicate phones
  const duplicatePhones: string[] = [];
  for (const [phone, rowNums] of phoneToRows.entries()) {
    if (rowNums.length > 1) {
      duplicatePhones.push(phone);
      duplicatePhonesSet.add(phone);
    }
  }

  // Second pass: build valid rows and record errors for duplicates
  const validRows: CsvCandidateRow[] = [];

  for (const r of rawRows) {
    const cleanedPhone = r.phoneRaw.replace(/\D/g, '');
    const hasFullName = Boolean(r.fullName);
    const isPhoneValidFormat = cleanedPhone && cleanedPhone.length >= 9 && cleanedPhone.length <= 12;

    if (!hasFullName || !isPhoneValidFormat) {
      // Already recorded in first pass
      continue;
    }

    if (duplicatePhonesSet.has(cleanedPhone)) {
      errors.push({
        rowNumber: r.rowNumber,
        field: 'phone',
        reason: `Số điện thoại ${cleanedPhone} bị trùng trong file CSV`,
      });
    } else {
      validRows.push({
        rowNumber: r.rowNumber,
        fullName: r.fullName,
        phone: cleanedPhone,
        sourceRowKey: r.sourceRowKey,
      });
    }
  }

  return {
    validRows,
    errors,
    duplicatePhones: Array.from(duplicatePhonesSet),
  };
}

/**
 * Simple CSV line parser handling quotes and commas.
 */
function parseCsvLine(text: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result.map(s => s.trim().replace(/^"|"$/g, ''));
}
