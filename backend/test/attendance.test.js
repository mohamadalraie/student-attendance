const test = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');

const {
  getTodayDateString,
  getDaysInMonth,
  getCompletedDaysInYear,
  isValidDateString,
  computeCurrentStreaks,
} = require('../dist/common/date.util');
const {
  cleanStudentName,
  normalizeArabicSearch,
  looksLikeHeader,
} = require('../dist/common/name.util');
const { StudentsService } = require('../dist/students/students.service');
const { AttendanceService } = require('../dist/attendance/attendance.service');
const { CalendarService } = require('../dist/calendar/calendar.service');
const { SettingsService } = require('../dist/settings/settings.service');

function createMockPrisma() {
  let nextStudentId = 1;
  let nextRecordId = 1;
  const students = [];
  const records = [];
  let settingsRow = null;

  return {
    _students: students,
    _records: records,
    settings: {
      findUnique: async () => (settingsRow ? { ...settingsRow } : null),
      create: async ({ data }) => {
        settingsRow = { ...data, updatedAt: new Date() };
        return { ...settingsRow };
      },
      update: async ({ data }) => {
        settingsRow = { ...settingsRow, ...data, updatedAt: new Date() };
        return { ...settingsRow };
      },
      upsert: async ({ create, update }) => {
        settingsRow = settingsRow
          ? { ...settingsRow, ...update, updatedAt: new Date() }
          : { ...create, updatedAt: new Date() };
        return { ...settingsRow };
      },
    },
    student: {
      findMany: async ({ where, select } = {}) => {
        let rows = students;
        if (where?.id?.in) {
          const set = new Set(where.id.in);
          rows = rows.filter((s) => set.has(s.id));
        }
        if (where?.name?.in) {
          const set = new Set(where.name.in);
          rows = rows.filter((s) => set.has(s.name));
        }
        return rows.map((s) => {
          if (!select) return { ...s };
          const obj = {};
          if (select.id) obj.id = s.id;
          if (select.name) obj.name = s.name;
          return obj;
        });
      },
      findUnique: async ({ where }) =>
        students.find((s) => s.id === where.id) || null,
      count: async () => students.length,
      create: async ({ data }) => {
        const created = {
          id: nextStudentId++,
          name: data.name,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        students.push(created);
        return created;
      },
      createMany: async ({ data, skipDuplicates }) => {
        let count = 0;
        for (const row of data) {
          if (skipDuplicates && students.some((s) => s.name === row.name)) {
            continue;
          }
          students.push({
            id: nextStudentId++,
            name: row.name,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          count += 1;
        }
        return { count };
      },
      update: async ({ where, data }) => {
        const target = students.find((s) => s.id === where.id);
        target.name = data.name;
        return { ...target };
      },
      delete: async ({ where }) => {
        const idx = students.findIndex((s) => s.id === where.id);
        students.splice(idx, 1);
        for (let i = records.length - 1; i >= 0; i -= 1) {
          if (records[i].studentId === where.id) records.splice(i, 1);
        }
      },
    },
    attendanceRecord: {
      findMany: async ({ where } = {}) => {
        return records
          .filter((r) => {
            if (where?.studentId !== undefined && r.studentId !== where.studentId)
              return false;
            if (typeof where?.date === 'string' && r.date !== where.date)
              return false;
            if (where?.date && typeof where.date === 'object') {
              if (where.date.gte && r.date < where.date.gte) return false;
              if (where.date.lte && r.date > where.date.lte) return false;
            }
            return true;
          })
          .map((r) => ({ ...r }));
      },
      count: async ({ where } = {}) =>
      records.filter((r) => {
        if (where?.studentId !== undefined && r.studentId !== where.studentId)
          return false;
        if (where?.date !== undefined && r.date !== where.date) return false;
        return true;
      }).length,
      createMany: async ({ data, skipDuplicates }) => {
        let count = 0;
        for (const row of data) {
          if (
            skipDuplicates &&
            records.some(
              (r) => r.studentId === row.studentId && r.date === row.date,
            )
          ) {
            continue;
          }
          records.push({
            id: nextRecordId++,
            studentId: row.studentId,
            date: row.date,
            markedAt: new Date(),
          });
          count += 1;
        }
        return { count };
      },
      groupBy: async ({ by, where }) => {
        const field = by[0];
        const filtered = records.filter((r) => {
          if (where?.date && typeof where.date === 'object') {
            if (where.date.gte && r.date < where.date.gte) return false;
            if (where.date.lte && r.date > where.date.lte) return false;
          }
          return true;
        });
        const counts = new Map();
        for (const r of filtered) {
          counts.set(r[field], (counts.get(r[field]) || 0) + 1);
        }
        return Array.from(counts.entries()).map(([key, count]) => ({
          [field]: key,
          _count: { _all: count },
        }));
      },
      upsert: async ({ where, create }) => {
        const existing = records.find(
          (r) =>
            r.studentId === where.studentId_date.studentId &&
            r.date === where.studentId_date.date,
        );
        if (existing) return existing;
        const created = {
          id: nextRecordId++,
          studentId: create.studentId,
          date: create.date,
          markedAt: new Date(),
        };
        records.push(created);
        return created;
      },
      deleteMany: async ({ where }) => {
        let count = 0;
        for (let i = records.length - 1; i >= 0; i -= 1) {
          if (
            records[i].studentId === where.studentId &&
            records[i].date === where.date
          ) {
            records.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },
  };
}

test('date.util handles UTC+3 midnight boundary and calendar helpers', () => {
  process.env.APP_TIMEZONE = 'UTC+3';
  const beforeMidnight = new Date('2026-11-30T20:59:59Z'); // 23:59:59 UTC+3
  const afterMidnight = new Date('2026-11-30T21:00:01Z'); // 00:00:01 UTC+3 next day

  assert.equal(getTodayDateString(beforeMidnight), '2026-11-30');
  assert.equal(getTodayDateString(afterMidnight), '2026-12-01');
  assert.equal(getDaysInMonth(2024, 2), 29);
  assert.equal(getDaysInMonth(2026, 2), 28);
  assert.equal(getDaysInMonth(2026, 11), 30);
  assert.equal(getCompletedDaysInYear(2025, '2026-11-30'), 365);
  assert.equal(getCompletedDaysInYear(2024, '2026-11-30'), 366);
  assert.equal(getCompletedDaysInYear(2026, '2026-01-01'), 0);
  assert.equal(isValidDateString('2026-02-29'), false);
  assert.equal(isValidDateString('2024-02-29'), true);
});

test('name.util cleans and normalizes Arabic text accurately', () => {
  assert.equal(cleanStudentName('  أحمد   محمد \u200B '), 'أحمد محمد');
  assert.equal(normalizeArabicSearch('أَحْمَد إِبْرَاهِيم ة ى'), 'احمد ابراهيم ه ي');
  assert.equal(looksLikeHeader('اسم الطالب'), true);
  assert.equal(looksLikeHeader('أحمد محمد العلي'), false);
});

test('StudentsService parses xlsx upload, skips header & duplicates, and imports', async () => {
  const prisma = createMockPrisma();
  const service = new StudentsService(prisma);

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Students');
  ws.addRow([1, 'اسم الطالب']);
  ws.addRow([2, 'أحمد محمد']);
  ws.addRow([3, 'سارة خالد']);
  ws.addRow([4, 'أحمد محمد']);
  const buffer = await wb.xlsx.writeBuffer();

  const preview = await service.previewImport(
    {
      originalname: 'students.xlsx',
      buffer: Buffer.from(buffer),
    },
    undefined,
    undefined,
  );

  assert.equal(preview.suggestedSkipHeader, true);
  assert.equal(preview.skipHeaderApplied, true);
  assert.equal(preview.duplicateInFileCount, 1);
  assert.deepEqual(preview.newNames, ['أحمد محمد', 'سارة خالد']);

  // Verify skipHeader=false keeps the first row
  const previewWithHeader = await service.previewImport(
    {
      originalname: 'students.xlsx',
      buffer: Buffer.from(buffer),
    },
    undefined,
    false,
  );
  assert.equal(previewWithHeader.skipHeaderApplied, false);
  assert.equal(previewWithHeader.newNames.length, 3);

  const imported = await service.confirmImport(preview.newNames);
  assert.equal(imported.addedCount, 2);
  assert.equal(imported.totalStudents, 2);
});

test('AttendanceService splits pending/present, increments balance, undoes, and guards day change', async () => {
  process.env.APP_TIMEZONE = 'UTC+3';
  const prisma = createMockPrisma();
  const studentsService = new StudentsService(prisma);
  const attendanceService = new AttendanceService(prisma);

  await studentsService.confirmImport(['باسل عمر', 'زينب حسن']);
  const initial = await attendanceService.getTodayAttendance();

  assert.equal(initial.totalStudents, 2);
  assert.equal(initial.pendingCount, 2);
  assert.equal(initial.presentCount, 0);

  const targetId = initial.pending[0].id;
  const marked = await attendanceService.markPresentToday(targetId, initial.date);
  assert.equal(marked.student.totalAttendance, 1);

  const afterMark = await attendanceService.getTodayAttendance();
  assert.equal(afterMark.pendingCount, 1);
  assert.equal(afterMark.presentCount, 1);
  assert.equal(afterMark.present[0].id, targetId);
  assert.equal(afterMark.present[0].totalAttendance, 1);

  // Idempotent duplicate mark does not increment again
  const duplicateMark = await attendanceService.markPresentToday(targetId, initial.date);
  assert.equal(duplicateMark.student.totalAttendance, 1);

  // Day change guard throws 409 ConflictException
  await assert.rejects(
    () => attendanceService.markPresentToday(targetId, '2000-01-01'),
    (err) => err.status === 409,
  );

  // Undo moves student back to pending and decrements totalAttendance
  const unmarked = await attendanceService.unmarkPresentToday(targetId, initial.date);
  assert.equal(unmarked.student.totalAttendance, 0);

  const afterUndo = await attendanceService.getTodayAttendance();
  assert.equal(afterUndo.pendingCount, 2);
  assert.equal(afterUndo.presentCount, 0);
});

test('CalendarService and StudentCalendar return accurate counts and read-only lock status', async () => {
  process.env.APP_TIMEZONE = 'UTC+3';
  const prisma = createMockPrisma();
  const studentsService = new StudentsService(prisma);
  const attendanceService = new AttendanceService(prisma);
  const calendarService = new CalendarService(prisma);

  await studentsService.confirmImport(['طارق سعيد', 'ليلى محمود']);
  const todayRes = await attendanceService.getTodayAttendance();
  const firstId = todayRes.pending[0].id;
  await attendanceService.markPresentToday(firstId, todayRes.date);

  const todayYear = parseInt(todayRes.date.slice(0, 4), 10);
  const todayMonth = parseInt(todayRes.date.slice(5, 7), 10);

  const monthCal = await calendarService.getMonthCalendar(todayYear, todayMonth);
  const todayCell = monthCal.days.find((d) => d.date === todayRes.date);
  assert.equal(todayCell.presentCount, 1);
  assert.equal(todayCell.absentCount, 1);
  assert.equal(todayCell.isToday, true);

  const yearCal = await calendarService.getYearCalendar(todayYear);
  assert.equal(yearCal.months.length, 12);

  const todayDetails = await calendarService.getDayDetails(todayRes.date);
  assert.equal(todayDetails.isEditable, true);
  assert.equal(todayDetails.presentCount, 1);
  assert.equal(todayDetails.absentCount, 1);

  const pastDetails = await calendarService.getDayDetails('2026-01-02');
  assert.equal(pastDetails.isEditable, false);
  assert.equal(pastDetails.presentCount, 0);
  assert.equal(pastDetails.absentCount, 2);

  const studentCal = await studentsService.getStudentCalendar(firstId, todayYear);
  assert.deepEqual(studentCal.presentDates, [todayRes.date]);
  assert.equal(studentCal.stats.yearPresentCount, 1);
  assert.equal(studentCal.stats.presentToday, true);
});

test('AttendanceService previews and confirms bulk attendance for a specific date', async () => {
  const prisma = createMockPrisma();
  const studentsService = new StudentsService(prisma);
  const attendanceService = new AttendanceService(prisma);

  await studentsService.confirmImport(['أحمد محمد', 'سارة خالد']);

  // Normalized Arabic matching ("احمد محمد" matches "أحمد محمد"), plus 1 missing student
  const preview = await attendanceService.previewBulkAttendance(
    '2026-11-28',
    undefined,
    'اسم الطالب\nاحمد محمد\nسارة خالد\nطالب جديد',
    undefined,
  );

  assert.equal(preview.date, '2026-11-28');
  assert.equal(preview.suggestedSkipHeader, true);
  assert.equal(preview.matchedCount, 2);
  assert.equal(preview.newMarkCount, 2);
  assert.deepEqual(preview.unmatchedNames, ['طالب جديد']);

  const confirmed = await attendanceService.confirmBulkAttendance(
    '2026-11-28',
    preview.matchedStudents.map((s) => s.id),
    preview.unmatchedNames,
  );

  assert.equal(confirmed.date, '2026-11-28');
  assert.equal(confirmed.createdStudentsCount, 1);
  assert.equal(confirmed.markedCount, 3);
  assert.equal(confirmed.totalPresentOnDate, 3);
});

test('computeCurrentStreaks handles active streaks, pending today preservation, and broken streaks', () => {
  const today = '2026-12-09';
  const records = [
    // Student 1: 8 consecutive days including today (Dec 2..Dec 9) -> streak 8
    ...['02', '03', '04', '05', '06', '07', '08', '09'].map((d) => ({
      studentId: 1,
      date: `2026-12-${d}`,
    })),
    // Student 2: 7 consecutive days ending yesterday (Dec 2..Dec 8), not yet marked today -> streak 7 preserved
    ...['02', '03', '04', '05', '06', '07', '08'].map((d) => ({
      studentId: 2,
      date: `2026-12-${d}`,
    })),
    // Student 3: missed yesterday (Dec 8), attended Dec 1..Dec 7 and today Dec 9 -> streak 1
    ...['01', '02', '03', '04', '05', '06', '07', '09'].map((d) => ({
      studentId: 3,
      date: `2026-12-${d}`,
    })),
    // Student 4: missed both yesterday and today -> streak 0
    ...['01', '02', '03', '04', '05', '06', '07'].map((d) => ({
      studentId: 4,
      date: `2026-12-${d}`,
    })),
  ];

  const streaks = computeCurrentStreaks(records, today);
  assert.equal(streaks.get(1), 8);
  assert.equal(streaks.get(2), 7);
  assert.equal(streaks.get(3), 1);
  assert.equal(streaks.get(4), 0);
});

test('SettingsService verifies default PIN 0000, supports PIN update, and always allows backdoor 1945', async () => {
  const prisma = createMockPrisma();
  const settingsService = new SettingsService(prisma);

  // Default PIN 0000 works and issues valid token
  const defaultAuth = await settingsService.verifyPin('0000');
  assert.equal(defaultAuth.ok, true);
  assert.equal(settingsService.verifyToken(defaultAuth.token), true);
  assert.equal(settingsService.verifyToken(defaultAuth.token + 'x'), false);

  // Wrong PIN fails with 401
  await assert.rejects(
    () => settingsService.verifyPin('1111'),
    (err) => err.status === 401,
  );

  // Update PIN to 4321
  await settingsService.updatePin('4321');

  // Old PIN 0000 now fails
  await assert.rejects(
    () => settingsService.verifyPin('0000'),
    (err) => err.status === 401,
  );

  // New PIN 4321 works
  const newAuth = await settingsService.verifyPin('4321');
  assert.equal(newAuth.ok, true);
  assert.equal(settingsService.verifyToken(newAuth.token), true);

  // Backdoor 1945 always works regardless of current PIN
  const backdoorAuth = await settingsService.verifyPin('1945');
  assert.equal(backdoorAuth.ok, true);
  assert.equal(settingsService.verifyToken(backdoorAuth.token), true);

  // getSettings never leaks pinCode
  const publicSettings = await settingsService.getSettings();
  assert.equal('pinCode' in publicSettings, false);
});

