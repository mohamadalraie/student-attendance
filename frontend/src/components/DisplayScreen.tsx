import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarRange,
  TrendingUp,
  Users,
  UserCheck2,
} from 'lucide-react';
import { api } from '../api/client';
import { PeriodStatsResponse, PeriodStudentStat } from '../types';

/** Animated counter that smoothly rolls up to `target` */
function AnimatedCounter({ value, className }: { value: number; className?: string }) {
  const [displayed, setDisplayed] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = value;
    if (value === prev) return;

    const diff = value - prev;
    if (diff <= 0) {
      setDisplayed(value);
      return;
    }

    // Animate from prev → value
    const steps = Math.min(diff, 20);
    const stepSize = diff / steps;
    let current = prev;
    let count = 0;

    const interval = setInterval(() => {
      count++;
      current = prev + Math.round(stepSize * count);
      if (count >= steps) {
        current = value;
        clearInterval(interval);
      }
      setDisplayed(current);
    }, 40);

    return () => clearInterval(interval);
  }, [value]);

  return <span className={className}>{displayed.toLocaleString('ar-SA')}</span>;
}

/** Today's Arabic date */
function ArabicFullDate({ dateStr }: { dateStr: string }) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));

  const weekday = dt.toLocaleDateString('ar-SA', { weekday: 'long', timeZone: 'UTC' });
  const day = dt.toLocaleDateString('ar-SA', { day: 'numeric', timeZone: 'UTC' });
  const month = dt.toLocaleDateString('ar-SA', { month: 'long', timeZone: 'UTC' });
  const year = dt.toLocaleDateString('ar-SA', { year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="text-center">
      <p className="text-lg font-medium text-indigo-300">{weekday}</p>
      <p className="mt-1 text-5xl font-black tracking-tight text-white drop-shadow-lg">
        {day} {month} {year}
      </p>
    </div>
  );
}

/** Student row in the auto-scrolling list */
function StudentRow({ student, maxDays }: { student: PeriodStudentStat; maxDays: number }) {
  const pct = maxDays > 0 ? Math.round((student.daysInPeriod / maxDays) * 100) : 0;
  const initials = student.name.split(' ').map((w) => w[0]).slice(0, 2).join('');

  // Colour based on attendance percentage
  const colour =
    pct >= 80
      ? 'from-emerald-500 to-teal-600'
      : pct >= 50
      ? 'from-amber-500 to-orange-500'
      : 'from-rose-500 to-red-600';

  return (
    <div
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all ${
        student.presentToday
          ? 'bg-emerald-500/10 ring-1 ring-emerald-500/30'
          : 'bg-white/5'
      }`}
    >
      {/* Avatar */}
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${colour} text-xs font-bold text-white shadow-sm`}
      >
        {initials}
      </div>

      {/* Info */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{student.name}</p>
        <div className="mt-1 flex items-center gap-2">
          {/* Mini progress bar */}
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${colour} transition-all duration-700`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="shrink-0 text-xs text-white/60">{student.daysInPeriod} يوم</span>
        </div>
      </div>

      {/* Status badge */}
      <div
        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
          student.presentToday
            ? 'bg-emerald-500/20 text-emerald-300'
            : 'bg-white/10 text-white/50'
        }`}
      >
        {student.presentToday ? '✓ حاضر' : 'غائب'}
      </div>
    </div>
  );
}

/** Stat card on the left panel */
function StatCard({
  icon,
  label,
  value,
  sub,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  sub?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-4 ${
        highlight
          ? 'bg-gradient-to-br from-indigo-600/40 to-purple-600/30 ring-1 ring-indigo-500/40'
          : 'bg-white/5 ring-1 ring-white/10'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-white/60 leading-tight">{label}</p>
          <div className="mt-1 text-2xl font-black text-white">{value}</div>
          {sub && <p className="mt-0.5 text-xs text-white/40">{sub}</p>}
        </div>
        <div className="mt-0.5 shrink-0 rounded-xl bg-white/10 p-2.5 text-white/70">
          {icon}
        </div>
      </div>
    </div>
  );
}

export function DisplayScreen() {
  const [stats, setStats] = useState<PeriodStatsResponse | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const scrollPosRef = useRef(0);
  const rafRef = useRef<number>(0);

  // Poll every 3 seconds
  useEffect(() => {
    let alive = true;
    const fetchStats = async () => {
      try {
        const data = await api.getPeriodStats();
        if (alive) setStats(data);
      } catch {
        // silent — keep showing last data
      }
    };

    fetchStats();
    const interval = setInterval(fetchStats, 3000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, []);

  // Auto-scroll the student list
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const SPEED = 0.5; // px per frame

    const scroll = () => {
      scrollPosRef.current += SPEED;
      if (scrollPosRef.current >= el.scrollHeight - el.clientHeight) {
        // pause at the bottom for 2 s then reset
        setTimeout(() => {
          scrollPosRef.current = 0;
          el.scrollTop = 0;
        }, 2000);
      } else {
        el.scrollTop = scrollPosRef.current;
      }
      rafRef.current = requestAnimationFrame(scroll);
    };

    // Start after a small delay
    const timer = setTimeout(() => {
      rafRef.current = requestAnimationFrame(scroll);
    }, 1500);

    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (!stats) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <div className="text-center text-white/60">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-white/20 border-t-white/80" />
          <p className="text-sm">جاري تحميل بيانات الشاشة...</p>
        </div>
      </div>
    );
  }

  const maxDays = stats.daysElapsed;

  return (
    <div
      className="flex min-h-screen flex-col bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white"
      style={{ direction: 'rtl' }}
    >
      {/* Decorative blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="absolute -bottom-48 left-1/3 h-80 w-80 rounded-full bg-purple-700/20 blur-3xl" />
        <div className="absolute bottom-1/3 -left-32 h-72 w-72 rounded-full bg-teal-600/15 blur-3xl" />
      </div>

      {/* Header: Today's Date */}
      <header className="relative z-10 border-b border-white/10 bg-black/20 px-6 py-6 text-center backdrop-blur-sm">
        <ArabicFullDate dateStr={stats.today} />
        <div className="mt-3 flex items-center justify-center gap-2 text-xs text-white/40">
          <CalendarRange className="h-3.5 w-3.5" />
          <span>
            الفترة: {stats.periodStartDate} إلى {stats.periodEndDate} ({stats.periodDays} يوم)
          </span>
        </div>
      </header>

      {/* Body: Stats + Live Counter | Student List */}
      <div className="relative z-10 flex flex-1 flex-col gap-6 p-6 lg:flex-row">

        {/* ─── LEFT PANEL: Stats ─── */}
        <aside className="flex w-full flex-col gap-4 lg:w-80 xl:w-96 shrink-0">

          {/* Live Attendance Counter */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600/60 to-purple-700/60 p-6 ring-1 ring-white/20 shadow-2xl text-center">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white/5 via-transparent to-transparent" />
            <p className="relative text-sm font-medium text-white/70">حضور اليوم</p>
            <div className="relative mt-2">
              <AnimatedCounter
                value={stats.todayPresentCount}
                className="text-7xl font-black tabular-nums text-white drop-shadow-lg"
              />
            </div>
            <p className="relative mt-1 text-sm text-white/60">
              من أصل {stats.totalStudents} طالب
            </p>
            {/* Progress ring arc  */}
            <div className="relative mt-4">
              <div className="mx-auto h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-teal-300 transition-all duration-700 shadow-sm"
                  style={{
                    width: `${stats.totalStudents > 0 ? Math.round((stats.todayPresentCount / stats.totalStudents) * 100) : 0}%`,
                  }}
                />
              </div>
              <p className="mt-1 text-xs text-white/40 text-center">
                {stats.totalStudents > 0
                  ? Math.round((stats.todayPresentCount / stats.totalStudents) * 100)
                  : 0}%
              </p>
            </div>
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <StatCard
              icon={<Activity className="h-5 w-5" />}
              label="إجمالي سجلات الحضور في الفترة"
              value={
                <AnimatedCounter value={stats.totalRecordsInPeriod} />
              }
              sub={`عملية حضور مسجّلة`}
              highlight
            />
            <StatCard
              icon={<Users className="h-5 w-5" />}
              label="الطلاب المشاركون في الفترة"
              value={`${stats.studentsWhoAttendedCount} / ${stats.totalStudents}`}
              sub="طالب حضر على الأقل مرة واحدة"
            />
            <StatCard
              icon={<TrendingUp className="h-5 w-5" />}
              label="متوسط الحضور اليومي"
              value={stats.avgDailyAttendance.toLocaleString('ar-SA')}
              sub="طالب في المتوسط كل يوم"
            />
            <StatCard
              icon={<BookOpen className="h-5 w-5" />}
              label="أيام الفترة المنقضية"
              value={`${stats.daysElapsed} / ${stats.periodDays}`}
              sub="يوم دراسي"
            />
          </div>
        </aside>

        {/* ─── RIGHT PANEL: Student List ─── */}
        <section className="flex flex-1 flex-col overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10 backdrop-blur-sm">
          <div className="border-b border-white/10 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <UserCheck2 className="h-5 w-5 text-indigo-300" />
              <h2 className="text-base font-bold text-white">قائمة الطلاب</h2>
              <span className="ml-auto rounded-full bg-white/10 px-3 py-0.5 text-xs font-bold text-white/70">
                {stats.totalStudents} طالب
              </span>
            </div>
          </div>

          {/* Auto-scrolling list */}
          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-hidden p-3"
            style={{ maxHeight: 'calc(100vh - 220px)' }}
          >
            <div className="space-y-2">
              {stats.students.map((student) => (
                <StudentRow key={student.id} student={student} maxDays={maxDays} />
              ))}

              {stats.students.length === 0 && (
                <div className="flex h-40 items-center justify-center text-white/40 text-sm">
                  لا يوجد طلاب مسجلون بعد
                </div>
              )}
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}

