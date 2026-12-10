import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  RefreshCw,
  Save,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

interface TableSummary {
  name: string;
  description: string;
  rowCount: number;
}

interface ColumnMeta {
  name: string;
  editable: boolean;
  inputType: 'text' | 'textarea' | 'number' | 'integer' | 'boolean' | 'select';
  nullable?: boolean;
  options?: string[];
}

type DbCellValue = string | number | boolean | null;
type DbRow = Record<string, DbCellValue>;

interface TableDataResponse {
  table: string;
  description: string;
  columns: string[];
  columnMeta: ColumnMeta[];
  totalCount: number;
  filteredCount: number;
  limit: number;
  offset: number;
  rows: DbRow[];
}

interface DatabaseViewerViewProps {
  currentUserId: number;
  onDataChanged?: () => Promise<void>;
  onNotify?: (text: string, type?: 'ok' | 'err') => void;
}

function csvSafeCell(v: DbCellValue | undefined): string {
  const s = v === null || v === undefined ? '' : String(v);
  const safe = typeof v === 'string' && /^[\t\r\n ]*[=+@-]/.test(s) ? "'" + s : s;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export const DatabaseViewerView: React.FC<DatabaseViewerViewProps> = ({
  currentUserId,
  onDataChanged,
  onNotify,
}) => {
  const [tables, setTables] = useState<TableSummary[]>([]);
  const [activeTable, setActiveTable] = useState<string>('programs');
  const [data, setData] = useState<TableDataResponse | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);
  const [loadingTables, setLoadingTables] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingRow, setEditingRow] = useState<DbRow | null>(null);
  const [editDraft, setEditDraft] = useState<Record<string, string | boolean>>({});
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<DbRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    setLoadingTables(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin/db-tables');
      const json = (await res.json()) as { tables?: TableSummary[]; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Gagal memuat daftar tabel.');
      }
      setTables(json.tables || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar tabel database.');
    } finally {
      setLoadingTables(false);
    }
  }, []);

  const loadTableRows = useCallback(
    async (tableName: string, rowLimit: number, rowOffset: number, q: string) => {
      setLoadingRows(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          limit: String(rowLimit),
          offset: String(rowOffset),
        });
        if (q.trim()) params.set('q', q.trim());

        const res = await authFetch(
          `/api/admin/db-tables/${encodeURIComponent(tableName)}?${params}`,
        );
        const json = (await res.json()) as TableDataResponse & { error?: string };
        if (!res.ok) {
          throw new Error(json.error || 'Gagal memuat isi tabel.');
        }
        setData(json);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Gagal memuat isi tabel database.');
      } finally {
        setLoadingRows(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setOffset(0);
      setAppliedSearch(searchInput);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!activeTable) return;
    loadTableRows(activeTable, limit, offset, appliedSearch);
  }, [activeTable, limit, offset, appliedSearch, loadTableRows]);

  const handleSelectTable = (name: string) => {
    setActiveTable(name);
    setOffset(0);
    setSearchInput('');
    setAppliedSearch('');
    setEditingRow(null);
    setDeleteTarget(null);
  };

  const handleRefresh = async () => {
    await Promise.all([
      loadTables(),
      loadTableRows(activeTable, limit, offset, appliedSearch),
    ]);
  };

  const openEditor = (row: DbRow) => {
    const initial: Record<string, string | boolean> = {};
    for (const col of data?.columnMeta || []) {
      const val = row[col.name];
      if (col.inputType === 'boolean') {
        initial[col.name] = Boolean(val);
      } else {
        initial[col.name] = val === null || val === undefined ? '' : String(val);
      }
    }
    setEditDraft(initial);
    setSaveError(null);
    setEditingRow(row);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow || !data) return;
    const rowId = Number(editingRow.id);
    if (!Number.isInteger(rowId) || rowId <= 0) return;

    setSaveError(null);
    const values: Record<string, unknown> = {};
    for (const col of data.columnMeta) {
      if (!col.editable) continue;
      const draftVal = editDraft[col.name];
      if (col.inputType === 'boolean') {
        values[col.name] = Boolean(draftVal);
      } else if (col.inputType === 'integer' || col.inputType === 'number') {
        const str = String(draftVal ?? '').trim();
        if (col.nullable && str === '') {
          values[col.name] = null;
        } else {
          values[col.name] = Number(str);
        }
      } else {
        const str = String(draftVal ?? '');
        values[col.name] = col.nullable && str.trim() === '' ? null : str;
      }
    }

    setSaveBusy(true);
    try {
      const res = await authFetch(
        `/api/admin/db-tables/${encodeURIComponent(data.table)}/${rowId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ values }),
        },
      );
      const json = (await res.json()) as { row?: DbRow; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Gagal menyimpan perubahan baris.');
      }

      setEditingRow(null);
      await handleRefresh();
      await onDataChanged?.();
      onNotify?.(`Baris #${rowId} pada tabel ${data.table} berhasil diperbarui.`);
    } catch (err: unknown) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaveBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !data) return;
    const rowId = Number(deleteTarget.id);
    if (!Number.isInteger(rowId) || rowId <= 0) return;

    setDeleteError(null);
    setDeleteBusy(true);
    try {
      const res = await authFetch(
        `/api/admin/db-tables/${encodeURIComponent(data.table)}/${rowId}`,
        { method: 'DELETE' },
      );
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Gagal menghapus baris.');
      }

      setDeleteTarget(null);
      await handleRefresh();
      await onDataChanged?.();
      onNotify?.(`Baris #${rowId} pada tabel ${data.table} berhasil dihapus.`);
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus baris.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleExportTableCsv = () => {
    if (!data || data.columns.length === 0) return;
    const header = data.columns.map((c) => csvSafeCell(c)).join(',');
    const body = data.rows
      .map((row) => data.columns.map((c) => csvSafeCell(row[c])).join(','))
      .join('\r\n');
    const blob = new Blob(['\ufeff' + header + '\r\n' + body], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wm-center-db-${data.table}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const formatCellPreview = (val: DbCellValue): string => {
    if (val === null || val === undefined) return 'NULL';
    if (typeof val === 'boolean') return val ? 'true' : 'false';
    const str = String(val);
    return str.length > 72 ? str.slice(0, 72) + '…' : str;
  };

  const startIdx = data && data.filteredCount > 0 ? data.offset + 1 : 0;
  const endIdx = data ? Math.min(data.offset + data.rows.length, data.filteredCount) : 0;
  const hasPrev = (data?.offset ?? 0) > 0;
  const hasNext = data ? data.offset + data.limit < data.filteredCount : false;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0f2147] tracking-tight">
            Database Viewer · PostgreSQL
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola langsung isi tabel Cloud SQL PostgreSQL khusus peran Superadmin. Anda dapat
            menginspeksi, mengedit, maupun menghapus baris secara langsung.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loadingRows || loadingTables}
            onClick={handleRefresh}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#d6deeb] bg-white text-xs font-semibold text-[#0f2147] hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingRows ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={!data || data.rows.length === 0}
            onClick={handleExportTableCsv}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {/* Main Split Explorer */}
      <div className="grid lg:grid-cols-[240px_1fr] gap-5 items-start">
        {/* Table List Sidebar / Mobile Horizontal Strip */}
        <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e4e9f2] bg-[#f8fafd] flex items-center justify-between">
            <span className="text-xs font-bold text-[#0f2147]">Tabel Public ({tables.length})</span>
            <span className="text-[11px] font-mono-num text-[#0f766e] font-semibold">
              edit / hapus
            </span>
          </div>

          <div className="flex lg:flex-col overflow-x-auto scroll-thin lg:overflow-x-visible divide-x lg:divide-x-0 lg:divide-y divide-[#eef2f7]">
            {loadingTables && tables.length === 0 ? (
              <div className="p-4 text-xs text-slate-500">Memuat daftar tabel…</div>
            ) : (
              tables.map((t) => {
                const active = activeTable === t.name;
                return (
                  <button
                    key={t.name}
                    type="button"
                    onClick={() => handleSelectTable(t.name)}
                    className={`min-h-[42px] flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors whitespace-nowrap lg:whitespace-normal shrink-0 lg:shrink ${
                      active
                        ? 'bg-[#f2f6fd] text-[#0f2147] font-semibold'
                        : 'text-slate-700 hover:bg-[#f9fbff]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Table2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-[#0f766e]' : 'text-slate-400'
                        }`}
                      />
                      <span className="font-mono-num text-xs truncate">{t.name}</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-500 shrink-0">
                      {t.rowCount}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Table Data Grid */}
        <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden min-w-0">
          {/* Toolbar */}
          <div className="p-3.5 sm:p-4 border-b border-[#e4e9f2] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h2 className="font-mono-num text-sm font-bold text-[#0f2147]">
                  public.{activeTable}
                </h2>
                {data && (
                  <span className="text-xs text-slate-500 font-mono-num">
                    · {data.totalCount} baris · {data.columns.length} kolom
                  </span>
                )}
              </div>
              {data?.description && (
                <p className="text-xs text-slate-500 mt-0.5 truncate">{data.description}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 md:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Filter isi baris…"
                  className="w-full min-h-[38px] pl-8 pr-3 py-1.5 text-xs border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
                />
              </div>

              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setOffset(0);
                }}
                aria-label="Baris per halaman"
                className="min-h-[38px] px-2.5 py-1.5 text-xs border border-[#d6deeb] rounded-lg bg-white text-slate-700 font-mono-num"
              >
                <option value={25}>25 / hal</option>
                <option value={50}>50 / hal</option>
                <option value={100}>100 / hal</option>
              </select>
            </div>
          </div>

          {/* Grid Body */}
          {loadingRows && !data ? (
            <div className="p-10 text-center text-xs text-slate-500">Memuat isi tabel…</div>
          ) : !data || data.rows.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {appliedSearch
                ? 'Tidak ada baris yang cocok dengan kata kunci pencarian.'
                : 'Tabel ini belum memiliki data.'}
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[580px] scroll-thin">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-20 bg-[#f8fafd] border-b border-[#e4e9f2]">
                  <tr>
                    <th className="sticky left-0 z-30 bg-[#f8fafd] py-2.5 px-3 font-semibold text-slate-500 whitespace-nowrap border-r border-[#e4e9f2] shadow-[2px_0_4px_-2px_rgba(15,33,71,0.08)]">
                      Aksi
                    </th>
                    {data.columns.map((col) => (
                      <th
                        key={col}
                        className="py-2.5 px-3 font-mono-num font-semibold text-[#0f2147] whitespace-nowrap"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef2f7]">
                  {data.rows.map((row, idx) => {
                    const isSelfUser =
                      data.table === 'users' && Number(row.id) === currentUserId;
                    return (
                      <tr
                        key={String(row.id ?? idx)}
                        className="group hover:bg-[#f5f8ff] transition-colors"
                      >
                        <td className="sticky left-0 z-10 bg-white group-hover:bg-[#f5f8ff] py-2 px-3 whitespace-nowrap border-r border-[#eef2f7] shadow-[2px_0_4px_-2px_rgba(15,33,71,0.08)]">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditor(row)}
                              title="Edit baris ini"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d6deeb] bg-white text-[11px] font-semibold text-[#0f2147] hover:bg-slate-50"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={isSelfUser}
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(row);
                              }}
                              title={
                                isSelfUser
                                  ? 'Akun Superadmin aktif tidak dapat dihapus'
                                  : 'Hapus baris ini'
                              }
                              className="p-1.5 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        {data.columns.map((col) => {
                          const val = row[col];
                          const isNull = val === null || val === undefined;
                          const isNum = typeof val === 'number';
                          const isBool = typeof val === 'boolean';
                          return (
                            <td
                              key={col}
                              onClick={() => openEditor(row)}
                              className={`py-2.5 px-3 whitespace-nowrap max-w-[280px] truncate cursor-pointer ${
                                isNull
                                  ? 'font-mono-num italic text-slate-400'
                                  : isNum
                                    ? 'font-mono-num text-[#0f2147]'
                                    : isBool
                                      ? val
                                        ? 'font-mono-num text-emerald-700 font-semibold'
                                        : 'font-mono-num text-slate-500'
                                      : 'text-slate-700'
                              }`}
                            >
                              {formatCellPreview(val)}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {data && (
            <div className="px-4 py-3 border-t border-[#e4e9f2] bg-[#fafbfd] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-slate-600">
              <div className="font-mono-num">
                Menampilkan {startIdx}–{endIdx} dari {data.filteredCount} baris
                {appliedSearch ? ` (filter dari ${data.totalCount})` : ''}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!hasPrev || loadingRows}
                  onClick={() => setOffset(Math.max(0, offset - limit))}
                  className="inline-flex items-center justify-center gap-1 min-h-[36px] px-3 py-1.5 rounded-lg border border-[#d6deeb] bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 flex-1 sm:flex-none"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={!hasNext || loadingRows}
                  onClick={() => setOffset(offset + limit)}
                  className="inline-flex items-center justify-center gap-1 min-h-[36px] px-3 py-1.5 rounded-lg border border-[#d6deeb] bg-white font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 flex-1 sm:flex-none"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Row Editor Modal */}
      {editingRow && data && (
        <div className="fixed inset-0 z-50 bg-[#0c1b3a]/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white border border-[#e4e9f2] rounded-xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#e4e9f2] flex items-center justify-between gap-3">
              <div>
                <h3 className="font-mono-num text-sm font-bold text-[#0f2147]">
                  Edit public.{data.table} · Baris #{String(editingRow.id ?? '—')}
                </h3>
                <p className="text-xs text-slate-500">
                  Perubahan akan langsung disimpan ke Cloud SQL PostgreSQL
                </p>
              </div>
              <button
                type="button"
                disabled={saveBusy}
                onClick={() => setEditingRow(null)}
                aria-label="Tutup editor baris"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saveError && (
              <div className="mx-5 mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {saveError}
              </div>
            )}

            <div className="p-5 overflow-y-auto space-y-3.5 text-xs">
              {data.columnMeta.map((col) => {
                const rawVal = editingRow[col.name];
                const isSelfActiveToggle =
                  data.table === 'users' &&
                  Number(editingRow.id) === currentUserId &&
                  col.name === 'active';

                return (
                  <div
                    key={col.name}
                    className="grid sm:grid-cols-[175px_1fr] gap-2 items-start"
                  >
                    <label className="font-mono-num font-semibold text-slate-600 pt-1.5 break-all">
                      {col.name}
                      {!col.editable && (
                        <span className="block text-[10px] font-normal text-slate-400">
                          read-only
                        </span>
                      )}
                    </label>

                    <div>
                      {!col.editable ? (
                        <div className="px-3 py-2 rounded-lg bg-slate-50 border border-[#e4e9f2] font-mono-num text-slate-500 break-all">
                          {rawVal === null || rawVal === undefined ? 'NULL' : String(rawVal)}
                        </div>
                      ) : col.inputType === 'boolean' ? (
                        <label className="inline-flex items-center gap-2 pt-1.5 font-mono-num text-slate-700">
                          <input
                            type="checkbox"
                            disabled={isSelfActiveToggle}
                            checked={Boolean(editDraft[col.name])}
                            onChange={(e) =>
                              setEditDraft((prev) => ({
                                ...prev,
                                [col.name]: e.target.checked,
                              }))
                            }
                            className="rounded border-slate-300"
                          />
                          <span>{editDraft[col.name] ? 'true' : 'false'}</span>
                        </label>
                      ) : col.inputType === 'select' && col.options ? (
                        <select
                          value={String(editDraft[col.name] ?? '')}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, [col.name]: e.target.value }))
                          }
                          className="w-full px-3 py-2 text-xs border border-[#d6deeb] rounded-lg bg-white text-[#0f2147] focus:outline-none focus:border-[#0f2147]"
                        >
                          {col.nullable && <option value="">(NULL)</option>}
                          {col.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : col.inputType === 'textarea' ? (
                        <textarea
                          rows={3}
                          value={String(editDraft[col.name] ?? '')}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, [col.name]: e.target.value }))
                          }
                          className="w-full px-3 py-2 text-xs border border-[#d6deeb] rounded-lg text-[#0f2147] focus:outline-none focus:border-[#0f2147]"
                        />
                      ) : (
                        <input
                          type={
                            col.inputType === 'integer' || col.inputType === 'number'
                              ? 'number'
                              : 'text'
                          }
                          step={col.inputType === 'number' ? 'any' : col.inputType === 'integer' ? '1' : undefined}
                          value={String(editDraft[col.name] ?? '')}
                          placeholder={col.nullable ? 'Kosongkan untuk NULL' : undefined}
                          onChange={(e) =>
                            setEditDraft((prev) => ({ ...prev, [col.name]: e.target.value }))
                          }
                          className={`w-full px-3 py-2 text-xs border border-[#d6deeb] rounded-lg text-[#0f2147] focus:outline-none focus:border-[#0f2147] ${
                            col.inputType === 'integer' || col.inputType === 'number'
                              ? 'font-mono-num'
                              : ''
                          }`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3.5 border-t border-[#e4e9f2] bg-[#fafbfd] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={saveBusy}
                onClick={() => setEditingRow(null)}
                className="px-4 py-2 rounded-lg border border-[#d6deeb] bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saveBusy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saveBusy ? 'Menyimpan…' : 'Simpan Perubahan'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && data && (
        <div className="fixed inset-0 z-50 bg-[#0c1b3a]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0f2147]">
              Hapus Baris #{String(deleteTarget.id)} dari {data.table}?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Baris ini akan dihapus permanen dari PostgreSQL.
              {data.table === 'programs'
                ? ' Menghapus baris program juga akan ikut menghapus item RAB, log aktivitas, dan notifikasi yang terkait.'
                : ''}
            </p>

            {deleteError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60"
              >
                {deleteBusy ? 'Menghapus…' : 'Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
