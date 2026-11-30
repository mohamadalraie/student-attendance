import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as ExcelJS from 'exceljs';
import {
  getCompletedDaysInYear,
  getConfiguredTimezone,
  getTodayDateString,
} from '../common/date.util';
import { cleanStudentName, looksLikeHeader } from '../common/name.util';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllWithStats() {
    const today = getTodayDateString();

    const [students, totals, todayRecords] = await Promise.all([
      this.prisma.student.findMany(),
      this.prisma.attendanceRecord.groupBy({
        by: ['studentId'],
        _count: { _all: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { date: today },
        select: { studentId: true, markedAt: true },
      }),
    ]);

    const totalMap = new Map<number, number>(
      totals.map((item) => [item.studentId, item._count._all]),
    );
    const todayMap = new Map<number, Date>(
      todayRecords.map((item) => [item.studentId, item.markedAt]),
    );

    const items = students
      .map((s) => ({
        id: s.id,
        name: s.name,
        totalAttendance: totalMap.get(s.id) ?? 0,
        presentToday: todayMap.has(s.id),
        markedAtToday: todayMap.get(s.id) ?? null,
        createdAt: s.createdAt,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));

    return {
      today,
      timezone: getConfiguredTimezone(),
      totalStudents: items.length,
      students: items,
    };
  }

  async createOne(rawName: string) {
    const name = cleanStudentName(rawName);
    if (!name) {
      throw new BadRequestException('اسم الطالب لا يمكن أن يكون فارغاً');
    }

    try {
      const created = await this.prisma.student.create({
        data: { name },
      });
      return {
        id: created.id,
        name: created.name,
        totalAttendance: 0,
        presentToday: false,
        createdAt: created.createdAt,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('يوجد طالب مسجل بهذا الاسم بالفعل');
      }
      throw error;
    }
  }

  async updateOne(id: number, rawName: string) {
    const name = cleanStudentName(rawName);
    if (!name) {
      throw new BadRequestException('اسم الطالب لا يمكن أن يكون فارغاً');
    }

    const existing = await this.prisma.student.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('الطالب غير موجود');
    }

    try {
      const updated = await this.prisma.student.update({
        where: { id },
        data: { name },
      });
      return updated;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('يوجد طالب آخر بهذا الاسم بالفعل');
      }
      throw error;
    }
  }

  async deleteOne(id: number) {
    const existing = await this.prisma.student.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('الطالب غير موجود');
    }

    await this.prisma.student.delete({ where: { id } });
    return { deleted: true, id };
  }

  async previewImport(
    file: Express.Multer.File | undefined,
    text: string | undefined,
    skipHeader?: boolean,
  ) {
    const rawExtracted = file
      ? await this.extractNamesFromFile(file)
      : this.extractNamesFromText(text ?? '');

    if (rawExtracted.length === 0) {
      throw new BadRequestException(
        'لم يتم العثور على أي أسماء صالحة في الملف أو النص المدخل',
      );
    }

    const firstRow = rawExtracted[0];
    const suggestedSkipHeader = looksLikeHeader(firstRow);
    const shouldSkipFirst =
      skipHeader !== undefined ? skipHeader : suggestedSkipHeader;

    const workingRows = shouldSkipFirst
      ? rawExtracted.slice(1)
      : rawExtracted;

    const seenInImport = new Set<string>();
    const uniqueCleaned: string[] = [];
    let duplicateInFileCount = 0;

    for (const raw of workingRows) {
      const cleaned = cleanStudentName(raw);
      if (!cleaned || cleaned.length > 255) continue;
      if (seenInImport.has(cleaned)) {
        duplicateInFileCount += 1;
        continue;
      }
      seenInImport.add(cleaned);
      uniqueCleaned.push(cleaned);
    }

    const existingStudents = await this.prisma.student.findMany({
      select: { name: true },
    });
    const existingSet = new Set(existingStudents.map((s) => s.name));

    const newNames: string[] = [];
    const existingNames: string[] = [];

    for (const name of uniqueCleaned) {
      if (existingSet.has(name)) {
        existingNames.push(name);
      } else {
        newNames.push(name);
      }
    }

    return {
      totalExtracted: workingRows.length,
      firstRow,
      suggestedSkipHeader,
      skipHeaderApplied: shouldSkipFirst,
      duplicateInFileCount,
      alreadyExistsCount: existingNames.length,
      newCount: newNames.length,
      newNames,
      existingNames,
    };
  }

  async confirmImport(rawNames: string[]) {
    const uniqueNames: string[] = [];
    const seen = new Set<string>();

    for (const raw of rawNames) {
      const cleaned = cleanStudentName(raw);
      if (!cleaned || cleaned.length > 255 || seen.has(cleaned)) continue;
      seen.add(cleaned);
      uniqueNames.push(cleaned);
    }

    if (uniqueNames.length === 0) {
      throw new BadRequestException('لا توجد أسماء صالحة للاستيراد');
    }

    const result = await this.prisma.student.createMany({
      data: uniqueNames.map((name) => ({ name })),
      skipDuplicates: true,
    });

    const totalStudents = await this.prisma.student.count();

    return {
      addedCount: result.count,
      skippedCount: uniqueNames.length - result.count,
      totalStudents,
    };
  }

  async getStudentCalendar(id: number, requestedYear?: number) {
    const student = await this.prisma.student.findUnique({ where: { id } });
    if (!student) {
      throw new NotFoundException('الطالب غير موجود');
    }

    const today = getTodayDateString();
    const currentYear = parseInt(today.slice(0, 4), 10);
    const year = requestedYear ?? currentYear;

    const [yearRecords, totalAttendance] = await Promise.all([
      this.prisma.attendanceRecord.findMany({
        where: {
          studentId: id,
          date: {
            gte: `${year}-01-01`,
            lte: `${year}-12-31`,
          },
        },
        orderBy: { date: 'asc' },
      }),
      this.prisma.attendanceRecord.count({
        where: { studentId: id },
      }),
    ]);

    const presentDates = yearRecords.map((r) => r.date);
    const presentToday = presentDates.includes(today);
    const pastDaysInYear = getCompletedDaysInYear(year, today);
    const pastPresentInYear = presentDates.filter((d) => d < today).length;
    const yearAbsentCount = Math.max(0, pastDaysInYear - pastPresentInYear);
    const yearPresentCount = presentDates.length;
    const denominator = pastDaysInYear + (presentToday ? 1 : 0);
    const attendanceRate =
      denominator > 0 ? Math.round((yearPresentCount / denominator) * 100) : 0;

    return {
      student: {
        id: student.id,
        name: student.name,
        totalAttendance,
        createdAt: student.createdAt,
      },
      year,
      today,
      timezone: getConfiguredTimezone(),
      presentDates,
      stats: {
        yearPresentCount,
        yearAbsentCount,
        pastDaysInYear,
        presentToday,
        attendanceRate,
      },
    };
  }

  private async extractNamesFromFile(
    file: Express.Multer.File,
  ): Promise<string[]> {
    const ext = (file.originalname.split('.').pop() || '').toLowerCase();

    if (ext === 'xlsx') {
      return this.extractNamesFromXlsx(file.buffer);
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
      return this.extractNamesFromText(content);
    }

    throw new BadRequestException(
      'صيغة الملف غير مدعومة. الصيغ المدعومة: .xlsx, .csv, .txt',
    );
  }

  private async extractNamesFromXlsx(buffer: Buffer): Promise<string[]> {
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
        const text = this.extractExcelCellText(cell.value);
        if (text) {
          cells.push(text);
        }
      });

      const picked = this.pickBestNameFromRowCells(cells);
      if (picked) {
        names.push(picked);
      }
    });

    return names;
  }

  private extractNamesFromText(text: string): string[] {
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
        const cells = this.splitDelimitedLine(trimmed, delimiter)
          .map((c) => cleanStudentName(c))
          .filter(Boolean);
        const picked = this.pickBestNameFromRowCells(cells);
        if (picked) {
          names.push(picked);
        }
      } else {
        names.push(trimmed);
      }
    }

    return names;
  }

  private splitDelimitedLine(line: string, delimiter: string): string[] {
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

  private pickBestNameFromRowCells(cells: string[]): string | null {
    if (cells.length === 0) return null;
    // Skip leading numeric index columns (e.g. "1 | أحمد علي")
    const nonNumeric = cells.find((c) => !/^\d+$/.test(c));
    return nonNumeric ?? cells[0];
  }

  private extractExcelCellText(value: ExcelJS.CellValue): string {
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
        return this.extractExcelCellText(value.result as ExcelJS.CellValue);
      }
    }
    return '';
  }
}

