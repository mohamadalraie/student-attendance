import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Lock,
  Search,
  Unlock,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import {
  DayDetailsResponse,
  MonthCalendarResponse,
  YearCalendarResponse,
} from '../types';
import {
  ARABIC_MONTHS,
  ARABIC_WEEKDAYS,
  ARABIC_WEEKDAYS_SHORT,
  formatArabicDate,
  formatTimeInTimezone,
  getSaturdayFirstOffset,
  matchesArabicQuery,
} from '../utils/arabic';
import { StudentAvatar } from './StudentAvatar';

interface CalendarDashboardViewProps {
  today: string;
  onOpenStudent: (studentId: number) => void;
}

export function CalendarDashboardView({
  today,
  onOpenStudent,
}: CalendarDashboardViewProps) {
  const todayYear = parseInt(today.slice(0, 4), 10);
  const todayMonth = parseInt(today.slice(5, 7), 10);

  const [mode, setMode] = useState<'month' | 'year'>('month');
  const [year, setYear] = useState<number>(todayYear);
  const [month, setMonth] = useState<number>(todayMonth);

  const [monthData, setMonthData] = useState<MonthCalendarResponse | null>(null);
  const [yearData, setYearData] = useState<YearCalendarResponse | null>(null);
  const [loadingGrid, setLoadingGrid] = useState<boolean>(false);

  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [dayDetails, setDayDetails] = useState<DayDetailsResponse | null>(null);
  const [loadingDay, setLoadingDay] = useState<boolean>(false);

  const [dayTab, setDayTab] = useState<'all' | 'present' | 'absent'>('all');
  const [dayQuery, setDayQuery] = useState<string>('');
  const [showYearDayModal, setShowYearDayModal] = useState<boolean>(false);

  const loadMonth = useCallback(async (y: number, m: number) => {
    setLoadingGrid(true);
    try {
      const res = await api.getMonthCalendar(y, m);
      setMonthData(res);
    } finally {
      setLoadingGrid(false);
    }
  }, []);

  const loadYear = useCallback(async (y: number) => {
    setLoadingGrid(true);
    try {
      const res = await api.getYearCalendar(y);
      setYearData(res);
    } finally {
      setLoadingGrid(false);
    }
  }, []);

  const loadDayDetails = useCallback(async (date: string) => {
    setLoadingDay(true);
    try {
      const res = await api.getDayDetails(date);
      setDayDetails(res);
    } finally {
      setLoadingDay(false);
    }
  }, []);

  useEffect(() => {
    if (mode === 'month') {
      loadMonth(year, month);
    } else {
      loadYear(year);
    }
  }, [mode, year, month, loadMonth, loadYear]);

  useEffect(() => {
    if (selectedDate) {
      loadDayDetails(selectedDate);
    }
  }, [selectedDate, loadDayDetails]);

  const handleSelectDay = (date: string, isFuture: boolean) => {
    if (isFuture) return;
    setSelectedDate(date);
    setDayQuery('');
    if (mode === 'year') {
      setShowYearDayModal(true);
    }
  };

  const goPrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setYear(todayYear);
    setMonth(todayMonth);
    setSelectedDate(today);
  };

  const filteredPresent = useMemo(() => {
    if (!dayDetails) return [];
    if (!dayQuery.trim()) return dayDetails.present;
    return dayDetails.present.filter((s) => matchesArabicQuery(s.name, dayQuery));
  }, [dayDetails, dayQuery]);

  const filteredAbsent = useMemo(() => {
    if (!dayDetails) return [];
    if (!dayQuery.trim()) return dayDetails.absent;
    return dayDetails.absent.filter((s) => matchesArabicQuery(s.name, dayQuery));
  }, [dayDetails, dayQuery]);

  const leadingOffset = getSaturdayFirstOffset(year, month);

  const getIntensityClass = (
    presentCount: number,
    totalStudents: number,
    isFuture: boolean,
  ) => {
    if (isFuture) {
      return 'bg-slate-100 text-slate-400 cursor-not-allowed';
    }
    if (totalStudents === 0 || presentCount === 0) {
      return 'bg-rose-50 text-rose-700 border border-rose-200/80 hover:bg-rose-100';
    }
    const ratio = presentCount / totalStudents;
    if (ratio >= 0.85) {
      return 'bg-emerald-600 text-white hover:bg-emerald-700';
    }
    if (ratio >= 0.6) {
      return 'bg-emerald-400 text-emerald-950 hover:bg-emerald-500';
    }
    if (ratio >= 0.3) {
      return 'bg-emerald-200 text-emerald-900 hover:bg-emerald-300';
    }
    return 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200';
  };

  const renderDayDetailsContent = () => {
    if (loadingDay && !dayDetails) {
      return (
        <div className="space-y-3 p-5">
          <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-44 animate-pulse rounded-xl bg-slate-100" />
        </div>
      );
    }

    if (!dayDetails) return null;

    return (
      <div className="flex h-full flex-col">
        <div className="border-b border-slate-100 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {formatArabicDate(dayDetails.date)}
              </h3>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {dayDetails.isEditable ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    <Unlock className="h-3 w-3" />
                    اليوم (قابل للتعديل من تبويب حضور اليوم)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    <Lock className="h-3 w-3" />
                    سجل مغلق (للقراءة فقط)
                  </span>
                )}
              </div>
            </div>
            {mode === 'year' && showYearDayModal && (
              <button
                type="button"
                onClick={() => setShowYearDayModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 px-3 py-2.5">
              <p className="text-xs font-medium text-emerald-700">الحاضرون</p>
              <p className="mt-0.5 text-xl font-bold text-emerald-800">
                {dayDetails.presentCount}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200/70 bg-rose-50/70 px-3 py-2.5">
              <p className="text-xs font-medium text-rose-700">لم يحضروا</p>
              <p className="mt-0.5 text-xl font-bold text-rose-800">
                {dayDetails.absentCount}
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `الكل (${dayDetails.totalStudents})`],
                ['present', `الحاضرون (${dayDetails.presentCount})`],
                ['absent', `لم يحضروا (${dayDetails.absentCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDayTab(key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  dayTab === key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative mt-3">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={dayQuery}
              onChange={(e) => setDayQuery(e.target.value)}
              placeholder="ابحث داخل سجل هذا اليوم..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-9 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
            />
            {dayQuery && (
              <button
                type="button"
                onClick={() => setDayQuery('')}
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="max-h-[480px] flex-1 space-y-4 overflow-y-auto p-4">
          {(dayTab === 'all' || dayTab === 'present') && (
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <UserCheck className="h-4 w-4" />
                الطلاب الحاضرون ({filteredPresent.length})
              </h4>
              {filteredPresent.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
                  لا يوجد طلاب حاضرون في هذا اليوم
                </p>
              ) : (
                <div className="space-y-1.5">
                  {filteredPresent.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onOpenStudent(s.id)}
                      className="flex w-full items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50/40 px-3 py-2 text-right transition hover:border-emerald-300 hover:bg-emerald-50"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <StudentAvatar
                          name={s.name}
                          size="sm"
                          tone="present"
                        />
                        <span className="truncate text-xs font-semibold text-slate-800">
                          {s.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] font-medium text-emerald-700">
                        {formatTimeInTimezone(s.markedAt, dayDetails.timezone)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {(dayTab === 'all' || dayTab === 'absent') && (
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-700">
                <UserX className="h-4 w-4" />
                الطلاب الغائبون ({filteredAbsent.length})
              </h4>
              {filteredAbsent.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
                  لا يوجد غياب في هذا اليوم
                </p>
              ) : (
                <div className="space-y-1.5">
                  {filteredAbsent.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onOpenStudent(s.id)}
                      className="flex w-full items-center justify-between rounded-xl border border-rose-100 bg-rose-50/40 px-3 py-2 text-right transition hover:border-rose-300 hover:bg-rose-50"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <StudentAvatar
                          name={s.name}
                          size="sm"
                          tone="absent"
                        />
                        <span className="truncate text-xs font-semibold text-slate-800">
                          {s.name}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-500">
                        رصيد: {s.totalAttendance}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('month')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              mode === 'month'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarIcon className="h-4 w-4" />
            التقويم الشهري
          </button>
          <button
            type="button"
            onClick={() => setMode('year')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              mode === 'year'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarRange className="h-4 w-4" />
            التقويم السنوي
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={
              mode === 'month' ? goPrevMonth : () => setYear((y) => y - 1)
            }
            className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            title={mode === 'month' ? 'الشهر السابق' : 'السنة السابقة'}
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <div className="min-w-[140px] text-center text-sm font-bold text-slate-900">
            {mode === 'month'
              ? `${ARABIC_MONTHS[month - 1]} ${year}`
              : `السنة الدراسية ${year}`}
          </div>

          <button
            type="button"
            onClick={
              mode === 'month' ? goNextMonth : () => setYear((y) => y + 1)
            }
            className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            title={mode === 'month' ? 'الشهر التالي' : 'السنة التالية'}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={goToday}
            className="mr-1 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
          >
            اليوم
          </button>
        </div>
      </div>

      {/* Monthly Calendar + Side Day Panel */}
      {mode === 'month' && (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 xl:col-span-8">
            <div className="mb-3 grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-500">
              {ARABIC_WEEKDAYS.map((dayName) => (
                <div key={dayName} className="py-1.5">
                  {dayName}
                </div>
              ))}
            </div>

            {loadingGrid && !monthData ? (
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: 35 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-24 animate-pulse rounded-xl bg-slate-100"
                  />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
                {Array.from({ length: leadingOffset }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-20 sm:h-24" />
                ))}

                {monthData?.days.map((day) => {
                  const isSelected = day.date === selectedDate;
                  const pct =
                    monthData.totalStudents > 0
                      ? Math.round(
                          (day.presentCount / monthData.totalStudents) * 100,
                        )
                      : 0;

                  return (
                    <button
                      key={day.date}
                      type="button"
                      disabled={day.isFuture}
                      onClick={() => handleSelectDay(day.date, day.isFuture)}
                      className={`group relative flex h-20 flex-col justify-between rounded-xl border p-2 text-right transition sm:h-24 sm:p-2.5 ${
                        day.isFuture
                          ? 'cursor-not-allowed border-slate-100 bg-slate-50/60 text-slate-400'
                          : isSelected
                            ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/20'
                            : day.isToday
                              ? 'border-indigo-300 bg-indigo-50/20 hover:border-indigo-400'
                              : 'border-slate-200/80 bg-white hover:border-indigo-300 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span
                          className={`text-xs font-bold sm:text-sm ${
                            day.isToday
                              ? 'flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white'
                              : ''
                          }`}
                        >
                          {day.dayOfMonth}
                        </span>
                        {day.isToday && (
                          <span className="hidden rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 sm:inline">
                            اليوم
                          </span>
                        )}
                      </div>

                      {!day.isFuture ? (
                        <div className="w-full space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span
                              className={
                                day.presentCount > 0
                                  ? 'text-emerald-700'
                                  : 'text-rose-600'
                              }
                            >
                              {day.presentCount} حاضر
                            </span>
                            <span className="hidden text-[10px] font-normal text-slate-400 sm:inline">
                              {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${
                                day.presentCount > 0
                                  ? 'bg-emerald-500'
                                  : 'bg-rose-300'
                              }`}
                              style={{
                                width: `${day.presentCount > 0 ? Math.max(pct, 8) : 100}%`,
                              }}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400">قادم</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <aside className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-4">
            {renderDayDetailsContent()}
          </aside>
        </div>
      )}

      {/* Yearly Calendar (12 months heatmap) */}
      {mode === 'year' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-sm">
            <span>
              اضغط على أي يوم في التقويم السنوي لعرض أسماء الطلاب الحاضرين
              والغائبين في ذلك اليوم.
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-rose-100 ring-1 ring-rose-300" />
                0 حضور
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-emerald-200" />
                حضور قليل
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-emerald-600" />
                حضور مرتفع
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-slate-100" />
                أيام قادمة
              </span>
            </div>
          </div>

          {loadingGrid && !yearData ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <div
                  key={i}
                  className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {yearData?.months.map((m) => {
                const offset = getSaturdayFirstOffset(yearData.year, m.month);
                return (
                  <div
                    key={m.month}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setMonth(m.month);
                          setMode('month');
                        }}
                        className="text-sm font-bold text-slate-900 transition hover:text-indigo-600"
                      >
                        {ARABIC_MONTHS[m.month - 1]}
                      </button>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {m.totalMarks} تسجيل
                      </span>
                    </div>

                    <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
                      {ARABIC_WEEKDAYS_SHORT.map((d) => (
                        <div key={d}>{d}</div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {Array.from({ length: offset }).map((_, idx) => (
                        <div key={`e-${idx}`} className="h-7" />
                      ))}
                      {m.days.map((day) => (
                        <button
                          key={day.date}
                          type="button"
                          disabled={day.isFuture}
                          onClick={() => handleSelectDay(day.date, day.isFuture)}
                          title={
                            day.isFuture
                              ? `${day.date} (قادم)`
                              : `${day.date}: ${day.presentCount} حاضر، ${day.absentCount} غائب`
                          }
                          className={`flex h-7 items-center justify-center rounded-md text-[11px] font-bold transition ${getIntensityClass(
                            day.presentCount,
                            yearData.totalStudents,
                            day.isFuture,
                          )} ${
                            day.isToday
                              ? 'ring-2 ring-indigo-600 ring-offset-1'
                              : ''
                          }`}
                        >
                          {day.dayOfMonth}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Modal for Day Details clicked inside Yearly Calendar */}
          {showYearDayModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
              <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
                {renderDayDetailsContent()}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

