import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import {
  calcProgramTotal,
  departmentGroup,
  formatDateTimeID,
  formatMoney,
  formatPct,
  isBudgetIncludedStatus,
  type AppUser,
  type EmployeeRecord,
  type MasterDataMap,
  type ProgramLog,
  type ProgramRecord,
} from '../shared/planning.ts';
import { downloadExport } from '../lib/export.ts';
import { StatusText } from './StatusText.tsx';
import { TablePagination, useTablePagination } from './TablePagination.tsx';

/* -------------------------------------------------------------------------- */
/* 1. Scorecard & Recap View                                                  */
/* -------------------------------------------------------------------------- */
interface ScorecardViewProps {
  user: AppUser;
  programs: ProgramRecord[];
  onOpenProgram: (id: number) => void;
}

export const ScorecardView: React.FC<ScorecardViewProps> = ({
  user,
  programs,
  onOpenProgram,
}) => {
  const [scope, setScope] = useState<'Diajukan' | 'Semua status'>('Diajukan');

  const scopedPrograms = useMemo(
    () =>
      scope === 'Semua status'
        ? programs
        : programs.filter((p) => isBudgetIncludedStatus(p.status)),
    [programs, scope],
  );

  const deptSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        dept: string;
        group: string;
        count: number;
        approvedCount: number;
        revisionCount: number;
        totalBudget: number;
        approvedBudget: number;
      }
    >();

    for (const p of scopedPrograms) {
      const total = calcProgramTotal(p);
      const cur = map.get(p.department) ?? {
        dept: p.department,
        group: departmentGroup(p.department),
        count: 0,
        approvedCount: 0,
        revisionCount: 0,
        totalBudget: 0,
        approvedBudget: 0,
      };
      cur.count += 1;
      cur.totalBudget += total;
      if (p.status === 'Approved') {
        cur.approvedCount += 1;
        cur.approvedBudget += total;
      }
      if (p.status === 'Revision' || p.status === 'Finance_Review') {
        cur.revisionCount += 1;
      }
      map.set(p.department, cur);
    }

    return [...map.values()].sort((a, b) => b.totalBudget - a.totalBudget);
  }, [scopedPrograms]);

  const grandTotal = useMemo(
    () => deptSummary.reduce((sum, r) => sum + r.totalBudget, 0),
    [deptSummary],
  );
  const departmentPagination = useTablePagination(deptSummary);
  const programPagination = useTablePagination(scopedPrograms);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2147] tracking-tight">
            Scorecard &amp; Rekapitulasi Anggaran 2027
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {user.role === 'Divisi'
              ? `Rekapitulasi program dan realisasi persetujuan anggaran untuk ${user.departments.join(', ') || user.department || '—'}.`
              : 'Ringkasan pengajuan per divisi, proporsi anggaran, dan ekspor laporan Excel / CSV.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center border border-[#d6deeb] rounded-lg p-0.5 bg-white">
            {(['Diajukan', 'Semua status'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScope(s)}
                className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  scope === s ? 'bg-[#0f2147] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s === 'Diajukan' ? 'Anggaran Aktif' : 'Semua Status'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => downloadExport(programs, scope, 'xlsx')}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => downloadExport(programs, scope, 'csv')}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#d6deeb] bg-white text-xs font-semibold text-[#0f2147] hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Recap per Division */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-[#e4e9f2] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#0f2147]">Rekapitulasi per Divisi</h2>
          <span className="text-xs text-slate-500 font-mono-num">
            Total: <strong className="text-[#0f2147]">{formatMoney(grandTotal)}</strong>
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto scroll-thin">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#e4e9f2] bg-[#f8fafd] text-xs text-slate-500">
                <th className="py-3 px-5">Divisi &amp; Grup</th>
                <th className="py-3 px-3 text-right">Program</th>
                <th className="py-3 px-3 text-right">Approved</th>
                <th className="py-3 px-3 text-right">Total RAB</th>
                <th className="py-3 px-3 text-right">Disetujui (Rp)</th>
                <th className="py-3 px-5 text-right">Porsi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f7]">
              {deptSummary.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                    Belum ada data pengajuan untuk ditampilkan.
                  </td>
                </tr>
              ) : (
                departmentPagination.pageItems.map((r) => (
                  <tr key={r.dept} className="hover:bg-[#f9fbff]">
                    <td className="py-3 px-5">
                      <div className="font-semibold text-[#0f2147]">{r.dept}</div>
                      <div className="text-xs text-slate-500">{r.group}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num">{r.count}</td>
                    <td className="py-3 px-3 text-right font-mono-num text-emerald-700 font-semibold">
                      {r.approvedCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num font-semibold text-[#0f2147]">
                      {formatMoney(r.totalBudget)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-emerald-700">
                      {formatMoney(r.approvedBudget)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono-num text-slate-600">
                      {grandTotal > 0 ? formatPct((r.totalBudget / grandTotal) * 100) : '0%'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Division Recap List */}
        <div className="md:hidden divide-y divide-[#eef2f7]">
          {deptSummary.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada data pengajuan untuk ditampilkan.
            </div>
          ) : (
            departmentPagination.pageItems.map((r) => (
              <div key={r.dept} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-[#0f2147]">{r.dept}</div>
                    <div className="text-xs text-slate-500">
                      {r.group} · {r.count} program ({r.approvedCount} approved)
                    </div>
                  </div>
                  <span className="text-xs font-mono-num font-semibold text-slate-600 shrink-0">
                    {grandTotal > 0 ? formatPct((r.totalBudget / grandTotal) * 100) : '0%'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-[#f1f5f9]">
                  <div>
                    <span className="text-slate-500">Total RAB: </span>
                    <span className="font-mono-num font-semibold text-[#0f2147]">
                      {formatMoney(r.totalBudget)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Disetujui: </span>
                    <span className="font-mono-num font-semibold text-emerald-700">
                      {formatMoney(r.approvedBudget)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        <TablePagination
          {...departmentPagination}
          onPageChange={departmentPagination.setPage}
          onPageSizeChange={departmentPagination.setPageSize}
        />
      </div>

      {/* Program Ledger */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-[#e4e9f2]">
          <h2 className="text-sm font-bold text-[#0f2147]">
            Daftar Program ({scopedPrograms.length})
          </h2>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto scroll-thin">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#e4e9f2] bg-[#f8fafd] text-xs text-slate-500">
                <th className="py-3 px-5">Kode &amp; Program</th>
                <th className="py-3 px-3">Divisi</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-5 text-right">Total RAB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f7]">
              {programPagination.pageItems.map((p) => (
                <tr key={p.id} className="hover:bg-[#f9fbff]">
                  <td className="py-3 px-5">
                    <button
                      type="button"
                      onClick={() => onOpenProgram(p.id)}
                      className="text-left font-semibold text-[#0f2147] hover:text-[#1e408a]"
                    >
                      {p.name}
                    </button>
                    <div className="text-xs text-slate-500 font-mono-num">{p.code}</div>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-700">{p.department}</td>
                  <td className="py-3 px-3 text-xs text-slate-600">
                    {p.category} · {p.rabCategory}
                  </td>
                  <td className="py-3 px-3">
                    <StatusText status={p.status} compact />
                  </td>
                  <td className="py-3 px-5 text-right font-mono-num font-semibold text-[#0f2147] whitespace-nowrap">
                    {formatMoney(calcProgramTotal(p))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Program Ledger List */}
        <div className="md:hidden divide-y divide-[#eef2f7]">
          {programPagination.pageItems.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onOpenProgram(p.id)}
              className="w-full text-left p-4 hover:bg-[#f9fbff] space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2.5">
                <span className="font-semibold text-sm text-[#0f2147] leading-snug">{p.name}</span>
                <StatusText status={p.status} compact />
              </div>
              <div className="text-xs text-slate-500">
                <span className="font-mono-num">{p.code}</span> · {p.department} · {p.category}
              </div>
              <div className="font-mono-num text-sm font-bold text-[#0f2147] pt-0.5">
                {formatMoney(calcProgramTotal(p))}
              </div>
            </button>
          ))}
        </div>
        <TablePagination
          {...programPagination}
          onPageChange={programPagination.setPage}
          onPageSizeChange={programPagination.setPageSize}
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Master Data View (Superadmin, BOD & Finance)                            */
/* -------------------------------------------------------------------------- */
interface MasterDataViewProps {
  masters: MasterDataMap;
  onAddMaster: (
    kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat',
    name: string,
  ) => Promise<void>;
  onUpdateMaster: (
    kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat',
    currentName: string,
    name: string,
  ) => Promise<void>;
  onDeleteMaster: (
    kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat',
    name: string,
  ) => Promise<void>;
  onCreateEmployee: (payload: {
    name: string;
    department: string;
    position: string;
  }) => Promise<EmployeeRecord>;
  onUpdateEmployee: (
    id: number,
    payload: { name: string; department: string; position: string },
  ) => Promise<void>;
  onDeleteEmployee: (id: number) => Promise<void>;
}

const MASTER_SECTIONS: Array<{
  kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat';
  field: 'depts' | 'programCats' | 'budgetCats' | 'itemCats';
  title: string;
  desc: string;
  placeholder: string;
}> = [
  {
    kind: 'dept',
    field: 'depts',
    title: 'Daftar Divisi WM Center',
    desc: 'Pilihan divisi untuk penugasan akun Google, pendaftaran karyawan, dan pengajuan program.',
    placeholder: 'Nama divisi baru…',
  },
  {
    kind: 'program_cat',
    field: 'programCats',
    title: 'Kategori Program Kerja',
    desc: 'Pengelompokan strategis untuk analisis komposisi program.',
    placeholder: 'Kategori program baru…',
  },
  {
    kind: 'budget_cat',
    field: 'budgetCats',
    title: 'Kategori Anggaran Utama',
    desc: 'Klasifikasi makro anggaran (Operasional, Pengembangan, Investasi, dll.).',
    placeholder: 'Kategori anggaran baru…',
  },
  {
    kind: 'item_cat',
    field: 'itemCats',
    title: 'Kategori Kebutuhan RAB',
    desc: 'Klasifikasi baris item pada rincian RAB divisi.',
    placeholder: 'Kategori kebutuhan baru…',
  },
];

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  masters,
  onAddMaster,
  onUpdateMaster,
  onDeleteMaster,
  onCreateEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
}) => {
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [busyKind, setBusyKind] = useState<string | null>(null);

  // Employee directory state
  const [empName, setEmpName] = useState('');
  const [empDept, setEmpDept] = useState(masters.depts[0] || '');
  const [empPosition, setEmpPosition] = useState('');
  const [empBusy, setEmpBusy] = useState(false);
  const [empError, setEmpError] = useState<string | null>(null);
  const [empFilterDept, setEmpFilterDept] = useState('ALL');
  const [empSearch, setEmpSearch] = useState('');

  // Edit / Delete employee modal state
  const [editingEmp, setEditingEmp] = useState<EmployeeRecord | null>(null);
  const [editEmpName, setEditEmpName] = useState('');
  const [editEmpDept, setEditEmpDept] = useState('');
  const [editEmpPosition, setEditEmpPosition] = useState('');
  const [editEmpError, setEditEmpError] = useState<string | null>(null);
  const [editEmpBusy, setEditEmpBusy] = useState(false);

  const [deletingEmp, setDeletingEmp] = useState<EmployeeRecord | null>(null);
  const [deleteEmpBusy, setDeleteEmpBusy] = useState(false);
  const [deletingMaster, setDeletingMaster] = useState<{
    kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat';
    name: string;
    title: string;
  } | null>(null);
  const [deleteMasterBusy, setDeleteMasterBusy] = useState(false);
  const [deleteMasterError, setDeleteMasterError] = useState<string | null>(null);
  const [editingMaster, setEditingMaster] = useState<{
    kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat';
    name: string;
    title: string;
  } | null>(null);
  const [editMasterName, setEditMasterName] = useState('');
  const [editMasterBusy, setEditMasterBusy] = useState(false);
  const [editMasterError, setEditMasterError] = useState<string | null>(null);

  const activeDeptValue = empDept || masters.depts[0] || '';

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return (masters.employees || []).filter((e) => {
      if (empFilterDept !== 'ALL' && e.department !== empFilterDept) return false;
      if (!q) return true;
      return `${e.name} ${e.position} ${e.department}`.toLowerCase().includes(q);
    });
  }, [masters.employees, empFilterDept, empSearch]);
  const employeePagination = useTablePagination(filteredEmployees);

  const handleAdd = async (kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat') => {
    const val = (inputs[kind] || '').trim();
    if (!val) return;
    setBusyKind(kind);
    try {
      await onAddMaster(kind, val);
      setInputs((prev) => ({ ...prev, [kind]: '' }));
    } finally {
      setBusyKind(null);
    }
  };

  const handleRegisterEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmpError(null);
    const cleanName = empName.trim();
    const cleanDept = activeDeptValue.trim();
    const cleanPos = empPosition.trim();
    if (!cleanName || !cleanDept || !cleanPos) {
      setEmpError('Nama karyawan, divisi, dan jabatan wajib diisi.');
      return;
    }
    setEmpBusy(true);
    try {
      await onCreateEmployee({
        name: cleanName,
        department: cleanDept,
        position: cleanPos,
      });
      setEmpName('');
      setEmpPosition('');
    } catch (err: unknown) {
      setEmpError(err instanceof Error ? err.message : 'Gagal mendaftarkan karyawan.');
    } finally {
      setEmpBusy(false);
    }
  };

  const openEditEmployee = (emp: EmployeeRecord) => {
    setEditingEmp(emp);
    setEditEmpName(emp.name);
    setEditEmpDept(emp.department);
    setEditEmpPosition(emp.position);
    setEditEmpError(null);
  };

  const handleSaveEditEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmp) return;
    setEditEmpError(null);
    const cleanName = editEmpName.trim();
    const cleanDept = editEmpDept.trim();
    const cleanPos = editEmpPosition.trim();
    if (!cleanName || !cleanDept || !cleanPos) {
      setEditEmpError('Nama karyawan, divisi, dan jabatan wajib diisi.');
      return;
    }
    setEditEmpBusy(true);
    try {
      await onUpdateEmployee(editingEmp.id, {
        name: cleanName,
        department: cleanDept,
        position: cleanPos,
      });
      setEditingEmp(null);
    } catch (err: unknown) {
      setEditEmpError(err instanceof Error ? err.message : 'Gagal memperbarui data karyawan.');
    } finally {
      setEditEmpBusy(false);
    }
  };

  const handleConfirmDeleteEmployee = async () => {
    if (!deletingEmp) return;
    setDeleteEmpBusy(true);
    try {
      await onDeleteEmployee(deletingEmp.id);
      setDeletingEmp(null);
    } finally {
      setDeleteEmpBusy(false);
    }
  };

  const handleConfirmDeleteMaster = async () => {
    if (!deletingMaster) return;
    setDeleteMasterBusy(true);
    setDeleteMasterError(null);
    try {
      await onDeleteMaster(deletingMaster.kind, deletingMaster.name);
      setDeletingMaster(null);
    } catch (err: unknown) {
      setDeleteMasterError(err instanceof Error ? err.message : 'Gagal menghapus master data.');
    } finally {
      setDeleteMasterBusy(false);
    }
  };

  const handleSaveMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaster) return;
    const name = editMasterName.trim();
    if (!name) {
      setEditMasterError('Nama master data wajib diisi.');
      return;
    }

    setEditMasterBusy(true);
    setEditMasterError(null);
    try {
      await onUpdateMaster(editingMaster.kind, editingMaster.name, name);
      setEditingMaster(null);
    } catch (err: unknown) {
      setEditMasterError(err instanceof Error ? err.message : 'Gagal memperbarui master data.');
    } finally {
      setEditMasterBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2147] tracking-tight">Master Data Referensi</h1>
        <p className="text-sm text-slate-600 mt-1">
          Kelola direktori karyawan (PIC) per divisi beserta jabatannya serta daftar kategori
          standar program &amp; RAB.
        </p>
      </div>

      {/* Dedicated Employee Directory Section (PIC per Division & Position) */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e4e9f2] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0f2147]">
              Daftar Karyawan (Penanggung Jawab / PIC) per Divisi &amp; Jabatan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dropdown PIC pada formulir pengajuan &amp; revisi hanya menampilkan karyawan yang
              terdaftar sesuai divisi program beserta jabatannya.
            </p>
          </div>
          <span className="text-xs font-mono-num font-semibold text-[#0f2147] whitespace-nowrap">
            {masters.employees.length} karyawan terdaftar
          </span>
        </div>

        {/* Add Employee Form */}
        <form
          onSubmit={handleRegisterEmployee}
          className="p-4 sm:p-5 border-b border-[#e4e9f2] bg-[#fafbfd] space-y-3"
        >
          <div className="grid sm:grid-cols-2 lg:grid-cols-[1.2fr_1.1fr_1.2fr_auto] gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Nama Lengkap Karyawan *
              </label>
              <input
                type="text"
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="Contoh: Rina Wijaya"
                className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Divisi *
              </label>
              <select
                value={activeDeptValue}
                onChange={(e) => setEmpDept(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
              >
                {masters.depts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Jabatan *
              </label>
              <input
                type="text"
                value={empPosition}
                onChange={(e) => setEmpPosition(e.target.value)}
                placeholder="Contoh: Head of Clinic Operations"
                className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
              />
            </div>

            <button
              type="submit"
              disabled={empBusy}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] disabled:opacity-50 w-full lg:w-auto whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>{empBusy ? 'Menyimpan…' : 'Daftarkan'}</span>
            </button>
          </div>

          {empError && (
            <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {empError}
            </div>
          )}
        </form>

        {/* Filter & Search Bar */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#eef2f7] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5 flex-1">
            <div className="relative w-full sm:max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Cari nama karyawan atau jabatan…"
                className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
              />
            </div>

            <select
              value={empFilterDept}
              onChange={(e) => setEmpFilterDept(e.target.value)}
              className="min-h-[38px] px-3 py-1.5 text-xs bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
            >
              <option value="ALL">Semua Divisi ({masters.employees.length})</option>
              {masters.depts.map((d) => {
                const cnt = masters.employees.filter((e) => e.department === d).length;
                return (
                  <option key={d} value={d}>
                    {d} ({cnt})
                  </option>
                );
              })}
            </select>
          </div>

          <span className="text-xs text-slate-500 font-mono-num whitespace-nowrap">
            Menampilkan {filteredEmployees.length} data
          </span>
        </div>

        {/* Desktop Employee Table */}
        <div className="hidden md:block overflow-x-auto scroll-thin">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-[#e4e9f2] bg-[#f8fafd] text-xs text-slate-500">
                <th className="py-2.5 px-5">Nama Karyawan</th>
                <th className="py-2.5 px-3">Jabatan</th>
                <th className="py-2.5 px-3">Divisi</th>
                <th className="py-2.5 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f7]">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                    Belum ada karyawan yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                employeePagination.pageItems.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#f9fbff]">
                    <td className="py-2.5 px-5 font-semibold text-[#0f2147]">{emp.name}</td>
                    <td className="py-2.5 px-3 text-slate-700">{emp.position}</td>
                    <td className="py-2.5 px-3 text-xs font-medium text-slate-600">
                      {emp.department}
                    </td>
                    <td className="py-2.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditEmployee(emp)}
                          title="Edit karyawan"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#d6deeb] bg-white text-xs font-semibold text-[#0f2147] hover:bg-slate-50"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingEmp(emp)}
                          title="Hapus karyawan"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Employee Directory List */}
        <div className="md:hidden divide-y divide-[#eef2f7]">
          {filteredEmployees.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada karyawan yang cocok dengan filter saat ini.
            </div>
          ) : (
            employeePagination.pageItems.map((emp) => (
              <div key={emp.id} className="p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-[#0f2147]">{emp.name}</div>
                  <div className="text-xs text-slate-700 mt-0.5">{emp.position}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{emp.department}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditEmployee(emp)}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#d6deeb] bg-white text-xs font-semibold text-[#0f2147]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingEmp(emp)}
                    aria-label={`Hapus ${emp.name}`}
                    className="min-h-[36px] w-[36px] inline-flex items-center justify-center rounded-lg border border-red-200 bg-white text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
        <TablePagination
          {...employeePagination}
          onPageChange={employeePagination.setPage}
          onPageSizeChange={employeePagination.setPageSize}
        />
      </div>

      {/* Reference Master Cards */}
      <div className="grid md:grid-cols-2 gap-5">
        {MASTER_SECTIONS.map((sec) => {
          const list = masters[sec.field] || [];
          return (
            <div
              key={sec.kind}
              className="bg-white border border-[#e4e9f2] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#0f2147]">{sec.title}</h2>
                  <span className="text-xs font-mono-num text-slate-500">{list.length} item</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{sec.desc}</p>

                <ul className="mt-4 divide-y divide-[#eef2f7] max-h-60 overflow-y-auto scroll-thin border-t border-b border-[#eef2f7]">
                  {list.map((name) => (
                    <li
                      key={name}
                      className="flex items-center justify-between gap-3 py-2 text-sm text-slate-700"
                    >
                      <span className="min-w-0 break-words">{name}</span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditMasterName(name);
                            setEditMasterError(null);
                            setEditingMaster({ kind: sec.kind, name, title: sec.title });
                          }}
                          aria-label={`Edit ${name} dari ${sec.title}`}
                          title="Edit item"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#d6deeb] bg-white text-[#0f2147] hover:bg-slate-50"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteMasterError(null);
                            setDeletingMaster({ kind: sec.kind, name, title: sec.title });
                          }}
                          aria-label={`Hapus ${name} dari ${sec.title}`}
                          title="Hapus item"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-red-200 bg-white text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputs[sec.kind] || ''}
                  onChange={(e) =>
                    setInputs((prev) => ({ ...prev, [sec.kind]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAdd(sec.kind);
                    }
                  }}
                  placeholder={sec.placeholder}
                  className="flex-1 min-h-[40px] px-3 py-2 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                />
                <button
                  type="button"
                  disabled={busyKind === sec.kind || !(inputs[sec.kind] || '').trim()}
                  onClick={() => handleAdd(sec.kind)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] disabled:opacity-50 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Employee Modal */}
      {editingEmp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0c1b3a]/50"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-[#e4e9f2] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0f2147]">Edit Data Karyawan</h3>
              <button
                type="button"
                onClick={() => setEditingEmp(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditEmployee} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Karyawan *
                </label>
                <input
                  type="text"
                  value={editEmpName}
                  onChange={(e) => setEditEmpName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Divisi *</label>
                <select
                  value={editEmpDept}
                  onChange={(e) => setEditEmpDept(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                >
                  {masters.depts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jabatan *
                </label>
                <input
                  type="text"
                  value={editEmpPosition}
                  onChange={(e) => setEditEmpPosition(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                />
              </div>

              {editEmpError && (
                <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {editEmpError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingEmp(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editEmpBusy}
                  className="px-4 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] disabled:opacity-50"
                >
                  {editEmpBusy ? 'Menyimpan…' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Employee Confirmation Modal */}
      {deletingEmp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0c1b3a]/50"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-[#e4e9f2]">
              <h3 className="text-sm font-bold text-[#0f2147]">Hapus Karyawan dari Direktori?</h3>
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-700">
              <p>
                Hapus <strong className="text-[#0f2147]">{deletingEmp.name}</strong> (
                {deletingEmp.position} · {deletingEmp.department}) dari daftar karyawan PIC?
              </p>
              <p className="text-xs text-slate-500">
                Pengajuan program lama yang sudah mencatat nama ini tetap aman dan tidak berubah.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingEmp(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleteEmpBusy}
                  onClick={handleConfirmDeleteEmployee}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                >
                  {deleteEmpBusy ? 'Menghapus…' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingMaster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0c1b3a]/50"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveMaster}
            className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full overflow-hidden shadow-xl"
          >
            <div className="px-5 py-4 border-b border-[#e4e9f2]">
              <h3 className="text-sm font-bold text-[#0f2147]">Edit Master Data</h3>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-500">{editingMaster.title}</p>
              <input
                autoFocus
                type="text"
                value={editMasterName}
                onChange={(e) => setEditMasterName(e.target.value)}
                aria-label="Nama master data"
                className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
              />
              <p className="text-xs text-slate-500">
                Data pengajuan dan catatan lama yang sudah menggunakan nama ini tidak berubah.
              </p>
              {editMasterError && (
                <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {editMasterError}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={editMasterBusy}
                  onClick={() => setEditingMaster(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editMasterBusy || !editMasterName.trim()}
                  className="px-4 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] disabled:opacity-50"
                >
                  {editMasterBusy ? 'Menyimpan…' : 'Simpan Perubahan'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {deletingMaster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0c1b3a]/50"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-[#e4e9f2]">
              <h3 className="text-sm font-bold text-[#0f2147]">Hapus Item Master Data?</h3>
            </div>
            <div className="p-5 space-y-3 text-sm text-slate-700">
              <p>
                Hapus <strong className="text-[#0f2147]">{deletingMaster.name}</strong> dari{' '}
                {deletingMaster.title}?
              </p>
              <p className="text-xs text-slate-500">
                Data pengajuan dan catatan lama yang sudah menggunakan item ini tidak akan berubah.
              </p>
              {deleteMasterError && (
                <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {deleteMasterError}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deleteMasterBusy}
                  onClick={() => setDeletingMaster(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleteMasterBusy}
                  onClick={handleConfirmDeleteMaster}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-50"
                >
                  {deleteMasterBusy ? 'Menghapus…' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Activity & Audit Log View                                               */
/* -------------------------------------------------------------------------- */
interface AuditLogViewProps {
  programs: ProgramRecord[];
  onOpenProgram: (id: number) => void;
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({ programs, onOpenProgram }) => {
  const [search, setSearch] = useState('');

  const allLogs = useMemo(() => {
    const flat: ProgramLog[] = [];
    for (const p of programs) {
      for (const l of p.logs || []) {
        flat.push({
          ...l,
          programCode: l.programCode || p.code,
          programName: l.programName || p.name,
          department: l.department || p.department,
        });
      }
    }
    return flat.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [programs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allLogs;
    return allLogs.filter((l) =>
      `${l.programCode} ${l.programName} ${l.department} ${l.actorName} ${l.actorRole} ${l.action} ${l.note}`
        .toLowerCase()
        .includes(q),
    );
  }, [allLogs, search]);
  const logPagination = useTablePagination(filtered);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2147] tracking-tight">Activity Log</h1>
          <p className="text-sm text-slate-600 mt-1">
            Riwayat kronologis pengajuan, permintaan revisi BOD, koreksi RAB Finance, dan
            persetujuan.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari aktivitas, aktor, atau program…"
            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-sm bg-white border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
          />
        </div>
      </div>

      <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada catatan aktivitas yang cocok.
          </div>
        ) : (
          <div className="divide-y divide-[#eef2f7]">
            {logPagination.pageItems.map((log) => (
              <div
                key={log.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 hover:bg-[#f9fbff]"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                    <span className="font-semibold text-[#0f2147]">{log.action}</span>
                    <span className="text-slate-400">·</span>
                    <button
                      type="button"
                      onClick={() => onOpenProgram(log.programId)}
                      className="font-semibold text-[#1e408a] hover:underline text-left"
                    >
                      {log.programName || log.programCode}
                    </button>
                  </div>
                  <div className="text-xs text-slate-500">
                    {log.actorName} ({log.actorRole}) · {log.department} ·{' '}
                    <span className="font-mono-num">{log.programCode}</span>
                  </div>
                  {log.note && (
                    <p className="text-xs text-slate-700 leading-relaxed pt-0.5">{log.note}</p>
                  )}
                </div>
                <div className="text-xs text-slate-400 font-mono-num whitespace-nowrap">
                  {formatDateTimeID(log.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
        <TablePagination
          {...logPagination}
          onPageChange={logPagination.setPage}
          onPageSizeChange={logPagination.setPageSize}
        />
      </div>
    </div>
  );
};
