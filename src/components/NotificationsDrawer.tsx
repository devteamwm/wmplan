import React from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import { formatDateTimeID, type NotificationItem } from '../shared/planning.ts';

interface NotificationsDrawerProps {
  open: boolean;
  notifications: NotificationItem[];
  onClose: () => void;
  onMarkRead: (id: number) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onOpenProgram: (programId: number) => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  notifications,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onOpenProgram,
}) => {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#0c1b3a]/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#e4e9f2] flex flex-col">
        <div className="px-5 py-4 border-b border-[#e4e9f2] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0f2147]" />
            <h2 className="text-sm font-bold text-[#0f2147]">
              Notifikasi {unreadCount > 0 ? `(${unreadCount} baru)` : ''}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1e408a] hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Tandai semua dibaca</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup notifikasi"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#eef2f7]">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada notifikasi untuk peran Anda.
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={async () => {
                  if (!n.isRead) {
                    await onMarkRead(n.id);
                  }
                  if (n.programId) {
                    onOpenProgram(n.programId);
                    onClose();
                  }
                }}
                className={`w-full text-left px-5 py-4 transition-colors hover:bg-[#f8fafd] ${
                  n.isRead ? 'bg-white' : 'bg-[#f2f6fd]/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold text-[#0f2147] leading-snug">{n.title}</div>
                  {!n.isRead && (
                    <span className="text-[11px] font-semibold text-[#1e408a] shrink-0">Baru</span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                <div className="text-[11px] text-slate-400 font-mono-num mt-2">
                  {n.programCode ? `${n.programCode} · ` : ''}
                  {formatDateTimeID(n.createdAt)}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
