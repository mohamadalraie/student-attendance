import { BadRequestException } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { cleanStudentName } from './name.util';

export async function extractNamesFromFile(
  file: Express.Multer.File,
): Promise<string[]> {
  const ext = (file.originalname.split('.').pop() || '').toLowerCase();

  if (ext === 'xlsx') {
    return extractNamesFromXlsx(file.buffer);
  }

  if (ext === 'xls') {
    throw new BadRequestException(
      'صيغة .xls القديمة غير مدعومة، يرجى حفظ الملف بصيغة .xlsx أو .csv أو .txt',
    );
  }

  if (ext === 'csv' || ext === 'txt' || ext === 'tsv' || !ext) {
    const isUtf16Le =
      file.buffer.length >= 2 &&
      file.buffer[0] === 0xff &&
      file.buffer[1] === 0xfe;
    const content = isUtf16Le
      ? file.buffer.subarray(2).toString('utf16le')
      : file.buffer.toString('utf-8');
    return extractNamesFromText(content);
  }

  throw new BadRequestException(
    'صيغة الملف غير مدعومة. الصيغ المدعومة: .xlsx, .csv, .txt',
  );
}

export async function extractNamesFromXlsx(buffer: Buffer): Promise<string[]> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    throw new BadRequestException(
      'تعذر قراءة ملف Excel. تأكد من أن الملف بصيغة .xlsx صالحة',
    );
  }

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    return [];
  }

  const names: string[] = [];
  worksheet.eachRow((row) => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: false }, (cell) => {
      const text = extractExcelCellText(cell.value);
      if (text) {
        cells.push(text);
      }
    });

    const picked = pickBestNameFromRowCells(cells);
    if (picked) {
      names.push(picked);
    }
  });

  return names;
}

export function extractNamesFromText(text: string): string[] {
  const normalized = text.replace(/^\uFEFF/, '');
  const lines = normalized.split(/\r?\n/);
  const names: string[] = [];

  for (const line of lines) {
    const trimmed = cleanStudentName(line);
    if (!trimmed) continue;

    // Support CSV/TSV rows such as "1,أحمد محمد" or "أحمد محمد;..."
    if (/[,\t;]/.test(trimmed)) {
      const delimiter = trimmed.includes('\t')
        ? '\t'
        : trimmed.includes(';')
          ? ';'
          : ',';
      const cells = splitDelimitedLine(trimmed, delimiter)
        .map((c) => cleanStudentName(c))
        .filter(Boolean);
      const picked = pickBestNameFromRowCells(cells);
      if (picked) {
        names.push(picked);
      }
    } else {
      names.push(trimmed);
    }
  }

  return names;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function pickBestNameFromRowCells(cells: string[]): string | null {
  if (cells.length === 0) return null;
  // Skip leading numeric index columns (e.g. "1 | أحمد علي")
  const nonNumeric = cells.find((c) => !/^\d+$/.test(c));
  return nonNumeric ?? cells[0];
}

function extractExcelCellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return cleanStudentName(value);
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'object') {
    if ('richText' in value && Array.isArray(value.richText)) {
      return cleanStudentName(value.richText.map((t) => t.text).join(''));
    }
    if ('text' in value && typeof value.text === 'string') {
      return cleanStudentName(value.text);
    }
    if ('result' in value && value.result !== undefined) {
      return extractExcelCellText(value.result as ExcelJS.CellValue);
    }
  }
  return '';
}

