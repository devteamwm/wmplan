import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  CalendarRange,
  ClipboardList,
  Database,
  FileSpreadsheet,
  History,
  LogOut,
  Menu,
  Table2,
  Users,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase.ts';
import type {
  AppUser,
  EmployeeRecord,
  MasterDataMap,
  NotificationItem,
  ProgramRecord,
  UserRole,
} from './shared/planning.ts';
import { BrandMark } from './components/BrandMark.tsx';
import { LoginView } from './components/LoginView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ProgramsView } from './components/ProgramsView.tsx';
import {
  ProgramWizardView,
  type FullProgramPayload,
  type WizardMode,
} from './components/ProgramWizardView.tsx';
import { ProgramDetailView } from './components/ProgramDetailView.tsx';
import { TimelineGanttView } from './components/TimelineGanttView.tsx';
import {
  AuditLogView,
  MasterDataView,
  ScorecardView,
} from './components/ReportsAuditMasterView.tsx';
import { UsersAccessView } from './components/UsersAccessView.tsx';
import { NotificationsDrawer } from './components/NotificationsDrawer.tsx';
import { DatabaseViewerView } from './components/DatabaseViewerView.tsx';

type NavSection =
  | 'dashboard'
  | 'programs'
  | 'wizard'
  | 'detail'
  | 'gantt'
  | 'scorecard'
  | 'masters'
  | 'audit'
  | 'users'
  | 'database';

interface BootstrapPayload {
  user: AppUser;
  masters: MasterDataMap;
  programs: ProgramRecord[];
  notifications: NotificationItem[];
  users: AppUser[];
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [unregisteredInfo, setUnregisteredInfo] = useState<{
    email: string;
    displayName: string;
  } | null>(null);

  const [user, setUser] = useState<AppUser | null>(null);
  const [masters, setMasters] = useState<MasterDataMap>({
    depts: [],
    deptOptions: [],
    programCats: [],
    budgetCats: [],
    itemCats: [],
    employees: [],
  });
  const [programs, setPrograms] = useState<ProgramRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<AppUser[]>([]);

  const [section, setSection] = useState<NavSection>('dashboard');
  const [selectedProgramId, setSelectedProgramId] = useState<number | null>(null);
  const [detailTab, setDetailTab] = useState<'program' | 'rab' | 'history'>('program');
  const [wizardMode, setWizardMode] = useState<WizardMode>('divisi');
  const [editingProgram, setEditingProgram] = useState<ProgramRecord | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<ProgramRecord | null>(null);
  const [programsInitialFilter, setProgramsInitialFilter] = useState<string | undefined>(undefined);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }, []);

  const loadWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    setAuthError(null);
    try {
      const meRes = await authFetch('/api/me');
      const meText = await meRes.text();
      let meData: {
        registered?: boolean;
        email?: string;
        displayName?: string;
        error?: string;
      };
      try {
        meData = JSON.parse(meText);
      } catch {
        throw new Error(
          `Server API mengembalikan respons error (HTTP ${meRes.status}). Periksa Environment Variables (DATABASE_URL) dan Runtime Logs di Vercel.`,
        );
      }
      if (!meRes.ok) {
        throw new Error(meData.error || 'Gagal memverifikasi akun Google.');
      }

      if (!meData.registered) {
        setUser(null);
        setUnregisteredInfo({
          email: meData.email || '',
          displayName: meData.displayName || '',
        });
        return;
      }

      setUnregisteredInfo(null);
      const bootRes = await authFetch('/api/bootstrap');
      const bootText = await bootRes.text();
      let bootData: BootstrapPayload & { error?: string };
      try {
        bootData = JSON.parse(bootText);
      } catch {
        throw new Error(
          `Server API mengembalikan respons error saat memuat data (HTTP ${bootRes.status}). Periksa Runtime Logs di Vercel.`,
        );
      }
      if (!bootRes.ok) {
        throw new Error(bootData.error || 'Gagal memuat workspace perencanaan.');
      }

      setUser(bootData.user);
      setMasters(bootData.masters);
      setPrograms(bootData.programs);
      setNotifications(bootData.notifications);
      setRegisteredUsers(bootData.users || []);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Terjadi kendala saat memuat data.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setFbUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        await loadWorkspace();
      } else {
        setUser(null);
        setUnregisteredInfo(null);
        setPrograms([]);
        setNotifications([]);
        setRegisteredUsers([]);
      }
    });
    return () => unsub();
  }, [loadWorkspace]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const actionableCount = useMemo(() => {
    if (!user) return 0;
    if (user.role === 'Finance') {
      return programs.filter((p) => p.status === 'Finance_Review').length;
    }
    if (user.role === 'BOD') {
      return programs.filter((p) => ['Submitted', 'Finance_Revised'].includes(p.status)).length;
    }
    return programs.filter((p) => ['Draft', 'Revision'].includes(p.status)).length;
  }, [user, programs]);

  const activeProgram = useMemo(
    () => programs.find((p) => p.id === selectedProgramId) || null,
    [programs, selectedProgramId],
  );

  const userInitials = useMemo(() => {
    const parts = (user?.displayName || user?.email || 'WM').trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  }, [user?.displayName, user?.email]);

  const navigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const openProgram = (id: number, tab: 'program' | 'rab' | 'history' = 'program') => {
    setSelectedProgramId(id);
    setDetailTab(tab);
    setSection('detail');
    setMobileMenuOpen(false);
  };

  const openNewProgram = () => {
    setWizardMode('divisi');
    setEditingProgram(null);
    setDuplicateSource(null);
    setSection('wizard');
    setMobileMenuOpen(false);
  };

  const openEditProgram = (program: ProgramRecord) => {
    setWizardMode('divisi');
    setEditingProgram(program);
    setDuplicateSource(null);
    setSection('wizard');
  };

  const openBodDirectRevise = (program: ProgramRecord) => {
    setWizardMode('bod_direct');
    setEditingProgram(program);
    setDuplicateSource(null);
    setSelectedProgramId(program.id);
    setSection('wizard');
  };

  const openFinanceFullRevise = (program: ProgramRecord) => {
    setWizardMode('finance_revise');
    setEditingProgram(program);
    setDuplicateSource(null);
    setSelectedProgramId(program.id);
    setSection('wizard');
  };

  const openDuplicateProgram = (program: ProgramRecord) => {
    setWizardMode('divisi');
    setEditingProgram(null);
    setDuplicateSource(program);
    setSection('wizard');
  };

  /* --------------------------- API Mutations --------------------------- */
  const handleSaveProgram = async (payload: FullProgramPayload) => {
    const { supportFiles = [], ...programPayload } = payload;
    if (wizardMode === 'bod_direct' && payload.id) {
      const res = await authFetch(`/api/programs/${payload.id}/bod-direct-revise`, {
        method: 'POST',
        body: JSON.stringify(programPayload),
      });
      const data = (await res.json()) as { id?: number; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan revisi langsung BOD.');
      }
      await loadWorkspace();
      showToast(
        payload.approveAfter
          ? 'Revisi langsung BOD disimpan dan program berhasil disetujui.'
          : 'Revisi langsung BOD pada detail program & RAB berhasil disimpan.',
      );
      openProgram(payload.id);
      return;
    }

    if (wizardMode === 'finance_revise' && payload.id) {
      const res = await authFetch(`/api/programs/${payload.id}/finance-revise`, {
        method: 'POST',
        body: JSON.stringify(programPayload),
      });
      const data = (await res.json()) as { id?: number; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan revisi Finance.');
      }
      await loadWorkspace();
      showToast(
        payload.outcome === 'return_to_divisi'
          ? 'Revisi Finance disimpan dan pengajuan dikembalikan ke Divisi.'
          : 'Hasil revisi detail & RAB Finance berhasil dikirim kembali ke BOD.',
      );
      openProgram(payload.id);
      return;
    }

    const url = payload.id ? `/api/programs/${payload.id}` : '/api/programs';
    const method = payload.id ? 'PUT' : 'POST';
    const res = await authFetch(url, {
      method,
      body: JSON.stringify(programPayload),
    });
    const data = (await res.json()) as { id?: number; error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Gagal menyimpan pengajuan.');
    }

    let uploadError: string | null = null;
    if (data.id) {
      for (const file of supportFiles) {
        try {
          const uploadRes = await authFetch(`/api/programs/${data.id}/attachments`, {
            method: 'POST',
            headers: {
              'Content-Type': file.type || 'application/octet-stream',
              'X-File-Name': encodeURIComponent(file.name),
            },
            body: file,
          });
          const uploadData = (await uploadRes.json()) as { error?: string };
          if (!uploadRes.ok) {
            uploadError = `${file.name}: ${uploadData.error || 'Gagal mengunggah file.'}`;
            break;
          }
        } catch (error: unknown) {
          uploadError = `${file.name}: ${
            error instanceof Error ? error.message : 'Gagal mengunggah file.'
          }`;
          break;
        }
      }
    }

    await loadWorkspace();
    if (uploadError) {
      showToast(`Program tersimpan, tetapi lampiran belum seluruhnya terunggah. ${uploadError}`, 'err');
      if (data.id) openProgram(data.id);
      return;
    }
    showToast(
      payload.submit
        ? 'Pengajuan program & RAB berhasil dikirim ke BOD.'
        : 'Draft program berhasil disimpan.',
    );
    if (data.id) {
      openProgram(data.id);
    } else {
      navigate('programs');
    }
  };

  const handleDeleteDraft = async (id: number) => {
    const res = await authFetch(`/api/programs/${id}`, { method: 'DELETE' });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || 'Gagal menghapus draft.', 'err');
      throw new Error(data.error || 'Gagal menghapus draft.');
    }
    await loadWorkspace();
    showToast('Draft program berhasil dihapus.');
  };

  const handleBulkApprove = async (ids: number[]) => {
    const res = await authFetch('/api/programs/bulk-approve', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });
    const data = (await res.json()) as { approvedCount?: number; error?: string };
    if (!res.ok) {
      showToast(data.error || 'Gagal melakukan persetujuan massal.', 'err');
      return;
    }
    await loadWorkspace();
    showToast(`${data.approvedCount || ids.length} pengajuan berhasil disetujui BOD.`);
  };

  const handleBodAction = async (
    id: number,
    action: 'approve' | 'revise_divisi' | 'delegate_finance' | 'reject',
    note: string,
  ) => {
    const res = await authFetch(`/api/programs/${id}/bod-action`, {
      method: 'POST',
      body: JSON.stringify({ action, note }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memproses keputusan BOD.');
    }
    await loadWorkspace();
    const msgMap = {
      approve: 'Pengajuan berhasil disetujui BOD.',
      delegate_finance: 'Instruksi revisi telah diteruskan ke tim Finance.',
      revise_divisi: 'Permintaan revisi telah dikirim ke Divisi.',
      reject: 'Pengajuan ditolak oleh BOD.',
    };
    showToast(msgMap[action]);
  };

  const handleMoveTimeline = async (id: number, targetMonth: number) => {
    const res = await authFetch(`/api/programs/${id}/timeline`, {
      method: 'PATCH',
      body: JSON.stringify({ targetMonth }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || 'Gagal memindahkan jadwal.', 'err');
      return;
    }
    await loadWorkspace();
    showToast('Jadwal pelaksanaan program berhasil digeser.');
  };

  const handleMarkNotifRead = async (id: number) => {
    await authFetch('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ id }),
    });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const handleMarkAllNotifRead = async () => {
    await authFetch('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ all: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleAddMaster = async (
    kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat',
    name: string,
  ) => {
    const res = await authFetch('/api/masters', {
      method: 'POST',
      body: JSON.stringify({ kind, name }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || 'Gagal menambah master data.', 'err');
      return;
    }
    await loadWorkspace();
    showToast(`Master data "${name}" ditambahkan.`);
  };

  const handleDeleteMaster = async (
    kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat',
    name: string,
  ) => {
    const res = await authFetch('/api/masters', {
      method: 'DELETE',
      body: JSON.stringify({ kind, name }),
    });
    const responseBody = await res.text();
    let data: { error?: string } = {};
    if (responseBody.trim()) {
      try {
        data = JSON.parse(responseBody) as { error?: string };
      } catch {
        if (res.ok) {
          throw new Error('Server mengembalikan respons tidak valid saat menghapus master data.');
        }
      }
    }
    if (!res.ok) {
      throw new Error(data.error || `Gagal menghapus master data (HTTP ${res.status}).`);
    }
    await loadWorkspace();
    showToast(`Master data "${name}" berhasil dihapus.`);
  };

  const handleUpdateMaster = async (
    kind: 'dept' | 'program_cat' | 'budget_cat' | 'item_cat',
    currentName: string,
    name: string,
  ) => {
    const res = await authFetch('/api/masters', {
      method: 'PATCH',
      body: JSON.stringify({ kind, currentName, name }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || `Gagal memperbarui master data (HTTP ${res.status}).`);
    }
    await loadWorkspace();
    showToast(`Master data "${currentName}" diperbarui menjadi "${name}".`);
  };

  const handleCreateEmployee = async (payload: {
    name: string;
    department: string;
    position: string;
  }): Promise<EmployeeRecord> => {
    const res = await authFetch('/api/employees', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { error?: string; employee?: EmployeeRecord };
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mendaftarkan karyawan.');
    }
    if (!data.employee) {
      throw new Error('Data PIC berhasil diproses tetapi respons karyawan tidak tersedia.');
    }
    await loadWorkspace();
    showToast(`Karyawan ${payload.name} (${payload.position}) didaftarkan di ${payload.department}.`);
    return data.employee;
  };

  const handleUpdateEmployee = async (
    id: number,
    payload: { name: string; department: string; position: string },
  ) => {
    const res = await authFetch(`/api/employees/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui data karyawan.');
    }
    await loadWorkspace();
    showToast(`Data karyawan ${payload.name} berhasil diperbarui.`);
  };

  const handleDeleteEmployee = async (id: number) => {
    const res = await authFetch(`/api/employees/${id}`, { method: 'DELETE' });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || 'Gagal menghapus data karyawan.', 'err');
      return;
    }
    await loadWorkspace();
    showToast('Data karyawan berhasil dihapus dari direktori PIC.');
  };

  const handleCreateUser = async (payload: {
    email: string;
    displayName: string;
    role: UserRole;
    department: string | null;
  }) => {
    const res = await authFetch('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mendaftarkan pengguna.');
    }
    await loadWorkspace();
    showToast(`Akun Google ${payload.email} berhasil didaftarkan sebagai ${payload.role}.`);
  };

  const handleUpdateUser = async (
    id: number,
    payload: {
      displayName: string;
      role: UserRole;
      departments: string[];
      departmentIds: number[];
      active: boolean;
    },
  ) => {
    const res = await authFetch(`/api/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui pengguna.');
    }
    await loadWorkspace();
    if (user && id === user.id) {
      setSection('dashboard');
    }
    showToast('Hak akses pengguna berhasil diperbarui.');
  };

  const handleDeleteUser = async (id: number) => {
    const res = await authFetch(`/api/users/${id}`, { method: 'DELETE' });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(data.error || 'Gagal menghapus pengguna.', 'err');
      return;
    }
    await loadWorkspace();
    showToast('Akses pengguna berhasil dihapus.');
  };

  const handleSignOut = async () => {
    await logOut();
    setSection('dashboard');
    setSelectedProgramId(null);
  };

  /* ----------------------------- Auth Gates ----------------------------- */
  if (!authReady || (fbUser && loadingWorkspace && !user && !unregisteredInfo)) {
    return (
      <div className="min-h-screen bg-[#f5f7fb] flex items-center justify-center p-6">
        <div className="bg-white border border-[#e4e9f2] rounded-xl px-8 py-7 text-center max-w-sm w-full space-y-3">
          <div className="flex justify-center">
            <BrandMark tone="dark" compact />
          </div>
          <p className="text-sm font-semibold text-[#0f2147]">Memuat Portal Perencanaan 2027…</p>
          <p className="text-xs text-slate-500">Memverifikasi sesi Google dan hak akses peran.</p>
        </div>
      </div>
    );
  }

  if (!fbUser || !user) {
    return (
      <LoginView
        unregisteredEmail={unregisteredInfo?.email || null}
        unregisteredName={unregisteredInfo?.displayName || null}
        authError={authError}
        onSignedIn={loadWorkspace}
        onResetUnregistered={() => setUnregisteredInfo(null)}
      />
    );
  }

  /* --------------------------- Navigation Config --------------------------- */
  const navGroups: Array<{
    label: string;
    items: Array<{
      id: NavSection;
      label: string;
      icon: React.FC<{ className?: string }>;
      count?: number;
      visible: boolean;
    }>;
  }> = [
      {
        label: 'Perencanaan 2027',
        items: [
          { id: 'dashboard', label: 'Dashboard', icon: BarChart3, visible: true },
          {
            id: 'programs',
            label: user.role === 'Finance' ? 'Antrean & Program' : 'Program Kerja',
            icon: ClipboardList,
            count: actionableCount,
            visible: true,
          },
          { id: 'gantt', label: 'Gantt Chart 2027', icon: CalendarRange, visible: true },
          { id: 'scorecard', label: 'Scorecard & Recap', icon: FileSpreadsheet, visible: true },
        ],
      },
      {
        label: 'Tata Kelola',
        items: [
          {
            id: 'masters',
            label: 'Master Data',
            icon: Database,
            visible: user.role === 'Superadmin' || user.role === 'BOD' || user.role === 'Finance',
          },
          { id: 'audit', label: 'Activity Log', icon: History, visible: true },
          {
            id: 'users',
            label: 'Manajemen Akses',
            icon: Users,
            visible: user.role === 'Superadmin' || user.role === 'BOD' || user.isAdmin,
          },
          {
            id: 'database',
            label: 'Database Viewer',
            icon: Table2,
            visible: user.role === 'Superadmin',
          },
        ],
      },
    ];

  const sectionTitleMap: Record<NavSection, string> = {
    dashboard: 'Dashboard Eksekutif',
    programs: user.role === 'Finance' ? 'Antrean Revisi & Program' : 'Daftar Program Kerja',
    wizard:
      wizardMode === 'bod_direct'
        ? 'Revisi Langsung BOD'
        : wizardMode === 'finance_revise'
          ? 'Revisi Pengajuan Finance'
          : editingProgram
            ? 'Edit Pengajuan Program'
            : 'Pengajuan Program Baru',
    detail: activeProgram ? activeProgram.code : 'Detail Program',
    gantt: 'Gantt Chart Bulanan 2027',
    scorecard: 'Scorecard & Rekapitulasi',
    masters: 'Master Data Referensi',
    audit: 'Activity Log',
    users: 'Manajemen Akses & Email Google',
    database: 'Database Viewer · PostgreSQL',
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0f2147] text-slate-100 select-none">
      <div className="h-14 sm:h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <BrandMark tone="light" />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Tutup navigasi"
          className="lg:hidden p-2 -mr-1.5 rounded-lg text-slate-300 hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav
        className="flex-1 px-3 py-4 space-y-5 overflow-y-auto scroll-thin"
        aria-label="Navigasi utama"
      >
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((item) => item.visible);
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label} className="space-y-1">
              <div className="px-3.5 pb-1 text-[11px] font-semibold tracking-wide text-slate-400">
                {group.label}
              </div>
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active =
                  section === item.id ||
                  ((section === 'detail' || section === 'wizard') && item.id === 'programs');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3.5 min-h-[42px] py-2 rounded-lg text-[13.5px] transition-colors ${active
                        ? 'bg-white/15 text-white font-semibold'
                        : 'text-slate-300 font-medium hover:bg-white/8 hover:text-white'
                      }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${active ? 'text-[#f28b28]' : 'text-slate-400'
                          }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && item.count > 0 && (
                      <span className="font-mono-num text-xs font-semibold text-amber-300 shrink-0">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
        <div className="flex items-center gap-3 px-1">
          <div className="w-9 h-9 rounded-lg bg-white/12 border border-white/15 flex items-center justify-center text-xs font-bold text-amber-200 shrink-0">
            {userInitials}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">{user.displayName}</div>
            <div className="text-[11px] text-slate-300 truncate">
              {user.role}
              {user.role === 'Divisi' && user.departments.length > 0
                ? ` · ${user.departments.join(', ')}`
                : user.role === 'Divisi' && user.department
                  ? ` · ${user.department}`
                  : ''}
            </div>
            <div className="text-[10.5px] text-slate-400 font-mono-num truncate">
              {user.email}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 min-h-[40px] py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Keluar Akun</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0c1b3a]/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[276px] max-w-[85vw] h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean 3-Zone Top Header */}
        <header className="h-14 sm:h-16 bg-white border-b border-[#e4e9f2] sticky top-0 z-30 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 min-w-[40px] min-h-[40px] flex items-center justify-center"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="hidden md:inline text-slate-400 font-medium whitespace-nowrap">
                WM Center 2027
              </span>
              <span className="hidden md:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-bold text-[#0f2147] truncate">
                {sectionTitleMap[section]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 min-h-[38px] py-1.5 rounded-lg border border-[#e4e9f2] bg-white text-xs font-semibold text-[#0f2147] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Bell className="w-4 h-4 text-slate-600" />
              <span className="hidden sm:inline">Notifikasi</span>
              {unreadCount > 0 && (
                <span className="font-mono-num text-[#d97706] font-bold">{unreadCount}</span>
              )}
            </button>

            <div className="hidden md:flex items-center gap-2.5 pl-3 border-l border-[#e4e9f2]">
              <div className="text-right leading-tight">
                <div className="text-xs font-semibold text-[#0f2147]">{user.displayName}</div>
                <div className="text-[11px] text-slate-500">
                  {user.role}
                  {user.role === 'Divisi' && user.departments.length > 0
                    ? ` · ${user.departments.join(', ')}`
                    : user.role === 'Divisi' && user.department
                      ? ` · ${user.department}`
                      : ''}
                </div>
              </div>
              <div className="w-8 h-8 rounded-lg bg-[#eef2f9] border border-[#dce4f2] flex items-center justify-center text-[11px] font-bold text-[#0f2147] shrink-0">
                {userInitials}
              </div>
            </div>
          </div>
        </header>

        {/* Toast Message */}
        {toast && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4">
            <div
              role="status"
              className={`max-w-[1360px] mx-auto px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${toast.type === 'err'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Tutup pesan"
                className="p-1 text-current opacity-70 hover:opacity-100 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-7 max-w-[1360px] w-full mx-auto">
          {section === 'dashboard' && (
            <DashboardView
              user={user}
              programs={programs}
              onOpenProgram={openProgram}
              onNewProgram={openNewProgram}
              onGoPrograms={(filter) => {
                setProgramsInitialFilter(filter);
                navigate('programs');
              }}
            />
          )}

          {section === 'programs' && (
            <ProgramsView
              user={user}
              programs={programs}
              masters={masters}
              initialStatusFilter={programsInitialFilter}
              onClearInitialFilter={() => setProgramsInitialFilter(undefined)}
              onOpenProgram={openProgram}
              onNewProgram={openNewProgram}
              onEditProgram={openEditProgram}
              onDuplicateProgram={openDuplicateProgram}
              onDeleteDraft={handleDeleteDraft}
              onBulkApprove={handleBulkApprove}
            />
          )}

          {section === 'wizard' &&
            (user.role === 'Divisi' ||
              user.role === 'Superadmin' ||
              user.isAdmin ||
              (user.role === 'BOD' && wizardMode === 'bod_direct') ||
              (user.role === 'Finance' && wizardMode === 'finance_revise')) && (
              <ProgramWizardView
                user={user}
                masters={masters}
                mode={wizardMode}
                editingProgram={editingProgram}
                duplicateSource={duplicateSource}
                onCreateEmployee={handleCreateEmployee}
                onCancel={() => {
                  if (wizardMode !== 'divisi' && editingProgram) {
                    openProgram(editingProgram.id);
                  } else {
                    navigate('programs');
                  }
                }}
                onSave={handleSaveProgram}
              />
            )}

          {section === 'detail' && activeProgram && (
            <ProgramDetailView
              user={user}
              program={activeProgram}
              initialTab={detailTab}
              onBack={() => navigate('programs')}
              onEditDivisi={openEditProgram}
              onBodDirectRevise={openBodDirectRevise}
              onFinanceFullRevise={openFinanceFullRevise}
              onDeleteDraft={handleDeleteDraft}
              onBodAction={handleBodAction}
            />
          )}

          {section === 'detail' && !activeProgram && (
            <div className="bg-white border border-[#e4e9f2] rounded-xl p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-[#0f2147]">
                Program tidak ditemukan atau berada di luar cakupan akses Anda.
              </p>
              <button
                type="button"
                onClick={() => navigate('programs')}
                className="px-4 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold"
              >
                Kembali ke Daftar Program
              </button>
            </div>
          )}

          {section === 'gantt' && (
            <TimelineGanttView
              user={user}
              programs={programs}
              masters={masters}
              onOpenProgram={(id) => openProgram(id)}
              onMoveTimeline={handleMoveTimeline}
              onQuickBodRevision={(id, note) => handleBodAction(id, 'revise_divisi', note)}
            />
          )}

          {section === 'scorecard' && (
            <ScorecardView
              user={user}
              programs={programs}
              onOpenProgram={(id) => openProgram(id)}
            />
          )}

          {section === 'masters' &&
            (user.role === 'Superadmin' || user.role === 'BOD' || user.role === 'Finance') && (
              <MasterDataView
                masters={masters}
                onAddMaster={handleAddMaster}
                onUpdateMaster={handleUpdateMaster}
                onDeleteMaster={handleDeleteMaster}
                onCreateEmployee={handleCreateEmployee}
                onUpdateEmployee={handleUpdateEmployee}
                onDeleteEmployee={handleDeleteEmployee}
              />
            )}

          {section === 'audit' && (
            <AuditLogView programs={programs} onOpenProgram={(id) => openProgram(id)} />
          )}

          {section === 'users' &&
            (user.role === 'Superadmin' || user.role === 'BOD' || user.isAdmin) && (
              <UsersAccessView
                currentUser={user}
                users={registeredUsers}
                masters={masters}
                onCreateUser={handleCreateUser}
                onUpdateUser={handleUpdateUser}
                onDeleteUser={handleDeleteUser}
              />
            )}

          {section === 'database' && user.role === 'Superadmin' && (
            <DatabaseViewerView
              currentUserId={user.id}
              onDataChanged={loadWorkspace}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* Notifications Drawer */}
      <NotificationsDrawer
        open={notifOpen}
        notifications={notifications}
        onClose={() => setNotifOpen(false)}
        onMarkRead={handleMarkNotifRead}
        onMarkAllRead={handleMarkAllNotifRead}
        onOpenProgram={(id) => openProgram(id)}
      />
    </div>
  );
}
