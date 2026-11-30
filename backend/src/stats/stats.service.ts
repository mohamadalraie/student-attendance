import { Injectable } from '@nestjs/common';
import { getConfiguredTimezone, getTodayDateString } from '../common/date.util';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

@Injectable()
export class StatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async getPeriodStats() {
    const settings = await this.settingsService.getSettings();
    const { periodStartDate, periodDays, periodEndDate } = settings;
    const today = getTodayDateString();

    // daysElapsed = how many days from periodStart up to and including today (capped at periodDays)
    const startUtc = Date.UTC(
      ...this.parseDateParts(periodStartDate),
    ) as unknown as number;
    const todayUtc = Date.UTC(...this.parseDateParts(today)) as unknown as number;
    const rawElapsed = Math.round((todayUtc - startUtc) / 86_400_000) + 1;
    const daysElapsed = Math.min(Math.max(rawElapsed, 0), periodDays);

    // All attendance records within the period
    const [allRecords, students, todayRecords] = await Promise.all([
      this.prisma.attendanceRecord.findMany({
        where: {
          date: { gte: periodStartDate, lte: periodEndDate },
        },
        select: { studentId: true, date: true },
      }),
      this.prisma.student.findMany({
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { date: today },
        select: { studentId: true },
      }),
    ]);

    const totalRecordsInPeriod = allRecords.length;
    const totalStudents = students.length;

    // Per-student count in period
    const studentPeriodCount = new Map<number, number>();
    for (const rec of allRecords) {
      studentPeriodCount.set(
        rec.studentId,
        (studentPeriodCount.get(rec.studentId) ?? 0) + 1,
      );
    }

    const studentsWhoAttendedCount = studentPeriodCount.size;
    const todayPresentSet = new Set(todayRecords.map((r) => r.studentId));
    const todayPresentCount = todayPresentSet.size;

    const avgDailyAttendance =
      daysElapsed > 0 ? totalRecordsInPeriod / daysElapsed : 0;

    const studentsData = students.map((s) => ({
      id: s.id,
      name: s.name,
      presentToday: todayPresentSet.has(s.id),
      daysInPeriod: studentPeriodCount.get(s.id) ?? 0,
    }));

    return {
      periodStartDate,
      periodEndDate,
      periodDays,
      daysElapsed,
      today,
      timezone: getConfiguredTimezone(),
      totalRecordsInPeriod,
      totalStudents,
      studentsWhoAttendedCount,
      todayPresentCount,
      avgDailyAttendance: Math.round(avgDailyAttendance * 10) / 10,
      students: studentsData,
    };
  }

  private parseDateParts(dateStr: string): [number, number, number] {
    const [y, m, d] = dateStr.split('-').map(Number);
    return [y, m - 1, d];
  }
}

