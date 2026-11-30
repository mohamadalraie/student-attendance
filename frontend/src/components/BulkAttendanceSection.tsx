import { useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Upload,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { api } from '../api/client';
import { BulkAttendancePreviewResponse } from '../types';

interface BulkAttendanceSectionProps {
  defaultDate: string;
  onAttendanceImported: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function BulkAttendanceSection({
  defaultDate,
  onAttendanceImported,
  onNotify,
}: BulkAttendanceSectionProps) {
  const [date, setDate] = useState(defaultDate);
  const [mode, setMode] = useState<'paste' | 'file'>('paste');
  const [pasteText, setPasteText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [skipHeader, setSkipHeader] = useState<boolean | undefined>(undefined);
  const [preview, setPreview] = useState<BulkAttendancePreviewResponse | null>(
    null,
  );
  const [createMissing, setCreateMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const runPreview = async (
    fileArg?: File | null,
    textArg?: string,
    skipHeaderOverride?: boolean,
  ) => {
    const fileToUse = fileArg !== undefined ? fileArg : selectedFile;
    const textToUse = textArg !== undefined ? textArg : pasteText;

    if (!date) {
      onNotify('error', 'يرجى تحديد التاريخ أولاً');
      return;
    }
    if (mode === 'file' && !fileToUse) {
      onNotify('error', 'يرجى اختيار ملف الأسماء أولاً');
      return;
    }
    if (mode === 'paste' && !textToUse.trim()) {
      onNotify('error', 'يرجى كتابة أو لصق أسماء الطلاب الحاضرين');
      return;
    }

    setBusy(true);
    try {
      const res = await api.previewBulkAttendance({
        date,
        file: mode === 'file' && fileToUse ? fileToUse : undefined,
        text: mode === 'paste' ? textToUse : undefined,
        skipHeader: skipHeaderOverride,
      });
      setPreview(res);
      setSkipHeader(res.skipHeaderApplied);
      setCreateMissing(false);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر تحليل سجل الحضور',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!preview) return;
    const idsToMark = preview.matchedStudents
      .filter((s) => !s.alreadyPresent)
      .map((s) => s.id);
    const missingToCreate = createMissing ? preview.unmatchedNames : [];

    if (idsToMark.length === 0 && missingToCreate.length === 0) {
      onNotify('error', 'لا يوجد طلاب جدد لتسجيل حضورهم في هذا اليوم');
      return;
    }

    setBusy(true);
    try {
      const res = await api.confirmBulkAttendance({
        date: preview.date,
        studentIds: idsToMark,
        createMissingNames: missingToCreate,
      });
      onNotify(
        'success',
        `تم تسجيل حضور ${res.markedCount} طالب ليوم ${res.date}${res.createdStudentsCount > 0
          ? ` (وإضافة ${res.createdStudentsCount} طالب جديد)`
          : ''
        }`,
      );
      setPreview(null);
      setPasteText('');
      setSelectedFile(null);
      setSkipHeader(undefined);
      setCreateMissing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onAttendanceImported();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'تعذر حفظ سجل الحضور',
      );
    } finally {
      setBusy(false);
    }
  };

  const canConfirm =
    preview &&
    (preview.newMarkCount > 0 ||
      (createMissing && preview.unmatchedNames.length > 0));

  return (
    <section className="rounded-2xl border border-emerald-200/80 bg-gradient-to-l from-emerald-50/40 to-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <CalendarPlus className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              رفع سجل حضور ليوم محدد
            </h2>
            <p className="text-xs text-slate-500">
              اختر التاريخ ثم ألصق أسماء الطلاب الحاضرين أو ارفع ملفاً لتسجيل
              حضورهم دفعة واحدة
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('paste');
              setPreview(null);
            }}
            className={
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ' +
              (mode === 'paste'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900')
            }
          >
            <FileText className="h-3.5 w-3.5" />
            إدخال / لصق الأسماء
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('file');
              setPreview(null);
            }}
            className={
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ' +
              (mode === 'file'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900')
            }
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            رفع ملف جدول
          </button>
        </div>
      </div>

      {/* Date Picker + Input Area */}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4">
        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            تاريخ اليوم المطلوب
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPreview(null);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            يمكنك اختيار اليوم الحالي أو أي يوم سابق
          </p>
        </div>

        <div className="md:col-span-3">
          {mode === 'paste' ? (
            <div className="space-y-2.5">
              <textarea
                rows={4}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  setPreview(null);
                }}
                placeholder={'اكتب أو ألصق أسماء الطلاب الحاضرين في ذلك اليوم (اسم في كل سطر):\nأحمد محمد\nسارة خالد\n...'}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
              />
              <button
                type="button"
                disabled={busy || !pasteText.trim() || !date}
                onClick={() => runPreview(null, pasteText, undefined)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <UserCheck className="h-4 w-4" />
                معاينة سجل الحضور
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-5 text-center transition hover:border-emerald-400 hover:bg-emerald-50/30">
              <Upload className="mb-1.5 h-7 w-7 text-emerald-600" />
              <p className="text-sm font-semibold text-slate-800">
                {selectedFile
                  ? `الملف المختار: ${selectedFile.name}`
                  : 'اختر ملف Excel (.xlsx) أو CSV أو TXT بأسماء الحاضرين'}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,.txt,.tsv"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setSelectedFile(file);
                  setPreview(null);
                  setSkipHeader(undefined);
                  if (file) runPreview(file, undefined, undefined);
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 rounded-xl bg-white px-4 py-2 text-xs font-bold text-emerald-700 shadow-sm ring-1 ring-emerald-200 transition hover:bg-emerald-50"
              >
                {selectedFile ? 'تغيير الملف' : 'اختيار ملف من الجهاز'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Preview Panel */}
      {preview && (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                معاينة حضور يوم {preview.date}
              </h3>
              <p className="text-xs text-slate-600">
                طابق النظام{' '}
                <strong className="text-emerald-700">
                  {preview.newMarkCount}
                </strong>{' '}
                طالب جاهز للتسجيل
                {preview.alreadyPresentCount > 0 &&
                  ` • ${preview.alreadyPresentCount} مسجّل مسبقاً في هذا اليوم`}
                {preview.unmatchedCount > 0 &&
                  ` • ${preview.unmatchedCount} اسم غير موجود في قائمة الطلاب`}
              </p>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
              <input
                type="checkbox"
                checked={skipHeader ?? preview.skipHeaderApplied}
                onChange={(e) => {
                  const nextVal = e.target.checked;
                  setSkipHeader(nextVal);
                  runPreview(undefined, undefined, nextVal);
                }}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              تخطي الصف الأول ({preview.firstRow})
            </label>
          </div>

          {preview.matchedStudents.length > 0 && (
            <div className="mt-3 max-h-36 overflow-y-auto rounded-xl bg-white p-3 ring-1 ring-emerald-200/70">
              <div className="flex flex-wrap gap-1.5">
                {preview.matchedStudents.map((s) => (
                  <span
                    key={s.id}
                    className={
                      'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ' +
                      (s.alreadyPresent
                        ? 'bg-slate-100 text-slate-500'
                        : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/60')
                    }
                  >
                    <Check className="h-3 w-3" />
                    {s.name}
                    {s.alreadyPresent && ' (مسجّل مسبقاً)'}
                  </span>
                ))}
              </div>
            </div>
          )}

          {preview.unmatchedNames.length > 0 && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  أسماء غير مسجلة في قائمة الطلاب ({preview.unmatchedCount}):
                </p>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-amber-900">
                  <input
                    type="checkbox"
                    checked={createMissing}
                    onChange={(e) => setCreateMissing(e.target.checked)}
                    className="h-4 w-4 rounded border-amber-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <UserPlus className="h-3.5 w-3.5" />
                  إضافتهم كطلاب جدد وتسجيل حضورهم
                </label>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {preview.unmatchedNames.map((name) => (
                  <span
                    key={name}
                    className="rounded-lg bg-white px-2 py-0.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || !canConfirm}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              اعتماد وتسجيل الحضور ليوم {preview.date}
            </button>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
