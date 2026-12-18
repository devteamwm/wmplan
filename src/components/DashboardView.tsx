import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Info,
  Layers,
  Plus,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  MONTHS_2027,
  MONTH_SHORT_ID,
  departmentGroup,
  formatMoney,
  formatPct,
  formatShortMoney,
  fullMonthLabel,
  isBudgetIncludedStatus,
  itemAllocationMonths,
  monthLabel,
  scheduleMonths,
  type AppUser,
  type ProgramRecord,
  type RabItem,
} from '../shared/planning.ts';
import { downloadExport } from '../lib/export.ts';
import { StatusText } from './StatusText.tsx';

interface DashboardViewProps {
  user: AppUser;
  programs: ProgramRecord[];
  onOpenProgram: (id: number, tab?: 'program' | 'rab' | 'history') => void;
  onNewProgram: () => void;
  onGoPrograms: (statusFilter?: string) => void;
}

interface AnalyzedRow {
  p: ProgramRecord;
  amount: number;
  amounts: Record<string, number>;
  active: Set<string>;
  lines: Array<{ p: ProgramRecord; item: RabItem; month: string; amount: number }>;
}

interface DrilldownData {
  title: string;
  rows?: AnalyzedRow[];
  months?: string[];
  lines?: Array<{ p: ProgramRecord; item: RabItem; month: string; amount: number }>;
}

const GROUP_COLORS = [
  '#0f766e',
  '#1e408a',
  '#d97706',
  '#2563eb',
  '#6d28d9',
  '#be185d',
  '#4d7c0f',
  '#64748b',
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  programs,
  onOpenProgram,
  onNewProgram,
  onGoPrograms,
}) => {
  const [quarterFilter, setQuarterFilter] = useState<number>(0); // 0 = Setahun, 1..4 = Q1..Q4
  const [monthMode, setMonthMode] = useState<'Grafik' | 'Tabel'>('Grafik');
  const [groupMode, setGroupMode] = useState<'Grafik' | 'Tabel'>('Grafik');
  const [heatMode, setHeatMode] = useState<'Grafik' | 'Tabel'>('Grafik');
  const [heatSort, setHeatSort] = useState<'Grup' | 'Terbesar'>('Grup');
  const [hoveredGroupIdx, setHoveredGroupIdx] = useState<number | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<{
    name: string;
    amount: number;
    count: number;
    pct: string;
  } | null>(null);
  const [drilldown, setDrilldown] = useState<DrilldownData | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportScope, setExportScope] = useState<'Diajukan' | 'Semua status' | 'Draft'>('Diajukan');

  const model = useMemo(() => {
    const included = programs.filter((p) => isBudgetIncludedStatus(p.status));
    const analyzed: AnalyzedRow[] = included.map((p) => {
      const amounts: Record<string, number> = Object.fromEntries(MONTHS_2027.map((m) => [m, 0]));
      const active = new Set<string>();
      const lines: AnalyzedRow['lines'] = [];

      for (const item of p.items) {
        const allocs = [...new Set(itemAllocationMonths(p, item))].filter((m) =>
          MONTHS_2027.includes(m),
        );
        for (const month of allocs) {
          const amount = (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
          lines.push({ p, item, month, amount });
          amounts[month] += amount;
          active.add(month);
        }
      }

      if (active.size === 0) {
        for (const m of scheduleMonths(p)) {
          if (MONTHS_2027.includes(m)) active.add(m);
        }
      }

      const amount = Object.values(amounts).reduce((acc, v) => acc + v, 0);
      return { p, amount, amounts, active, lines };
    });

    const totalBudget = analyzed.reduce((acc, r) => acc + r.amount, 0);

    const bucketBy = <T,>(
      arr: T[],
      getName: (x: T) => string,
      getAmount: (x: T) => number,
    ): Array<{ name: string; amount: number; items: T[] }> => {
      const map = new Map<string, { name: string; amount: number; items: T[] }>();
      for (const x of arr) {
        const name = getName(x) || 'Belum dikategorikan';
        const cur = map.get(name) ?? { name, amount: 0, items: [] };
        cur.amount += getAmount(x);
        cur.items.push(x);
        map.set(name, cur);
      }
      return [...map.values()].sort(
        (a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'id'),
      );
    };

    const allLines = analyzed.flatMap((r) => r.lines);
    const byMonth = MONTHS_2027.map((m, idx) => {
      const rows = analyzed.filter((r) => r.active.has(m));
      const amount = rows.reduce((acc, r) => acc + r.amounts[m], 0);
      return { m, short: MONTH_SHORT_ID[idx], name: fullMonthLabel(m), rows, amount };
    });

    const groups = bucketBy(analyzed, (r) => departmentGroup(r.p.department), (r) => r.amount);
    const cats = bucketBy(analyzed, (r) => r.p.category, (r) => r.amount);
    const needs = bucketBy(allLines, (l) => l.item.category, (l) => l.amount);
    const depts = bucketBy(analyzed, (r) => r.p.department, (r) => r.amount);
    const approvedRows = analyzed.filter((r) => r.p.status === 'Approved');
    const approvedTotal = approvedRows.reduce((acc, r) => acc + r.amount, 0);
    const drafts = programs.filter((p) => p.status === 'Draft');
    const excluded = programs.filter((p) => p.status === 'Revision' || p.status === 'Rejected');

    const pendingActionRows = analyzed.filter((r) => {
      if (user.role === 'BOD') return r.p.status === 'Submitted' || r.p.status === 'Finance_Revised';
      if (user.role === 'Finance') return r.p.status === 'Finance_Review';
      return false;
    });
    const divisiRevisionCount = programs.filter((p) => p.status === 'Revision').length;

    return {
      rows: analyzed,
      totalBudget,
      byMonth,
      groups,
      cats,
      needs,
      depts,
      approvedRows,
      approvedTotal,
      drafts,
      excluded,
      pendingActionRows,
      divisiRevisionCount,
    };
  }, [programs, user.role]);

  const monthSlice = useMemo(() => {
    if (quarterFilter === 0) return model.byMonth;
    return model.byMonth.slice((quarterFilter - 1) * 3, quarterFilter * 3);
  }, [model.byMonth, quarterFilter]);

  const monthSliceTotal = useMemo(
    () => monthSlice.reduce((acc, m) => acc + m.amount, 0),
    [monthSlice],
  );
  const monthSliceActiveCount = useMemo(() => {
    const ms = new Set(monthSlice.map((x) => x.m));
    return model.rows.filter((r) => [...r.active].some((m) => ms.has(m))).length;
  }, [model.rows, monthSlice]);

  const maxMonthAmount = useMemo(
    () => Math.max(1, ...monthSlice.map((x) => x.amount)),
    [monthSlice],
  );

  const linePoints = useMemo(() => {
    return monthSlice.map((x, i) => {
      const px = ((i + 0.5) * 100) / Math.max(1, monthSlice.length);
      const py = 90 - (model.totalBudget ? (x.amount / model.totalBudget) * 76 : 0);
      return `${px},${py}`;
    });
  }, [monthSlice, model.totalBudget]);

  const bestMonth = useMemo(
    () => [...model.byMonth].sort((a, b) => b.amount - a.amount)[0],
    [model.byMonth],
  );

  const topPrograms = useMemo(
    () => [...model.rows].sort((a, b) => b.amount - a.amount).slice(0, 10),
    [model.rows],
  );

  const sortedDepts = useMemo(() => {
    return [...model.depts].sort((a, b) =>
      heatSort === 'Terbesar'
        ? b.amount - a.amount
        : departmentGroup(a.name).localeCompare(departmentGroup(b.name), 'id') ||
          a.name.localeCompare(b.name, 'id'),
    );
  }, [model.depts, heatSort]);

  const maxHeatCell = useMemo(() => {
    let max = 1;
    for (const d of sortedDepts) {
      for (const m of MONTHS_2027) {
        const sum = d.items.reduce((acc, r) => acc + r.amounts[m], 0);
        if (sum > max) max = sum;
      }
    }
    return max;
  }, [sortedDepts]);

  const activeGroupInfo =
    hoveredGroupIdx !== null && model.groups[hoveredGroupIdx]
      ? {
          title: model.groups[hoveredGroupIdx].name,
          value: formatShortMoney(model.groups[hoveredGroupIdx].amount),
          sub: formatPct(
            model.totalBudget
              ? (100 * model.groups[hoveredGroupIdx].amount) / model.totalBudget
              : 0,
          ),
        }
      : {
          title: 'Total Setahun',
          value: formatShortMoney(model.totalBudget),
          sub: `${model.groups.length} grup unit`,
        };

  return (
    <div className="min-w-0 space-y-6">
      {/* Page Title Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-[26px] font-bold tracking-tight text-[#0f2147]">
            Dashboard Eksekutif
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Ringkasan perencanaan program &amp; anggaran 2027 ·{' '}
            {user.role === 'Divisi'
              ? `Divisi ${user.departments.join(', ') || user.department || '—'}`
              : 'Konsolidasi seluruh divisi'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user.role === 'Divisi' && (
            <button
              type="button"
              onClick={onNewProgram}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[40px] py-2 rounded-lg bg-[#0f2147] text-white text-xs sm:text-sm font-semibold hover:bg-[#1a3469] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Program Baru</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onGoPrograms()}
            className="inline-flex items-center justify-center gap-2 px-3.5 min-h-[40px] py-2 rounded-lg border border-[#d6deeb] bg-white text-[#0f2147] text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Semua Program
          </button>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-3.5 min-h-[40px] py-2 rounded-lg border border-[#d6deeb] bg-white text-[#0f2147] text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor Data</span>
          </button>
        </div>
      </div>

      {/* Role-Specific Actionable Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[#eef7f6] border border-[#c8e4e1] text-[13px] text-[#174240]">
        <div className="flex min-w-0 flex-1 items-start sm:items-center gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-[#0f766e]" />
          <span className="min-w-0 leading-relaxed">
            {user.role === 'Divisi' ? (
              <>
                Menampilkan pengajuan khusus divisi{' '}
                <strong>{user.departments.join(', ') || user.department || '—'}</strong>.{' '}
                {model.drafts.length} draft dan {model.excluded.length} revisi/ditolak tidak
                dihitung dalam total anggaran diajukan.
              </>
            ) : user.role === 'Finance' ? (
              <>
                Terdapat <strong>{model.pendingActionRows.length} pengajuan</strong> yang diminta
                BOD untuk direvisi oleh Finance.
              </>
            ) : (
              <>
                Terdapat <strong>{model.pendingActionRows.length} pengajuan</strong> menunggu
                keputusan BOD. {model.drafts.length} draft lintas divisi tersedia untuk dilihat dan{' '}
                {model.excluded.length} pengajuan revisi/ditolak tidak dihitung dalam total anggaran aktif.
              </>
            )}
          </span>
        </div>

        {user.role === 'Finance' && model.pendingActionRows.length > 0 && (
          <button
            type="button"
            onClick={() => onGoPrograms('Finance_Review')}
            className="text-xs font-semibold text-[#0f766e] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Buka Antrean Revisi →
          </button>
        )}
        {user.role === 'BOD' && model.pendingActionRows.length > 0 && (
          <button
            type="button"
            onClick={() => onGoPrograms('NeedsBOD')}
            className="text-xs font-semibold text-[#0f2147] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Tinjau Antrean BOD →
          </button>
        )}
        {user.role === 'Divisi' && model.divisiRevisionCount > 0 && (
          <button
            type="button"
            onClick={() => onGoPrograms('Revision')}
            className="text-xs font-semibold text-amber-800 hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            Lihat {model.divisiRevisionCount} Perlu Revisi →
          </button>
        )}
      </div>

      {/* Primary 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {/* Hero KPI Card */}
        <button
          type="button"
          onClick={() => setDrilldown({ title: 'Seluruh Program Diajukan', rows: model.rows })}
          className="min-w-0 text-left rounded-xl p-3.5 sm:p-5 bg-gradient-to-br from-[#0f2147] to-[#1a3469] text-white border border-[#0f2147] hover:border-[#f28b28] transition-colors flex flex-col justify-between min-h-[120px]"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-slate-300">Total Anggaran Diajukan</span>
            <Wallet className="w-4 h-4 text-[#f28b28] shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums my-1.5">
            {formatShortMoney(model.totalBudget)}
          </div>
          <div className="text-xs text-amber-200/90 tabular-nums truncate">
            {formatMoney(model.totalBudget)} · {model.rows.length} program
          </div>
        </button>

        {/* KPI 2: Approved */}
        <button
          type="button"
          onClick={() =>
            setDrilldown({ title: 'Program & RAB Disetujui BOD', rows: model.approvedRows })
          }
          className="min-w-0 text-left rounded-xl p-3.5 sm:p-5 bg-white border border-[#e4e9f2] hover:border-emerald-600 transition-colors flex flex-col justify-between min-h-[120px]"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-slate-500">Anggaran Disetujui BOD</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-800 tabular-nums my-1.5">
            {formatShortMoney(model.approvedTotal)}
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {model.approvedRows.length} program disetujui penuh
          </div>
        </button>

        {/* KPI 3: Active Count */}
        <button
          type="button"
          onClick={() => setDrilldown({ title: 'Program Aktif Diajukan', rows: model.rows })}
          className="min-w-0 text-left rounded-xl p-3.5 sm:p-5 bg-white border border-[#e4e9f2] hover:border-[#1e408a] transition-colors flex flex-col justify-between min-h-[120px]"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-slate-500">Jumlah Program Aktif</span>
            <ClipboardList className="w-4 h-4 text-[#1e408a] shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#0f2147] tabular-nums my-1.5">
            {model.rows.length}
          </div>
          <div className="text-xs text-slate-500">
            {user.role === 'Divisi'
              ? `${model.drafts.length} draft · ${model.divisiRevisionCount} revisi`
              : `${model.pendingActionRows.length} perlu tindakan`}
          </div>
        </button>

        {/* KPI 4: Average */}
        <div className="min-w-0 text-left rounded-xl p-3.5 sm:p-5 bg-white border border-[#e4e9f2] flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center justify-between gap-2 w-full">
            <span className="text-xs font-medium text-slate-500">Rata-rata per Program</span>
            <TrendingUp className="w-4 h-4 text-[#0f766e] shrink-0" />
          </div>
          <div className="text-xl font-bold text-[#0f2147] tabular-nums my-1.5 truncate">
            {formatMoney(Math.round(model.totalBudget / Math.max(1, model.rows.length)))}
          </div>
          <div className="text-xs text-slate-500">Total anggaran / program diajukan</div>
        </div>
      </div>

      {/* Unified Executive Highlights Strip (Clean Hairline Dividers, Zero Card Clutter) */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 divide-y divide-[#eef2f7] sm:grid-cols-2 sm:divide-y-0 sm:divide-x xl:grid-cols-4">
          <button
            type="button"
            disabled={!bestMonth || bestMonth.amount === 0}
            onClick={() =>
              bestMonth &&
              setDrilldown({
                title: bestMonth.name,
                rows: bestMonth.rows,
                months: [bestMonth.m],
              })
            }
            className="min-w-0 text-left px-3 py-3 sm:px-5 sm:py-4 hover:bg-[#f9fbff] disabled:opacity-60 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
              <span>Bulan Puncak</span>
              <Calendar className="w-3.5 h-3.5 text-[#1e408a] shrink-0" />
            </div>
            <div className="text-sm font-bold text-[#0f2147] mt-1 truncate">
              {bestMonth?.amount ? bestMonth.name : '—'}
            </div>
            <div className="text-xs text-slate-500 tabular-nums mt-0.5 truncate">
              {bestMonth?.amount
                ? `${formatMoney(bestMonth.amount)} · ${bestMonth.rows.length} program`
                : 'Belum ada anggaran'}
            </div>
          </button>

          <button
            type="button"
            disabled={!model.cats[0]}
            onClick={() =>
              model.cats[0] &&
              setDrilldown({ title: model.cats[0].name, rows: model.cats[0].items })
            }
            className="min-w-0 text-left px-3 py-3 sm:px-5 sm:py-4 hover:bg-[#f9fbff] disabled:opacity-60 transition-colors"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
              <span>Kategori Program Terbesar</span>
              <Layers className="w-3.5 h-3.5 text-[#0f766e] shrink-0" />
            </div>
            <div className="text-sm font-bold text-[#0f2147] mt-1 truncate">
              {model.cats[0]?.name || '—'}
            </div>
            <div className="text-xs text-slate-500 tabular-nums mt-0.5 truncate">
              {model.cats[0]
                ? `${formatMoney(model.cats[0].amount)} · ${formatPct(
                    model.totalBudget ? (100 * model.cats[0].amount) / model.totalBudget : 0,
                  )}`
                : 'Belum ada data'}
            </div>
          </button>

          <button
            type="button"
            disabled={!model.needs[0]}
            onClick={() =>
              model.needs[0] &&
              setDrilldown({ title: model.needs[0].name, lines: model.needs[0].items })
            }
            className="min-w-0 border-[#eef2f7] text-left px-3 py-3 sm:px-5 sm:py-4 hover:bg-[#f9fbff] disabled:opacity-60 transition-colors sm:border-t xl:border-t-0"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
              <span>Kategori Kebutuhan Terbesar</span>
              <Wallet className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
            </div>
            <div className="text-sm font-bold text-[#0f2147] mt-1 truncate">
              {model.needs[0]?.name || '—'}
            </div>
            <div className="text-xs text-slate-500 tabular-nums mt-0.5 truncate">
              {model.needs[0]
                ? `${formatMoney(model.needs[0].amount)} · ${formatPct(
                    model.totalBudget ? (100 * model.needs[0].amount) / model.totalBudget : 0,
                  )}`
                : 'Belum ada data'}
            </div>
          </button>

          <button
            type="button"
            disabled={!topPrograms[0]}
            onClick={() => topPrograms[0] && onOpenProgram(topPrograms[0].p.id)}
            className="min-w-0 border-[#eef2f7] text-left px-3 py-3 sm:px-5 sm:py-4 hover:bg-[#f9fbff] disabled:opacity-60 transition-colors sm:border-t xl:border-t-0"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
              <span>Program Terbesar</span>
              <Award className="w-3.5 h-3.5 text-[#1e408a] shrink-0" />
            </div>
            <div className="text-sm font-bold text-[#0f2147] mt-1 truncate">
              {topPrograms[0]?.p.name || '—'}
            </div>
            <div className="text-xs text-slate-500 tabular-nums mt-0.5 truncate">
              {topPrograms[0]
                ? `${formatMoney(topPrograms[0].amount)} · ${topPrograms[0].p.department}`
                : 'Belum ada data'}
            </div>
          </button>
        </div>
      </div>

      {/* Primary Analytics Split: Monthly Chart + Group Consolidation Donut */}
      <div className="grid min-w-0 grid-cols-1 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-5">
        {/* Monthly Distribution Panel */}
        <section className="min-w-0 bg-white border border-[#e4e9f2] rounded-xl p-4 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0f2147]">Distribusi per Bulan</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Batang menunjukkan nominal bulanan; garis menunjukkan porsi dari total setahun.
              </p>
            </div>
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200">
              {(['Grafik', 'Tabel'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonthMode(m)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    monthMode === m
                      ? 'bg-white text-[#0f766e] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 mt-4 mb-3">
            <div>
              <span className="text-xl sm:text-2xl font-bold text-[#0f2147] tabular-nums">
                {formatMoney(monthSliceTotal)}
              </span>
              <span className="text-xs text-slate-500 ml-2">
                · {monthSliceActiveCount} program dalam periode
              </span>
            </div>
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200">
              {[0, 1, 2, 3, 4].map((qIdx) => (
                <button
                  key={qIdx}
                  type="button"
                  onClick={() => setQuarterFilter(qIdx)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    quarterFilter === qIdx
                      ? 'bg-white text-[#0f2147] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {qIdx === 0 ? 'Setahun' : `Q${qIdx}`}
                </button>
              ))}
            </div>
          </div>

          {/* Hover summary line */}
          <div className="min-h-5 text-xs text-slate-600 mb-2 tabular-nums break-words">
            {hoveredMonth ? (
              <span>
                <strong className="text-[#0f2147]">{hoveredMonth.name}:</strong>{' '}
                {formatMoney(hoveredMonth.amount)} · {hoveredMonth.count} program aktif (
                {hoveredMonth.pct})
              </span>
            ) : (
              <span className="text-slate-400">
                Sorot atau klik kolom bulan untuk rincian alokasi program.
              </span>
            )}
          </div>

          {monthMode === 'Grafik' ? (
            <div className="overflow-x-auto pb-2 flex-1 flex flex-col justify-end">
              <div
                className="relative h-52 grid border-b border-slate-200"
                style={{
                  minWidth: `${monthSlice.length * 46}px`,
                  gridTemplateColumns: `repeat(${monthSlice.length}, minmax(0, 1fr))`,
                  backgroundImage:
                    'repeating-linear-gradient(to top, #f1f5f9 0 1px, transparent 1px 42px)',
                }}
              >
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polyline
                    points={linePoints.join(' ')}
                    fill="none"
                    stroke="#1e408a"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>

                {monthSlice.map((item) => {
                  const barHeight = Math.max(0, (item.amount / maxMonthAmount) * 76);
                  const dotTop =
                    90 - (model.totalBudget ? (item.amount / model.totalBudget) * 76 : 0);
                  const pctStr = formatPct(
                    model.totalBudget ? (100 * item.amount) / model.totalBudget : 0,
                  );

                  return (
                    <button
                      key={item.m}
                      type="button"
                      onClick={() =>
                        setDrilldown({
                          title: item.name,
                          rows: item.rows,
                          months: [item.m],
                        })
                      }
                      onMouseEnter={() =>
                        setHoveredMonth({
                          name: item.name,
                          amount: item.amount,
                          count: item.rows.length,
                          pct: pctStr,
                        })
                      }
                      onMouseLeave={() => setHoveredMonth(null)}
                      className="relative z-10 hover:bg-[#0f766e]/8 rounded-t-md transition-colors group"
                      aria-label={`${item.name}: ${formatMoney(item.amount)}`}
                    >
                      <span
                        className="block absolute bottom-2 left-[22%] w-[56%] rounded-t bg-gradient-to-t from-[#0f766e] to-[#2ea89d] transition-opacity group-hover:opacity-90"
                        style={{ height: `${barHeight}%` }}
                      />
                      <span
                        className="block absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#1e408a] group-hover:bg-[#f28b28] group-hover:border-[#0f2147] z-30 transition-colors"
                        style={{ top: `${dotTop}%` }}
                      />
                      <span className="absolute -bottom-6 left-0 w-full text-center text-[11px] font-semibold text-slate-500">
                        {item.short}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="h-5" />
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Bulan</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Program</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Anggaran</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Porsi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {monthSlice.map((item) => (
                    <tr key={item.m} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() =>
                            setDrilldown({
                              title: item.name,
                              rows: item.rows,
                              months: [item.m],
                            })
                          }
                          className="font-semibold text-[#0f766e] hover:underline"
                        >
                          {item.name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{item.rows.length}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#0f2147]">
                        {formatMoney(item.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">
                        {formatPct(model.totalBudget ? (100 * item.amount) / model.totalBudget : 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Consolidation per Group Donut Panel */}
        <section className="min-w-0 bg-white border border-[#e4e9f2] rounded-xl p-4 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0f2147]">Konsolidasi per Grup</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sorot segmen atau klik grup untuk melihat rincian program.
              </p>
            </div>
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200">
              {(['Grafik', 'Tabel'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setGroupMode(m)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    groupMode === m
                      ? 'bg-white text-[#0f766e] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {groupMode === 'Grafik' && model.groups.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-6 items-center my-auto">
              <div className="relative w-44 h-44 mx-auto flex items-center justify-center">
                <svg
                  viewBox="-6 -6 112 112"
                  className="absolute inset-0 w-full h-full overflow-visible"
                  aria-label="Distribusi anggaran per grup"
                >
                  <circle cx="50" cy="50" r="38" fill="none" stroke="#edf2f7" strokeWidth="18" />
                  {(() => {
                    let cursor = 0;
                    return model.groups.map((g, idx) => {
                      const pct = model.totalBudget ? (100 * g.amount) / model.totalBudget : 0;
                      const offset = cursor;
                      cursor += pct;
                      if (!pct) return null;
                      const isHot = hoveredGroupIdx === idx;
                      return (
                        <circle
                          key={g.name}
                          cx="50"
                          cy="50"
                          r="38"
                          pathLength={100}
                          fill="none"
                          stroke={GROUP_COLORS[idx % GROUP_COLORS.length]}
                          strokeWidth={isHot ? 22 : 18}
                          strokeDasharray={`${pct} ${100 - pct}`}
                          strokeDashoffset={-offset}
                          transform="rotate(-90 50 50)"
                          className="cursor-pointer transition-all duration-150"
                          onMouseEnter={() => setHoveredGroupIdx(idx)}
                          onMouseLeave={() => setHoveredGroupIdx(null)}
                          onClick={() => setDrilldown({ title: g.name, rows: g.items })}
                        />
                      );
                    });
                  })()}
                </svg>
                <div className="relative z-10 text-center px-3 pointer-events-none">
                  <div className="text-[11px] font-medium text-slate-500 truncate max-w-[110px]">
                    {activeGroupInfo.title}
                  </div>
                  <div className="text-sm font-bold text-[#0f2147] tabular-nums mt-0.5">
                    {activeGroupInfo.value}
                  </div>
                  <div className="text-[11px] font-semibold text-[#0f766e] tabular-nums">
                    {activeGroupInfo.sub}
                  </div>
                </div>
              </div>

              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1 scroll-thin sm:max-h-[420px]">
                {model.groups.map((g, idx) => {
                  const pct = model.totalBudget ? (100 * g.amount) / model.totalBudget : 0;
                  const deptCount = new Set(g.items.map((r) => r.p.department)).size;
                  const isHot = hoveredGroupIdx === idx;
                  return (
                    <button
                      key={g.name}
                      type="button"
                      onMouseEnter={() => setHoveredGroupIdx(idx)}
                      onMouseLeave={() => setHoveredGroupIdx(null)}
                      onClick={() => setDrilldown({ title: g.name, rows: g.items })}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-left transition-colors ${
                        isHot
                          ? 'bg-[#eef7f6] border-[#69aba6]'
                          : 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: GROUP_COLORS[idx % GROUP_COLORS.length] }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#0f2147] truncate">
                            {g.name}
                          </div>
                          <div className="text-[11px] text-slate-500">{deptCount} divisi</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-xs font-bold text-[#0f2147]">
                          {formatShortMoney(g.amount)}
                        </div>
                        <div className="text-[11px] text-slate-500">{formatPct(pct)}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Grup</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Divisi</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Anggaran</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Porsi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {model.groups.map((g) => (
                    <tr key={g.name} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => setDrilldown({ title: g.name, rows: g.items })}
                          className="font-semibold text-[#0f766e] hover:underline"
                        >
                          {g.name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">
                        {new Set(g.items.map((r) => r.p.department)).size}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#0f2147]">
                        {formatMoney(g.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">
                        {formatPct(model.totalBudget ? (100 * g.amount) / model.totalBudget : 0)}
                      </td>
                    </tr>
                  ))}
                  {model.groups.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400">
                        Belum ada data konsolidasi.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Division × Month Heatmap Matrix */}
      <section className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        <div className="px-5 py-4 sm:px-6 flex flex-wrap items-start justify-between gap-3 border-b border-[#e4e9f2]">
          <div>
            <h2 className="text-base font-bold text-[#0f2147]">Matriks Divisi × Bulan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik sel untuk melihat rincian program. Pada mode grafik, angka dalam juta rupiah.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200">
              {(['Grup', 'Terbesar'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setHeatSort(s)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    heatSort === s
                      ? 'bg-white text-[#0f2147] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200">
              {(['Grafik', 'Tabel'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHeatMode(m)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    heatMode === m
                      ? 'bg-white text-[#0f766e] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="px-4 py-2 text-[11px] text-slate-500 md:hidden">
          Geser tabel ke samping untuk melihat seluruh bulan.
        </p>
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full text-left text-xs whitespace-nowrap border-collapse">
            <thead className="bg-[#f8fafd] text-slate-500 border-b border-[#e4e9f2]">
              <tr>
                <th className="sticky left-0 z-10 bg-[#f8fafd] py-2.5 px-4 sm:px-5 font-semibold border-r border-[#eef2f7] min-w-[165px]">
                  Divisi
                </th>
                {MONTH_SHORT_ID.map((m) => (
                  <th key={m} className="py-2.5 px-2 font-semibold text-center">
                    {m}
                  </th>
                ))}
                <th className="py-2.5 px-4 sm:px-5 font-semibold text-right border-l border-[#eef2f7]">
                  Total Setahun
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f7] tabular-nums">
              {sortedDepts.map((d) => (
                <tr key={d.name} className="hover:bg-[#f9fbff] group">
                  <td className="sticky left-0 z-10 bg-white group-hover:bg-[#f9fbff] py-2.5 px-4 sm:px-5 border-r border-[#eef2f7]">
                    <button
                      type="button"
                      onClick={() => setDrilldown({ title: d.name, rows: d.items })}
                      className="font-semibold text-[#0f766e] hover:underline text-left block max-w-[175px] truncate"
                    >
                      {d.name}
                    </button>
                    <span className="text-[11px] text-slate-400">{departmentGroup(d.name)}</span>
                  </td>
                  {MONTHS_2027.map((m) => {
                    const activeRows = d.items.filter((r) => r.active.has(m));
                    const val = activeRows.reduce((acc, r) => acc + r.amounts[m], 0);
                    if (activeRows.length === 0) {
                      return (
                        <td key={m} className="py-2 px-1.5 text-center text-slate-300">
                          —
                        </td>
                      );
                    }
                    const intensity = 0.08 + (0.4 * val) / maxHeatCell;
                    return (
                      <td key={m} className="py-1.5 px-1 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setDrilldown({
                              title: `${d.name} · ${fullMonthLabel(m)}`,
                              rows: activeRows,
                              months: [m],
                            })
                          }
                          title={formatMoney(val)}
                          className="min-w-[40px] px-1.5 py-1 rounded font-semibold text-[#0f3834] transition-opacity hover:opacity-85"
                          style={{
                            backgroundColor:
                              heatMode === 'Grafik'
                                ? `rgba(15, 118, 110, ${intensity.toFixed(2)})`
                                : 'transparent',
                          }}
                        >
                          {heatMode === 'Grafik'
                            ? val
                              ? (val / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })
                              : '0'
                            : formatShortMoney(val)}
                        </button>
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-4 sm:px-5 text-right font-bold text-[#0f2147] border-l border-[#eef2f7]">
                    {formatMoney(d.amount)}
                  </td>
                </tr>
              ))}
              {sortedDepts.length > 0 ? (
                <tr className="bg-[#f8fafd] font-bold text-[#0f2147]">
                  <td className="sticky left-0 z-10 bg-[#f8fafd] py-3 px-4 sm:px-5 border-r border-[#e4e9f2]">
                    Total
                  </td>
                  {model.byMonth.map((bm) => (
                    <td key={bm.m} className="py-3 px-1.5 text-center">
                      {bm.amount ? formatShortMoney(bm.amount) : '—'}
                    </td>
                  ))}
                  <td className="py-3 px-4 sm:px-5 text-right border-l border-[#e4e9f2]">
                    {formatMoney(model.totalBudget)}
                  </td>
                </tr>
              ) : (
                <tr>
                  <td colSpan={14} className="py-10 text-center text-slate-400">
                    Belum ada pengajuan yang masuk dalam perhitungan matriks.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Two-Column Category Breakdown */}
      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#e4e9f2]">
            <h2 className="text-base font-bold text-[#0f2147]">Per Kategori Program</h2>
            <p className="text-xs text-slate-500 mt-0.5">Satu program dihitung satu kali.</p>
          </div>
          <div className="overflow-x-auto scroll-thin flex-1">
            <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap border-collapse">
              <thead className="bg-[#f8fafd] text-xs text-slate-500 border-b border-[#e4e9f2]">
                <tr>
                  <th className="py-2.5 px-4 sm:px-5 font-semibold">Kategori</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Program</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                  <th className="py-2.5 px-4 sm:px-5 font-semibold text-right">Porsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f7] tabular-nums">
                {model.cats.map((c) => {
                  const pct = model.totalBudget ? (100 * c.amount) / model.totalBudget : 0;
                  return (
                    <tr key={c.name} className="hover:bg-[#f9fbff]">
                      <td className="py-2.5 px-4 sm:px-5">
                        <button
                          type="button"
                          onClick={() => setDrilldown({ title: c.name, rows: c.items })}
                          className="font-semibold text-[#0f766e] hover:underline text-left"
                        >
                          {c.name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{c.items.length}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#0f2147]">
                        {formatMoney(c.amount)}
                      </td>
                      <td className="py-2.5 px-4 sm:px-5 text-right">
                        <span className="text-slate-600">{formatPct(pct)}</span>
                        <span className="hidden sm:inline-block w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden ml-2 align-middle">
                          <span
                            className="block h-full bg-[#0f766e] rounded-full"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {model.cats.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      Belum ada data kategori.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#e4e9f2]">
            <h2 className="text-base font-bold text-[#0f2147]">Per Kategori Kebutuhan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Berdasarkan alokasi komponen biaya RAB per bulan.
            </p>
          </div>
          <div className="overflow-x-auto scroll-thin flex-1">
            <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap border-collapse">
              <thead className="bg-[#f8fafd] text-xs text-slate-500 border-b border-[#e4e9f2]">
                <tr>
                  <th className="py-2.5 px-4 sm:px-5 font-semibold">Kategori</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Alokasi</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                  <th className="py-2.5 px-4 sm:px-5 font-semibold text-right">Porsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f7] tabular-nums">
                {model.needs.map((n) => {
                  const pct = model.totalBudget ? (100 * n.amount) / model.totalBudget : 0;
                  return (
                    <tr key={n.name} className="hover:bg-[#f9fbff]">
                      <td className="py-2.5 px-4 sm:px-5">
                        <button
                          type="button"
                          onClick={() => setDrilldown({ title: n.name, lines: n.items })}
                          className="font-semibold text-[#0f766e] hover:underline text-left"
                        >
                          {n.name}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">{n.items.length}</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-[#0f2147]">
                        {formatMoney(n.amount)}
                      </td>
                      <td className="py-2.5 px-4 sm:px-5 text-right">
                        <span className="text-slate-600">{formatPct(pct)}</span>
                        <span className="hidden sm:inline-block w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden ml-2 align-middle">
                          <span
                            className="block h-full bg-[#1e408a] rounded-full"
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {model.needs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      Belum ada data kebutuhan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Top 10 Programs */}
      <section className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        <div className="px-4 py-4 sm:px-6 border-b border-[#e4e9f2]">
          <h2 className="text-base font-bold text-[#0f2147]">Top 10 Program Terbesar</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Sepuluh program dengan nilai anggaran tahunan tertinggi. Klik judul untuk membuka detail.
          </p>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto scroll-thin">
          <table className="w-full text-left text-sm whitespace-nowrap border-collapse">
            <thead className="bg-[#f8fafd] text-xs text-slate-500 border-b border-[#e4e9f2]">
              <tr>
                <th className="py-2.5 px-5 font-semibold w-12">No.</th>
                <th className="py-2.5 px-3 font-semibold">Program</th>
                <th className="py-2.5 px-3 font-semibold">Divisi</th>
                <th className="py-2.5 px-3 font-semibold">Periode</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-5 font-semibold text-right">Total RAB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f7] tabular-nums">
              {topPrograms.map((r, idx) => (
                <tr key={r.p.id} className="hover:bg-[#f9fbff]">
                  <td className="py-3 px-5 text-slate-500 font-mono-num">{idx + 1}</td>
                  <td className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => onOpenProgram(r.p.id)}
                      className="font-semibold text-[#1e408a] hover:underline text-left"
                    >
                      {r.p.name}
                    </button>
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-700">{r.p.department}</td>
                  <td className="py-3 px-3 text-slate-600 text-xs">
                    {monthLabel(r.p.startDate.slice(0, 7))} – {monthLabel(r.p.endDate.slice(0, 7))}
                  </td>
                  <td className="py-3 px-3">
                    <StatusText status={r.p.status} compact />
                  </td>
                  <td className="py-3 px-5 text-right font-bold font-mono-num text-[#0f2147]">
                    {formatMoney(r.amount)}
                  </td>
                </tr>
              ))}
              {topPrograms.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Belum ada program diajukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile List */}
        <div className="md:hidden divide-y divide-[#eef2f7]">
          {topPrograms.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Belum ada program diajukan.
            </div>
          ) : (
            topPrograms.map((r, idx) => (
              <button
                key={r.p.id}
                type="button"
                onClick={() => onOpenProgram(r.p.id)}
                className="w-full text-left px-4 py-3.5 hover:bg-[#f9fbff] transition-colors space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 flex-1 break-words text-sm font-semibold text-[#0f2147] leading-snug">
                    <span className="font-mono-num text-slate-400 mr-1.5">{idx + 1}.</span>
                    {r.p.name}
                  </span>
                  <span className="shrink-0">
                    <StatusText status={r.p.status} compact />
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="truncate">
                    {r.p.department} · {monthLabel(r.p.startDate.slice(0, 7))} –{' '}
                    {monthLabel(r.p.endDate.slice(0, 7))}
                  </span>
                  <span className="font-mono-num font-bold text-[#0f2147] shrink-0">
                    {formatMoney(r.amount)}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </section>

      {/* Drilldown Modal */}
      {drilldown && (
        <div
          className="fixed inset-0 z-50 bg-[#09152f]/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrilldown(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-4xl max-h-[calc(100dvh-1rem)] sm:max-h-[85vh] bg-white rounded-2xl border border-slate-200 shadow-xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4 bg-[#0f2147] text-white">
              <div className="min-w-0">
                <h3 className="break-words text-base font-bold">{drilldown.title}</h3>
                <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                  {drilldown.lines
                    ? `${drilldown.lines.length} alokasi kebutuhan · ${formatMoney(
                        drilldown.lines.reduce((acc, l) => acc + l.amount, 0),
                      )}`
                    : `${drilldown.rows?.length || 0} program · ${formatMoney(
                        (drilldown.rows || []).reduce(
                          (acc, r) =>
                            acc +
                            (drilldown.months
                              ? drilldown.months.reduce((s, m) => s + (r.amounts[m] || 0), 0)
                              : r.amount),
                          0,
                        ),
                      )}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrilldown(null)}
                aria-label="Tutup rincian"
                className="p-2 rounded-lg text-slate-200 hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="min-h-0 p-3 sm:p-5 overflow-auto">
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                {drilldown.lines ? (
                  <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Program</th>
                        <th className="py-2.5 px-3 font-semibold">Divisi</th>
                        <th className="py-2.5 px-3 font-semibold">Bulan</th>
                        <th className="py-2.5 px-3 font-semibold">Kebutuhan</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {drilldown.lines.map((l, idx) => (
                        <tr key={`${l.p.id}-${l.month}-${idx}`} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => {
                                setDrilldown(null);
                                onOpenProgram(l.p.id, 'rab');
                              }}
                              className="font-semibold text-[#1e408a] hover:underline"
                            >
                              {l.p.name}
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">{l.p.department}</td>
                          <td className="py-2.5 px-3 text-slate-600">{monthLabel(l.month)}</td>
                          <td className="py-2.5 px-3 text-slate-700">{l.item.name}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#0f2147]">
                            {formatMoney(l.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Program</th>
                        <th className="py-2.5 px-3 font-semibold">Divisi</th>
                        <th className="py-2.5 px-3 font-semibold">Periode</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {(drilldown.rows || []).map((r) => {
                        const val = drilldown.months
                          ? drilldown.months.reduce((s, m) => s + (r.amounts[m] || 0), 0)
                          : r.amount;
                        return (
                          <tr key={r.p.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setDrilldown(null);
                                  onOpenProgram(r.p.id);
                                }}
                                className="font-semibold text-[#1e408a] hover:underline"
                              >
                                {r.p.name}
                              </button>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">{r.p.department}</td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {monthLabel(r.p.startDate.slice(0, 7))} –{' '}
                              {monthLabel(r.p.endDate.slice(0, 7))}
                            </td>
                            <td className="py-2.5 px-3">
                              <StatusText status={r.p.status} compact />
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-[#0f2147]">
                              {formatMoney(val)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {exportOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#09152f]/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setExportOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md max-h-[calc(100dvh-1rem)] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-xl"
          >
            <div className="sticky top-0 flex items-center justify-between px-4 py-4 sm:px-6 bg-[#0f2147] text-white">
              <h3 className="text-base font-bold">Ekspor Data Anggaran 2027</h3>
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                aria-label="Tutup dialog ekspor"
                className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Satu baris per item kebutuhan per bulan pelaksanaan. Format siap olah untuk Excel
                maupun pivot table.
              </p>
              <div>
                <label
                  htmlFor="exportScopeSelect"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Cakupan Status Pengajuan
                </label>
                <select
                  id="exportScopeSelect"
                  value={exportScope}
                  onChange={(e) =>
                    setExportScope(e.target.value as 'Diajukan' | 'Semua status' | 'Draft')
                  }
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-slate-50 text-sm text-slate-900"
                >
                  <option value="Diajukan">Diajukan (Aktif + Disetujui)</option>
                  <option value="Semua status">Semua Status</option>
                  {(user.role === 'Divisi' ||
                    user.role === 'BOD' ||
                    user.role === 'Superadmin') && (
                    <option value="Draft">
                      {user.role === 'Divisi' ? 'Draft Divisi' : 'Draft'}
                    </option>
                  )}
                </select>
              </div>
              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadExport(programs, exportScope, 'csv');
                    setExportOpen(false);
                  }}
                  className="w-full sm:w-auto px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
                >
                  Unduh CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadExport(programs, exportScope, 'xlsx');
                    setExportOpen(false);
                  }}
                  className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#0f2147] text-white text-sm font-semibold hover:bg-[#1a3469]"
                >
                  Unduh Excel (.xlsx)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
