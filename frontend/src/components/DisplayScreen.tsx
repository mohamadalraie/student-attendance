import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarRange,
  Sparkles,
  TrendingUp,
  UserCheck2,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { PeriodStatsResponse, PeriodStudentStat } from '../types';

  /** Animated counter with smooth roll-up */
  function AnimatedNumber({
    value,
    className,
  }: {
    value: number;
    className?: string;
  }) {
    const [displayed, setDisplayed] = useState(value);
    const prevRef = useRef(value);

      useEffect(() => {
        const start = prevRef.current;
        prevRef.current = value;
        if (value === start) return;

        const diff = value - start;
        const duration = 550;
        const startTime = performance.now();
        let raf = 0;

          const tick = (now: number) => {
            const t = Math.min((now - startTime) / duration, 1);
            const eased = 1 - Math.pow(1 - t, 3);
            setDisplayed(Math.round(start + diff * eased));
            if (t < 1) {
              raf = requestAnimationFrame(tick);
            }
          };

          raf = requestAnimationFrame(tick);
          return () => cancelAnimationFrame(raf);
        }, [value]);

      return <span className={className}>{displayed.toLocaleString('ar-SA')}</span>;
    }

/** Today's Arabic date - compact for 16:9 fit */
function ArabicFullDate({ dateStr }: { dateStr: string }) {
        if (!dateStr) return null;
        const [y, m, d] = dateStr.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));

        const weekday = dt.toLocaleDateString('ar-SA', {
          weekday: 'long',
          timeZone: 'UTC',
        });
        const day = dt.toLocaleDateString('ar-SA', {
          day: 'numeric',
          timeZone: 'UTC',
        });
        const month = dt.toLocaleDateString('ar-SA', {
          month: 'long',
          timeZone: 'UTC',
        });
        const year = dt.toLocaleDateString('ar-SA', {
          year: 'numeric',
          timeZone: 'UTC',
        });

        return (
            <div className="flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1">
              <span className="text-base font-semibold text-sky-300 lg:text-lg">
                {weekday}
              </span>
              <span className="text-2xl font-black tracking-tight text-white drop-shadow lg:text-3xl">
                {day} {month} {year}
              </span>
            </div>
            );
}

            /** Student row in the auto-scrolling list */
            function StudentRow({
              student,
              maxDays,
}: {
              student: PeriodStudentStat;
            maxDays: number;
}) {
  const pct =
    maxDays > 0
            ? Math.min(100, Math.round((student.daysInPeriod / maxDays) * 100))
            : 0;
            const initials = student.name
            .split(' ')
    .map((w) => w[0])
            .slice(0, 2)
            .join('');

            const avatarGrad = student.presentToday
            ? 'from-emerald-400 to-teal-600'
            : 'from-sky-500 to-blue-600';

            const barGrad =
    pct >= 75
            ? 'from-emerald-400 to-cyan-400'
            : 'from-sky-400 to-blue-500';

            return (
            <div
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2 transition-colors ${student.presentToday
                  ? 'bg-emerald-500/15 ring-1 ring-emerald-400/35'
                  : 'bg-blue-900/25 ring-1 ring-sky-300/10'
                }`}
            >
              {/* Avatar */}
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${avatarGrad} text-xs font-bold text-white shadow-sm`}
              >
                {initials}
              </div>

              {/* Info */}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {student.name}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${barGrad} transition-all duration-700`}
                      style={{
                        width: `${Math.max(pct, student.daysInPeriod > 0 ? 8 : 0)}%`,
                      }}
                    />
                  </div>
                  <span className="shrink-0 text-xs font-medium text-sky-200/75">
                    {student.daysInPeriod} يوم
                  </span>
                </div>
              </div>

              {/* Status badge */}
              <div
        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${student.presentToday
                    ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/30'
                    : 'bg-white/10 text-sky-100/50'
        }`}
      >
        { student.presentToday ? '✓ حاضر' : 'لم يحضر' }
      </div >
    </div >
  );
}

/** Compact Stat Card for 2x2 grid */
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
      className={`flex flex - col justify - between rounded - 2xl p - 3.5 ${
  highlight
    ? 'bg-gradient-to-br from-sky-500/25 to-blue-700/35 ring-1 ring-sky-400/40'
    : 'bg-blue-950/60 ring-1 ring-sky-300/15'
} `}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium leading-snug text-sky-200/75">
          {label}
        </p>
        <div className="shrink-0 rounded-lg bg-sky-400/15 p-1.5 text-sky-300">
          {icon}
        </div>
      </div>
      <div className="mt-2">
        <div className="text-2xl font-black leading-none text-white">
          {value}
        </div>
        {sub && (
          <p className="mt-1 truncate text-[11px] text-sky-200/50">{sub}</p>
        )}
      </div>
    </div>
  );
}

export function DisplayScreen() {
  const [stats, setStats] = useState<PeriodStatsResponse | null>(null);
  const [pulseKey, setPulseKey] = useState(0);
  const [deltaAdded, setDeltaAdded] = useState(0);
  const prevCountRef = useRef<number | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const singleListRef = useRef<HTMLDivElement>(null);
  const [shouldScroll, setShouldScroll] = useState(false);

  // Poll every 3 seconds
  useEffect(() => {
    let alive = true;
    const fetchStats = async () => {
      try {
        const data = await api.getPeriodStats();
        if (!alive) return;

        if (
          prevCountRef.current !== null &&
          data.todayPresentCount > prevCountRef.current
        ) {
          const diff = data.todayPresentCount - prevCountRef.current;
          setDeltaAdded(diff);
          setPulseKey((k) => k + 1);
        }
        prevCountRef.current = data.todayPresentCount;
        setStats(data);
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

  // Determine whether the student list overflows its container
  useEffect(() => {
    const checkOverflow = () => {
      const vp = viewportRef.current;
      const list = singleListRef.current;
      if (!vp || !list) return;
      setShouldScroll(list.scrollHeight > vp.clientHeight);
    };

    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [stats?.students.length]);

  if (!stats) {
    return (
      <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-950 via-blue-950 to-[#061529]">
        <div className="text-center text-sky-200/70">
          <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-sky-400/20 border-t-sky-400" />
          <p className="text-sm">جاري تحميل بيانات شاشة العرض...</p>
        </div>
      </div>
    );
  }

  const maxDays = stats.daysElapsed;
  const todayPct =
    stats.totalStudents > 0
      ? Math.round((stats.todayPresentCount / stats.totalStudents) * 100)
      : 0;
  const marqueeDuration = `${ Math.max(25, stats.students.length * 1.4) } s`;

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-[#061529] text-white"
      style={{ direction: 'rtl' }}
    >
      {/* Decorative blue glow blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-sky-500/15 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute bottom-1/4 -left-24 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
      </div>

      {/* Compact Header: Today's Date + Period */}
      <header className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-sky-300/15 bg-slate-950/40 px-6 py-3 backdrop-blur-sm">
        <ArabicFullDate dateStr={stats.today} />
        <div className="flex items-center gap-2 rounded-full bg-sky-500/15 px-3.5 py-1.5 text-xs font-medium text-sky-200 ring-1 ring-sky-400/25">
          <CalendarRange className="h-3.5 w-3.5 text-sky-300" />
          <span>
            الفترة: {stats.periodStartDate} إلى {stats.periodEndDate} (
            {stats.periodDays} يوم)
          </span>
        </div>
      </header>

      {/* Main 16:9 Grid (zero page overflow) */}
      <div className="relative z-10 grid flex-1 min-h-0 grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        {/* ─── STATS COLUMN ─── */}
        <aside className="flex min-h-0 flex-col gap-3 lg:col-span-5 xl:col-span-4">
          {/* Live Attendance Counter with Rich Animation */}
          <div
            className={`relative flex flex - 1 min - h - 0 flex - col items - center justify - center overflow - hidden rounded - 3xl bg - gradient - to - br from - blue - 600 / 50 via - blue - 800 / 55 to - sky - 900 / 60 p - 5 text - center shadow - 2xl transition - all duration - 500 ${
  pulseKey > 0
    ? 'ring-2 ring-cyan-300/70 shadow-[0_0_45px_rgba(56,189,248,0.35)]'
    : 'ring-1 ring-sky-400/30'
} `}
          >
            {/* Expanding ripple burst on new check-in */}
            {pulseKey > 0 && (
              <div
                key={`ripple - ${ pulseKey } `}
                className="animate-ripple-burst pointer-events-none absolute inset-0 rounded-3xl border-2 border-cyan-300"
              />
            )}

            <div className="relative flex items-center gap-1.5 text-sm font-semibold text-sky-200">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              <span>حضور اليوم المباشر</span>
            </div>

            {/* Big Number + Floating +1 */}
            <div className="relative my-2 flex items-center justify-center">
              <div
                key={`pop - ${ pulseKey } `}
                className={pulseKey > 0 ? 'animate-counter-pop' : ''}
              >
                <AnimatedNumber
                  value={stats.todayPresentCount}
                  className="text-6xl font-black tabular-nums text-white drop-shadow-lg xl:text-7xl"
                />
              </div>

              {pulseKey > 0 && deltaAdded > 0 && (
                <span
                  key={`delta - ${ pulseKey } `}
                  className="animate-float-up-fade pointer-events-none absolute -top-2 -left-10 inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 text-sm font-black text-slate-950 shadow-lg"
                >
                  +{deltaAdded}
                </span>
              )}
            </div>

            <p className="relative text-sm text-sky-100/75">
              من أصل <strong className="text-white">{stats.totalStudents}</strong>{' '}
              طالب
            </p>

            {/* Live Progress Bar */}
            <div className="relative mt-4 w-full max-w-xs">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-950/50 ring-1 ring-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-cyan-300 via-sky-400 to-blue-400 transition-all duration-700"
                  style={{ width: `${ todayPct }% ` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-sky-200/80">
                <span>نسبة حضور اليوم</span>
                <span>{todayPct}%</span>
              </div>
            </div>

            {pulseKey > 0 && (
              <div
                key={`badge - ${ pulseKey } `}
                className="mt-2 inline-flex items-center gap-1 rounded-full bg-cyan-400/15 px-3 py-0.5 text-[11px] font-semibold text-cyan-200 ring-1 ring-cyan-300/30"
              >
                <Sparkles className="h-3 w-3" />
                تم تحديث الحضور الآن
              </div>
            )}
          </div>

          {/* 2x2 Stats Grid — always fits without scrolling */}
          <div className="grid shrink-0 grid-cols-2 gap-2.5">
            <StatCard
              icon={<Activity className="h-4 w-4" />}
              label="إجمالي الحضور في الفترة"
              value={<AnimatedNumber value={stats.totalRecordsInPeriod} />}
              sub="عملية حضور مسجّلة"
              highlight
            />
            <StatCard
              icon={<Users className="h-4 w-4" />}
              label="الطلاب المشاركون"
  value={ `${stats.studentsWhoAttendedCount} / ${stats.totalStudents}` }
sub = "حضروا خلال الفترة"
  />
            <StatCard
              icon={<TrendingUp className="h-4 w-4" />}
              label="متوسط الحضور اليومي"
              value={stats.avgDailyAttendance.toLocaleString('ar-SA')}
              sub="طالب يومياً"
            />
            <StatCard
              icon={<BookOpen className="h-4 w-4" />}
              label="أيام الفترة المنقضية"
              value={`${stats.daysElapsed} / ${stats.periodDays}`}
              sub="يوم دراسي"
            />
          </div >
        </aside >

  {/* ─── STUDENT LIST COLUMN (Continuous Infinite Marquee) ─── */ }
  < section className = "flex min-h-0 flex-col overflow-hidden rounded-3xl bg-blue-950/45 ring-1 ring-sky-300/15 backdrop-blur-sm lg:col-span-7 xl:col-span-8" >
    <div className="flex shrink-0 items-center justify-between border-b border-sky-300/15 px-5 py-3">
      <div className="flex items-center gap-2.5">
        <UserCheck2 className="h-5 w-5 text-sky-300" />
        <h2 className="text-base font-bold text-white">قائمة الطلاب</h2>
      </div>
      <span className="rounded-full bg-sky-500/20 px-3 py-0.5 text-xs font-bold text-sky-200 ring-1 ring-sky-400/25">
        {stats.totalStudents} طالب
      </span>
    </div>

{/* Viewport for auto-scrolling list */ }
<div
  ref={viewportRef}
  className="marquee-pause relative flex-1 min-h-0 overflow-hidden px-4 py-2"
>
      {stats.students.length === 0 ? (
        <div className="flex h-full items-center justify-center text-sm text-sky-200/50">
          لا يوجد طلاب مسجلون بعد
        </div>
      ) : (
        <div
          className={shouldScroll ? 'animate-marquee-vertical' : ''}
          style={
            {
              '--marquee-duration': marqueeDuration,
            } as React.CSSProperties
          }
        >
          {/* Primary list (measured for overflow) */}
          <div ref={singleListRef} className="space-y-2 pb-2">
            {stats.students.map((student) => (
              <StudentRow
                key={student.id}
                student={student}
                maxDays={maxDays}
              />
            ))}
          </div>

              {/* Duplicate list for seamless infinite loop */}
              {shouldScroll && (
                <div className="space-y-2 pb-2" aria-hidden="true">
                  {stats.students.map((student) => (
                    <StudentRow
                      key={`dup-${student.id}`}
                      student={student}
                      maxDays={maxDays}
                    />
                  ))}
                </div>
                )}
          </div>
            )}
        </div>
        </section>
      </div>
    </div >
  );
}
