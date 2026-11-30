import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Search,
  Sparkles,
  Undo2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { TodayAttendanceResponse } from '../types';
import {
  formatArabicDate,
  formatTimeInTimezone,
  matchesArabicQuery,
} from '../utils/arabic';
import { HighlightedName } from './HighlightedName';
import { StudentAvatar } from './StudentAvatar';

interface TodayAttendanceViewProps {
  data: TodayAttendanceResponse | null;
  loading: boolean;
  busyIds: Set<number>;
  onMarkPresent: (studentId: number) => void;
  onUnmarkPresent: (studentId: number) => void;
  onOpenStudent: (studentId: number) => void;
  onGoToImport: () => void;
}

export function TodayAttendanceView({
  data,
  loading,
  busyIds,
  onMarkPresent,
  onUnmarkPresent,
  onOpenStudent,
  onGoToImport,
}: TodayAttendanceViewProps) {
  const [pendingQuery, setPendingQuery] = useState('');
  const [presentQuery, setPresentQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.key === '/' && !isTyping) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filteredPending = useMemo(() => {
    if (!data) return [];
    if (!pendingQuery.trim()) return data.pending;
    return data.pending.filter((s) => matchesArabicQuery(s.name, pendingQuery));
  }, [data, pendingQuery]);

  const filteredPresent = useMemo(() => {
    if (!data) return [];
    if (!presentQuery.trim()) return data.present;
    return data.present.filter((s) => matchesArabicQuery(s.name, presentQuery));
  }, [data, presentQuery]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {[0, 1].map((col) => (
          <div
            key={col}
            className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
          >
            <div className="mb-4 h-7 w-48 rounded-lg bg-slate-200" />
            <div className="mb-6 h-11 w-full rounded-xl bg-slate-100" />
            <div className="space-y-3">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="h-16 rounded-xl bg-slate-100" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!data) return null;

  if (data.totalStudents === 0) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Users className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">
          لا يوجد طلاب مسجلون في النظام بعد
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          ابدأ برفع ملف جدول الطلاب (.xlsx أو .csv أو .txt) أو لصق الأسماء سطراً
          بسطر لتظهر القائمة جاهزة لأخذ الحضور اليومي فوراً.
        </p>
        <button
          type="button"
          onClick={onGoToImport}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Upload className="h-4 w-4" />
          استيراد قائمة الطلاب الآن
        </button>
      </div>
    );
  }

  const attendancePct =
    data.totalStudents > 0
      ? Math.round((data.presentCount / data.totalStudents) * 100)
      : 0;

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      e.key === 'Enter' &&
      pendingQuery.trim() &&
      filteredPending.length === 1
    ) {
      e.preventDefault();
      const single = filteredPending[0];
      if (!busyIds.has(single.id)) {
        onMarkPresent(single.id);
        setPendingQuery('');
      }
    } else if (e.key === 'Escape' && pendingQuery) {
      setPendingQuery('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top KPI & Progress Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div>
            <p className="text-xs font-medium text-slate-500">إجمالي الطلاب</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {data.totalStudents}
              <span className="mr-1.5 text-sm font-normal text-slate-500">
                طالب
              </span>
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Users className="h-6 w-6" />
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-l from-emerald-50/60 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-700">
                الحاضرون اليوم ({formatArabicDate(data.date)})
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <p className="text-2xl font-bold text-emerald-700">
                  {data.presentCount}
                </p>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                  {attendancePct}%
                </span>
              </div>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <UserCheck className="h-6 w-6" />
            </div>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${attendancePct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div>
            <p className="text-xs font-medium text-slate-500">
              بانتظار تسجيل الحضور
            </p>
            <p className="mt-1 text-2xl font-bold text-amber-600">
              {data.pendingCount}
              <span className="mr-1.5 text-sm font-normal text-slate-500">
                متبقي
              </span>
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <Clock className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* Section 1: Pending Students (Unmarked) */}
        <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-slate-50/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Users className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    طلاب بانتظار أخذ الحضور
                  </h2>
                  <p className="text-xs text-slate-500">
                    ابحث بالاسم ثم اضغط «حاضر» لنقل الطالب إلى قائمة الحاضرين
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200/70">
                {data.pendingCount} متبقي
              </span>
            </div>

            {/* Professional Search Box */}
            <div className="relative mt-4">
              <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={pendingQuery}
                onChange={(e) => setPendingQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="ابحث باسم الطالب بسرعة... (اضغط / للتركيز)"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-20 pr-10 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              />
              <div className="absolute left-2.5 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
                {pendingQuery ? (
                  <button
                    type="button"
                    onClick={() => setPendingQuery('')}
                    className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    title="مسح البحث"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <kbd className="hidden rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-400 sm:inline-block">
                    /
                  </kbd>
                )}
              </div>
            </div>

            {pendingQuery.trim() && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-500">
                  نتائج المطابقة:{' '}
                  <strong className="text-slate-800">
                    {filteredPending.length}
                  </strong>{' '}
                  من أصل {data.pendingCount}
                </span>
                {filteredPending.length === 1 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                    <Sparkles className="h-3 w-3" />
                    اضغط Enter لتسجيل حضوره فوراً
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="max-h-[580px] overflow-y-auto divide-y divide-slate-100 p-2 sm:p-3">
            {data.pending.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <p className="text-base font-bold text-slate-900">
                  اكتمل أخذ الحضور لجميع الطلاب اليوم!
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  جميع الطلاب المسجلين تم نقلهم إلى قائمة الحاضرين اليوم.
                </p>
              </div>
            ) : filteredPending.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  لا يوجد طالب يطابق «{pendingQuery}» في قائمة الانتظار
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  تحقق من الإملاء أو ابحث في قائمة الحاضرين اليوم
                </p>
                <button
                  type="button"
                  onClick={() => setPendingQuery('')}
                  className="mt-3 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200"
                >
                  عرض جميع المنتظرين
                </button>
              </div>
            ) : (
              filteredPending.map((student) => {
                const isBusy = busyIds.has(student.id);
                return (
                  <div
                    key={student.id}
                    className="group flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <StudentAvatar name={student.name} />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenStudent(student.id)}
                          className="flex items-center gap-1.5 truncate text-right text-sm font-semibold text-slate-900 transition hover:text-indigo-600"
                          title="عرض تقويم الطالب الشخصي"
                        >
                          <span className="truncate">
                            <HighlightedName
                              name={student.name}
                              query={pendingQuery}
                            />
                          </span>
                          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-300 opacity-0 transition group-hover:text-indigo-500 group-hover:opacity-100" />
                        </button>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                            <Award className="h-3 w-3 text-amber-500" />
                            رصيد الحضور: {student.totalAttendance}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onMarkPresent(student.id)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Check className="h-4 w-4" />
                      حاضر
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Section 2: Present Today */}
        <section className="flex flex-col overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-sm">
          <div className="border-b border-emerald-100 bg-emerald-50/50 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <UserCheck className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    الحاضرون اليوم
                  </h2>
                  <p className="text-xs text-slate-500">
                    قابل للتعديل والتراجع حتى نهاية اليوم ({data.timezone})
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-bold text-white shadow-sm">
                {data.presentCount} / {data.totalStudents} حاضر
              </span>
            </div>

            {data.present.length > 5 && (
              <div className="relative mt-4">
                <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={presentQuery}
                  onChange={(e) => setPresentQuery(e.target.value)}
                  placeholder="تصفية قائمة الحاضرين..."
                  className="w-full rounded-xl border border-emerald-200 bg-white py-2 pl-9 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                />
                {presentQuery && (
                  <button
                    type="button"
                    onClick={() => setPresentQuery('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="max-h-[580px] overflow-y-auto divide-y divide-slate-100 p-2 sm:p-3">
            {data.present.length === 0 ? (
              <div className="m-3 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-14 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200/70">
                  <UserCheck className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  لم يُسجّل حضور أي طالب بعد اليوم
                </p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                  عند الضغط على زر «حاضر» بجانب اسم أي طالب في القائمة المقابلة
                  سينتقل اسمه إلى هنا مباشرة ويزيد رصيد حضوره.
                </p>
              </div>
            ) : filteredPresent.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-slate-500">
                لا يوجد طالب حاضر يطابق «{presentQuery}»
              </div>
            ) : (
              filteredPresent.map((student) => {
                const isBusy = busyIds.has(student.id);
                return (
                  <div
                    key={student.id}
                    className="group flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition hover:bg-emerald-50/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <StudentAvatar name={student.name} tone="present" />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenStudent(student.id)}
                          className="flex items-center gap-1.5 truncate text-right text-sm font-semibold text-slate-900 transition hover:text-emerald-700"
                          title="عرض تقويم الطالب الشخصي"
                        >
                          <span className="truncate">
                            <HighlightedName
                              name={student.name}
                              query={presentQuery}
                            />
                          </span>
                          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-300 opacity-0 transition group-hover:text-emerald-600 group-hover:opacity-100" />
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">
                            <Award className="h-3 w-3" />
                            رصيد الحضور: {student.totalAttendance}
                          </span>
                          {student.markedAt && (
                            <span className="inline-flex items-center gap-1 text-slate-400">
                              <Clock className="h-3 w-3" />
                              {formatTimeInTimezone(
                                student.markedAt,
                                data.timezone,
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onUnmarkPresent(student.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                      title="التراجع عن تسجيل الحضور لليوم"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      تراجع
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

