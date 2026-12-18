import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Plus,
  Save,
  Send,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MONTHS_2027,
  calcItemTotal,
  calcProgramTotal,
  formatEmployeePicLabel,
  formatMoney,
  itemAllocationMonths,
  monthEnd,
  monthLabel,
  periodMonths,
  scheduleMonths,
  type AllocationType,
  type AppUser,
  type ExecutionType,
  type EmployeeRecord,
  type FrequencyType,
  type MasterDataMap,
  type ProgramRecord,
  type RabItem,
} from '../shared/planning.ts';
import { downloadRabCsvTemplate, parseRabCsvFile } from '../lib/export.ts';
import { EmployeeCombobox } from './EmployeeCombobox.tsx';

export type WizardMode = 'divisi' | 'bod_direct' | 'finance_revise';

export interface FullProgramPayload {
  id?: number;
  submit?: boolean;
  supportFiles?: File[];
  approveAfter?: boolean;
  outcome?: 'submit_to_bod' | 'return_to_divisi';
  note?: string;
  department: string;
  departmentId?: number;
  name: string;
  category: string;
  executionType: ExecutionType;
  frequency: FrequencyType;
  customInterval: number;
  objective: string;
  indicator: string;
  startDate: string;
  endDate: string;
  timelineNote: string;
  rabCategory: string;
  picName: string;
  items: RabItem[];
}

interface ProgramWizardViewProps {
  user: AppUser;
  masters: MasterDataMap;
  mode?: WizardMode;
  editingProgram?: ProgramRecord | null;
  duplicateSource?: ProgramRecord | null;
  onCreateEmployee: (payload: {
    name: string;
    department: string;
    position: string;
  }) => Promise<EmployeeRecord>;
  onCancel: () => void;
  onSave: (payload: FullProgramPayload) => Promise<void>;
}

const EXEC_TYPES: ExecutionType[] = ['One-off', 'Recurring', 'Continuous'];
const FREQUENCIES: FrequencyType[] = [
  'Bulanan',
  'Setiap 2 bulan',
  'Kuartalan',
  'Semesteran',
  'Custom',
];
const ALLOCATIONS: AllocationType[] = ['Sekali saja', 'Setiap pelaksanaan', 'Bulan tertentu'];

export const ProgramWizardView: React.FC<ProgramWizardViewProps> = ({
  user,
  masters,
  mode = 'divisi',
  editingProgram,
  duplicateSource,
  onCreateEmployee,
  onCancel,
  onSave,
}) => {
  const source = editingProgram || duplicateSource || null;
  const isEdit = Boolean(editingProgram);
  const isReviewerMode = mode === 'bod_direct' || mode === 'finance_revise';
  const isSuperadmin = user.role === 'Superadmin' || user.isAdmin;
  const isSubmittedEdit = mode === 'divisi' && editingProgram?.status === 'Submitted';

  const initialDepartment =
    source?.department || user.department || user.departments[0] || masters.depts[0] || '';
  const selectableDepartments =
    mode === 'bod_direct' || isSuperadmin
      ? masters.depts
      : mode === 'divisi' && user.role === 'Divisi'
        ? user.departments.length > 0
          ? user.departments
          : user.department
            ? [user.department]
            : []
        : [];

  const defaultPic = useMemo(() => {
    if (source?.picName) return source.picName;
    if (initialDepartment.trim().toLowerCase() === 'legal and compliance') return '';
    const deptEmps = masters.employees.filter(
      (e) => e.active && e.department.toLowerCase() === initialDepartment.toLowerCase(),
    );
    const matchingUser = deptEmps.find(
      (e) => e.name.toLowerCase() === user.displayName.trim().toLowerCase(),
    );
    if (matchingUser) return formatEmployeePicLabel(matchingUser);
    if (deptEmps[0]) return formatEmployeePicLabel(deptEmps[0]);
    return '';
  }, [source?.picName, masters.employees, initialDepartment, user.displayName]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [department, setDepartment] = useState(initialDepartment);
  const [name, setName] = useState(
    duplicateSource ? `${duplicateSource.name} (Salinan)` : source?.name || '',
  );
  const [category, setCategory] = useState(
    source?.category || masters.programCats[0] || 'Operasional',
  );
  const [picName, setPicName] = useState(defaultPic);

  const handleDepartmentChange = (nextDept: string) => {
    setDepartment(nextDept);
    if (nextDept.trim().toLowerCase() === 'legal and compliance') {
      setPicName('');
      return;
    }
    const deptEmps = masters.employees.filter(
      (e) => e.active && e.department.toLowerCase() === nextDept.toLowerCase(),
    );
    const stillValid = deptEmps.some(
      (e) =>
        formatEmployeePicLabel(e).toLowerCase() === picName.trim().toLowerCase() ||
        e.name.toLowerCase() === picName.trim().toLowerCase(),
    );
    if (!stillValid) {
      setPicName(deptEmps[0] ? formatEmployeePicLabel(deptEmps[0]) : '');
    }
  };
  const [executionType, setExecutionType] = useState<ExecutionType>(
    source?.executionType || 'One-off',
  );
  const [frequency, setFrequency] = useState<FrequencyType>(source?.frequency || 'Bulanan');
  const [customInterval, setCustomInterval] = useState<number>(source?.customInterval || 1);
  const [startMonth, setStartMonth] = useState(source?.startDate?.slice(0, 7) || '2027-01');
  const [endMonth, setEndMonth] = useState(source?.endDate?.slice(0, 7) || '2027-03');
  const [timelineNote, setTimelineNote] = useState(source?.timelineNote || '');
  const [objective, setObjective] = useState(source?.objective || '');
  const [indicator, setIndicator] = useState(source?.indicator || '');
  const [rabCategory, setRabCategory] = useState(
    source?.rabCategory || masters.budgetCats[0] || 'Operasional',
  );
  const [items, setItems] = useState<RabItem[]>(() => {
    if (source?.items && source.items.length > 0) {
      return source.items.map((item) => ({
        name: item.name,
        category: item.category,
        allocation: item.allocation,
        month: item.month,
        qty: item.qty,
        unit: item.unit,
        unitPrice: item.unitPrice,
        note: item.note || '',
      }));
    }
    return [];
  });
  const [revisionNote, setRevisionNote] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [supportFiles, setSupportFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const supportFileInputRef = useRef<HTMLInputElement>(null);

  const startDate = `${startMonth}-01`;
  const endDate = monthEnd(endMonth);

  const draftScheduleProxy = useMemo(
    () => ({
      startDate,
      endDate,
      executionType,
      frequency,
      customInterval,
      items,
    }),
    [startDate, endDate, executionType, frequency, customInterval, items],
  );

  const validMonths = useMemo(() => periodMonths({ startDate, endDate }), [startDate, endDate]);
  const scheduled = useMemo(() => scheduleMonths(draftScheduleProxy), [draftScheduleProxy]);
  const totalBudget = useMemo(() => calcProgramTotal(draftScheduleProxy), [draftScheduleProxy]);
  const originalBudget = useMemo(
    () => (editingProgram ? calcProgramTotal(editingProgram) : 0),
    [editingProgram],
  );
  const budgetDelta = totalBudget - originalBudget;

  const monthlyBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of validMonths) map[m] = 0;
    for (const item of items) {
      const mList = itemAllocationMonths(draftScheduleProxy, item);
      for (const m of mList) {
        if (map[m] !== undefined) {
          map[m] += (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
        }
      }
    }
    return Object.entries(map).filter(([, val]) => val > 0);
  }, [items, validMonths, draftScheduleProxy]);

  const handleStartMonthChange = (nextStart: string) => {
    setStartMonth(nextStart);
    if (nextStart > endMonth) {
      setEndMonth(nextStart);
    }
  };

  const handleEndMonthChange = (nextEnd: string) => {
    setEndMonth(nextEnd);
    if (nextEnd < startMonth) {
      setStartMonth(nextEnd);
    }
  };

  const updateItem = <K extends keyof RabItem>(idx: number, field: K, value: RabItem[K]) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        name: '',
        category: masters.itemCats[0] || 'Operasional',
        allocation: executionType === 'One-off' ? 'Sekali saja' : 'Setiap pelaksanaan',
        month: validMonths[0] || startMonth,
        qty: 1,
        unit: 'paket',
        unitPrice: 0,
        note: '',
      },
    ]);
  };

  const duplicateItem = (idx: number) => {
    setItems((prev) => {
      const target = prev[idx];
      if (!target) return prev;
      return [...prev.slice(0, idx + 1), { ...target }, ...prev.slice(idx + 1)];
    });
  };

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseRabCsvFile(file, masters.itemCats, validMonths[0] || startMonth);
      if (parsed.length === 0) {
        setError('File CSV tidak berisi baris item RAB yang valid.');
      } else {
        setItems(parsed);
        setError(null);
      }
    } catch {
      setError('Gagal membaca file CSV. Pastikan menggunakan format template.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSupportFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (supportFiles.length + selected.length > 5) {
      setError('Maksimal 5 file pendukung untuk setiap program.');
      return;
    }
    const invalidFile = selected.find(
      (file) =>
        !/\.(ppt|pptx|pdf|doc|docx|xls|xlsx)$/i.test(file.name) ||
        file.size > 10 * 1024 * 1024,
    );
    if (invalidFile) {
      setError(
        invalidFile.size > 10 * 1024 * 1024
          ? `${invalidFile.name} melebihi batas 10 MB.`
          : `${invalidFile.name} bukan PDF, Word, PowerPoint, atau Excel.`,
      );
      return;
    }
    setError(null);
    setSupportFiles((previous) => [...previous, ...selected]);
  };

  const validateComplete = (): string | null => {
    if (!name.trim()) return 'Nama program wajib diisi.';
    if (!category.trim() || !picName.trim())
      return 'Kategori program dan nama Penanggung Jawab (PIC) wajib diisi.';
    if (validMonths.length === 0) return 'Periode pelaksanaan harus berada di tahun 2027.';
    if (!objective.trim() || !indicator.trim())
      return 'Tujuan program dan indikator keberhasilan wajib diisi.';
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.name.trim() || !it.category.trim() || !it.unit.trim() || Number(it.qty) <= 0) {
        return `Lengkapi uraian, kategori, satuan, dan qty (> 0) pada item RAB ke-${i + 1}.`;
      }
      if (it.allocation !== 'Setiap pelaksanaan' && !validMonths.includes(it.month)) {
        return `Bulan alokasi pada item RAB ke-${i + 1} (${monthLabel(it.month)}) di luar periode program.`;
      }
    }
    if (isReviewerMode && !revisionNote.trim()) {
      return mode === 'bod_direct'
        ? 'Catatan ringkasan revisi langsung BOD wajib diisi pada langkah Review.'
        : 'Catatan hasil revisi Finance wajib diisi pada langkah Review.';
    }
    return null;
  };

  const executeSave = async (opts: {
    submit?: boolean;
    approveAfter?: boolean;
    outcome?: 'submit_to_bod' | 'return_to_divisi';
  }) => {
    setError(null);
    if (!name.trim()) {
      setError('Nama program wajib diisi.');
      setStep(1);
      return;
    }
    if (validMonths.length === 0) {
      setError('Periode mulai harus lebih awal atau sama dengan periode selesai di tahun 2027.');
      setStep(1);
      return;
    }

    if (opts.submit || isReviewerMode) {
      const validationError = validateComplete();
      if (validationError) {
        setError(validationError);
        return;
      }
    }

    const normalizedItems = items.map((it) => ({
      ...it,
      month: validMonths.includes(it.month) ? it.month : validMonths[0] || startMonth,
      qty: Number(it.qty) || 0,
      unitPrice: Math.round(Number(it.unitPrice) || 0),
    }));

    setBusy(true);
    try {
      await onSave({
        id: editingProgram?.id,
        submit: opts.submit,
        approveAfter: opts.approveAfter,
        outcome: opts.outcome,
        note: revisionNote.trim(),
        supportFiles,
        department,
        departmentId: masters.deptOptions.find((dept) => dept.name === department)?.id,
        name: name.trim(),
        category,
        executionType,
        frequency,
        customInterval,
        objective: objective.trim(),
        indicator: indicator.trim(),
        startDate,
        endDate,
        timelineNote: timelineNote.trim(),
        rabCategory,
        picName: picName.trim(),
        items: normalizedItems,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setBusy(false);
    }
  };

  const pageTitle =
    mode === 'bod_direct'
      ? `Revisi Langsung BOD · ${editingProgram?.code || ''}`
      : mode === 'finance_revise'
        ? `Revisi Pengajuan Finance · ${editingProgram?.code || ''}`
        : isEdit
          ? isSuperadmin
            ? `Edit Superadmin · ${editingProgram?.code}`
            : editingProgram?.status === 'Revision'
              ? `Revisi Pengajuan · ${editingProgram.code}`
              : `Edit Draft · ${editingProgram?.code}`
          : 'Ajukan Program & RAB Baru';

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0f2147] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>
          <h1 className="text-2xl font-bold text-[#0f2147] tracking-tight">{pageTitle}</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Divisi <strong className="text-[#0f2147]">{department}</strong> · Tahun Anggaran 2027
            {isReviewerMode ? ' · Semua detail program, jadwal, PIC, dan RAB dapat direvisi.' : ''}
          </p>
        </div>

        <div className="text-left sm:text-right">
          <div className="text-xs text-slate-500 font-medium">
            {isReviewerMode ? 'Total RAB Sesudah Revisi' : 'Estimasi Total RAB'}
          </div>
          <div className="text-xl font-bold font-mono-num text-[#0f2147]">
            {formatMoney(totalBudget)}
          </div>
          {isReviewerMode && editingProgram && (
            <div
              className={`text-xs font-mono-num font-semibold ${
                budgetDelta < 0
                  ? 'text-emerald-700'
                  : budgetDelta > 0
                    ? 'text-amber-700'
                    : 'text-slate-500'
              }`}
            >
              Sebelumnya {formatMoney(originalBudget)} ({budgetDelta >= 0 ? '+' : ''}
              {formatMoney(budgetDelta)})
            </div>
          )}
        </div>
      </div>

      {/* Contextual Reviewer / Revision Banner */}
      {mode === 'finance_revise' && editingProgram?.lastRevisionNote && (
        <div className="p-4 rounded-xl bg-teal-50/75 border border-teal-200 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#0f766e] shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-semibold text-teal-950">
              Instruksi Revisi BOD ({editingProgram.lastRevisionBy})
            </div>
            <p className="text-teal-900 mt-1">{editingProgram.lastRevisionNote}</p>
          </div>
        </div>
      )}

      {mode === 'divisi' && editingProgram?.status === 'Revision' && editingProgram.lastRevisionNote && (
        <div className="p-4 rounded-xl bg-amber-50/75 border border-amber-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-semibold text-amber-950">
              Catatan Revisi dari {editingProgram.lastRevisionRole || 'Reviewer'} (
              {editingProgram.lastRevisionBy})
            </div>
            <p className="text-amber-900 mt-1">{editingProgram.lastRevisionNote}</p>
          </div>
        </div>
      )}

      {mode === 'divisi' && editingProgram?.status === 'Submitted' && (
        <div className="p-4 rounded-xl bg-blue-50/75 border border-blue-200 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#1e408a] shrink-0 mt-0.5" />
          <p className="text-sm text-blue-950 leading-relaxed">
            Pengajuan ini sudah dikirim ke BOD. Pilih <strong>Tarik &amp; Simpan Draft</strong>{' '}
            untuk mengeluarkannya dari antrean BOD, atau <strong>Ajukan Perubahan ke BOD</strong>{' '}
            untuk langsung mengirim perubahan.
          </p>
        </div>
      )}

      {/* Stepper */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl p-2.5 sm:p-4">
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {[
            {
              num: 1 as const,
              shortTitle: 'Info',
              title: 'Informasi & Jadwal',
              sub: 'Detail program, PIC & periode',
            },
            {
              num: 2 as const,
              shortTitle: `RAB (${items.length})`,
              title: 'Rincian RAB',
              sub: `${items.length} item anggaran`,
            },
            {
              num: 3 as const,
              shortTitle: 'Review',
              title: isReviewerMode ? 'Review & Simpan' : 'Review & Kirim',
              sub: isReviewerMode ? 'Catatan & konfirmasi' : 'Simpan draft atau ajukan',
            },
          ].map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                className={`min-h-[44px] flex items-center justify-center sm:justify-start gap-2 sm:gap-3 px-2 py-2 sm:p-2.5 rounded-lg text-left transition-colors ${
                  active ? 'bg-[#f2f6fd]' : 'hover:bg-slate-50'
                }`}
              >
                <span
                  className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                    active
                      ? 'bg-[#0f2147] text-white'
                      : done
                        ? 'bg-[#0f766e] text-white'
                        : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : s.num}
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold truncate sm:hidden ${
                      active ? 'text-[#0f2147]' : 'text-slate-700'
                    }`}
                  >
                    {s.shortTitle}
                  </div>
                  <div
                    className={`hidden sm:block text-sm font-semibold truncate ${
                      active ? 'text-[#0f2147]' : 'text-slate-700'
                    }`}
                  >
                    {s.title}
                  </div>
                  <div className="text-[11px] text-slate-500 hidden md:block truncate">{s.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium"
        >
          {error}
        </div>
      )}

      {/* Step 1: Program Info & Timeline */}
      {step === 1 && (
        <div className="bg-white border border-[#e4e9f2] rounded-xl p-5 sm:p-6 space-y-6">
          <div className="grid md:grid-cols-2 gap-5">
            <div className={mode === 'bod_direct' ? '' : 'md:col-span-2'}>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Program Kerja *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Upgrade Infrastruktur Server & Backup Cloud 2027"
                className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
              />
            </div>

            {(mode === 'bod_direct' || isSuperadmin || (mode === 'divisi' && user.role === 'Divisi')) && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Divisi Pelaksana *
                </label>
                <select
                  value={department}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg bg-white focus:outline-none focus:border-[#0f2147]"
                >
                  {selectableDepartments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kategori Program *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg bg-white focus:outline-none focus:border-[#0f2147]"
              >
                {masters.programCats.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Penanggung Jawab / PIC (Divisi {department}) *
              </label>
              <EmployeeCombobox
                employees={masters.employees}
                department={department}
                value={picName}
                onChange={setPicName}
                onAddEmployee={onCreateEmployee}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bulan Mulai (2027) *
              </label>
              <select
                value={startMonth}
                onChange={(e) => handleStartMonthChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg bg-white focus:outline-none focus:border-[#0f2147]"
              >
                {MONTHS_2027.map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Bulan Selesai (2027) *
              </label>
              <select
                value={endMonth}
                onChange={(e) => handleEndMonthChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg bg-white focus:outline-none focus:border-[#0f2147]"
              >
                {MONTHS_2027.map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pola Pelaksanaan
              </label>
              <select
                value={executionType}
                onChange={(e) => setExecutionType(e.target.value as ExecutionType)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg bg-white focus:outline-none focus:border-[#0f2147]"
              >
                {EXEC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t === 'One-off'
                      ? 'One-off (Sekali pelaksanaan)'
                      : t === 'Recurring'
                        ? 'Recurring (Berulang berkala)'
                        : 'Continuous (Berjalan tiap bulan)'}
                  </option>
                ))}
              </select>
            </div>

            {executionType === 'Recurring' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Frekuensi
                  </label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as FrequencyType)}
                    className="w-full px-3 py-2.5 text-sm border border-[#d6deeb] rounded-lg bg-white focus:outline-none focus:border-[#0f2147]"
                  >
                    {FREQUENCIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                {frequency === 'Custom' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Interval (Bulan)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={customInterval}
                      onChange={(e) => setCustomInterval(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-3 py-2.5 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Catatan Jadwal (Opsional)
                </label>
                <input
                  type="text"
                  value={timelineNote}
                  onChange={(e) => setTimelineNote(e.target.value)}
                  placeholder="Contoh: Persiapan vendor di bulan sebelumnya"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                />
              </div>
            )}

            <div className="md:col-span-2 p-3.5 rounded-lg bg-[#f7f9fc] border border-[#e4e9f2] text-xs text-slate-600">
              <span className="font-semibold text-[#0f2147]">Jadwal Eksekusi Terhitung:</span>{' '}
              {scheduled.length > 0
                ? `${scheduled.length} kali (${scheduled.map((m) => monthLabel(m)).join(', ')})`
                : 'Belum ada bulan valid'}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tujuan Program *
              </label>
              <textarea
                rows={3}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Jelaskan dampak strategis atau operasional yang ingin dicapai…"
                className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Indikator Keberhasilan (KPI) *
              </label>
              <textarea
                rows={3}
                value={indicator}
                onChange={(e) => setIndicator(e.target.value)}
                placeholder="Target terukur (persentase, SLA, output dokumen, jumlah peserta)…"
                className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Step 2: RAB Builder */}
      {step === 2 && (
        <div className="bg-white border border-[#e4e9f2] rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#e4e9f2]">
            <div className="w-full md:max-w-xs">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kategori Anggaran Utama
              </label>
              <select
                value={rabCategory}
                onChange={(e) => setRabCategory(e.target.value)}
                className="w-full min-h-[40px] px-3.5 py-2 text-sm border border-[#d6deeb] rounded-lg bg-white focus:outline-none focus:border-[#0f2147]"
              >
                {masters.budgetCats.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => downloadRabCsvTemplate(masters.itemCats, validMonths[0] || startMonth)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Template XLSX</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import CSV</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleCsvImport}
                className="hidden"
              />
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Item RAB</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#e4e9f2]">
            {items.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Belum ada item RAB. Klik <strong>Tambah Item RAB</strong> untuk mulai.
              </p>
            ) : items.map((item, idx) => {
              const subtotal = calcItemTotal(draftScheduleProxy, item);
              const mult = itemAllocationMonths(draftScheduleProxy, item).length;
              return (
                <div key={idx} className="py-5 first:pt-1 last:pb-1 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0f2147]">
                      Item #{idx + 1} · Subtotal:{' '}
                      <span className="font-mono-num text-[#0f766e]">
                        {formatMoney(subtotal)}
                      </span>{' '}
                      <span className="font-normal text-slate-500">({mult} bulan)</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => duplicateItem(idx)}
                        title="Duplikat baris"
                        className="min-h-[34px] w-[34px] inline-flex items-center justify-center rounded-lg border border-[#d6deeb] bg-white text-slate-600 hover:text-[#0f2147]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        title="Hapus baris"
                        className="min-h-[34px] w-[34px] inline-flex items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Uraian Kebutuhan *
                      </label>
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateItem(idx, 'name', e.target.value)}
                        placeholder="Contoh: Lisensi Cloud Enterprise, Honor Narasumber"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Kategori Kebutuhan
                      </label>
                      <select
                        value={item.category}
                        onChange={(e) => updateItem(idx, 'category', e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                      >
                        {masters.itemCats.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Alokasi Waktu
                      </label>
                      <select
                        value={item.allocation}
                        onChange={(e) =>
                          updateItem(idx, 'allocation', e.target.value as AllocationType)
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                      >
                        {ALLOCATIONS.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Bulan Pembebanan
                      </label>
                      {item.allocation === 'Setiap pelaksanaan' ? (
                        <div className="px-3 py-2 text-xs text-slate-600 bg-slate-100 border border-[#d6deeb] rounded-lg">
                          Otomatis ({scheduled.length} bulan eksekusi)
                        </div>
                      ) : (
                        <select
                          value={
                            validMonths.includes(item.month)
                              ? item.month
                              : validMonths[0] || startMonth
                          }
                          onChange={(e) => updateItem(idx, 'month', e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                        >
                          {validMonths.map((m) => (
                            <option key={m} value={m}>
                              {monthLabel(m)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Qty *
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={item.qty}
                          onChange={(e) => updateItem(idx, 'qty', Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg font-mono-num focus:outline-none focus:border-[#0f2147]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Satuan *
                        </label>
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                          placeholder="unit / paket"
                          className="w-full px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Harga Satuan (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={50000}
                        value={item.unitPrice}
                        onChange={(e) => updateItem(idx, 'unitPrice', Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg font-mono-num focus:outline-none focus:border-[#0f2147]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Catatan Item (Opsional)
                      </label>
                      <input
                        type="text"
                        value={item.note}
                        onChange={(e) => updateItem(idx, 'note', e.target.value)}
                        placeholder="Referensi vendor / spesifikasi"
                        className="w-full px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 3: Final Review */}
      {step === 3 && (
        <div className="grid lg:grid-cols-[1.5fr_1fr] gap-5">
          <div className="bg-white border border-[#e4e9f2] rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[#0f2147]">{name || 'Tanpa Nama Program'}</h2>
              <p className="text-xs text-slate-500 mt-1">
                {department} · {category} · PIC {picName || '—'} · {monthLabel(startMonth)} –{' '}
                {monthLabel(endMonth)} ({executionType})
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-[#e4e9f2] text-sm">
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">Tujuan Program</div>
                <p className="text-slate-700 leading-relaxed">{objective || '—'}</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">
                  Indikator Keberhasilan
                </div>
                <p className="text-slate-700 leading-relaxed">{indicator || '—'}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#e4e9f2]">
              <div className="text-xs font-semibold text-slate-500 mb-3">
                Ringkasan Rincian RAB ({items.length} item · {rabCategory})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#e4e9f2] text-slate-500">
                      <th className="py-2 pr-3">Uraian</th>
                      <th className="py-2 px-2">Alokasi</th>
                      <th className="py-2 px-2 text-right">Qty</th>
                      <th className="py-2 pl-2 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f7]">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-4 text-center text-slate-500">
                          Belum ada item RAB.
                        </td>
                      </tr>
                    ) : items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-3 font-medium text-slate-800">
                          {it.name || '(Belum diisi)'}
                          <div className="text-[11px] text-slate-500">{it.category}</div>
                        </td>
                        <td className="py-2 px-2 text-slate-600">
                          {it.allocation === 'Setiap pelaksanaan'
                            ? `${scheduled.length}x eksekusi`
                            : monthLabel(it.month)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono-num text-slate-700">
                          {it.qty} {it.unit}
                        </td>
                        <td className="py-2 pl-2 text-right font-mono-num font-semibold text-[#0f2147]">
                          {formatMoney(calcItemTotal(draftScheduleProxy, it))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {isReviewerMode && (
              <div className="pt-4 border-t border-[#e4e9f2]">
                <label className="block text-xs font-semibold text-[#0f2147] mb-1.5">
                  {mode === 'bod_direct'
                    ? 'Catatan Revisi Langsung BOD *'
                    : 'Catatan Hasil Revisi Finance *'}
                </label>
                <textarea
                  rows={3}
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  placeholder={
                    mode === 'bod_direct'
                      ? 'Jelaskan detail program, jadwal, PIC, atau item RAB yang langsung disesuaikan oleh BOD…'
                      : 'Jelaskan detail program atau item RAB yang disesuaikan Finance sebelum dikirim ke BOD…'
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                />
              </div>
            )}
          </div>

          <div className="bg-white border border-[#e4e9f2] rounded-xl p-5 sm:p-6 space-y-4 h-fit">
            <div>
              <div className="text-xs font-semibold text-slate-500">
                {isReviewerMode ? 'Total RAB Sesudah Revisi' : 'Total Anggaran Diajukan'}
              </div>
              <div className="text-2xl font-bold font-mono-num text-[#0f2147] mt-1">
                {formatMoney(totalBudget)}
              </div>
              {isReviewerMode && editingProgram && (
                <div className="text-xs text-slate-600 mt-1 font-mono-num">
                  Awal: {formatMoney(originalBudget)} · Selisih:{' '}
                  <strong
                    className={
                      budgetDelta < 0
                        ? 'text-emerald-700'
                        : budgetDelta > 0
                          ? 'text-amber-700'
                          : 'text-slate-600'
                    }
                  >
                    {budgetDelta >= 0 ? '+' : ''}
                    {formatMoney(budgetDelta)}
                  </strong>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#e4e9f2]">
              <div className="text-xs font-semibold text-slate-600 mb-2.5">
                Sebaran Anggaran Bulanan 2027
              </div>
              {monthlyBreakdown.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada nominal alokasi bulanan.</p>
              ) : (
                <div className="space-y-2">
                  {monthlyBreakdown.map(([m, amount]) => (
                    <div key={m} className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">{monthLabel(m)}</span>
                      <span className="font-mono-num font-semibold text-[#0f2147]">
                        {formatMoney(amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 3 && mode === 'divisi' && (
        <section className="bg-white border border-[#e4e9f2] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Upload className="w-5 h-5 text-[#0f766e] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[#0f2147]">File Pendukung</h2>
              <p className="text-xs text-slate-500 mt-1">
                Lampirkan dokumen pendukung. Maksimal 5 file, 10 MB per file (PDF, Word,
                PowerPoint, atau Excel).
              </p>
            </div>
          </div>
          <input
            ref={supportFileInputRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
            onChange={handleSupportFilesChange}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#eef7f6] file:px-4 file:py-2.5 file:text-xs file:font-semibold file:text-[#0f766e] hover:file:bg-[#dff1ef]"
          />
          {supportFiles.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {supportFiles.map((file, index) => (
                <li
                  key={`${file.name}-${file.lastModified}-${index}`}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">{file.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSupportFiles((previous) => previous.filter((_, fileIndex) => fileIndex !== index))
                    }
                    aria-label={`Hapus ${file.name} dari daftar lampiran`}
                    className="shrink-0 rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Footer Navigation & Action Bar */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl p-4 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg border border-[#d6deeb] text-sm font-semibold text-slate-700 hover:bg-slate-50 flex-1 sm:flex-none"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Sebelumnya</span>
            </button>
          )}
          {mode === 'divisi' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => executeSave({ submit: false })}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg border border-[#d6deeb] text-sm font-semibold text-[#0f2147] hover:bg-slate-50 disabled:opacity-60 flex-1 sm:flex-none"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>
                {isSuperadmin
                  ? isSubmittedEdit
                    ? 'Tarik & Simpan Draft'
                    : 'Simpan Perubahan'
                  : editingProgram?.status === 'Submitted'
                    ? 'Tarik & Simpan Draft'
                  : editingProgram?.status === 'Revision'
                    ? 'Simpan Perubahan'
                    : 'Simpan Draft'}
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2">
          {step < 3 ? (
            <>
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg bg-[#0f2147] text-white text-sm font-semibold hover:bg-[#1a3469] whitespace-nowrap"
              >
                <span>Lanjut ke {step === 1 ? 'Rincian RAB' : 'Review'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              {isSubmittedEdit && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => executeSave({ submit: true })}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-lg bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#0d645d] disabled:opacity-60 whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>{busy ? 'Mengirim…' : 'Ajukan Perubahan ke BOD'}</span>
                </button>
              )}
            </>
          ) : mode === 'bod_direct' ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => executeSave({ approveAfter: false })}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg border border-[#0f2147] bg-white text-[#0f2147] text-xs sm:text-sm font-semibold hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="w-4 h-4 shrink-0" />
                <span>{busy ? 'Menyimpan…' : 'Simpan Revisi Langsung'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => executeSave({ approveAfter: true })}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-lg bg-[#0f766e] text-white text-xs sm:text-sm font-semibold hover:bg-[#0d645d] disabled:opacity-60 whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{busy ? 'Menyimpan…' : 'Simpan Revisi & Approve'}</span>
              </button>
            </>
          ) : mode === 'finance_revise' ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => executeSave({ outcome: 'return_to_divisi' })}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs sm:text-sm font-semibold hover:bg-amber-100 disabled:opacity-60 whitespace-nowrap"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Simpan &amp; Kembalikan ke Divisi</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => executeSave({ outcome: 'submit_to_bod' })}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-lg bg-[#0f766e] text-white text-xs sm:text-sm font-semibold hover:bg-[#0d645d] disabled:opacity-60 whitespace-nowrap"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>{busy ? 'Menyimpan…' : 'Simpan Revisi & Kirim ke BOD'}</span>
              </button>
            </>
          ) : isSuperadmin && !isSubmittedEdit ? null : (
            <button
              type="button"
              disabled={busy}
              onClick={() => executeSave({ submit: true })}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-lg bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#0d645d] disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span>
                {busy
                  ? 'Mengirim…'
                  : editingProgram?.status === 'Submitted'
                    ? 'Ajukan Perubahan ke BOD'
                  : editingProgram?.status === 'Revision'
                    ? 'Ajukan Ulang ke BOD'
                    : 'Submit ke BOD'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
