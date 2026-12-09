export interface StudentAttendanceRow {
  id: number;
  name: string;
  totalAttendance: number;
  streak?: number;
  markedAt: string | null;
}

export interface TodayAttendanceResponse {
  date: string;
  timezone: string;
  serverTimestamp: string;
  totalStudents: number;
  presentCount: number;
  pendingCount: number;
  pending: StudentAttendanceRow[];
  present: StudentAttendanceRow[];
}

export interface StudentListItem {
  id: number;
  name: string;
  totalAttendance: number;
  streak?: number;
  presentToday: boolean;
  markedAtToday: string | null;
  createdAt: string;
}

export interface StudentsListResponse {
  today: string;
  timezone: string;
  totalStudents: number;
  students: StudentListItem[];
}

export interface CalendarDaySummary {
  date: string;
  dayOfMonth: number;
  presentCount: number;
  absentCount: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface MonthCalendarResponse {
  year: number;
  month: number;
  today: string;
  timezone: string;
  totalStudents: number;
  days: CalendarDaySummary[];
}

export interface YearCalendarMonth {
  month: number;
  totalDays: number;
  totalMarks: number;
  daysWithAttendance: number;
  maxPresentInMonth: number;
  days: CalendarDaySummary[];
}

export interface YearCalendarResponse {
  year: number;
  today: string;
  timezone: string;
  totalStudents: number;
  months: YearCalendarMonth[];
}

export interface DayDetailsResponse {
  date: string;
  today: string;
  timezone: string;
  isToday: boolean;
  isFuture: boolean;
  isEditable: boolean;
  totalStudents: number;
  presentCount: number;
  absentCount: number;
  present: StudentAttendanceRow[];
  absent: Array<{
    id: number;
    name: string;
    totalAttendance: number;
  }>;
}

export interface StudentCalendarResponse {
  student: {
    id: number;
    name: string;
    totalAttendance: number;
    createdAt: string;
  };
  year: number;
  today: string;
  timezone: string;
  presentDates: string[];
  stats: {
    yearPresentCount: number;
    yearAbsentCount: number;
    pastDaysInYear: number;
    presentToday: boolean;
    attendanceRate: number;
  };
}

export interface ImportPreviewResponse {
  totalExtracted: number;
  firstRow: string;
  suggestedSkipHeader: boolean;
  skipHeaderApplied: boolean;
  duplicateInFileCount: number;
  alreadyExistsCount: number;
  newCount: number;
  newNames: string[];
  existingNames: string[];
}

export interface ConfirmImportResponse {
  addedCount: number;
  skippedCount: number;
  totalStudents: number;
}

export interface SettingsResponse {
  periodStartDate: string;
  periodDays: number;
  periodEndDate: string;
}

export interface PeriodStudentStat {
  id: number;
  name: string;
  presentToday: boolean;
  daysInPeriod: number;
  streak?: number;
}

export interface DailyTrendPoint {
  date: string;
  count: number;
}

export interface PeriodStatsResponse {
  periodStartDate: string;
  periodEndDate: string;
  periodDays: number;
  daysElapsed: number;
  activeDaysInPeriod: number;
  today: string;
  timezone: string;
  totalRecordsInPeriod: number;
  totalStudents: number;
  studentsWhoAttendedCount: number;
  participationRate: number;
  todayPresentCount: number;
  avgDailyAttendance: number;
  periodAttendanceRate: number;
  perfectAttendanceCount: number;
  bestDay: { date: string; count: number } | null;
  dailyTrend?: DailyTrendPoint[];
  students: PeriodStudentStat[];
}

export interface BulkAttendanceMatchedStudent {
  id: number;
  name: string;
  inputName: string;
  alreadyPresent: boolean;
}

export interface BulkAttendancePreviewResponse {
  date: string;
  totalExtracted: number;
  firstRow: string;
  suggestedSkipHeader: boolean;
  skipHeaderApplied: boolean;
  duplicateInInputCount: number;
  matchedCount: number;
  newMarkCount: number;
  alreadyPresentCount: number;
  unmatchedCount: number;
  matchedStudents: BulkAttendanceMatchedStudent[];
  unmatchedNames: string[];
}

export interface BulkAttendanceConfirmResponse {
  date: string;
  markedCount: number;
  alreadyPresentCount: number;
  createdStudentsCount: number;
  totalPresentOnDate: number;
}

