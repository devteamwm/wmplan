import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Copy,
  Edit3,
  Eye,
  Plus,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import {
  calcProgramTotal,
  calcQuarter,
  formatMoney,
  formatShortMoney,
  monthLabel,
  type AppUser,
  type MasterDataMap,
  type ProgramRecord,
} from '../shared/planning.ts';
import { StatusText } from './StatusText.tsx';
import { TablePagination, useTablePagination } from './TablePagination.tsx';

interface ProgramsViewProps {
  user: AppUser;
  programs: ProgramRecord[];
  masters: MasterDataMap;
  initialStatusFilter?: string;
  onClearInitialFilter?: () => void;
  onOpenProgram: (id: number, tab?: 'program' | 'rab' | 'history') => void;
  onNewProgram: () => void;
  onEditProgram: (program: ProgramRecord) => void;
  onDuplicateProgram: (program: ProgramRecord) => void;
  onDeleteDraft: (id: number) => Promise<void>;
  onBulkApprove: (ids: number[]) => Promise<void>;
}

const QUARTERS = ['Semua', 'Q1', 'Q2', 'Q3', 'Q4'] as const;

export const ProgramsView: React.FC<ProgramsViewProps> = ({
  user,
  programs,
  masters,
  initialStatusFilter,
  onClearInitialFilter,
  onOpenProgram,
  onNewProgram,
  onEditProgram,
  onDuplicateProgram,
  onDeleteDraft,
  onBulkApprove,
}) => {
  const defaultStatus = useMemo(() => {
    if (initialStatusFilter) return initialStatusFilter;
    if (user.role === 'Finance') return 'Finance_Review';
    return 'Semua';
  }, [initialStatusFilter, user.role]);

  const [search, setSearch] = useState('');
  const [quarter, setQuarter] = useState<(typeof QUARTERS)[number]>('Semua');
  const [statusFilter, setStatusFilter] = useState<string>(defaultStatus);
  const [deptFilter, setDeptFilter] = useState<string>('Semua');
  const departmentOptions =
    user.role === 'Divisi'
      ? user.departments.length > 0
        ? user.departments
        : user.department
          ? [user.department]
          : []
      : masters.depts;
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ProgramRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Sync if navigated from dashboard with a specific filter
  React.useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      onClearInitialFilter?.();
    }
  }, [initialStatusFilter, onClearInitialFilter]);

  const counts = useMemo(() => {
    const map = {
      all: programs.length,
      draft: 0,
      submitted: 0,
      financeReview: 0,
      financeRevised: 0,
      revision: 0,
      approved: 0,
      rejected: 0,
      needsBod: 0,
    };
    for (const p of programs) {
      if (p.status === 'Draft') map.draft++;
      if (p.status === 'Submitted') {
        map.submitted++;
        map.needsBod++;
      }
      if (p.status === 'Finance_Review') map.financeReview++;
      if (p.status === 'Finance_Revised') {
        map.financeRevised++;
        map.needsBod++;
      }
      if (p.status === 'Revision') map.revision++;
      if (p.status === 'Approved') map.approved++;
      if (p.status === 'Rejected') map.rejected++;
    }
    return map;
  }, [programs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return programs.filter((p) => {
      if (quarter !== 'Semua' && calcQuarter(p) !== quarter) return false;
      if (deptFilter !== 'Semua' && p.department !== deptFilter) return false;

      if (statusFilter === 'NeedsBOD') {
        if (!['Submitted', 'Finance_Revised'].includes(p.status)) return false;
      } else if (statusFilter !== 'Semua' && p.status !== statusFilter) {
        return false;
      }

      if (q) {
        const hay = `${p.code} ${p.name} ${p.department} ${p.category} ${p.picName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [programs, quarter, deptFilter, statusFilter, search]);
  const pagination = useTablePagination(filtered);

  const eligibleForBulk = useMemo(
    () =>
      filtered.filter((p) =>
        ['Submitted', 'Finance_Revised', 'Finance_Review'].includes(p.status),
      ),
    [filtered],
  );

  const selectedEligibleIds = useMemo(
    () => selectedIds.filter((id) => eligibleForBulk.some((p) => p.id === id)),
    [selectedIds, eligibleForBulk],
  );

  const allEligibleSelected =
    eligibleForBulk.length > 0 && selectedEligibleIds.length === eligibleForBulk.length;

  const toggleAll = () => {
    if (allEligibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(eligibleForBulk.map((p) => p.id));
    }
  };

  const toggleOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleBulkApprove = async () => {
    if (selectedEligibleIds.length === 0) return;
    setBulkBusy(true);
    try {
      await onBulkApprove(selectedEligibleIds);
      setSelectedIds([]);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleteBusy(true);
    try {
      await onDeleteDraft(confirmDelete.id);
      setConfirmDelete(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const quickTabs = useMemo(() => {
    if (user.role === 'Divisi') {
      return [
        { key: 'Semua', label: `Semua (${counts.all})` },
        { key: 'Draft', label: `Draft (${counts.draft})` },
        { key: 'Revision', label: `Perlu Revisi (${counts.revision})` },
        { key: 'Submitted', label: `Menunggu BOD (${counts.submitted})` },
        { key: 'Finance_Review', label: `Di Finance (${counts.financeReview})` },
        { key: 'Approved', label: `Disetujui (${counts.approved})` },
        { key: 'Rejected', label: `Ditolak (${counts.rejected})` },
      ];
    }
    if (user.role === 'Finance') {
      return [
        { key: 'Finance_Review', label: `Antrean Revisi BOD (${counts.financeReview})` },
        { key: 'Finance_Revised', label: `Sudah Direvisi (${counts.financeRevised})` },
        { key: 'Semua', label: `Semua Pengajuan (${counts.all})` },
        { key: 'Approved', label: `Approved (${counts.approved})` },
      ];
    }
    return [
      { key: 'Semua', label: `Semua (${counts.all})` },
      { key: 'Draft', label: `Draft (${counts.draft})` },
      { key: 'NeedsBOD', label: `Siap Review BOD (${counts.needsBod})` },
      { key: 'Finance_Review', label: `Di Finance (${counts.financeReview})` },
      { key: 'Revision', label: `Revisi Divisi (${counts.revision})` },
      { key: 'Approved', label: `Approved (${counts.approved})` },
      { key: 'Rejected', label: `Rejected (${counts.rejected})` },
    ];
  }, [user.role, counts]);

  const totalFilteredBudget = useMemo(
    () => filtered.reduce((acc, p) => acc + calcProgramTotal(p), 0),
    [filtered],
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2147] tracking-tight">
            {user.role === 'Divisi'
              ? `Pengajuan Program · ${user.departments.join(', ') || user.department || '—'}`
              : user.role === 'Finance'
                ? 'Antrean Revisi & Daftar Pengajuan'
                : 'Seluruh Pengajuan Program 2027'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {user.role === 'Divisi'
              ? 'Kelola draft, kirim pengajuan baru, serta pantau revisi atau persetujuan dari BOD.'
              : user.role === 'Finance'
                ? 'Tinjau permintaan revisi dari BOD, koreksi detail RAB divisi, lalu kirim kembali ke BOD.'
                : 'Tinjau seluruh pengajuan lintas divisi untuk persetujuan langsung, delegasi revisi Finance, revisi Divisi, atau penolakan.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === 'BOD' && selectedEligibleIds.length > 0 && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkApprove}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#0d645d] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <CheckSquare className="w-4 h-4 shrink-0" />
              <span>
                {bulkBusy
                  ? 'Memproses…'
                  : `Approve Terpilih (${selectedEligibleIds.length})`}
              </span>
            </button>
          )}
          {user.role === 'Divisi' && (
            <button
              type="button"
              onClick={onNewProgram}
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#0f2147] text-white text-sm font-semibold hover:bg-[#1a3469] transition-colors whitespace-nowrap w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Ajukan Program Baru</span>
            </button>
          )}
        </div>
      </div>

      {/* Role-Specific Context Strip */}
      {user.role === 'Finance' && counts.financeReview > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-teal-50/70 border border-teal-200 text-sm text-teal-950">
          <div>
            <span className="font-semibold">
              {counts.financeReview} pengajuan menunggu revisi RAB dari tim Finance
            </span>{' '}
            <span className="text-teal-800">
              berdasarkan instruksi BOD. Klik pengajuan untuk membuka workspace koreksi RAB.
            </span>
          </div>
          {statusFilter !== 'Finance_Review' && (
            <button
              type="button"
              onClick={() => setStatusFilter('Finance_Review')}
              className="text-xs font-semibold text-[#0f766e] hover:underline whitespace-nowrap text-left"
            >
              Tampilkan Antrean Revisi →
            </button>
          )}
        </div>
      )}

      {user.role === 'Divisi' && counts.revision > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-sm text-amber-950">
          <div>
            <span className="font-semibold">
              {counts.revision} pengajuan memerlukan revisi dari divisi Anda.
            </span>{' '}
            <span className="text-amber-800">
              Buka detail pengajuan untuk membaca catatan reviewer lalu ajukan ulang.
            </span>
          </div>
          {statusFilter !== 'Revision' && (
            <button
              type="button"
              onClick={() => setStatusFilter('Revision')}
              className="text-xs font-semibold text-amber-800 hover:underline whitespace-nowrap text-left"
            >
              Lihat Revisi →
            </button>
          )}
        </div>
      )}

      {/* Main Workspace Card */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        {/* Status Underline Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto scroll-thin border-b border-[#e4e9f2] px-3 sm:px-4 pt-1.5">
          {quickTabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`min-h-[42px] px-3 py-2 text-[13px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#0f2147] text-[#0f2147]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Filter Bar */}
        <div className="p-3.5 sm:p-4 border-b border-[#e4e9f2] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 flex-1">
            <div className="relative w-full lg:max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode, nama program, kategori, atau PIC…"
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

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
            <div className="inline-flex items-center border border-[#d6deeb] rounded-lg p-0.5 bg-[#f7f9fc] overflow-x-auto max-w-full">
              {QUARTERS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuarter(q)}
                  className={`min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    quarter === q
                      ? 'bg-[#0f2147] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="text-xs text-slate-500 font-medium whitespace-nowrap">
              {filtered.length} program ·{' '}
              <span className="font-mono-num font-semibold text-[#0f2147]">
                {formatShortMoney(totalFilteredBudget)}
              </span>
            </div>
          </div>
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <div className="p-10 sm:p-12 text-center">
            <p className="text-sm font-semibold text-[#0f2147]">
              Tidak ada pengajuan yang cocok dengan filter saat ini
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {user.role === 'Divisi'
                ? 'Ubah filter pencarian atau mulai buat pengajuan program baru untuk divisi Anda.'
                : 'Coba pilih tab status lain atau hapus kata kunci pencarian.'}
            </p>
            {user.role === 'Divisi' && (
              <button
                type="button"
                onClick={onNewProgram}
                className="mt-4 inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469]"
              >
                <Plus className="w-3.5 h-3.5" />
                Buat Program Baru
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto scroll-thin">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e4e9f2] bg-[#f8fafd] text-[11.5px] font-semibold text-slate-500">
                    {user.role === 'BOD' && (
                      <th className="py-3 pl-4 pr-2 w-9">
                        <button
                          type="button"
                          onClick={toggleAll}
                          disabled={eligibleForBulk.length === 0}
                          title="Pilih semua yang siap disetujui"
                          className="text-slate-500 hover:text-[#0f2147] disabled:opacity-30"
                        >
                          {allEligibleSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#0f2147]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </th>
                    )}
                    <th className="py-3 px-4">Program &amp; Divisi</th>
                    <th className="py-3 px-3">Periode</th>
                    <th className="py-3 px-3 text-right">Total RAB</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2f7] text-sm">
                  {pagination.pageItems.map((p) => {
                    const total = calcProgramTotal(p);
                    const canBulk = ['Submitted', 'Finance_Revised', 'Finance_Review'].includes(
                      p.status,
                    );
                    const checked = selectedEligibleIds.includes(p.id);
                    const canDivisiEdit =
                      (user.role === 'Divisi' && ['Draft', 'Revision'].includes(p.status)) ||
                      user.role === 'Superadmin' ||
                      user.isAdmin;

                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-[#f9fbff] transition-colors group"
                      >
                        {user.role === 'BOD' && (
                          <td className="py-3.5 pl-4 pr-2 align-top">
                            {canBulk ? (
                              <button
                                type="button"
                                onClick={() => toggleOne(p.id)}
                                className="mt-0.5 text-slate-400 hover:text-[#0f2147]"
                              >
                                {checked ? (
                                  <CheckSquare className="w-4 h-4 text-[#0f2147]" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                            ) : (
                              <span className="block w-4 h-4" />
                            )}
                          </td>
                        )}
                        <td className="py-3.5 px-4 align-top">
                          <button
                            type="button"
                            onClick={() => onOpenProgram(p.id)}
                            className="text-left font-semibold text-[#0f2147] hover:text-[#1e408a] transition-colors"
                          >
                            {p.name}
                          </button>
                          <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span className="font-mono-num">{p.code}</span>
                            <span>·</span>
                            <span className="font-medium text-slate-700">{p.department}</span>
                            <span>·</span>
                            <span>{p.category}</span>
                            <span>·</span>
                            <span>PIC: {p.picName || '—'}</span>
                          </div>
                          {p.lastRevisionNote &&
                            ['Revision', 'Finance_Review', 'Finance_Revised', 'Rejected'].includes(
                              p.status,
                            ) && (
                              <p className="text-xs text-slate-600 mt-1.5 line-clamp-1">
                                <span className="font-semibold text-slate-700">
                                  Catatan {p.lastRevisionRole || 'Reviewer'}:
                                </span>{' '}
                                {p.lastRevisionNote}
                              </p>
                            )}
                        </td>
                        <td className="py-3.5 px-3 align-top whitespace-nowrap">
                          <div className="text-xs font-semibold text-slate-700">
                            {calcQuarter(p)} · {p.executionType}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {monthLabel(p.startDate.slice(0, 7))} –{' '}
                            {monthLabel(p.endDate.slice(0, 7))}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 align-top text-right whitespace-nowrap">
                          <div className="font-mono-num font-semibold text-[#0f2147]">
                            {formatMoney(total)}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {p.items.length} item · {p.rabCategory}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 align-top">
                          <StatusText status={p.status} compact />
                          {p.submittedDate && (
                            <div className="text-[11px] text-slate-400 mt-0.5 font-mono-num">
                              Diajukan {p.submittedDate}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenProgram(p.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#d6deeb] text-xs font-semibold text-[#0f2147] hover:bg-[#f2f5fa] transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>
                                {user.role === 'Finance' && p.status === 'Finance_Review'
                                  ? 'Revisi RAB'
                                  : user.role === 'BOD' &&
                                      ['Submitted', 'Finance_Revised'].includes(p.status)
                                    ? 'Tinjau'
                                    : 'Detail'}
                              </span>
                            </button>

                            {canDivisiEdit && (
                              <button
                                type="button"
                                onClick={() => onEditProgram(p)}
                                title="Edit Program"
                                className="p-1.5 rounded-md border border-[#d6deeb] text-slate-600 hover:text-[#0f2147] hover:bg-[#f2f5fa]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {user.role === 'Divisi' && (
                              <button
                                type="button"
                                onClick={() => onDuplicateProgram(p)}
                                title="Duplikat ke Draft Baru"
                                className="p-1.5 rounded-md border border-[#d6deeb] text-slate-600 hover:text-[#0f2147] hover:bg-[#f2f5fa]"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {user.role === 'Divisi' && p.status === 'Draft' && (
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(p)}
                                title="Hapus Draft"
                                className="p-1.5 rounded-md border border-red-200 text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Responsive List */}
            <div className="md:hidden divide-y divide-[#eef2f7]">
              {user.role === 'BOD' && eligibleForBulk.length > 0 && (
                <div className="px-4 py-2.5 bg-[#f8fafd] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#0f2147] min-h-[36px]"
                  >
                    {allEligibleSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#0f2147]" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400" />
                    )}
                    <span>
                      {allEligibleSelected
                        ? 'Batal pilih semua'
                        : `Pilih semua siap review (${eligibleForBulk.length})`}
                    </span>
                  </button>
                  {selectedEligibleIds.length > 0 && (
                    <span className="text-xs font-semibold text-[#0f766e]">
                      {selectedEligibleIds.length} dipilih
                    </span>
                  )}
                </div>
              )}

              {pagination.pageItems.map((p) => {
                const total = calcProgramTotal(p);
                const canBulk = ['Submitted', 'Finance_Revised', 'Finance_Review'].includes(
                  p.status,
                );
                const checked = selectedEligibleIds.includes(p.id);
                const canDivisiEdit =
                  (user.role === 'Divisi' && ['Draft', 'Revision'].includes(p.status)) ||
                  user.role === 'Superadmin' ||
                  user.isAdmin;

                return (
                  <div key={p.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {user.role === 'BOD' && canBulk && (
                          <button
                            type="button"
                            onClick={() => toggleOne(p.id)}
                            aria-label={`Pilih ${p.name}`}
                            className="mt-0.5 text-slate-400 hover:text-[#0f2147] shrink-0"
                          >
                            {checked ? (
                              <CheckSquare className="w-4 h-4 text-[#0f2147]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenProgram(p.id)}
                          className="text-left font-semibold text-sm text-[#0f2147] leading-snug"
                        >
                          {p.name}
                        </button>
                      </div>
                      <StatusText status={p.status} compact />
                    </div>

                    <div className="text-xs text-slate-500 leading-relaxed">
                      <span className="font-mono-num">{p.code}</span> ·{' '}
                      <span className="font-medium text-slate-700">{p.department}</span> ·{' '}
                      {p.category} · {calcQuarter(p)} ({monthLabel(p.startDate.slice(0, 7))} –{' '}
                      {monthLabel(p.endDate.slice(0, 7))})
                    </div>

                    <div className="text-xs text-slate-500">
                      PIC: <span className="text-slate-700 font-medium">{p.picName || '—'}</span> ·{' '}
                      {p.items.length} item RAB
                    </div>

                    {p.lastRevisionNote &&
                      ['Revision', 'Finance_Review', 'Finance_Revised', 'Rejected'].includes(
                        p.status,
                      ) && (
                        <p className="text-xs text-slate-600 line-clamp-2 pt-0.5">
                          <span className="font-semibold text-slate-700">
                            Catatan {p.lastRevisionRole || 'Reviewer'}:
                          </span>{' '}
                          {p.lastRevisionNote}
                        </p>
                      )}

                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#f1f5f9]">
                      <div className="font-mono-num text-sm font-bold text-[#0f2147]">
                        {formatMoney(total)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenProgram(p.id)}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0f2147] text-white text-xs font-semibold whitespace-nowrap"
                        >
                          {user.role === 'Finance' && p.status === 'Finance_Review'
                            ? 'Revisi RAB'
                            : user.role === 'BOD' &&
                                ['Submitted', 'Finance_Revised'].includes(p.status)
                              ? 'Tinjau'
                              : 'Detail'}
                        </button>
                        {canDivisiEdit && (
                          <button
                            type="button"
                            onClick={() => onEditProgram(p)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700"
                          >
                            Edit
                          </button>
                        )}
                        {user.role === 'Divisi' && (
                          <button
                            type="button"
                            onClick={() => onDuplicateProgram(p)}
                            className="min-h-[38px] w-[38px] inline-flex items-center justify-center rounded-lg border border-[#d6deeb] text-slate-600"
                            aria-label="Duplikat Program"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {user.role === 'Divisi' && p.status === 'Draft' && (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(p)}
                            className="min-h-[38px] w-[38px] inline-flex items-center justify-center rounded-lg border border-red-200 text-red-600"
                            aria-label="Hapus Draft"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <TablePagination {...pagination} onPageChange={pagination.setPage} onPageSizeChange={pagination.setPageSize} />
          </>
        )}
      </div>

      {/* Delete Draft Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-[#0c1b3a]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#0f2147]">Hapus Draft Program?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Draft <strong>{confirmDelete.name}</strong> ({confirmDelete.code}) beserta seluruh
              rincian item RAB di dalamnya akan dihapus permanen.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-lg border border-[#d6deeb] text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60"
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
