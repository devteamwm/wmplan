import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, GripVertical, Search } from 'lucide-react';
import {
  MONTHS_2027,
  MONTH_SHORT_ID,
  calcProgramTotal,
  calcQuarter,
  formatShortMoney,
  periodMonths,
  scheduleMonths,
  type AppUser,
  type MasterDataMap,
  type ProgramRecord,
} from '../shared/planning.ts';
import { downloadExport } from '../lib/export.ts';
import { StatusText } from './StatusText.tsx';
import { TablePagination, useTablePagination } from './TablePagination.tsx';

interface TimelineGanttViewProps {
  user: AppUser;
  programs: ProgramRecord[];
  masters: MasterDataMap;
  onOpenProgram: (id: number) => void;
  onMoveTimeline: (id: number, targetMonth: number) => Promise<void>;
  onQuickBodRevision: (id: number, note: string) => Promise<void>;
}

const QUARTER_GROUPS = [
  { label: 'Q1', months: [0, 1, 2] },
  { label: 'Q2', months: [3, 4, 5] },
  { label: 'Q3', months: [6, 7, 8] },
  { label: 'Q4', months: [9, 10, 11] },
];

export const TimelineGanttView: React.FC<TimelineGanttViewProps> = ({
  user,
  programs,
  masters,
  onOpenProgram,
  onMoveTimeline,
  onQuickBodRevision,
}) => {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('Semua');
  const [quarterFilter, setQuarterFilter] = useState('Semua');
  const departmentOptions =
    user.role === 'Divisi'
      ? user.departments.length > 0
        ? user.departments
        : user.department
          ? [user.department]
          : []
      : masters.depts;
  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [movingId, setMovingId] = useState<number | null>(null);
  const [revModal, setRevModal] = useState<ProgramRecord | null>(null);
  const [revNote, setRevNote] = useState('');
  const [revBusy, setRevBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return programs
      .filter((p) => {
        if (deptFilter !== 'Semua' && p.department !== deptFilter) return false;
        if (quarterFilter !== 'Semua' && calcQuarter(p) !== quarterFilter) return false;
        if (q) {
          const hay = `${p.code} ${p.name} ${p.department} ${p.picName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [programs, deptFilter, quarterFilter, search]);
  const pagination = useTablePagination(filtered);

  const handleDropMonth = async (programId: number, targetMonthIdx: number) => {
    setDraggedId(null);
    setMovingId(programId);
    try {
      await onMoveTimeline(programId, targetMonthIdx + 1);
    } finally {
      setMovingId(null);
    }
  };

  const handleQuickRevSubmit = async () => {
    if (!revModal || !revNote.trim()) return;
    setRevBusy(true);
    try {
      await onQuickBodRevision(revModal.id, revNote.trim());
      setRevModal(null);
      setRevNote('');
    } finally {
      setRevBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2147] tracking-tight">
            Gantt Chart Bulanan 2027
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {user.role === 'Divisi'
              ? 'Tarik blok bulan awal atau pilih bulan target untuk menggeser jadwal Draft / Revisi divisi Anda.'
              : 'Visualisasi sebaran jadwal eksekusi program kerja sepanjang Q1–Q4 tahun 2027.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => downloadExport(filtered, 'Semua status', 'csv')}
          className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg border border-[#d6deeb] bg-white text-xs font-semibold text-[#0f2147] hover:bg-slate-50 self-start sm:self-auto whitespace-nowrap"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Export Jadwal CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 flex-1">
          <div className="relative w-full lg:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari program atau divisi…"
              className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 whitespace-nowrap">
            Filter Divisi
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter Divisi"
              className="min-h-[40px] px-3 py-2 text-sm border border-[#d6deeb] rounded-lg bg-white text-slate-700 focus:outline-none focus:border-[#0f2147]"
            >
              <option value="Semua">Semua Divisi</option>
              {departmentOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="inline-flex items-center border border-[#d6deeb] rounded-lg p-0.5 bg-[#f7f9fc] self-start lg:self-auto overflow-x-auto max-w-full">
          {['Semua', 'Q1', 'Q2', 'Q3', 'Q4'].map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuarterFilter(q)}
              className={`min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                quarterFilter === q
                  ? 'bg-[#0f2147] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Gantt Grid */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        {/* Legend Strip */}
        <div className="px-4 py-2.5 border-b border-[#e4e9f2] bg-[#fafbfd] flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-600">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0f766e]" />
              Disetujui
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0f2147]" />
              Menunggu / Review
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-teal-600" />
              Revisi Finance
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" />
              Revisi Divisi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-200" />
              Ditolak
            </span>
          </div>
          <span className="text-slate-500 font-medium whitespace-nowrap">
            {filtered.length} program · Geser horizontal untuk melihat Jan–Des
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Tidak ada jadwal program untuk filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full min-w-[940px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#e4e9f2] bg-[#f8fafd] text-[11px] font-bold text-slate-500">
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-20 bg-[#f8fafd] py-3 px-3.5 sm:px-4 w-[200px] sm:w-[270px] border-r border-[#e4e9f2] shadow-[2px_0_4px_-2px_rgba(15,33,71,0.08)]"
                  >
                    Program Kerja &amp; Anggaran
                  </th>
                  {QUARTER_GROUPS.map((g) => (
                    <th
                      key={g.label}
                      colSpan={3}
                      className="py-1.5 text-center border-r border-[#e4e9f2] last:border-r-0 text-[#0f2147]"
                    >
                      {g.label} 2027
                    </th>
                  ))}
                  <th rowSpan={2} className="py-3 px-3 w-[130px] text-right border-l border-[#e4e9f2]">
                    Kontrol
                  </th>
                </tr>
                <tr className="border-b border-[#e4e9f2] bg-[#f8fafd] text-[11px] font-semibold text-slate-500">
                  {MONTH_SHORT_ID.map((m, i) => (
                    <th
                      key={m}
                      className={`py-2 text-center w-[46px] ${
                        i % 3 === 2 ? 'border-r border-[#e4e9f2]' : ''
                      }`}
                    >
                      {m}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f7] text-xs">
                {pagination.pageItems.map((p) => {
                  const spanMonths = new Set(periodMonths(p));
                  const execMonths = new Set(scheduleMonths(p));
                  const startM = Number(p.startDate.slice(5, 7));
                  const canMove =
                    user.role === 'Divisi' && ['Draft', 'Revision'].includes(p.status);
                  const canBodRev =
                    user.role === 'BOD' &&
                    ['Submitted', 'Finance_Revised', 'Finance_Review'].includes(p.status);

                  return (
                    <tr key={p.id} className="group hover:bg-[#f9fbff]">
                      <td className="sticky left-0 z-10 bg-white group-hover:bg-[#f9fbff] py-3 px-3.5 sm:px-4 border-r border-[#eef2f7] shadow-[2px_0_4px_-2px_rgba(15,33,71,0.08)] max-w-[200px] sm:max-w-[270px]">
                        <button
                          type="button"
                          onClick={() => onOpenProgram(p.id)}
                          className="text-left font-semibold text-[#0f2147] hover:text-[#1e408a] line-clamp-1"
                        >
                          {p.name}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                          <span className="truncate max-w-[90px] sm:max-w-none">{p.department}</span>
                          <span>·</span>
                          <span className="font-mono-num font-semibold text-slate-700 whitespace-nowrap">
                            {formatShortMoney(calcProgramTotal(p))}
                          </span>
                          <span className="hidden sm:inline">·</span>
                          <span className="hidden sm:inline">
                            <StatusText status={p.status} compact />
                          </span>
                        </div>
                      </td>

                      {MONTHS_2027.map((ym, mIdx) => {
                        const inSpan = spanMonths.has(ym);
                        const isExec = execMonths.has(ym);
                        const isLead = mIdx + 1 === startM;

                        const barColor =
                          p.status === 'Approved'
                            ? isExec
                              ? 'bg-[#0f766e]'
                              : 'bg-teal-100'
                            : p.status === 'Rejected'
                              ? 'bg-red-200'
                              : p.status === 'Revision'
                                ? isExec
                                  ? 'bg-amber-600'
                                  : 'bg-amber-100'
                                : p.status === 'Finance_Review'
                                  ? isExec
                                    ? 'bg-teal-600'
                                    : 'bg-teal-100'
                                  : isExec
                                    ? 'bg-[#0f2147]'
                                    : 'bg-blue-100';

                        return (
                          <td
                            key={ym}
                            onDragOver={(e) => {
                              if (canMove && draggedId === p.id) {
                                e.preventDefault();
                              }
                            }}
                            onDrop={(e) => {
                              if (canMove && draggedId === p.id) {
                                e.preventDefault();
                                handleDropMonth(p.id, mIdx);
                              }
                            }}
                            className={`p-1 text-center align-middle ${
                              mIdx % 3 === 2 ? 'border-r border-[#eef2f7]' : ''
                            } ${
                              draggedId === p.id && canMove
                                ? 'bg-blue-50/40 cursor-copy'
                                : ''
                            }`}
                          >
                            {inSpan ? (
                              <div
                                draggable={canMove && isLead}
                                onDragStart={() => {
                                  if (canMove && isLead) setDraggedId(p.id);
                                }}
                                onDragEnd={() => setDraggedId(null)}
                                title={`${p.name} · ${MONTH_SHORT_ID[mIdx]} 2027${
                                  canMove && isLead ? ' (Tarik untuk geser bulan mulai)' : ''
                                }`}
                                className={`h-6 rounded flex items-center justify-center ${barColor} ${
                                  canMove && isLead ? 'cursor-grab active:cursor-grabbing' : ''
                                }`}
                              >
                                {canMove && isLead && (
                                  <GripVertical className="w-3 h-3 text-white/90" />
                                )}
                              </div>
                            ) : (
                              <div className="h-6" />
                            )}
                          </td>
                        );
                      })}

                      <td className="py-2.5 px-3 border-l border-[#eef2f7] text-right">
                        {canMove ? (
                          <select
                            disabled={movingId === p.id}
                            value={startM}
                            onChange={(e) => handleDropMonth(p.id, Number(e.target.value) - 1)}
                            aria-label={`Ubah bulan mulai ${p.name}`}
                            className="px-2 py-1 text-[11px] font-semibold border border-[#d6deeb] rounded bg-white text-[#0f2147]"
                          >
                            {MONTH_SHORT_ID.map((m, idx) => (
                              <option key={m} value={idx + 1}>
                                Mulai {m}
                              </option>
                            ))}
                          </select>
                        ) : canBodRev ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRevModal(p);
                              setRevNote('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                          >
                            <AlertTriangle className="w-3 h-3" />
                            <span>Minta Revisi</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenProgram(p.id)}
                            className="text-[11px] font-semibold text-[#1e408a] hover:underline"
                          >
                            Detail
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <TablePagination
              {...pagination}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
            />
          </div>
        )}
      </div>

      {/* Quick BOD Revision Modal */}
      {revModal && (
        <div className="fixed inset-0 z-50 bg-[#0c1b3a]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0f2147]">
              Minta Revisi Jadwal / Pengajuan
            </h3>
            <p className="text-xs text-slate-600">
              Program <strong>{revModal.name}</strong> ({revModal.department}) akan dikembalikan ke
              Divisi untuk penyesuaian.
            </p>
            <textarea
              rows={3}
              value={revNote}
              onChange={(e) => setRevNote(e.target.value)}
              placeholder="Contoh: Mohon geser jadwal ke Q3 agar beban kas Q2 lebih seimbang."
              className="w-full px-3 py-2 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={revBusy}
                onClick={() => setRevModal(null)}
                className="px-3.5 py-2 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={revBusy || !revNote.trim()}
                onClick={handleQuickRevSubmit}
                className="px-4 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] disabled:opacity-60"
              >
                {revBusy ? 'Mengirim…' : 'Kirim Permintaan Revisi'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
