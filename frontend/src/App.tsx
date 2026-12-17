import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Monitor,
  Users,
} from 'lucide-react';
import {
  ApiError,
  api,
  getAuthToken,
  onUnauthorized,
  setAuthToken,
} from './api/client';
import almanshiahLogo from './assets/almanshiah-logo.png';
import { DisplayScreen } from './components/DisplayScreen';
import { PinLockScreen } from './components/PinLockScreen';
import { StudentCalendarModal } from './components/StudentCalendarModal';
import { StudentsManagerView } from './components/StudentsManagerView';
import { TodayAttendanceView } from './components/TodayAttendanceView';
import { TodayAttendanceResponse } from './types';
import { formatArabicDate } from './utils/arabic';

type MainTab = 'today' | 'display' | 'students';
type AuthState = 'checking' | 'locked' | 'unlocked';

interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export function App() {
  const [authState, setAuthState] = useState<AuthState>(() =>
    getAuthToken() ? 'checking' : 'locked',
  );
  const [activeTab, setActiveTab] = useState<MainTab>('today');
  const [todayData, setTodayData] = useState<TodayAttendanceResponse | null>(
    null,
  );
  const [loadingToday, setLoadingToday] = useState(true);
  const [busyIds, setBusyIds] = useState<Set<number>>(new Set());
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(
    null,
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const fetchToday = useCallback(async (silent = false) => {
    if (!silent) setLoadingToday(true);
    try {
      const res = await api.getTodayAttendance();
      setTodayData((prev) => {
        if (prev && prev.date !== res.date) {
          notify('success', `بدأ يوم جديد (${formatArabicDate(res.date)})`);
        }
        return res;
      });
    } catch (err) {
      if (!silent) {
        notify(
          'error',
          err instanceof Error ? err.message : 'تعذر تحميل بيانات اليوم',
        );
      }
    } finally {
      if (!silent) setLoadingToday(false);
    }
  }, [notify]);

  useEffect(() => {
    const unsubscribe = onUnauthorized(() => {
      setAuthState('locked');
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (authState !== 'checking') return;
    let alive = true;
    api
      .checkAuthStatus()
      .then((res) => {
        if (!alive) return;
        if (res.authenticated) {
          setAuthState('unlocked');
        } else {
          setAuthToken(null);
          setAuthState('locked');
        }
      })
      .catch(() => {
        if (alive) {
          setAuthToken(null);
          setAuthState('locked');
        }
      });
    return () => {
      alive = false;
    };
  }, [authState]);

  useEffect(() => {
    if (authState !== 'unlocked') return;
    fetchToday();
  }, [authState, fetchToday]);

  // Automatic day rollover polling every 30s + on window focus
  useEffect(() => {
    if (authState !== 'unlocked') return;
    const onFocus = () => fetchToday(true);
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(() => fetchToday(true), 30_000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [authState, fetchToday]);

  const handleLock = () => {
    setAuthToken(null);
    setAuthState('locked');
  };

  const handleMarkPresent = async (studentId: number) => {
    setBusyIds((prev) => new Set(prev).add(studentId));
    try {
      const res = await api.markPresentToday(studentId, todayData?.date);
      setTodayData((prev) => {
        if (!prev) return prev;
        const target = prev.pending.find((s) => s.id === studentId);
        if (!target) return prev;
        const nextPending = prev.pending.filter((s) => s.id !== studentId);
        const moved = {
          id: target.id,
          name: target.name,
          totalAttendance: res.student.totalAttendance,
          streak: target.streak,
          markedAt: res.student.markedAt,
        };
        return {
          ...prev,
          pendingCount: nextPending.length,
          presentCount: prev.present.length + 1,
          pending: nextPending,
          present: [moved, ...prev.present],
        };
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DAY_CHANGED') {
        notify('error', err.message);
        await fetchToday();
      } else {
        notify(
          'error',
          err instanceof Error ? err.message : 'تعذر تسجيل الحضور',
        );
      }
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(studentId);
        return next;
      });
    }
  };

  const handleUnmarkPresent = async (studentId: number) => {
    setBusyIds((prev) => new Set(prev).add(studentId));
    try {
      const res = await api.unmarkPresentToday(studentId, todayData?.date);
      setTodayData((prev) => {
        if (!prev) return prev;
        const target = prev.present.find((s) => s.id === studentId);
        if (!target) return prev;
        const nextPresent = prev.present.filter((s) => s.id !== studentId);
        const moved = {
          id: target.id,
          name: target.name,
          totalAttendance: res.student.totalAttendance,
          streak: target.streak,
          markedAt: null,
        };
        const nextPending = [...prev.pending, moved].sort((a, b) =>
          a.name.localeCompare(b.name, 'ar'),
        );
        return {
          ...prev,
          pendingCount: nextPending.length,
          presentCount: nextPresent.length,
          pending: nextPending,
          present: nextPresent,
        };
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DAY_CHANGED') {
        notify('error', err.message);
        await fetchToday();
      } else {
        notify(
          'error',
          err instanceof Error ? err.message : 'تعذر التراجع عن الحضور',
        );
      }
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(studentId);
        return next;
      });
    }
  };

  const currentTodayString =
    todayData?.date ?? new Date().toISOString().slice(0, 10);

  if (authState === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sky-200">
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-sky-400/20 border-t-sky-400" />
          <p className="text-xs font-medium">جاري التحقق من الجلسة...</p>
        </div>
      </div>
    );
  }

  if (authState === 'locked') {
    return <PinLockScreen onUnlocked={() => setAuthState('unlocked')} />;
  }

  return (
    <div
      className={
        activeTab === 'display'
          ? 'flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-900'
          : 'min-h-screen bg-slate-50 text-slate-900'
      }
    >
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900 sm:text-base">
                سجل الحضور الذكي
              </h1>
              {activeTab !== 'display' && (
                <div className="hidden items-center gap-1.5 text-xs text-slate-500 sm:flex">
                  <span>• {formatArabicDate(currentTodayString)}</span>
                  {todayData && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {todayData.timezone}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab('today');
                fetchToday(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition sm:text-sm ${activeTab === 'today'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <ClipboardCheck className="h-4 w-4" />
              حضور اليوم
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('display')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition sm:text-sm ${activeTab === 'display'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <Monitor className="h-4 w-4" />
              شاشة العرض
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition sm:text-sm ${activeTab === 'students'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <Users className="h-4 w-4" />
              الطلاب والإعدادات
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2 sm:flex">
              <img
                src={almanshiahLogo}
                alt="شعار مسجد المنشية"
                className="h-7 w-auto object-contain"
              />
              <span className="text-xs font-bold text-slate-700">
                مسجد المنشية
              </span>
            </div>
            <button
              type="button"
              onClick={handleLock}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              title="قفل النظام برمز الدخول"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden md:inline">قفل</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={
          activeTab === 'display'
            ? 'flex-1 min-h-0 overflow-hidden'
            : 'mx-auto max-w-7xl px-4 py-6 sm:px-6'
        }
      >
        {activeTab === 'today' && (
          <TodayAttendanceView
            data={todayData}
            loading={loadingToday}
            busyIds={busyIds}
            onMarkPresent={handleMarkPresent}
            onUnmarkPresent={handleUnmarkPresent}
            onOpenStudent={(id) => setSelectedStudentId(id)}
            onGoToImport={() => setActiveTab('students')}
          />
        )}

        {activeTab === 'display' && <DisplayScreen />}

        {activeTab === 'students' && (
          <StudentsManagerView
            onStudentsChanged={() => fetchToday(true)}
            onOpenStudent={(id) => setSelectedStudentId(id)}
            onNotify={notify}
          />
        )}
      </main>

      {/* Student Personal Calendar Modal */}
      <StudentCalendarModal
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
      />

      {/* Toast Notifications */}
      <div className="pointer-events-none fixed bottom-4 left-4 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-bold shadow-lg ring-1 ${toast.type === 'success'
              ? 'bg-emerald-900 text-white ring-emerald-700'
              : 'bg-rose-900 text-white ring-rose-700'
              }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-300" />
            )}
            <span>{toast.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;

