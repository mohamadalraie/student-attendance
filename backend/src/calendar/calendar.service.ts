import { BadRequestException, Injectable } from '@nestjs/common';
import {
  formatDateString,
  getConfiguredTimezone,
  getDaysInMonth,
  getTodayDateString,
  isValidDateString,
} from '../common/date.util';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async getMonthCalendar(requestedYear?: number, requestedMonth?: number) {
    const today = getTodayDateString();
    const defaultYear = parseInt(today.slice(0, 4), 10);
    const defaultMonth = parseInt(today.slice(5, 7), 10);

    const year = requestedYear ?? defaultYear;
    const month = requestedMonth ?? defaultMonth;

    const totalDays = getDaysInMonth(year, month);
    const startDate = formatDateString(year, month, 1);
    const endDate = formatDateString(year, month, totalDays);

    const [totalStudents, grouped] = await Promise.all([
      this.prisma.student.count(),
      this.prisma.attendanceRecord.groupBy({
        by: ['date'],
        where: {
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
        _count: { _all: true },
      }),
    ]);

    const countMap = new Map<string, number>(
      grouped.map((g) => [g.date, g._count._all]),
    );

    const days = Array.from({ length: totalDays }, (_, idx) => {
      const dayOfMonth = idx + 1;
      const date = formatDateString(year, month, dayOfMonth);
      const isToday = date === today;
      const isFuture = date > today;
      const presentCount = countMap.get(date) ?? 0;
      const absentCount = isFuture ? 0 : Math.max(0, totalStudents - presentCount);

      return {
        date,
        dayOfMonth,
        presentCount,
        absentCount,
        isToday,
        isFuture,
      };
    });

    return {
      year,
      month,
      today,
      timezone: getConfiguredTimezone(),
      totalStudents,
      days,
    };
  }

  async getYearCalendar(requestedYear?: number) {
    const today = getTodayDateString();
    const defaultYear = parseInt(today.slice(0, 4), 10);
    const year = requestedYear ?? defaultYear;

    const [totalStudents, grouped] = await Promise.all([
      this.prisma.student.count(),
      this.prisma.attendanceRecord.groupBy({
        by: ['date'],
        where: {
          date: {
            gte: `${year}-01-01`,
            lte: `${year}-12-31`,
          },
        },
        _count: { _all: true },
      }),
    ]);

    const countMap = new Map<string, number>(
      grouped.map((g) => [g.date, g._count._all]),
    );

    const months = Array.from({ length: 12 }, (_, mIdx) => {
      const month = mIdx + 1;
      const totalDays = getDaysInMonth(year, month);
      let totalMarks = 0;
      let daysWithAttendance = 0;
      let maxPresentInMonth = 0;

      const days = Array.from({ length: totalDays }, (_, dIdx) => {
        const dayOfMonth = dIdx + 1;
        const date = formatDateString(year, month, dayOfMonth);
        const isToday = date === today;
        const isFuture = date > today;
        const presentCount = countMap.get(date) ?? 0;
        const absentCount = isFuture
          ? 0
          : Math.max(0, totalStudents - presentCount);

        if (presentCount > 0) {
          totalMarks += presentCount;
          daysWithAttendance += 1;
          if (presentCount > maxPresentInMonth) {
            maxPresentInMonth = presentCount;
          }
        }

        return {
          date,
          dayOfMonth,
          presentCount,
          absentCount,
          isToday,
          isFuture,
        };
      });

      return {
        month,
        totalDays,
        totalMarks,
        daysWithAttendance,
        maxPresentInMonth,
        days,
      };
    });

    return {
      year,
      today,
      timezone: getConfiguredTimezone(),
      totalStudents,
      months,
    };
  }

  async getDayDetails(date: string) {
    if (!isValidDateString(date)) {
      throw new BadRequestException('صيغة التاريخ غير صالحة (YYYY-MM-DD)');
    }

    const today = getTodayDateString();
    const isToday = date === today;
    const isFuture = date > today;

    const [students, totals, dayRecords] = await Promise.all([
      this.prisma.student.findMany(),
      this.prisma.attendanceRecord.groupBy({
        by: ['studentId'],
        _count: { _all: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { date },
      }),
    ]);

    const totalMap = new Map<number, number>(
      totals.map((item) => [item.studentId, item._count._all]),
    );
    const dayMap = new Map<number, Date>(
      dayRecords.map((item) => [item.studentId, item.markedAt]),
    );

    const present: Array<{
      id: number;
      name: string;
      totalAttendance: number;
      markedAt: Date;
    }> = [];

    const absent: Array<{
      id: number;
      name: string;
      totalAttendance: number;
    }> = [];

    for (const student of students) {
      const totalAttendance = totalMap.get(student.id) ?? 0;
      const markedAt = dayMap.get(student.id);
      if (markedAt) {
        present.push({
          id: student.id,
          name: student.name,
          totalAttendance,
          markedAt,
        });
      } else {
        absent.push({
          id: student.id,
          name: student.name,
          totalAttendance,
        });
      }
    }

    present.sort((a, b) => b.markedAt.getTime() - a.markedAt.getTime());
    absent.sort((a, b) => a.name.localeCompare(b.name, 'ar'));

    return {
      date,
      today,
      timezone: getConfiguredTimezone(),
      isToday,
      isFuture,
      isEditable: isToday,
      totalStudents: students.length,
      presentCount: present.length,
      absentCount: isFuture ? 0 : absent.length,
      present,
      absent: isFuture ? [] : absent,
    };
  }
}

