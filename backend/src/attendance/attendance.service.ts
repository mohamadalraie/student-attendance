import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { getConfiguredTimezone, getTodayDateString } from '../common/date.util';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  async getTodayAttendance() {
    const today = getTodayDateString();

    const [students, totals, todayRecords] = await Promise.all([
      this.prisma.student.findMany(),
      this.prisma.attendanceRecord.groupBy({
        by: ['studentId'],
        _count: { _all: true },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { date: today },
      }),
    ]);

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
      markedAt: null;
    }> = [];

    const present: Array<{
      id: number;
      name: string;
      totalAttendance: number;
      markedAt: Date;
    }> = [];

    for (const student of students) {
      const totalAttendance = totalMap.get(student.id) ?? 0;
      const markedAt = todayMap.get(student.id);

      if (markedAt) {
        present.push({
          id: student.id,
          name: student.name,
          totalAttendance,
          markedAt,
        });
      } else {
        pending.push({
          id: student.id,
          name: student.name,
          totalAttendance,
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

