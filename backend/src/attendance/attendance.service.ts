import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  computeCurrentStreaks,
  getConfiguredTimezone,
  getTodayDateString,
  isValidDateString,
} from '../common/date.util';
import {
  extractNamesFromFile,
  extractNamesFromText,
} from '../common/import-parser.util';
import {
  cleanStudentName,
  looksLikeHeader,
  normalizeArabicSearch,
} from '../common/name.util';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) { }

  async getTodayAttendance() {
    const today = getTodayDateString();

    const [students, totals, todayRecords, streakRecords] = await Promise.all([
      this.prisma.student.findMany(),
      this.prisma.attendanceRecord.groupBy({
        by: ['studentId'],
        _count: { _all: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { date: today },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { date: { lte: today } },
        select: { studentId: true, date: true },
      }),
    ]);

    const streakMap = computeCurrentStreaks(streakRecords, today);
    const totalMap = new Map<number, number>(
      totals.map((item) => [item.studentId, item._count._all]),
    );
    const todayMap = new Map<number, Date>(
      todayRecords.map((item) => [item.studentId, item.markedAt]),
    );

    const pending: Array<{
      id: number;
      name: string;
      totalAttendance: number;
      streak: number;
      markedAt: null;
    }> = [];

    const present: Array<{
      id: number;
      name: string;
      totalAttendance: number;
      streak: number;
      markedAt: Date;
    }> = [];

    for (const student of students) {
      const totalAttendance = totalMap.get(student.id) ?? 0;
      const streak = streakMap.get(student.id) ?? 0;
      const markedAt = todayMap.get(student.id);

      if (markedAt) {
        present.push({
          id: student.id,
          name: student.name,
          totalAttendance,
          streak,
          markedAt,
        });
      } else {
        pending.push({
          id: student.id,
          name: student.name,
          totalAttendance,
          streak,
          markedAt: null,
        });
      }
    }

    pending.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    present.sort((a, b) => b.markedAt.getTime() - a.markedAt.getTime());

    return {
      date: today,
      timezone: getConfiguredTimezone(),
      serverTimestamp: new Date().toISOString(),
      totalStudents: students.length,
      presentCount: present.length,
      pendingCount: pending.length,
      pending,
      present,
    };
  }

  async markPresentToday(studentId: number, expectedDate?: string) {
    const today = getTodayDateString();
    this.ensureSameDay(today, expectedDate);

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
    });
    if (!student) {
      throw new NotFoundException('الطالب غير موجود');
    }

    const record = await this.prisma.attendanceRecord.upsert({
      where: {
        studentId_date: {
          studentId,
          date: today,
        },
      },
      create: {
        studentId,
        date: today,
      },
      update: {},
    });

    const totalAttendance = await this.prisma.attendanceRecord.count({
      where: { studentId },
    });

    return {
      date: today,
      student: {
        id: student.id,
        name: student.name,
        totalAttendance,
        markedAt: record.markedAt,
      },
    };
  }

  async unmarkPresentToday(studentId: number, expectedDate?: string) {
    const today = getTodayDateString();
    this.ensureSameDay(today, expectedDate);

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
    });
    if (!student) {
      throw new NotFoundException('الطالب غير موجود');
    }

    await this.prisma.attendanceRecord.deleteMany({
      where: {
        studentId,
        date: today,
      },
    });

    const totalAttendance = await this.prisma.attendanceRecord.count({
      where: { studentId },
    });

    return {
      date: today,
      student: {
        id: student.id,
        name: student.name,
        totalAttendance,
        markedAt: null,
      },
    };
  }

  async previewBulkAttendance(
    date: string,
    file: Express.Multer.File | undefined,
    text: string | undefined,
    skipHeader?: boolean,
  ) {
    if (!isValidDateString(date)) {
      throw new BadRequestException('التاريخ المحدد غير صالح');
    }

    const rawExtracted = file
      ? await extractNamesFromFile(file)
      : extractNamesFromText(text ?? '');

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

    const seenInputNorm = new Set<string>();
    const uniqueInputs: Array<{ raw: string; normalized: string }> = [];
    let duplicateInInputCount = 0;

    for (const raw of workingRows) {
      const cleaned = cleanStudentName(raw);
      if (!cleaned || cleaned.length > 255) continue;
      const normalized = normalizeArabicSearch(cleaned);
      if (!normalized) continue;
      if (seenInputNorm.has(normalized)) {
        duplicateInInputCount += 1;
        continue;
      }
      seenInputNorm.add(normalized);
      uniqueInputs.push({ raw: cleaned, normalized });
    }

    const [students, existingRecords] = await Promise.all([
      this.prisma.student.findMany({ select: { id: true, name: true } }),
      this.prisma.attendanceRecord.findMany({
        where: { date },
        select: { studentId: true },
      }),
    ]);

    const exactMap = new Map<string, { id: number; name: string }>();
    const normalizedMap = new Map<string, { id: number; name: string }>();
    for (const s of students) {
      exactMap.set(s.name, s);
      const norm = normalizeArabicSearch(s.name);
      if (norm && !normalizedMap.has(norm)) {
        normalizedMap.set(norm, s);
      }
    }

    const presentSet = new Set(existingRecords.map((r) => r.studentId));
    const matchedIdsSeen = new Set<number>();
    const matchedStudents: Array<{
      id: number;
      name: string;
      inputName: string;
      alreadyPresent: boolean;
    }> = [];
    const unmatchedNames: string[] = [];

    for (const item of uniqueInputs) {
      const student =
        exactMap.get(item.raw) ?? normalizedMap.get(item.normalized);
      if (!student) {
        unmatchedNames.push(item.raw);
        continue;
      }
      if (matchedIdsSeen.has(student.id)) {
        duplicateInInputCount += 1;
        continue;
      }
      matchedIdsSeen.add(student.id);
      matchedStudents.push({
        id: student.id,
        name: student.name,
        inputName: item.raw,
        alreadyPresent: presentSet.has(student.id),
      });
    }

    const newMarkCount = matchedStudents.filter(
      (s) => !s.alreadyPresent,
    ).length;
    const alreadyPresentCount = matchedStudents.length - newMarkCount;

    return {
      date,
      totalExtracted: workingRows.length,
      firstRow,
      suggestedSkipHeader,
      skipHeaderApplied: shouldSkipFirst,
      duplicateInInputCount,
      matchedCount: matchedStudents.length,
      newMarkCount,
      alreadyPresentCount,
      unmatchedCount: unmatchedNames.length,
      matchedStudents,
      unmatchedNames,
    };
  }

  async confirmBulkAttendance(
    date: string,
    studentIds: number[],
    createMissingNames?: string[],
  ) {
    if (!isValidDateString(date)) {
      throw new BadRequestException('التاريخ المحدد غير صالح');
    }

    const targetIds = new Set<number>(studentIds);
    let createdStudentsCount = 0;

    if (createMissingNames && createMissingNames.length > 0) {
      const cleanedNew: string[] = [];
      const seen = new Set<string>();
      for (const raw of createMissingNames) {
        const cleaned = cleanStudentName(raw);
        if (!cleaned || cleaned.length > 255 || seen.has(cleaned)) continue;
        seen.add(cleaned);
        cleanedNew.push(cleaned);
      }

      if (cleanedNew.length > 0) {
        const createdRes = await this.prisma.student.createMany({
          data: cleanedNew.map((name) => ({ name })),
          skipDuplicates: true,
        });
        createdStudentsCount = createdRes.count;

        const resolvedStudents = await this.prisma.student.findMany({
          where: { name: { in: cleanedNew } },
          select: { id: true },
        });
        for (const s of resolvedStudents) {
          targetIds.add(s.id);
        }
      }
    }

    if (targetIds.size === 0) {
      throw new BadRequestException('لا يوجد طلاب محددون لتسجيل حضورهم');
    }

    const existingStudents = await this.prisma.student.findMany({
      where: { id: { in: Array.from(targetIds) } },
      select: { id: true },
    });
    const validIds = existingStudents.map((s) => s.id);

    if (validIds.length === 0) {
      throw new BadRequestException('لم يتم العثور على أي طالب صالح');
    }

    const result = await this.prisma.attendanceRecord.createMany({
      data: validIds.map((studentId) => ({ studentId, date })),
      skipDuplicates: true,
    });

    const totalPresentOnDate = await this.prisma.attendanceRecord.count({
      where: { date },
    });

    return {
      date,
      markedCount: result.count,
      alreadyPresentCount: validIds.length - result.count,
      createdStudentsCount,
      totalPresentOnDate,
    };
  }

  private ensureSameDay(today: string, expectedDate?: string) {
    if (expectedDate && expectedDate !== today) {
      throw new ConflictException({
        code: 'DAY_CHANGED',
        today,
        message: 'انتهى اليوم السابق وبدأ يوم جديد، تم تحديث القائمة تلقائياً.',
      });
    }
  }
}

