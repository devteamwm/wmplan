import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  Paperclip,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  calcItemTotal,
  calcProgramTotal,
  calcQuarter,
  formatDateTimeID,
  formatMoney,
  itemAllocationMonths,
  monthLabel,
  scheduleMonths,
  type AppUser,
  type ProgramRecord,
} from '../shared/planning.ts';
import { StatusText } from './StatusText.tsx';
import { TablePagination, useTablePagination } from './TablePagination.tsx';
import { authFetch } from '../lib/firebase.ts';

interface SupportFile {
  name: string;
  size: number;
  createdAt: string;
  url: string;
  previewUrl: string | null;
}

interface ProgramDetailViewProps {
  user: AppUser;
  program: ProgramRecord;
  initialTab?: 'program' | 'rab' | 'history';
  onBack: () => void;
  onEditDivisi: (program: ProgramRecord) => void;
  onBodDirectRevise: (program: ProgramRecord) => void;
  onFinanceFullRevise: (program: ProgramRecord) => void;
  onDeleteDraft: (id: number) => Promise<void>;
  onBodAction: (
    id: number,
    action: 'approve' | 'revise_divisi' | 'delegate_finance' | 'reject',
    note: string,
  ) => Promise<void>;
}

export const ProgramDetailView: React.FC<ProgramDetailViewProps> = ({
  user,
  program,
  initialTab = 'program',
  onBack,
  onEditDivisi,
  onBodDirectRevise,
  onFinanceFullRevise,
  onDeleteDraft,
  onBodAction,
}) => {
  const [tab, setTab] = useState<'program' | 'rab' | 'history'>(initialTab);
  const [bodModal, setBodModal] = useState<
    null | 'approve' | 'revise_divisi' | 'delegate_finance' | 'reject'
  >(null);
  const [bodNote, setBodNote] = useState('');
  const [bodBusy, setBodBusy] = useState(false);
  const [bodError, setBodError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [supportFiles, setSupportFiles] = useState<SupportFile[]>([]);
  const [supportFilesLoading, setSupportFilesLoading] = useState(true);
  const [supportFilesError, setSupportFilesError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<SupportFile | null>(null);

  const scheduled = useMemo(() => scheduleMonths(program), [program]);
  const originalTotal = useMemo(() => calcProgramTotal(program), [program]);
  const rabPagination = useTablePagination(program.items);

  useEffect(() => {
    let active = true;
    setSupportFilesLoading(true);
    setSupportFilesError(null);
    authFetch(`/api/programs/${program.id}/attachments`)
      .then(async (res) => {
        const data = (await res.json()) as { files?: SupportFile[]; error?: string };
        if (!res.ok) throw new Error(data.error || 'Gagal memuat file pendukung.');
        if (active) setSupportFiles(data.files || []);
      })
      .catch((error: unknown) => {
        if (active) {
          setSupportFilesError(
            error instanceof Error ? error.message : 'Gagal memuat file pendukung.',
          );
        }
      })
      .finally(() => {
        if (active) setSupportFilesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [program.id]);

  const canBodDirectEdit = user.role === 'BOD' && program.status !== 'Draft';
  const canBodDecide =
    user.role === 'BOD' &&
    ['Submitted', 'Finance_Revised', 'Finance_Review'].includes(program.status);
  const canFinanceEdit = user.role === 'Finance' && program.status === 'Finance_Review';
  const canDivisiEdit =
    (user.role === 'Divisi' && ['Draft', 'Revision', 'Submitted'].includes(program.status)) ||
    user.role === 'Superadmin' ||
    user.isAdmin;

  // 3-Stage Approval Pipeline State
  const pipelineStages = useMemo(() => {
    const s = program.status;
    const stage1 = s === 'Draft' ? 'active' : 'done';
    const stage2 =
      s === 'Draft' ? 'pending' : s === 'Approved' || s === 'Rejected' ? 'done' : 'active';
    const stage3 =
      s === 'Approved'
        ? 'done'
        : s === 'Rejected'
          ? 'rejected'
          : s === 'Finance_Revised'
            ? 'active'
            : 'pending';

    return [
      {
        title: '1. Pengajuan Divisi',
        detail:
          s === 'Draft'
            ? 'Menyusun draft program & RAB'
            : s === 'Revision'
              ? 'Menunggu perbaikan dari Divisi'
              : `Diajukan ${program.submittedDate || '2027'}`,
        state: stage1,
      },
      {
        title: '2. Review BOD & Revisi Finance',
        detail:
          s === 'Finance_Review'
            ? 'Sedang direvisi oleh Finance sesuai arahan BOD'
            : s === 'Finance_Revised'
              ? 'Revisi Finance selesai, siap keputusan BOD'
              : s === 'Submitted'
                ? 'Menunggu telaah awal BOD'
                : s === 'Revision'
                  ? 'Dikembalikan untuk revisi Divisi'
                  : s === 'Draft'
                    ? 'Belum dikirim ke BOD'
                    : 'Tahap review selesai',
        state: stage2,
      },
      {
        title: '3. Keputusan Final BOD',
        detail:
          s === 'Approved'
            ? 'Disetujui BOD untuk anggaran 2027'
            : s === 'Rejected'
              ? 'Ditolak langsung oleh BOD'
              : 'Menunggu persetujuan akhir BOD',
        state: stage3,
      },
    ];
  }, [program.status, program.submittedDate]);

  const handleBodSubmit = async () => {
    if (!bodModal) return;
    setBodError(null);
    if (bodModal !== 'approve' && !bodNote.trim()) {
      setBodError('Catatan wajib diisi agar Divisi atau Finance mengetahui arahan Anda.');
      return;
    }
    setBodBusy(true);
    try {
      await onBodAction(program.id, bodModal, bodNote.trim());
      setBodModal(null);
      setBodNote('');
    } catch (err: unknown) {
      setBodError(err instanceof Error ? err.message : 'Gagal memproses keputusan BOD.');
    } finally {
      setBodBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0f2147] mb-2 min-h-[32px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="text-xl sm:text-2xl font-bold text-[#0f2147] tracking-tight">
              {program.name}
            </h1>
            <StatusText status={program.status} />
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
            <span className="font-mono-num font-semibold text-slate-700">{program.code}</span> ·{' '}
            <strong className="text-slate-800">{program.department}</strong> · {program.category} ·
            PIC {program.picName || '—'} · {calcQuarter(program)} (
            {monthLabel(program.startDate.slice(0, 7))} – {monthLabel(program.endDate.slice(0, 7))})
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <div className="text-left sm:text-right">
            <div className="text-xs text-slate-500 font-medium">Total RAB Program</div>
            <div className="text-xl sm:text-2xl font-bold font-mono-num text-[#0f2147]">
              {formatMoney(originalTotal)}
            </div>
          </div>

          {canDivisiEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onEditDivisi(program)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>
                  {program.status === 'Revision'
                    ? 'Perbaiki & Ajukan Ulang'
                    : program.status === 'Submitted'
                      ? 'Edit Pengajuan Terkirim'
                    : 'Edit & Lanjutkan Draft'}
                </span>
              </button>
              {user.role === 'Divisi' && program.status === 'Draft' && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Draft</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3-Stage Approval Pipeline */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl p-4 sm:p-5">
        <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#eef2f7]">
          {pipelineStages.map((st, idx) => (
            <div
              key={st.title}
              className={`flex items-start gap-3 ${
                idx === 0
                  ? 'pb-3 md:pb-0 md:pr-5'
                  : idx === 1
                    ? 'py-3 md:py-0 md:px-5'
                    : 'pt-3 md:pt-0 md:pl-5'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  st.state === 'done'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : st.state === 'rejected'
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : st.state === 'active'
                        ? 'bg-[#0f2147] text-white'
                        : 'bg-slate-100 text-slate-400'
                }`}
              >
                {st.state === 'done' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : st.state === 'rejected' ? (
                  <XCircle className="w-4 h-4" />
                ) : (
                  <Clock className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#0f2147]">{st.title}</div>
                <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">{st.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Contextual Status Banner */}
      {program.status === 'Revision' && program.lastRevisionNote && (
        <div className="p-4 rounded-xl bg-amber-50/75 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-semibold text-amber-950">
                Permintaan Revisi dari {program.lastRevisionRole || 'BOD'} ({program.lastRevisionBy}
                )
              </div>
              <p className="text-amber-900 mt-1">{program.lastRevisionNote}</p>
            </div>
          </div>
          {user.role === 'Divisi' && (
            <button
              type="button"
              onClick={() => onEditDivisi(program)}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 whitespace-nowrap self-start sm:self-center"
            >
              Perbaiki &amp; Ajukan Ulang
            </button>
          )}
        </div>
      )}

      {program.status === 'Finance_Review' && (
        <div className="p-4 rounded-xl bg-teal-50/75 border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#0f766e] shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-semibold text-teal-950">
                Instruksi Revisi BOD untuk Tim Finance ({program.lastRevisionBy || 'BOD'})
              </div>
              <p className="text-teal-900 mt-1">
                {program.lastRevisionNote ||
                  'BOD meminta Finance meninjau dan merevisi detail program serta RAB pengajuan ini.'}
              </p>
            </div>
          </div>
          {canFinanceEdit && (
            <button
              type="button"
              onClick={() => onFinanceFullRevise(program)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#0f766e] text-white text-xs font-semibold hover:bg-[#0d645d] whitespace-nowrap self-start sm:self-center"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Revisi Semua Detail &amp; RAB</span>
            </button>
          )}
        </div>
      )}

      {program.status === 'Finance_Revised' && program.lastRevisionNote && (
        <div className="p-4 rounded-xl bg-blue-50/75 border border-blue-200 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#1e408a] shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-semibold text-[#0f2147]">
              Revisi Selesai oleh Finance ({program.lastRevisionBy}) · Siap Keputusan BOD
            </div>
            <p className="text-slate-700 mt-1">{program.lastRevisionNote}</p>
          </div>
        </div>
      )}

      {program.status === 'Rejected' && program.lastRevisionNote && (
        <div className="p-4 rounded-xl bg-red-50/75 border border-red-200 flex items-start gap-3">
          <XCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-semibold text-red-950">
              Ditolak oleh BOD ({program.lastRevisionBy})
            </div>
            <p className="text-red-900 mt-1">{program.lastRevisionNote}</p>
          </div>
        </div>
      )}

      {/* BOD Decision & Direct Revision Panel */}
      {canBodDirectEdit && (
        <div className="bg-white border border-[#e4e9f2] rounded-xl p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#0f2147]">Tindakan &amp; Keputusan BOD</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Setujui langsung, revisi langsung semua detail program &amp; RAB, minta revisi
              Finance, kembalikan ke Divisi, atau tolak pengajuan.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 shrink-0">
            {canBodDecide && (
              <button
                type="button"
                onClick={() => {
                  setBodNote('');
                  setBodError(null);
                  setBodModal('approve');
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0f766e] text-white text-xs font-semibold hover:bg-[#0d645d] whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Approve Langsung</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onBodDirectRevise(program)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" />
              <span>Revisi Langsung BOD</span>
            </button>
            {canBodDecide && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setBodNote('');
                    setBodError(null);
                    setBodModal('delegate_finance');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-teal-300 bg-teal-50 text-teal-900 text-xs font-semibold hover:bg-teal-100 whitespace-nowrap"
                >
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Minta Revisi Finance</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBodNote('');
                    setBodError(null);
                    setBodModal('revise_divisi');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 whitespace-nowrap"
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Minta Revisi Divisi</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBodNote('');
                    setBodError(null);
                    setBodModal('reject');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-red-200 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 whitespace-nowrap sm:col-span-2 lg:col-span-1"
                >
                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Tolak Langsung</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Content Tabs */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        <div className="flex items-center gap-1 border-b border-[#e4e9f2] px-3 sm:px-4 pt-1.5 overflow-x-auto scroll-thin">
          {[
            { id: 'program' as const, label: 'Informasi Program' },
            { id: 'rab' as const, label: `Rencana Anggaran (${program.items.length} item)` },
            { id: 'history' as const, label: `Riwayat & Catatan (${program.logs.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[42px] px-3.5 py-2 text-[13px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'border-[#0f2147] text-[#0f2147]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-6">
          {tab === 'program' && (
            <div className="grid md:grid-cols-2 gap-6 text-sm">
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1">Tujuan Program</div>
                  <p className="text-slate-800 leading-relaxed">{program.objective || '—'}</p>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-500 mb-1">
                    Indikator Keberhasilan (KPI)
                  </div>
                  <p className="text-slate-800 leading-relaxed">{program.indicator || '—'}</p>
                </div>
              </div>

              <div className="space-y-3 border-t md:border-t-0 md:border-l border-[#eef2f7] pt-4 md:pt-0 md:pl-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-slate-500">Divisi Pengaju</div>
                    <div className="font-semibold text-[#0f2147] mt-0.5">{program.department}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Kategori Anggaran</div>
                    <div className="font-semibold text-[#0f2147] mt-0.5">{program.rabCategory}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Pola &amp; Frekuensi</div>
                    <div className="font-semibold text-[#0f2147] mt-0.5">
                      {program.executionType}
                      {program.executionType === 'Recurring' ? ` · ${program.frequency}` : ''}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Penanggung Jawab (PIC)</div>
                    <div className="font-semibold text-[#0f2147] mt-0.5">
                      {program.picName || '—'}
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <div className="text-xs text-slate-500 mb-1">
                    Bulan Eksekusi ({scheduled.length}x)
                  </div>
                  <div className="text-xs font-medium text-slate-700 leading-relaxed">
                    {scheduled.map((m) => monthLabel(m)).join(' · ') || '—'}
                  </div>
                </div>

                {program.timelineNote && (
                  <div className="pt-2">
                    <div className="text-xs text-slate-500 mb-1">Catatan Jadwal</div>
                    <div className="text-xs text-slate-700">{program.timelineNote}</div>
                  </div>
                )}
              </div>

              <section className="md:col-span-2 rounded-xl border border-[#e4e9f2] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0f2147]">
                  <Paperclip className="h-4 w-4 text-[#0f766e]" />
                  File Pendukung
                </div>
                {supportFilesLoading ? (
                  <p className="mt-2 text-xs text-slate-500">Memuat file pendukung…</p>
                ) : supportFilesError ? (
                  <p role="alert" className="mt-2 text-xs text-red-700">
                    {supportFilesError}
                  </p>
                ) : supportFiles.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">Belum ada file pendukung.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {supportFiles.map((file) => (
                      <li
                        key={`${file.name}-${file.createdAt}`}
                        className="flex items-center justify-between gap-3 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-800">
                            {file.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {file.size ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {file.previewUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewFile(file)}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#d6deeb] px-3 text-xs font-semibold text-[#0f2147] hover:bg-slate-50"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Preview
                            </button>
                          )}
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#d6deeb] px-3 text-xs font-semibold text-[#0f2147] hover:bg-slate-50"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Unduh
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {tab === 'rab' && (
            <>
              {/* Desktop RAB Table */}
              <div className="hidden md:block overflow-x-auto scroll-thin">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#e4e9f2] text-xs text-slate-500">
                      <th className="py-2.5 pr-4">Uraian &amp; Kategori</th>
                      <th className="py-2.5 px-3">Alokasi</th>
                      <th className="py-2.5 px-3 text-right">Qty</th>
                      <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                      <th className="py-2.5 pl-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2f7]">
                    {rabPagination.pageItems.map((item, idx) => {
                      const months = itemAllocationMonths(program, item);
                      const subtotal = calcItemTotal(program, item);
                      return (
                        <tr key={item.id ?? rabPagination.startItem + idx - 1}>
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-[#0f2147]">{item.name}</div>
                            <div className="text-xs text-slate-500">
                              {item.category}
                              {item.note ? ` · ${item.note}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                            {item.allocation === 'Setiap pelaksanaan'
                              ? `Setiap pelaksanaan (${months.length}x)`
                              : monthLabel(item.month)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                            {item.qty} {item.unit}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                            {formatMoney(item.unitPrice)}
                          </td>
                          <td className="py-3 pl-3 text-right font-mono-num font-semibold text-[#0f2147] whitespace-nowrap">
                            {formatMoney(subtotal)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-[#e4e9f2]">
                      <td colSpan={4} className="py-3 pr-4 text-right font-bold text-[#0f2147]">
                        Total RAB Program
                      </td>
                      <td className="py-3 pl-3 text-right font-mono-num text-base font-bold text-[#0f2147] whitespace-nowrap">
                        {formatMoney(originalTotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Mobile RAB Cards */}
              <div className="md:hidden divide-y divide-[#eef2f7]">
                {rabPagination.pageItems.map((item, idx) => {
                  const months = itemAllocationMonths(program, item);
                  const subtotal = calcItemTotal(program, item);
                  return (
                    <div key={item.id ?? rabPagination.startItem + idx - 1} className="py-3.5 first:pt-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#0f2147]">{item.name}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {item.category} ·{' '}
                            {item.allocation === 'Setiap pelaksanaan'
                              ? `Setiap pelaksanaan (${months.length}x)`
                              : monthLabel(item.month)}
                          </div>
                        </div>
                        <div className="font-mono-num text-sm font-bold text-[#0f2147] whitespace-nowrap shrink-0">
                          {formatMoney(subtotal)}
                        </div>
                      </div>
                      <div className="text-xs text-slate-600 font-mono-num">
                        {item.qty} {item.unit} × {formatMoney(item.unitPrice)}
                      </div>
                      {item.note && (
                        <div className="text-xs text-slate-500 leading-relaxed">{item.note}</div>
                      )}
                    </div>
                  );
                })}
                <div className="pt-3.5 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-[#0f2147]">Total RAB Program</span>
                  <span className="font-mono-num text-base font-bold text-[#0f2147]">
                    {formatMoney(originalTotal)}
                  </span>
                </div>
              </div>
              <TablePagination
                {...rabPagination}
                onPageChange={rabPagination.setPage}
                onPageSizeChange={rabPagination.setPageSize}
              />
            </>
          )}

          {tab === 'history' && (
            <div className="space-y-3">
              {program.logs.length === 0 ? (
                <p className="text-sm text-slate-500">Belum ada riwayat aktivitas.</p>
              ) : (
                program.logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-[#eef2f7] last:border-b-0"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#0f2147]">{log.action}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {log.actorName} · {log.actorRole} ({log.actorEmail})
                      </div>
                      {log.note && (
                        <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">{log.note}</p>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 font-mono-num whitespace-nowrap">
                      {formatDateTimeID(log.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* PDF Preview Modal */}
      {previewFile && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#09152f]/70 p-2 sm:p-5"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPreviewFile(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Preview ${previewFile.name}`}
            className="flex h-[calc(100dvh-1rem)] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl sm:h-[calc(100dvh-2.5rem)]"
          >
            <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <h2 className="min-w-0 truncate text-sm font-bold text-[#0f2147]">
                {previewFile.name}
              </h2>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={previewFile.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#0f2147] px-3 text-xs font-semibold text-white hover:bg-[#1a3469]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  aria-label="Tutup preview"
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>
            <iframe
              title={`Preview ${previewFile.name}`}
              src={previewFile.previewUrl || undefined}
              className="min-h-0 flex-1 bg-slate-100"
              referrerPolicy="no-referrer"
            />
            <p className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500">
              Jika preview tidak tampil di browser, unduh file untuk membukanya.
            </p>
          </section>
        </div>
      )}

      {/* BOD Decision Modal */}
      {bodModal && (
        <div className="fixed inset-0 z-50 bg-[#0c1b3a]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#0f2147]">
              {bodModal === 'approve'
                ? 'Setujui Pengajuan Program'
                : bodModal === 'delegate_finance'
                  ? 'Minta Tim Finance Merevisi Pengajuan'
                  : bodModal === 'revise_divisi'
                    ? 'Minta Revisi ke Divisi'
                    : 'Tolak Pengajuan Program'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {bodModal === 'approve'
                ? 'Program dan RAB akan disahkan sebagai Approved untuk Tahun Anggaran 2027 dan divisi akan menerima notifikasi.'
                : bodModal === 'delegate_finance'
                  ? 'Pengajuan akan masuk ke antrean Finance agar tim Finance merevisi detail program dan RAB sebelum dikembalikan ke BOD.'
                  : bodModal === 'revise_divisi'
                    ? 'Pengajuan akan dikembalikan ke divisi terkait untuk diperbaiki sesuai catatan Anda.'
                    : 'Pengajuan akan berstatus Ditolak BOD secara final. Sertakan alasan penolakan yang jelas.'}
            </p>

            {bodError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {bodError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {bodModal === 'approve'
                  ? 'Catatan Persetujuan (Opsional)'
                  : bodModal === 'delegate_finance'
                    ? 'Instruksi Revisi untuk Finance *'
                    : bodModal === 'revise_divisi'
                      ? 'Catatan Revisi untuk Divisi *'
                      : 'Alasan Penolakan *'}
              </label>
              <textarea
                rows={4}
                value={bodNote}
                onChange={(e) => setBodNote(e.target.value)}
                placeholder={
                  bodModal === 'delegate_finance'
                    ? 'Contoh: Review harga satuan vendor dan sesuaikan jadwal pelaksanaan ke Q3.'
                    : 'Tuliskan catatan atau arahan BOD di sini…'
                }
                className="w-full px-3.5 py-2.5 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={bodBusy}
                onClick={() => setBodModal(null)}
                className="px-4 py-2 rounded-lg border border-[#d6deeb] text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={bodBusy}
                onClick={handleBodSubmit}
                className={`px-4 py-2 rounded-lg text-white text-sm font-semibold disabled:opacity-60 ${
                  bodModal === 'approve'
                    ? 'bg-[#0f766e] hover:bg-[#0d645d]'
                    : bodModal === 'reject'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-[#0f2147] hover:bg-[#1a3469]'
                }`}
              >
                {bodBusy ? 'Menyimpan…' : 'Konfirmasi Keputusan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Draft Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-[#0c1b3a]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#0f2147]">Hapus Draft Program?</h3>
            <p className="text-sm text-slate-600">
              Draft <strong>{program.name}</strong> akan dihapus permanen beserta rincian RAB-nya.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setConfirmDelete(false)}
                className="px-4 py-2 rounded-lg border border-[#d6deeb] text-sm font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={async () => {
                  setDeleteBusy(true);
                  try {
                    await onDeleteDraft(program.id);
                    onBack();
                  } finally {
                    setDeleteBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700"
              >
                {deleteBusy ? 'Menghapus…' : 'Hapus Draft'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
