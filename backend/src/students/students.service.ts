import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  computeCurrentStreaks,
  getCompletedDaysInYear,
  getConfiguredTimezone,
  getTodayDateString,
} from '../common/date.util';
import {
  extractNamesFromFile,
  extractNamesFromText,
} from '../common/import-parser.util';
import { cleanStudentName, looksLikeHeader } from '../common/name.util';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) { }

  async findAllWithStats() {
    const today = getTodayDateString();

    const [students, totals, todayRecords, streakRecords] = await Promise.all([
      this.prisma.student.findMany(),
      this.prisma.attendanceRecord.groupBy({
        by: ['studentId'],
        _count: { _all: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { date: today },
        select: { studentId: true, markedAt: true },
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

    const items = students
      .map((s) => ({
        id: s.id,
        name: s.name,
        totalAttendance: totalMap.get(s.id) ?? 0,
        streak: streakMap.get(s.id) ?? 0,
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
      ?await extractNamesFromFile(file)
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
}

