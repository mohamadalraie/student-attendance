import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar as CalendarIcon,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Percent,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { StudentCalendarResponse } from '../types';
import {
  ARABIC_MONTHS,
  ARABIC_WEEKDAYS,
  ARABIC_WEEKDAYS_SHORT,
  getDaysInMonthLocal,
  getSaturdayFirstOffset,
} from '../utils/arabic';
import { StudentAvatar } from './StudentAvatar';

interface StudentCalendarModalProps {
  studentId: number | null;
  onClose: () => void;
}

export function StudentCalendarModal({
  studentId,
  onClose,
}: StudentCalendarModalProps) {
  const [selectedYear, setSelectedYear] = useState<number | undefined>(
    undefined,
  );
  const [month, setMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [viewMode, setViewMode] = useState<'year' | 'month'>('year');
  const [data, setData] = useState<StudentCalendarResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedYear(undefined);
    setViewMode('year');
  }, [studentId]);

  useEffect(() => {
    if (!studentId) {
      setData(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .getStudentCalendar(studentId, selectedYear)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (selectedYear === undefined) {
          setMonth(parseInt(res.today.slice(5, 7), 10));
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'تعذر تحميل تقويم الطالب');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [studentId, selectedYear]);

  const year = selectedYear ?? data?.year ?? new Date().getFullYear();

  const presentSet = useMemo(
    () => new Set(data?.presentDates ?? []),
    [data?.presentDates],
  );

  if (!studentId) return null;

  const getDayStatus = (
    date: string,
    today: string,
  ): 'present' | 'absent' | 'today-pending' | 'future' => {
    if (presentSet.has(date)) return 'present';
    if (date > today) return 'future';
    if (date === today) return 'today-pending';
    return 'absent';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/80 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {data ? (
              <StudentAvatar name={data.student.name} size="lg" />
            ) : (
              <div className="h-12 w-12 animate-pulse rounded-xl bg-slate-200" />
            )}
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {data?.student.name ?? 'جاري التحميل...'}
              </h2>
              <p className="text-xs text-slate-500">
                سجل الحضور والغياب الشخصي للطالب
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
            title="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {error && (
            <div className="rounded-xl bg-rose-50 p-4 text-center text-sm font-medium text-rose-700">
              {error}
            </div>
          )}

          {loading && !data ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-20 animate-pulse rounded-2xl bg-slate-100"
                  />
                ))}
              </div>
              <div className="h-72 animate-pulse rounded-2xl bg-slate-100" />
            </div>
          ) : (
            data && (
              <div className="space-y-6">
                {/* Stats Cards */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl border border-amber-200/70 bg-amber-50/60 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
                      <Award className="h-4 w-4 text-amber-600" />
                      رصيد الحضور الكلي
                    </div>
                    <p className="mt-1 text-2xl font-bold text-amber-900">
                      {data.student.totalAttendance}
                      <span className="mr-1 text-xs font-normal">يوم</span>
                    </p>
                  </div>

                  <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      حضور سنة {data.year}
                    </div>
                    <p className="mt-1 text-2xl font-bold text-emerald-800">
                      {data.stats.yearPresentCount}
                      <span className="mr-1 text-xs font-normal">يوم</span>
                    </p>
                  </div>

                  <div className="rounded-2xl border border-rose-200/70 bg-rose-50/60 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700">
                      <XCircle className="h-4 w-4 text-rose-600" />
                      غياب سنة {data.year}
                    </div>
                    <p className="mt-1 text-2xl font-bold text-rose-800">
                      {data.stats.yearAbsentCount}
                      <span className="mr-1 text-xs font-normal">يوم</span>
                    </p>
                  </div>

                  <div className="rounded-2xl border border-indigo-200/70 bg-indigo-50/60 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-700">
                      <Percent className="h-4 w-4 text-indigo-600" />
                      نسبة الحضور ({data.year})
                    </div>
                    <p className="mt-1 text-2xl font-bold text-indigo-900">
                      {data.stats.attendanceRate}%
                    </p>
                  </div>
                </div>

                {/* Controls & Legend */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                  <div className="flex items-center gap-1.5 rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-200/70">
                    <button
                      type="button"
                      onClick={() => setViewMode('year')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        viewMode === 'year'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <CalendarRange className="h-3.5 w-3.5" />
                      تقويم سنوي
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('month')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        viewMode === 'month'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <CalendarIcon className="h-3.5 w-3.5" />
                      تفاصيل شهر
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (viewMode === 'month') {
                          if (month === 1) {
                            setSelectedYear(year - 1);
                            setMonth(12);
                          } else {
                            setMonth((m) => m - 1);
                          }
                        } else {
                          setSelectedYear(year - 1);
                        }
                      }}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <span className="min-w-[110px] text-center text-sm font-bold text-slate-800">
                      {viewMode === 'month'
                        ? `${ARABIC_MONTHS[month - 1]} ${year}`
                        : `سنة ${year}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (viewMode === 'month') {
                          if (month === 12) {
                            setSelectedYear(year + 1);
                            setMonth(1);
                          } else {
                            setMonth((m) => m + 1);
                          }
                        } else {
                          setSelectedYear(year + 1);
                        }
                      }}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-emerald-500" />
                      حاضر
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-rose-400" />
                      غائب
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-amber-300" />
                      اليوم (لم يُسجّل)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-3 rounded bg-slate-200" />
                      قادم
                    </span>
                  </div>
                </div>

                {/* Yearly 12-Month Grid */}
                {viewMode === 'year' ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 12 }, (_, idx) => {
                      const mNum = idx + 1;
                      const daysInMonth = getDaysInMonthLocal(year, mNum);
                      const offset = getSaturdayFirstOffset(year, mNum);

                      let mPresent = 0;
                      let mAbsent = 0;
                      for (let d = 1; d <= daysInMonth; d += 1) {
                        const dt = `${year}-${String(mNum).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                        const status = getDayStatus(dt, data.today);
                        if (status === 'present') mPresent += 1;
                        if (status === 'absent') mAbsent += 1;
                      }

                      return (
                        <div
                          key={mNum}
                          className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm"
                        >
                          <div className="mb-2.5 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => {
                                setMonth(mNum);
                                setViewMode('month');
                              }}
                              className="text-sm font-bold text-slate-900 hover:text-indigo-600"
                            >
                              {ARABIC_MONTHS[idx]}
                            </button>
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">
                                {mPresent} ح
                              </span>
                              <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700">
                                {mAbsent} غ
                              </span>
                            </div>
                          </div>

                          <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
                            {ARABIC_WEEKDAYS_SHORT.map((w) => (
                              <div key={w}>{w}</div>
                            ))}
                          </div>

                          <div className="grid grid-cols-7 gap-1">
                            {Array.from({ length: offset }).map((_, i) => (
                              <div key={`o-${i}`} className="h-6" />
                            ))}
                            {Array.from({ length: daysInMonth }, (_, dIdx) => {
                              const dNum = dIdx + 1;
                              const dt = `${year}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
                              const status = getDayStatus(dt, data.today);
                              const cellClass =
                                status === 'present'
                                  ? 'bg-emerald-500 text-white'
                                  : status === 'absent'
                                    ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                    : status === 'today-pending'
                                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                      : 'bg-slate-100 text-slate-400';

                              const statusLabel =
                                status === 'present'
                                  ? 'حاضر'
                                  : status === 'absent'
                                    ? 'غائب'
                                    : status === 'today-pending'
                                      ? 'اليوم - لم يُسجّل بعد'
                                      : 'قادم';

                              return (
                                <div
                                  key={dt}
                                  title={`${dt}: ${statusLabel}`}
                                  className={`flex h-6 items-center justify-center rounded text-[11px] font-bold ${cellClass} ${
                                    dt === data.today
                                      ? 'ring-2 ring-indigo-600 ring-offset-1'
                                      : ''
                                  }`}
                                >
                                  {dNum}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Monthly Detailed View */
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-500">
                      {ARABIC_WEEKDAYS.map((w) => (
                        <div key={w} className="py-1">
                          {w}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-2">
                      {Array.from({
                        length: getSaturdayFirstOffset(year, month),
                      }).map((_, i) => (
                        <div key={`mo-${i}`} className="h-16 sm:h-20" />
                      ))}
                      {Array.from(
                        { length: getDaysInMonthLocal(year, month) },
                        (_, dIdx) => {
                          const dNum = dIdx + 1;
                          const dt = `${year}-${String(month).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
                          const status = getDayStatus(dt, data.today);

                          const cardStyle =
                            status === 'present'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                              : status === 'absent'
                                ? 'border-rose-200 bg-rose-50/80 text-rose-900'
                                : status === 'today-pending'
                                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                                  : 'border-slate-100 bg-slate-50 text-slate-400';

                          const badgeText =
                            status === 'present'
                              ? 'حاضر'
                              : status === 'absent'
                                ? 'غائب'
                                : status === 'today-pending'
                                  ? 'لم يُسجّل'
                                  : 'قادم';

                          return (
                            <div
                              key={dt}
                              className={`flex h-16 flex-col justify-between rounded-xl border p-2 sm:h-20 ${cardStyle} ${
                                dt === data.today
                                  ? 'ring-2 ring-indigo-600/40'
                                  : ''
                              }`}
                            >
                              <span className="text-xs font-bold sm:text-sm">
                                {dNum}
                              </span>
                              <span className="text-[10px] font-bold sm:text-xs">
                                {badgeText}
                              </span>
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

