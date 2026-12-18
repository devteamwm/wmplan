import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, User, UserPlus } from 'lucide-react';
import { formatEmployeePicLabel, type EmployeeRecord } from '../shared/planning.ts';

interface EmployeeComboboxProps {
  employees: EmployeeRecord[];
  department: string;
  value: string;
  onChange: (picLabel: string) => void;
  onAddEmployee: (payload: {
    name: string;
    department: string;
    position: string;
  }) => Promise<EmployeeRecord>;
  placeholder?: string;
}

interface ComboboxOption {
  key: string;
  label: string;
  name: string;
  position: string;
  isLegacy?: boolean;
}

export const EmployeeCombobox: React.FC<EmployeeComboboxProps> = ({
  employees,
  department,
  value,
  onChange,
  onAddEmployee,
  placeholder = 'Cari & pilih karyawan sesuai divisi…',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPosition, setNewPosition] = useState('');
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [recentlyAdded, setRecentlyAdded] = useState<EmployeeRecord | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const deptEmployees = useMemo(() => {
    const cleanDept = department.trim().toLowerCase();
    const available = recentlyAdded
      ? [...employees.filter((employee) => employee.id !== recentlyAdded.id), recentlyAdded]
      : employees;
    return available
      .filter((e) => e.active && e.department.trim().toLowerCase() === cleanDept)
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [employees, department, recentlyAdded]);

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    const position = newPosition.trim();
    if (!name || !position) {
      setAddError('Nama dan jabatan PIC wajib diisi.');
      return;
    }

    setAddBusy(true);
    setAddError(null);
    try {
      const employee = await onAddEmployee({ name, department, position });
      setRecentlyAdded(employee);
      onChange(formatEmployeePicLabel(employee));
      setNewName('');
      setNewPosition('');
      setShowAddForm(false);
      setOpen(false);
    } catch (error) {
      setAddError(error instanceof Error ? error.message : 'Gagal menambahkan PIC.');
    } finally {
      setAddBusy(false);
    }
  };

  const options = useMemo<ComboboxOption[]>(() => {
    const list: ComboboxOption[] = deptEmployees.map((emp) => ({
      key: `emp-${emp.id}`,
      label: formatEmployeePicLabel(emp),
      name: emp.name,
      position: emp.position,
    }));

    const trimmedVal = value.trim();
    if (trimmedVal) {
      const exists = list.some(
        (opt) =>
          opt.label.toLowerCase() === trimmedVal.toLowerCase() ||
          opt.name.toLowerCase() === trimmedVal.toLowerCase(),
      );
      if (!exists) {
        list.unshift({
          key: `legacy-${trimmedVal}`,
          label: trimmedVal,
          name: trimmedVal,
          position: 'PIC tercatat sebelumnya',
          isLegacy: true,
        });
      }
    }

    return list;
  }, [deptEmployees, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.name.toLowerCase().includes(q) ||
        opt.position.toLowerCase().includes(q) ||
        opt.label.toLowerCase().includes(q),
    );
  }, [options, query]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, open, department]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => searchRef.current?.focus(), 0);
    } else {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectOption = (opt: ComboboxOption) => {
    onChange(opt.label);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[highlightIdx]) {
        selectOption(filtered[highlightIdx]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative" onKeyDown={handleKeyDown}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm border rounded-lg bg-white text-left transition-colors ${
          open ? 'border-[#0f2147] ring-1 ring-[#0f2147]/15' : 'border-[#d6deeb] hover:border-slate-400'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <User className="w-4 h-4 text-slate-400 shrink-0" />
          <span className={`truncate ${value ? 'text-[#0f2147] font-medium' : 'text-slate-400'}`}>
            {value || placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <button
        type="button"
        onClick={() => {
          setShowAddForm((visible) => !visible);
          setAddError(null);
        }}
        className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0f766e] hover:text-[#115e59]"
      >
        <UserPlus className="h-3.5 w-3.5" />
        Tambah PIC ke daftar divisi
      </button>

      {showAddForm && (
        <form
          onSubmit={handleAddEmployee}
          className="mt-2 space-y-2 rounded-lg border border-[#d6e8e4] bg-[#f7fbfa] p-3"
        >
          <div className="text-xs font-semibold text-[#0f2147]">
            PIC baru · {department || 'Pilih divisi'}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama PIC"
              aria-label="Nama PIC baru"
              className="w-full rounded-md border border-[#d6deeb] bg-white px-3 py-2 text-sm focus:border-[#0f2147] focus:outline-none"
            />
            <input
              value={newPosition}
              onChange={(e) => setNewPosition(e.target.value)}
              placeholder="Jabatan"
              aria-label="Jabatan PIC baru"
              className="w-full rounded-md border border-[#d6deeb] bg-white px-3 py-2 text-sm focus:border-[#0f2147] focus:outline-none"
            />
          </div>
          {addError && <p className="text-xs text-red-600">{addError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={addBusy}
              onClick={() => {
                setShowAddForm(false);
                setAddError(null);
              }}
              className="rounded-md px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={addBusy || !department}
              className="rounded-md bg-[#0f2147] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#193465] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {addBusy ? 'Menyimpan…' : 'Simpan & pilih PIC'}
            </button>
          </div>
        </form>
      )}

      {open && (
        <div className="absolute z-40 mt-1.5 w-full bg-white border border-[#d6deeb] rounded-xl shadow-lg overflow-hidden">
          <div className="px-3 py-2 border-b border-[#eef2f7] bg-[#f8fafd] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
              <span className="truncate">Karyawan Divisi {department || '—'}</span>
              <span className="font-mono-num shrink-0">{deptEmployees.length} terdaftar</span>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama karyawan atau jabatan…"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-[#d6deeb] rounded-md focus:outline-none focus:border-[#0f2147]"
              />
            </div>
          </div>

          <ul
            role="listbox"
            className="max-h-60 overflow-y-auto py-1 divide-y divide-[#f3f6fb]"
          >
            {filtered.length === 0 ? (
              <li className="px-3.5 py-3 text-xs text-slate-500 leading-relaxed">
                {deptEmployees.length === 0 ? (
                  <>
                    Belum ada karyawan terdaftar untuk divisi <strong>{department}</strong>.
                    Daftarkan terlebih dahulu di menu <strong>Master Data</strong>.
                  </>
                ) : (
                  <>
                    Karyawan atau jabatan tidak ditemukan pada divisi <strong>{department}</strong>.
                  </>
                )}
              </li>
            ) : (
              filtered.map((opt, idx) => {
                const selected =
                  opt.label.toLowerCase() === value.trim().toLowerCase() ||
                  opt.name.toLowerCase() === value.trim().toLowerCase();
                const highlighted = idx === highlightIdx;
                return (
                  <li key={opt.key} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={() => selectOption(opt)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors ${
                        highlighted ? 'bg-[#f2f6fd]' : 'bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-sm truncate ${
                            selected
                              ? 'font-semibold text-[#0f2147]'
                              : highlighted
                                ? 'font-medium text-[#0f2147]'
                                : 'font-medium text-slate-800'
                          }`}
                        >
                          {opt.name}
                        </div>
                        <div
                          className={`text-[11px] truncate ${
                            opt.isLegacy ? 'text-amber-700' : 'text-slate-500'
                          }`}
                        >
                          {opt.position}
                        </div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#0f766e] shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
