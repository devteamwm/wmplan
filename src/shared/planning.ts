export type UserRole = 'Divisi' | 'BOD' | 'Finance' | 'Superadmin';

export type ProgramStatus =
  | 'Draft'
  | 'Submitted'
  | 'Finance_Review'
  | 'Finance_Revised'
  | 'Revision'
  | 'Approved'
  | 'Rejected';

export type ExecutionType = 'One-off' | 'Recurring' | 'Continuous';
export type FrequencyType = 'Bulanan' | 'Setiap 2 bulan' | 'Kuartalan' | 'Semesteran' | 'Custom';
export type AllocationType = 'Sekali saja' | 'Setiap pelaksanaan' | 'Bulan tertentu';

export interface AppUser {
  id: number;
  uid: string | null;
  email: string;
  displayName: string;
  role: UserRole;
  department: string | null;
  departmentId?: number | null;
  departments: string[];
  departmentIds: number[];
  isAdmin: boolean;
  active: boolean;
  createdAt?: string;
}

export interface RabItem {
  id?: number;
  programId?: number;
  name: string;
  category: string;
  allocation: AllocationType;
  month: string; // '2027-01' .. '2027-12'
  qty: number;
  unit: string;
  unitPrice: number;
  note: string;
  sortOrder?: number;
}

export interface ProgramLog {
  id: number;
  programId: number;
  programCode?: string;
  programName?: string;
  department?: string;
  actorEmail: string;
  actorName: string;
  actorRole: string;
  action: string;
  note: string;
  createdAt: string;
}

export interface ProgramRecord {
  id: number;
  code: string;
  department: string;
  departmentId?: number | null;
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
  status: ProgramStatus;
  rabCategory: string;
  picName: string;
  submittedDate: string;
  lastRevisionNote: string;
  lastRevisionBy: string;
  lastRevisionRole: string;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
  items: RabItem[];
  logs: ProgramLog[];
}

export interface NotificationItem {
  id: number;
  targetRole: UserRole;
  targetDepartment: string | null;
  programId: number | null;
  programCode: string;
  title: string;
  message: string;
  kind: string;
  isRead: boolean;
  createdAt: string;
}

export interface EmployeeRecord {
  id: number;
  name: string;
  department: string;
  departmentId?: number | null;
  position: string;
  active: boolean;
}

export interface DepartmentOption {
  id: number;
  name: string;
}

export interface MasterDataMap {
  depts: string[];
  deptOptions: DepartmentOption[];
  programCats: string[];
  budgetCats: string[];
  itemCats: string[];
  employees: EmployeeRecord[];
}

export function formatEmployeePicLabel(emp: Pick<EmployeeRecord, 'name' | 'position'>): string {
  return emp.position ? `${emp.name} — ${emp.position}` : emp.name;
}

export const MONTHS_2027 = Array.from(
  { length: 12 },
  (_, i) => `2027-${String(i + 1).padStart(2, '0')}`,
);

export const MONTH_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export const STATUS_META: Record<
  ProgramStatus,
  { label: string; shortLabel: string; tone: 'neutral' | 'blue' | 'amber' | 'teal' | 'green' | 'red' }
> = {
  Draft: { label: 'Draft Divisi', shortLabel: 'Draft', tone: 'neutral' },
  Submitted: { label: 'Menunggu Review BOD', shortLabel: 'Menunggu BOD', tone: 'blue' },
  Finance_Review: { label: 'Diminta Revisi Finance', shortLabel: 'Revisi Finance', tone: 'teal' },
  Finance_Revised: { label: 'Revisi Finance · Menunggu BOD', shortLabel: 'Hasil Finance', tone: 'blue' },
  Revision: { label: 'Perlu Revisi Divisi', shortLabel: 'Revisi Divisi', tone: 'amber' },
  Approved: { label: 'Disetujui BOD', shortLabel: 'Approved', tone: 'green' },
  Rejected: { label: 'Ditolak BOD', shortLabel: 'Rejected', tone: 'red' },
};

export function formatMoney(n: number): string {
  return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
}

export function formatShortMoney(n: number): string {
  const v = Number(n) || 0;
  if (v >= 1e9) {
    return 'Rp ' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M';
  }
  if (v >= 1e6) {
    return 'Rp ' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt';
  }
  return formatMoney(v);
}

export function formatPct(n: number): string {
  return Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%';
}

export function monthEnd(ym: string): string {
  if (!/^2027-(0[1-9]|1[0-2])$/.test(ym)) return '';
  const monthNum = Number(ym.slice(5));
  const lastDay = new Date(2027, monthNum, 0).getDate();
  return `${ym}-${String(lastDay).padStart(2, '0')}`;
}

export function monthLabel(ym?: string | null): string {
  if (!ym || !/^2027-(0[1-9]|1[0-2])$/.test(ym)) return '—';
  const monthIdx = Number(ym.slice(5)) - 1;
  return `${MONTH_SHORT_ID[monthIdx]} 2027`;
}

export function fullMonthLabel(ym: string): string {
  if (!/^2027-(0[1-9]|1[0-2])$/.test(ym)) return '—';
  return new Date(2027, Number(ym.slice(5)) - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}

export function periodMonths(p: Pick<ProgramRecord, 'startDate' | 'endDate'>): string[] {
  const a = p.startDate?.slice(0, 7);
  const b = p.endDate?.slice(0, 7);
  return MONTHS_2027.filter(
    (m) => a && b && a.startsWith('2027-') && b.startsWith('2027-') && m >= a && m <= b,
  );
}

export function scheduleMonths(
  p: Pick<ProgramRecord, 'startDate' | 'endDate' | 'executionType' | 'frequency' | 'customInterval'>,
): string[] {
  const months = periodMonths(p);
  const stepMap: Record<string, number> = {
    Bulanan: 1,
    'Setiap 2 bulan': 2,
    Kuartalan: 3,
    Semesteran: 6,
    Custom: Number(p.customInterval) || 1,
  };
  const step = Math.max(1, Math.min(12, stepMap[p.frequency] || 1));
  if (p.executionType === 'One-off') return months.slice(0, 1);
  if (p.executionType === 'Recurring') return months.filter((_, i) => i % step === 0);
  return months;
}

export function itemAllocationMonths(
  p: Pick<ProgramRecord, 'startDate' | 'endDate' | 'executionType' | 'frequency' | 'customInterval'>,
  item: Pick<RabItem, 'allocation' | 'month'>,
): string[] {
  if (item.allocation === 'Setiap pelaksanaan') {
    return scheduleMonths(p);
  }
  return item.month ? [item.month] : [];
}

export function calcItemTotal(
  p: Pick<ProgramRecord, 'startDate' | 'endDate' | 'executionType' | 'frequency' | 'customInterval'>,
  item: Pick<RabItem, 'allocation' | 'month' | 'qty' | 'unitPrice'>,
): number {
  return (Number(item.qty) || 0) * (Number(item.unitPrice) || 0) * itemAllocationMonths(p, item).length;
}

export function calcProgramTotal(
  p: Pick<ProgramRecord, 'startDate' | 'endDate' | 'executionType' | 'frequency' | 'customInterval' | 'items'>,
): number {
  return (p.items || []).reduce((acc, item) => acc + calcItemTotal(p, item), 0);
}

export function calcQuarter(p: Pick<ProgramRecord, 'startDate'>): string {
  if (p.startDate && p.startDate.startsWith('2027-')) {
    return `Q${Math.ceil(Number(p.startDate.slice(5, 7)) / 3)}`;
  }
  return 'Belum Ditentukan';
}

export function departmentGroup(dept: string): string {
  if (/^HR-/.test(dept)) return 'Human Resource';
  if (['Brand and Communication', 'Creative'].includes(dept)) return 'Marketing';
  return dept;
}

export function isBudgetIncludedStatus(status: ProgramStatus): boolean {
  return ['Submitted', 'Finance_Review', 'Finance_Revised', 'Approved'].includes(status);
}

export function shiftDateByMonths(dateStr: string, deltaMonths: number): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  const lastDay = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
  dt.setUTCDate(Math.min(d, lastDay));
  return dt.toISOString().slice(0, 10);
}

export function formatDateTimeID(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
