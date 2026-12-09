import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Award,
  CalendarRange,
  Flame,
  Sparkles,
  TrendingUp,
  UserCheck2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { PeriodStatsResponse, PeriodStudentStat } from '../types';
import { AttendanceTrendChart } from './AttendanceTrendChart';
import { StreakFlameBadge } from './StreakFlameBadge';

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
      <span className="text-sm font-semibold text-sky-300 lg:text-base">
        {weekday}
      </span>
      <span className="text-xl font-black tracking-tight text-white drop-shadow lg:text-2xl">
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

  const rowClass = student.presentToday
    ? 'flex items-center gap-3 rounded-xl px-3.5 py-2 transition-colors bg-emerald-500/15 ring-1 ring-emerald-400/35'
    : 'flex items-center gap-3 rounded-xl px-3.5 py-2 transition-colors bg-blue-900/25 ring-1 ring-sky-300/10';

  const avatarClass = student.presentToday
    ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-xs font-bold text-white shadow-sm'
    : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-xs font-bold text-white shadow-sm';

  const barClass =
    pct >= 75
      ? 'h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-700'
      : 'h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all duration-700';

  const badgeClass = student.presentToday
    ? 'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/30'
    : 'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold bg-white/10 text-sky-100/50';

  const barWidth = Math.max(pct, student.daysInPeriod > 0 ? 8 : 0) + '%';

  return (
    <div className={rowClass}>
      <div className={avatarClass}>{initials}</div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-white">
            {student.name}
          </p>
          <StreakFlameBadge streak={student.streak} />
        </div>
        <div className="mt-1 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div className={barClass} style={{ width: barWidth }} />
          </div>
          <span className="shrink-0 text-xs font-medium text-sky-200/75">
            {student.daysInPeriod} يوم
          </span>
        </div>
      </div>

      <div className={badgeClass}>
        {student.presentToday ? '✓ حاضر' : 'لم يحضر'}
      </div>
    </div>
  );
}

/** Compact Stat Card for 2x2 grid — guaranteed full visibility in 16:9 viewports */
function StatCard({
  icon,
  label,
  value,
  sub,
  accentClass = 'bg-sky-400/15 text-sky-300',
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  sub: string;
  accentClass?: string;
  onClick?: () => void;
}) {
  const iconBoxClass = 'shrink-0 rounded-lg p-1 ' + accentClass;
  const cardClass =
    'flex flex-col justify-between rounded-2xl border border-sky-300/15 bg-blue-950/65 px-3 py-2 text-right shadow-sm ' +
    (onClick
      ? 'cursor-pointer transition hover:border-emerald-400/50 hover:bg-blue-900/70 active:scale-[0.99]'
      : '');

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-semibold text-sky-200/85">
          {label}
        </span>
        <span className={iconBoxClass}>{icon}</span>
      </div>
        <div className="mt-0.5 flex items-baseline justify-between gap-2">
          <span className="text-xl font-black tabular-nums leading-none text-white xl:text-2xl">
            {value}
          </span>
        </div>
          <p className="mt-0.5 truncate text-[10px] font-medium text-sky-200/60">
            {sub}
          </p>
        </>
        );

        if (onClick) {
    return (
        <button type="button" onClick={onClick} className={cardClass}>
          {content}
        </button>
        );
  }

        return <div className={cardClass}>{content}</div>;
}

        export function DisplayScreen() {
  const [stats, setStats] = useState<PeriodStatsResponse | null>(null);
        const [pulseKey, setPulseKey] = useState(0);
        const [deltaAdded, setDeltaAdded] = useState(0);
        const [showCommittedModal, setShowCommittedModal] = useState(false);
        const prevCountRef = useRef<number | null>(null);

  useEffect(() => {
    if (!showCommittedModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCommittedModal(false);
    };
        window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCommittedModal]);

        const viewportRef = useRef<HTMLDivElement>(null);
          const singleListRef = useRef<HTMLDivElement>(null);
            const trackRef = useRef<HTMLDivElement>(null);
              const offsetRef = useRef(0);
              const [shouldScroll, setShouldScroll] = useState(true);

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

  // Smooth continuous infinite vertical scroll via requestAnimationFrame + transform
  useEffect(() => {
                let raf = 0;
              let lastTime = performance.now();
              const SPEED_PX_PER_SEC = 48;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
              lastTime = now;

              const vp = viewportRef.current;
              const single = singleListRef.current;
              const track = trackRef.current;

              if (vp && single && track) {
        const listHeight = single.offsetHeight;
              const vpHeight = vp.clientHeight;

        if (listHeight > vpHeight && listHeight > 0) {
          if (!shouldScroll) setShouldScroll(true);
              offsetRef.current += SPEED_PX_PER_SEC * dt;
          if (offsetRef.current >= listHeight) {
                offsetRef.current -= listHeight;
          }
              track.style.transform =
              'translate3d(0, -' + offsetRef.current + 'px, 0)';
        } else {
          if (shouldScroll) setShouldScroll(false);
              offsetRef.current = 0;
              track.style.transform = 'translate3d(0, 0, 0)';
        }
      }

              raf = requestAnimationFrame(step);
    };

              raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [shouldScroll, stats?.students.length]);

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

              const counterCardClass =
              'relative shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600/50 via-blue-800/55 to-sky-900/60 px-4 py-2.5 shadow-2xl transition-all duration-500 ' +
    (pulseKey > 0
              ? 'ring-2 ring-cyan-300/70 shadow-[0_0_45px_rgba(56,189,248,0.35)]'
              : 'ring-1 ring-sky-400/30');

              const todayBarWidth = todayPct + '%';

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

                {/* Compact Header: Today's Date + Period & Day Progress */}
                  <header className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-sky-300/15 bg-slate-950/40 px-5 py-1.5 backdrop-blur-sm">
                    <ArabicFullDate dateStr={stats.today} />
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-medium text-sky-200 ring-1 ring-sky-400/25">
                        <CalendarRange className="h-3.5 w-3.5 text-sky-300" />
                        <span>
                          الفترة: {stats.periodStartDate} إلى {stats.periodEndDate}
                        </span>
                      </div>
                      <div className="rounded-full bg-cyan-500/15 px-3 py-1 text-xs font-bold text-cyan-200 ring-1 ring-cyan-400/30">
                        اليوم {stats.daysElapsed} من أصل {stats.periodDays} يوم
                      </div>
                    </div>
                  </header>

                  {/* Main 16:9 Grid (zero page overflow) */}
                    <div className="relative z-10 grid flex-1 min-h-0 grid-cols-1 gap-2.5 p-2.5 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]">
                      {/* ─── STATS COLUMN (~42% width) ─── */}
                        <aside className="flex h-full min-h-0 flex-col justify-between gap-2 lg:col-span-5">
                          {/* 1. Live Attendance Counter (Compact Horizontal Card so nothing clips vertically) */}
                          <div className={counterCardClass}>
                            {pulseKey > 0 && (
                              <div
                                key={'ripple-' + pulseKey}
                                className="animate-ripple-burst pointer-events-none absolute inset-0 rounded-2xl border-2 border-cyan-300"
                              />
                            )}

                            <div className="relative flex items-center justify-between gap-3">
                              {/* Right side: Live badge + Big Number */}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-sky-200">
                                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                                  <span>حضور اليوم المباشر</span>
                                  {pulseKey > 0 && (
                                    <span
                                      key={'badge-' + pulseKey}
                                      className="inline-flex items-center gap-1 rounded-full bg-cyan-400/20 px-2 py-0.5 text-[10px] font-bold text-cyan-200 ring-1 ring-cyan-300/35"
                                    >
                                      <Sparkles className="h-2.5 w-2.5" />
                                      تحديث مباشر
                                    </span>
                                  )}
                                </div>

                                    <div className="relative mt-1 flex items-baseline gap-2.5">
                                      <div
                                        key={'pop-' + pulseKey}
                                        className={pulseKey > 0 ? 'animate-counter-pop' : ''}
                                      >
                                        <AnimatedNumber
                                          value={stats.todayPresentCount}
                                          className="text-3xl font-black tabular-nums leading-none text-white drop-shadow-lg xl:text-4xl"
                                        />
                                      </div>
                                      <span className="text-xs text-sky-100/75">
                                        من أصل <strong className="text-white">{stats.totalStudents}</strong>{' '}
                                        طالب
                                      </span>

                                      {pulseKey > 0 && deltaAdded > 0 && (
                                        <span
                                          key={'delta-' + pulseKey}
                                          className="animate-float-up-fade pointer-events-none absolute -top-3 -left-8 inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-xs font-black text-slate-950 shadow-lg"
                                        >
                                          +{deltaAdded}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                    {/* Left side: Live Percentage + Progress Bar */}
                                    <div className="w-32 shrink-0 xl:w-40">
                                      <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-sky-100">
                                        <span className="text-sky-200/80">نسبة اليوم</span>
                                        <span className="text-cyan-300">{todayPct}%</span>
                                      </div>
                                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-950/50 ring-1 ring-white/10">
                                        <div
                                          className="h-full rounded-full bg-gradient-to-l from-cyan-300 via-sky-400 to-blue-400 transition-all duration-700"
                                          style={{ width: todayBarWidth }}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                  {/* 2. Featured Full-Width Card: Total Attendances Across Entire Period + Daily Curve */}
                                  <div className="flex flex-1 min-h-0 flex-col justify-center rounded-2xl border border-sky-400/35 bg-gradient-to-l from-sky-500/25 via-blue-700/35 to-blue-900/45 px-3.5 py-2 shadow-lg">
                                    <div className="flex items-center justify-between gap-3">
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                          <span className="rounded-lg bg-sky-400/20 p-1.5 text-sky-300">
                                            <Activity className="h-4 w-4" />
                                          </span>
                                          <h3 className="text-xs font-bold text-white xl:text-sm">
                                            إجمالي حضورات جميع الطلاب خلال الفترة
                                          </h3>
                                        </div>
                                        <p className="mt-0.5 text-[10px] text-sky-200/70">
                                          مجموع عمليات الحضور المسجّلة منذ بداية الفترة ({stats.periodDays}{' '}
                                          يوم)
                                        </p>
                                      </div>
                                      <div className="shrink-0 text-left">
                                        <div className="text-2xl font-black tabular-nums text-cyan-300 drop-shadow xl:text-3xl">
                                          <AnimatedNumber value={stats.totalRecordsInPeriod} />
                                        </div>
                                      </div>
                                    </div>
                                    <AttendanceTrendChart data={stats.dailyTrend ?? []} />
                                  </div>

                                  {/* 3. Clean 2x2 Secondary Stats Grid */}
                                  <div className="grid shrink-0 grid-cols-2 gap-2">
                                    <StatCard
                                      icon={<Users className="h-3.5 w-3.5" />}
                                      label="الطلاب المشاركون"
                                      value={stats.studentsWhoAttendedCount.toLocaleString('ar-SA')}
                                      sub={
                                        'من أصل ' +
                                        stats.totalStudents +
                                        ' طالب (' +
                                        stats.participationRate +
                                        '%)'
                                      }
                                      accentClass="bg-sky-400/15 text-sky-300"
                                    />
                                    <StatCard
                                      icon={<TrendingUp className="h-3.5 w-3.5" />}
                                      label="متوسط الحضور اليومي"
                                      value={stats.avgDailyAttendance.toLocaleString('ar-SA')}
                                      sub="طالب في اليوم الواحد"
                                      accentClass="bg-cyan-400/15 text-cyan-300"
                                    />
                                    <StatCard
                                      icon={<Flame className="h-3.5 w-3.5" />}
                                      label="أعلى حضور يومي"
                                      value={(stats.bestDay?.count ?? 0).toLocaleString('ar-SA')}
                                      sub={
                                        stats.bestDay
                                          ? 'طالب بتاريخ ' + stats.bestDay.date
                                          : 'لا توجد سجلات بعد'
                                      }
                                      accentClass="bg-amber-400/15 text-amber-300"
                                    />
                                    <StatCard
                                      icon={<Award className="h-3.5 w-3.5" />}
                                      label="المواظبون طوال الفترة"
                                      value={stats.perfectAttendanceCount.toLocaleString('ar-SA')}
                                      sub="طالب بنسبة ١٠٠٪ • اضغط للعرض"
                                      accentClass="bg-emerald-400/15 text-emerald-300"
                                      onClick={() => setShowCommittedModal(true)}
                                    />
                                  </div>
                                </aside>

                                {/* ─── STUDENT LIST COLUMN (~58% width, Continuous Infinite Marquee) ─── */}
                                <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-3xl bg-blue-950/45 ring-1 ring-sky-300/15 backdrop-blur-sm lg:col-span-7">
                                  <div className="flex shrink-0 items-center justify-between border-b border-sky-300/15 px-5 py-2.5">
                                    <div className="flex items-center gap-2.5">
                                      <UserCheck2 className="h-5 w-5 text-sky-300" />
                                      <h2 className="text-base font-bold text-white">قائمة الطلاب</h2>
                                    </div>
                                    <span className="rounded-full bg-sky-500/20 px-3 py-0.5 text-xs font-bold text-sky-200 ring-1 ring-sky-400/25">
                                      {stats.totalStudents} طالب
                                    </span>
                                  </div>

                                  {/* Viewport for auto-scrolling list */}
                                  <div
                                    ref={viewportRef}
                                    className="relative flex-1 min-h-0 overflow-hidden px-4 py-2"
                                  >
                                    {stats.students.length === 0 ? (
                                      <div className="flex h-full items-center justify-center text-sm text-sky-200/50">
                                        لا يوجد طلاب مسجلون بعد
                                      </div>
                                    ) : (
                                      <div ref={trackRef} className="will-change-transform">
                                        <div ref={singleListRef} className="space-y-2 pb-2">
                                          {stats.students.map((student) => (
                                            <StudentRow
                                              key={student.id}
                                              student={student}
                                              maxDays={maxDays}
                                            />
                                          ))}
                                        </div>

                                        {shouldScroll && (
                                          <div className="space-y-2 pb-2" aria-hidden="true">
                                            {stats.students.map((student) => (
                                              <StudentRow
                                                key={'dup-' + student.id}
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

                              {/* Committed Students Modal */}
                              {showCommittedModal && (
                                <div
                                  className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
                                  onClick={() => setShowCommittedModal(false)}
                                >
                                  <div
                                    className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-sky-400/30 bg-slate-900 text-white shadow-2xl"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="flex items-center justify-between border-b border-sky-300/15 bg-blue-950/60 px-5 py-4">
                                      <div className="flex items-center gap-2.5">
                                        <span className="rounded-xl bg-emerald-400/15 p-2 text-emerald-300">
                                          <Award className="h-5 w-5" />
                                        </span>
                                        <div>
                                          <h3 className="text-base font-bold text-white">
                                            الطلاب المواظبون طوال الفترة
                                          </h3>
                                          <p className="text-xs text-sky-200/70">
                                            حضور كامل ({stats.daysElapsed} من أصل {stats.daysElapsed} يوم منقضٍ)
                                          </p>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => setShowCommittedModal(false)}
                                        className="rounded-xl bg-white/10 p-1.5 text-sky-200 transition hover:bg-white/20 hover:text-white"
                                        aria-label="إغلاق"
                                      >
                                        <X className="h-4 w-4" />
                                      </button>
                                    </div>

                                    <div className="flex-1 overflow-y-auto p-4">
                                      {(() => {
                                        const committed =
                                          stats.daysElapsed > 0
                                            ? stats.students.filter(
                                              (s) => s.daysInPeriod >= stats.daysElapsed,
                                            )
                                            : [];

                                        if (committed.length === 0) {
                                          return (
                                            <div className="py-10 text-center text-sm text-sky-200/60">
                                              لا يوجد طلاب بنسبة حضور ١٠٠٪ حتى الآن.
                                            </div>
                                          );
                                        }

                                        return (
                                          <div className="space-y-2">
                                            {committed.map((student, idx) => (
                                              <div
                                                key={student.id}
                                                className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-2.5"
                                              >
                                                <div className="flex min-w-0 items-center gap-2.5">
                                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-400/20 text-xs font-bold text-emerald-300">
                                                    {idx + 1}
                                                  </span>
                                                  <span className="truncate text-sm font-semibold text-white">
                                                    {student.name}
                                                  </span>
                                                  <StreakFlameBadge streak={student.streak} compact />
                                                </div>
                                                <span className="shrink-0 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                                                  {student.daysInPeriod} يوم
                                                </span>
                                              </div>
                                            ))}
                                          </div>
                                        );
                                      })()}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                            );
}
