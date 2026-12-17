import { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, RotateCcw } from 'lucide-react';
import { api } from '../api/client';
import almanshiahLogo from '../assets/almanshiah-logo.png';

interface PinLockScreenProps {
  onUnlocked: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function PinLockScreen({ onUnlocked }: PinLockScreenProps) {
  const [digits, setDigits] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const submitPin = useCallback(
    async (pinString: string) => {
      setBusy(true);
      setError('');
      try {
        await api.verifyPin(pinString);
        onUnlocked();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'رمز الدخول غير صحيح',
        );
        setShakeKey((k) => k + 1);
        setDigits([]);
      } finally {
        setBusy(false);
      }
    },
    [onUnlocked],
  );

  const appendDigit = useCallback(
    (d: string) => {
      if (busy) return;
      setError('');
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = [...prev, d];
        if (next.length === 4) {
          void submitPin(next.join(''));
        }
        return next;
      });
    },
    [busy, submitPin],
  );

  const removeLastDigit = useCallback(() => {
    if (busy) return;
    setError('');
    setDigits((prev) => prev.slice(0, -1));
  }, [busy]);

  const clearDigits = useCallback(() => {
    if (busy) return;
    setError('');
    setDigits([]);
  }, [busy]);

  // Support physical keyboard digits (0-9), Backspace, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        removeLastDigit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        clearDigits();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, removeLastDigit, clearDigits]);

  const dotsContainerClass =
    'mt-6 flex items-center justify-center gap-4 ' +
    (shakeKey > 0 ? 'animate-pin-shake' : '');

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-[#061529] p-4 text-white"
      style={{ direction: 'rtl' }}
    >
      {/* Subtle decorative glow blobs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-sky-500/15 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-sm rounded-3xl border border-sky-300/20 bg-slate-900/80 p-7 shadow-2xl backdrop-blur-md">
        {/* Branding */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 rounded-2xl bg-white/95 px-4 py-2.5 shadow-md">
            <img
              src={almanshiahLogo}
              alt="شعار مسجد المنشية"
              className="h-9 w-auto object-contain"
            />
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-200 ring-1 ring-sky-400/25">
            <Lock className="h-3.5 w-3.5 text-sky-300" />
            <span>مسجد المنشية • سجل الحضور الذكي</span>
          </div>
          <h1 className="mt-3 text-lg font-bold text-white">
            أدخل رمز الدخول
          </h1>
          <p className="mt-1 text-xs text-sky-200/65">
            أدخل رمز الـ PIN المكوّن من 4 أرقام للمتابعة
          </p>
        </div>

        {/* 4 Masked Dot Slots (digits are NEVER rendered in DOM) */}
        <div key={shakeKey} className={dotsContainerClass} dir="ltr">
          {[0, 1, 2, 3].map((slot) => {
            const filled = slot < digits.length;
            const slotClass =
              'flex h-12 w-12 items-center justify-center rounded-2xl border-2 transition-all duration-150 ' +
              (filled
                ? 'border-cyan-400 bg-cyan-400/15 shadow-[0_0_16px_rgba(34,211,238,0.3)]'
                : 'border-sky-300/25 bg-slate-950/50');
            return (
              <div key={slot} className={slotClass} aria-hidden="true">
                {filled ? (
                  <span className="h-3.5 w-3.5 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,0.9)]" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-sky-200/20" />
                )}
              </div>
            );
          })}
        </div>

        {/* Status / Error Message */}
        <div className="mt-3 flex h-6 items-center justify-center text-center">
          {busy ? (
            <span className="text-xs font-semibold text-cyan-300">
              جاري التحقق...
            </span>
          ) : error ? (
            <span className="text-xs font-bold text-rose-400">{error}</span>
          ) : null}
        </div>

        {/* Numeric Keypad (1-9, clear, 0, backspace) */}
        <div className="mt-3 grid grid-cols-3 gap-2.5" dir="ltr">
          {KEYPAD_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              disabled={busy}
              onClick={() => appendDigit(key)}
              className="flex h-13 items-center justify-center rounded-2xl border border-sky-300/15 bg-blue-950/60 py-3 text-xl font-bold text-white transition hover:border-sky-400/40 hover:bg-blue-900/70 active:scale-95 disabled:opacity-50"
            >
              {key}
            </button>
          ))}

          <button
            type="button"
            disabled={busy || digits.length === 0}
            onClick={clearDigits}
            className="flex items-center justify-center rounded-2xl border border-sky-300/10 bg-slate-950/50 py-3 text-xs font-bold text-sky-200/70 transition hover:bg-slate-800/70 hover:text-white active:scale-95 disabled:opacity-40"
            title="مسح"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => appendDigit('0')}
            className="flex items-center justify-center rounded-2xl border border-sky-300/15 bg-blue-950/60 py-3 text-xl font-bold text-white transition hover:border-sky-400/40 hover:bg-blue-900/70 active:scale-95 disabled:opacity-50"
          >
            0
          </button>

          <button
            type="button"
            disabled={busy || digits.length === 0}
            onClick={removeLastDigit}
            className="flex items-center justify-center rounded-2xl border border-sky-300/10 bg-slate-950/50 py-3 text-sky-200/70 transition hover:bg-slate-800/70 hover:text-white active:scale-95 disabled:opacity-40"
            title="حذف آخر رقم"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

