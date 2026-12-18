import React, { useState } from 'react';
import { Edit3, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import type { AppUser, MasterDataMap, UserRole } from '../shared/planning.ts';
import { TablePagination, useTablePagination } from './TablePagination.tsx';

interface UsersAccessViewProps {
  currentUser: AppUser;
  users: AppUser[];
  masters: MasterDataMap;
  onCreateUser: (payload: {
    email: string;
    displayName: string;
    role: UserRole;
    department: string | null;
  }) => Promise<void>;
  onUpdateUser: (
    id: number,
    payload: {
      displayName: string;
      role: UserRole;
      departments: string[];
      departmentIds: number[];
      active: boolean;
    },
  ) => Promise<void>;
  onDeleteUser: (id: number) => Promise<void>;
}

const BASE_ROLES: UserRole[] = ['Divisi', 'BOD', 'Finance'];
const ALL_ROLES: UserRole[] = ['Divisi', 'BOD', 'Finance', 'Superadmin'];

function formatDepartments(user: AppUser, masters: MasterDataMap): string {
  const departments =
    user.departmentIds?.length > 0
      ? user.departmentIds
          .map((id) => masters.deptOptions.find((department) => department.id === id)?.name)
          .filter((name): name is string => Boolean(name))
      : user.departments.length > 0
        ? user.departments.filter((department) => masters.depts.includes(department))
        : user.department && masters.depts.includes(user.department)
          ? [user.department]
          : [];
  return [...new Set(departments)].join(', ') || '—';
}

export const UsersAccessView: React.FC<UsersAccessViewProps> = ({
  currentUser,
  users,
  masters,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
}) => {
  const pagination = useTablePagination(users);
  const canAssignSuperadmin = currentUser.role === 'Superadmin' || currentUser.isAdmin;
  const assignableRoles = canAssignSuperadmin ? ALL_ROLES : BASE_ROLES;

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<UserRole>('Divisi');
  const [department, setDepartment] = useState<string>(masters.depts[0] || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [createBusy, setCreateBusy] = useState(false);

  const [editing, setEditing] = useState<AppUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('Divisi');
  const [editDepartments, setEditDepartments] = useState<string[]>([]);
  const [editActive, setEditActive] = useState(true);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AppUser | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFormError('Masukkan alamat Google Email yang valid.');
      return;
    }
    if (role === 'Divisi' && !department) {
      setFormError('Pilih divisi untuk pengguna dengan role Divisi.');
      return;
    }
    setCreateBusy(true);
    try {
      await onCreateUser({
        email: cleanEmail,
        displayName: displayName.trim() || cleanEmail.split('@')[0],
        role,
        department: role === 'Divisi' ? department : null,
      });
      setEmail('');
      setDisplayName('');
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Gagal mendaftarkan pengguna.');
    } finally {
      setCreateBusy(false);
    }
  };

  const openEdit = (u: AppUser) => {
    setEditing(u);
    setEditName(u.displayName);
    setEditRole(u.role);
    const departmentOptions = masters.deptOptions ?? [];
    const storedIds = (u.departmentIds ?? []).length > 0
      ? u.departmentIds
      : u.departmentId
        ? [u.departmentId]
        : [];
    const namesFromIds = storedIds
      .map((id) => departmentOptions.find((option) => option.id === id)?.name)
      .filter((name): name is string => Boolean(name));
    const storedNames = u.departments.length > 0
      ? u.departments
      : u.department
        ? [u.department]
        : [];
    const selectedNames =
      namesFromIds.length === storedIds.length && namesFromIds.length > 0
        ? namesFromIds
        : storedNames;
    setEditDepartments([...new Set(selectedNames)].filter((name) => masters.depts.includes(name)));
    setEditActive(u.active);
    setEditError(null);
  };

  const handleUpdate = async () => {
    if (!editing) return;
    setEditError(null);
    if (editRole === 'Divisi' && editDepartments.length === 0) {
      setEditError('Pilih minimal satu divisi untuk role Divisi.');
      return;
    }
    setEditBusy(true);
    try {
      await onUpdateUser(editing.id, {
        displayName: editName.trim() || editing.displayName,
        role: editRole,
        departments: editRole === 'Divisi' ? editDepartments : [],
        departmentIds: editRole === 'Divisi'
          ? (() => {
              const options = masters.deptOptions ?? [];
              const matching = editDepartments
                .map((name) => options.find((option) => option.name === name))
                .filter((option) => option !== undefined);
              return matching.length === editDepartments.length
                ? matching.map((option) => option.id)
                : [];
            })()
          : [],
        active: editActive,
      });
      setEditing(null);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui pengguna.');
    } finally {
      setEditBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await onDeleteUser(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0f2147] tracking-tight">
          Manajemen Akses &amp; Email Google
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Daftarkan alamat Google Email pengguna beserta role (Divisi, BOD, Finance, atau
          Superadmin). Saat login dengan Google, hak akses dan isolasi divisi diterapkan otomatis
          dari tabel ini.
        </p>
      </div>

      {/* Info strip for Admin / Superadmin role testing */}
      {(currentUser.isAdmin || currentUser.role === 'Superadmin') && (
        <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex items-start gap-3 text-xs text-slate-700">
          <ShieldCheck className="w-4 h-4 text-[#1e408a] shrink-0 mt-0.5" />
          <div>
            <strong className="text-[#0f2147]">Akses Superadmin / Admin Aktif:</strong> Role{' '}
            <strong>Superadmin</strong> memiliki akses eksklusif ke menu{' '}
            <strong>Database Viewer</strong>. Anda juga dapat mengganti role akun Anda sendiri di
            bawah untuk menguji alur kerja <strong>Divisi</strong>, <strong>Finance</strong>, atau{' '}
            <strong>BOD</strong>, lalu kembali ke <strong>Superadmin</strong> kapan saja.
          </div>
        </div>
      )}

      {/* Register Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#e4e9f2] rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#0f2147]">
          <UserPlus className="w-4 h-4 text-[#0f766e]" />
          <span>Daftarkan Akun Google Baru</span>
        </div>

        {formError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
            {formError}
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Google Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@gmail.com"
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nama pengguna"
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#d6deeb] rounded-lg focus:outline-none focus:border-[#0f2147]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Role *</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#d6deeb] rounded-lg bg-white focus:outline-none focus:border-[#0f2147]"
            >
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Divisi {role === 'Divisi' ? '*' : '(Tidak perlu)'}
            </label>
            <select
              disabled={role !== 'Divisi'}
              value={role === 'Divisi' ? department : ''}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-sm border border-[#d6deeb] rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:border-[#0f2147]"
            >
              {role !== 'Divisi' ? (
                <option value="">Lintas Divisi</option>
              ) : (
                masters.depts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={createBusy}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] disabled:opacity-60 w-full sm:w-auto whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span>{createBusy ? 'Mendaftarkan…' : 'Simpan & Daftarkan Email'}</span>
          </button>
        </div>
      </form>

      {/* Registered Users Table */}
      <div className="bg-white border border-[#e4e9f2] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-[#e4e9f2] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0f2147]">
            Daftar Akun Terdaftar ({users.length})
          </h2>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto scroll-thin">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#e4e9f2] bg-[#f8fafd] text-xs text-slate-500">
                <th className="py-3 px-5">Pengguna &amp; Google Email</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Cakupan Divisi</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f7]">
              {pagination.pageItems.map((u) => {
                const isMe = u.id === currentUser.id;
                return (
                  <tr key={u.id} className="hover:bg-[#f9fbff]">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-[#0f2147]">
                        {u.displayName}{' '}
                        {isMe && (
                          <span className="text-xs font-medium text-[#0f766e]">(Akun Anda)</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 font-mono-num">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-semibold text-[#0f2147]">
                      {u.role}
                      {u.isAdmin ? ' · Admin' : ''}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600">
                      {u.role === 'Divisi' ? formatDepartments(u, masters) : 'Seluruh Divisi'}
                    </td>
                    <td className="py-3.5 px-3 text-xs font-semibold">
                      <span className={u.active ? 'text-emerald-700' : 'text-red-600'}>
                        {u.active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#d6deeb] text-xs font-semibold text-[#0f2147] hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Ubah</span>
                        </button>
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            title="Hapus Akses"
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

        {/* Mobile Registered Users List */}
        <div className="md:hidden divide-y divide-[#eef2f7]">
          {pagination.pageItems.map((u) => {
            const isMe = u.id === currentUser.id;
            return (
              <div key={u.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#0f2147]">
                      {u.displayName}{' '}
                      {isMe && (
                        <span className="text-xs font-medium text-[#0f766e]">(Akun Anda)</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 font-mono-num truncate">{u.email}</div>
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      u.active ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {u.active ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#f1f5f9]">
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold text-[#0f2147]">
                      {u.role}
                      {u.isAdmin ? ' · Admin' : ''}
                    </span>{' '}
                    · {u.role === 'Divisi' ? formatDepartments(u, masters) : 'Seluruh Divisi'}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#d6deeb] text-xs font-semibold text-[#0f2147]"
                    >
                      Ubah
                    </button>
                    {!isMe && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(u)}
                        aria-label={`Hapus ${u.email}`}
                        className="min-h-[36px] w-[36px] inline-flex items-center justify-center rounded-lg border border-red-200 text-red-600"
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
      </div>

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-[#0c1b3a]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0f2147]">Ubah Akses Pengguna</h3>
            <div className="text-xs text-slate-500 font-mono-num">{editing.email}</div>

            {editError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {editError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#d6deeb] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm border border-[#d6deeb] rounded-lg bg-white"
                >
                  {assignableRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {editRole === 'Divisi' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Divisi yang dapat diakses *
                  </label>
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-[#d6deeb] divide-y divide-[#eef2f7]">
                    {masters.depts.map((departmentName) => {
                      const departmentId = (masters.deptOptions ?? [])
                        .find((option) => option.name === departmentName)?.id;
                      return (
                      <label key={departmentId ?? departmentName} className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={editDepartments.includes(departmentName)}
                          onChange={(e) =>
                            setEditDepartments((current) =>
                              e.target.checked
                                ? [...current, departmentName]
                                : current.filter((name) => name !== departmentName),
                            )
                          }
                          className="rounded border-slate-300"
                        />
                        <span>{departmentName}</span>
                      </label>
                    );
                    })}
                    {masters.depts.length === 0 && (
                      <div className="px-3 py-2 text-xs text-slate-500">Belum ada data divisi.</div>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Pilih satu atau lebih divisi untuk membatasi akses pengguna.
                  </p>
                </div>
              )}

              {editing.id !== currentUser.id && (
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 pt-1">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Akun aktif (diizinkan masuk ke sistem)</span>
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={editBusy}
                onClick={handleUpdate}
                className="px-4 py-2 rounded-lg bg-[#0f2147] text-white text-xs font-semibold hover:bg-[#1a3469] disabled:opacity-60"
              >
                {editBusy ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-[#0c1b3a]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e4e9f2] rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0f2147]">Hapus Akses Pengguna?</h3>
            <p className="text-sm text-slate-600">
              Email <strong className="font-mono-num">{deleteTarget.email}</strong> tidak akan lagi
              dapat masuk ke portal perencanaan 2027.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#d6deeb] text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleDelete}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
              >
                {deleteBusy ? 'Menghapus…' : 'Hapus Akses'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
