import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  CalendarDays,
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Pencil,
  Plus,
  Save,
  Search,
  Settings2,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { ImportPreviewResponse, SettingsResponse, StudentListItem } from '../types';
import { matchesArabicQuery } from '../utils/arabic';
import { BulkAttendanceSection } from './BulkAttendanceSection';
import { StreakFlameBadge } from './StreakFlameBadge';
import { StudentAvatar } from './StudentAvatar';

interface StudentsManagerViewProps {
  onStudentsChanged: () => void;
  onOpenStudent: (studentId: number) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function StudentsManagerView({
  onStudentsChanged,
  onOpenStudent,
  onNotify,
}: StudentsManagerViewProps) {
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [serverToday, setServerToday] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Settings state
  const [settings, setSettings] = useState<SettingsResponse | null>(null);
  const [settingsEditing, setSettingsEditing] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({ periodStartDate: '', periodDays: 40 });
  const [settingsBusy, setSettingsBusy] = useState(false);

  // PIN change state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  // Import/Add modes
  const [inputMode, setInputMode] = useState<'file' | 'paste' | 'single'>(
    'file',
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [singleName, setSingleName] = useState('');
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [skipHeader, setSkipHeader] = useState<boolean | undefined>(undefined);
  const [busyImport, setBusyImport] = useState(false);

  // Edit / Delete inline states
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getStudents();
      setStudents(res.students);
      if (res.today) setServerToday(res.today);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر تحميل قائمة الطلاب',
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // Load settings
  useEffect(() => {
    api.getSettings().then((s) => {
      setSettings(s);
      setSettingsDraft({ periodStartDate: s.periodStartDate, periodDays: s.periodDays });
    }).catch(() => {/* ignore */});
  }, []);

  const handleSaveSettings = async () => {
    if (!settingsDraft.periodStartDate || settingsDraft.periodDays < 1) {
      onNotify('error', 'يرجى إدخال تاريخ بداية الفترة وعدد أيام صحيح');
      return;
    }
    setSettingsBusy(true);
    try {
      const res = await api.updateSettings(settingsDraft);
      setSettings(res);
      setSettingsEditing(false);
      onNotify('success', 'تم حفظ إعدادات الفترة بنجاح');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'تعذر حفظ الإعدادات');
    } finally {
      setSettingsBusy(false);
    }
  };

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      onNotify('error', 'يجب أن يتكون رمز الدخول من 4 أرقام');
      return;
    }
    if (newPin !== confirmPin) {
      onNotify('error', 'الرمز وتأكيد الرمز غير متطابقين');
      return;
    }
    setPinBusy(true);
    try {
      const res = await api.updatePin(newPin);
      setNewPin('');
      setConfirmPin('');
      onNotify('success', res.message || 'تم تغيير رمز الدخول بنجاح');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'تعذر تغيير رمز الدخول');
    } finally {
      setPinBusy(false);
    }
  };

  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return students;
    return students.filter((s) => matchesArabicQuery(s.name, searchQuery));
  }, [students, searchQuery]);

  const runPreview = async (
    fileArg?: File | null,
    textArg?: string,
    skipHeaderOverride?: boolean,
  ) => {
    const fileToUse = fileArg !== undefined ? fileArg : selectedFile;
    const textToUse = textArg !== undefined ? textArg : pasteText;

    if (!fileToUse && !textToUse.trim()) {
      onNotify('error', 'يرجى اختيار ملف أو كتابة أسماء الطلاب أولاً');
      return;
    }

    setBusyImport(true);
    try {
      const res = await api.previewImport({
        file: inputMode === 'file' && fileToUse ? fileToUse : undefined,
        text: inputMode === 'paste' ? textToUse : undefined,
        skipHeader: skipHeaderOverride,
      });
      setPreview(res);
      setSkipHeader(res.skipHeaderApplied);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'فشلت قراءة الملف أو الأسماء',
      );
    } finally {
      setBusyImport(false);
    }
  };

  const handleFileChange = (file: File | null) => {
    setSelectedFile(file);
    setPreview(null);
    setSkipHeader(undefined);
    if (file) {
      runPreview(file, undefined, undefined);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || preview.newNames.length === 0) return;
    setBusyImport(true);
    try {
      const res = await api.confirmImport(preview.newNames);
      onNotify(
        'success',
        `تمت إضافة ${res.addedCount} طالب بنجاح${
          res.skippedCount > 0 ? ` (تم تخطي ${res.skippedCount} مكرر)` : ''
        }`,
      );
      setPreview(null);
      setSelectedFile(null);
      setPasteText('');
      setSkipHeader(undefined);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadStudents();
      onStudentsChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر استيراد الطلاب',
      );
    } finally {
      setBusyImport(false);
    }
  };

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleName.trim()) return;
    setBusyImport(true);
    try {
      await api.createStudent(singleName.trim());
      setSingleName('');
      onNotify('success', 'تمت إضافة الطالب بنجاح');
      await loadStudents();
      onStudentsChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر إضافة الطالب',
      );
    } finally {
      setBusyImport(false);
    }
  };

  const handleSaveEdit = async (id: number) => {
    if (!editingName.trim()) return;
    try {
      await api.updateStudent(id, editingName.trim());
      setEditingId(null);
      onNotify('success', 'تم تحديث اسم الطالب');
      await loadStudents();
      onStudentsChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر تحديث اسم الطالب',
      );
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteStudent(id);
      setConfirmDeleteId(null);
      onNotify('success', 'تم حذف الطالب وسجله');
      await loadStudents();
      onStudentsChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'تعذر حذف الطالب');
    }
  };

  const handleExportCsv = () => {
    const header = 'الرقم,اسم الطالب,رصيد الحضور,حالة اليوم\n';
    const rows = students
      .map(
        (s, idx) =>
          `${idx + 1},"${s.name.replace(/"/g, '""')}",${s.totalAttendance},${
            s.presentToday ? 'حاضر' : 'لم يُسجّل'
          }`,
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-summary-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* ─── Period Settings Card ─── */}
      <section className="rounded-2xl border border-indigo-200/70 bg-gradient-to-l from-indigo-50/60 to-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <Settings2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">إعدادات الفترة الدراسية</h2>
              <p className="text-xs text-slate-500">
                تحديد مدة الفترة الدراسية لحساب الإحصائيات وشاشة العرض
              </p>
            </div>
          </div>
          {!settingsEditing && (
            <button
              type="button"
              onClick={() => {
                setSettingsDraft({
                  periodStartDate: settings?.periodStartDate ?? '',
                  periodDays: settings?.periodDays ?? 40,
                });
                setSettingsEditing(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              تعديل
            </button>
          )}
        </div>

        {settingsEditing ? (
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-[180px]">
              <label className="block text-xs font-medium text-slate-700 mb-1">تاريخ بداية الفترة</label>
              <input
                type="date"
                value={settingsDraft.periodStartDate}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, periodStartDate: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>
            <div className="w-40">
              <label className="block text-xs font-medium text-slate-700 mb-1">عدد أيام الفترة</label>
              <input
                type="number"
                min={1}
                max={365}
                value={settingsDraft.periodDays}
                onChange={(e) =>
                  setSettingsDraft((p) => ({ ...p, periodDays: parseInt(e.target.value, 10) || 1 }))
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={settingsBusy}
                onClick={handleSaveSettings}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                حفظ
              </button>
              <button
                type="button"
                onClick={() => setSettingsEditing(false)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                إلغاء
              </button>
            </div>
          </div>
        ) : settings ? (
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-700">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 font-medium text-indigo-800">
              📅 بداية الفترة: <strong>{settings.periodStartDate}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 font-medium text-indigo-800">
              🏁 نهاية الفترة: <strong>{settings.periodEndDate}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 font-medium text-indigo-800">
              📆 مدة الفترة: <strong>{settings.periodDays} يوم</strong>
            </span>
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-400">جاري تحميل الإعدادات...</p>
        )}
      </section>

      {/* ─── Security PIN Settings Card ─── */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              أمان النظام (رمز الدخول PIN)
            </h2>
            <p className="text-xs text-slate-500">
              تغيير كلمة مرور الدخول المكوّنة من 4 أرقام (الرمز الافتراضي عند التشغيل الأول: 0000)
            </p>
          </div>
        </div>

        <form
          onSubmit={handleUpdatePin}
          className="mt-4 flex flex-wrap items-end gap-4"
        >
          <div className="w-48">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              الرمز الجديد (4 أرقام)
            </label>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              dir="ltr"
              className="pin-masked w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-base font-bold tracking-[0.5em] text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
            />
          </div>
          <div className="w-48">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              تأكيد الرمز الجديد
            </label>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={4}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              dir="ltr"
              className="pin-masked w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center text-base font-bold tracking-[0.5em] text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
            />
          </div>
          <button
            type="submit"
            disabled={pinBusy || newPin.length !== 4 || confirmPin.length !== 4}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            تحديث رمز الدخول
          </button>
        </form>
      </section>

      {/* Bulk Attendance By Date */}
      <BulkAttendanceSection
        key={serverToday}
        defaultDate={serverToday}
        onAttendanceImported={() => {
          loadStudents();
          onStudentsChanged();
        }}
        onNotify={onNotify}
      />

      {/* Import & Add Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              إضافة واستيراد الطلاب
            </h2>
            <p className="text-xs text-slate-500">
              ارفع ملف الجدول (.xlsx أو .csv أو .txt) بحيث يحتوي كل سطر على اسم
              طالب، أو أضفهم يدوياً
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setInputMode('file');
                setPreview(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                inputMode === 'file'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              رفع ملف جدول
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('paste');
                setPreview(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                inputMode === 'paste'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="h-4 w-4" />
              لصق أسماء
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('single');
                setPreview(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                inputMode === 'single'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              إضافة طالب واحد
            </button>
          </div>
        </div>

        <div className="mt-5">
          {inputMode === 'file' && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileChange(file);
              }}
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/20"
            >
              <Upload className="mb-2 h-8 w-8 text-indigo-500" />
              <p className="text-sm font-semibold text-slate-800">
                اسحب ملف الطلاب وأفلته هنا، أو اختر ملفاً من جهازك
              </p>
              <p className="mt-1 text-xs text-slate-500">
                الصيغ المدعومة: Excel (.xlsx) • CSV (.csv) • نصي (.txt)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,.txt,.tsv"
                onChange={(e) =>
                  handleFileChange(e.target.files?.[0] ?? null)
                }
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
              >
                اختيار ملف من الجهاز
              </button>
              {selectedFile && (
                <p className="mt-2 text-xs font-medium text-indigo-700">
                  الملف المختار: {selectedFile.name}
                </p>
              )}
            </div>
          )}

          {inputMode === 'paste' && (
            <div className="space-y-3">
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  setPreview(null);
                }}
                placeholder={`اكتب أو الصق أسماء الطلاب (اسم واحد في كل سطر):\nأحمد محمد العلي\nسارة خالد الأحمد\nعمر يوسف الحسن`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
              />
              <button
                type="button"
                disabled={busyImport || !pasteText.trim()}
                onClick={() => runPreview(null, pasteText, undefined)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                معاينة الأسماء قبل الاستيراد
              </button>
            </div>
          )}

          {inputMode === 'single' && (
            <form
              onSubmit={handleAddSingle}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={singleName}
                onChange={(e) => setSingleName(e.target.value)}
                placeholder="أدخل اسم الطالب الكامل..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
              />
              <button
                type="submit"
                disabled={busyImport || !singleName.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                إضافة الطالب
              </button>
            </form>
          )}

          {/* Import Preview Panel */}
          {preview && (
            <div className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-emerald-800">
                    أسماء جديدة للإضافة: {preview.newCount}
                  </span>
                  {preview.alreadyExistsCount > 0 && (
                    <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-800">
                      موجودة مسبقاً (تُتخطى): {preview.alreadyExistsCount}
                    </span>
                  )}
                  {preview.duplicateInFileCount > 0 && (
                    <span className="rounded-lg bg-slate-200 px-2.5 py-1 text-slate-700">
                      مكررة داخل الملف: {preview.duplicateInFileCount}
                    </span>
                  )}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={skipHeader ?? preview.skipHeaderApplied}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setSkipHeader(next);
                      runPreview(undefined, undefined, next);
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  تجاهل الصف الأول كعنوان («{preview.firstRow}»)
                </label>
              </div>

              {preview.newNames.length > 0 ? (
                <>
                  <div className="mt-3 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                    {preview.newNames.map((n) => (
                      <span
                        key={n}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800"
                      >
                        {n}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyImport}
                      onClick={handleConfirmImport}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      تأكيد واستيراد {preview.newCount} طالب
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreview(null)}
                      className="rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                    >
                      إلغاء
                    </button>
                  </div>
                </>
              ) : (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  جميع الأسماء المستخرجة موجودة بالفعل في قاعدة البيانات.
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Students Directory */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                دليل الطلاب ({students.length})
              </h3>
              <p className="text-xs text-slate-500">
                اضغط على اسم أي طالب لعرض تقويم حضوره وغيابه الكامل
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في الطلاب..."
                className="w-56 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-9 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {students.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                تصدير CSV
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="space-y-2 p-5">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-12 animate-pulse rounded-xl bg-slate-100"
                />
              ))}
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {students.length === 0
                ? 'لا يوجد طلاب مسجلون بعد.'
                : 'لا توجد نتائج مطابقة للبحث.'}
            </div>
          ) : (
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">اسم الطالب</th>
                  <th className="px-4 py-3">رصيد الحضور</th>
                  <th className="px-4 py-3">حالة اليوم</th>
                  <th className="px-4 py-3 text-left">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((student, idx) => (
                  <tr key={student.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      {editingId === student.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit(student.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="rounded-lg border border-indigo-400 px-2.5 py-1 text-xs font-medium outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(student.id)}
                            className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg bg-slate-200 p-1.5 text-slate-600 hover:bg-slate-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenStudent(student.id)}
                          className="flex items-center gap-2.5 font-semibold text-slate-900 transition hover:text-indigo-600"
                        >
                          <StudentAvatar
                            name={student.name}
                            size="sm"
                            tone={student.presentToday ? 'present' : 'default'}
                          />
                          <span>{student.name}</span>
                          <StreakFlameBadge streak={student.streak} compact />
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                        <Award className="h-3.5 w-3.5 text-amber-500" />
                        {student.totalAttendance} يوم
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {student.presentToday ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          حاضر اليوم
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          لم يُسجّل
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenStudent(student.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                          title="عرض تقويم الطالب"
                        >
                          <CalendarDays className="h-3.5 w-3.5" />
                          التقويم
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(student.id);
                            setEditingName(student.name);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="تعديل الاسم"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {confirmDeleteId === student.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(student.id)}
                              className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] text-slate-600"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(student.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="حذف الطالب"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

