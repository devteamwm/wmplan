import React, { useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, LogOut, ShieldCheck, Wallet } from 'lucide-react';
import { BrandMark } from './BrandMark.tsx';
import { logOut, signInWithGoogle } from '../lib/firebase.ts';

interface LoginViewProps {
  unregisteredEmail?: string | null;
  unregisteredName?: string | null;
  authError?: string | null;
  onSignedIn: () => Promise<void>;
  onResetUnregistered: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  unregisteredEmail,
  unregisteredName,
  authError,
  onSignedIn,
  onResetUnregistered,
}) => {
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      await signInWithGoogle();
      await onSignedIn();
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Popup login Google ditutup sebelum selesai.'
          : err instanceof Error
            ? err.message
            : 'Gagal masuk dengan Google. Silakan coba lagi.';
      setLocalError(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSignOutUnregistered = async () => {
    await logOut();
    onResetUnregistered();
  };

  return (
    <div className="min-h-screen flex flex-col lg:grid lg:grid-cols-[1.12fr_1fr] bg-[#0c1b3a]">
      {/* Left Brand & Architecture Pane */}
      <section className="relative flex flex-col justify-between p-6 sm:p-10 lg:p-14 text-slate-100 overflow-hidden bg-gradient-to-br from-[#09152f] via-[#0f2147] to-[#17336b]">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandMark tone="light" />
          <span className="text-xs font-semibold text-amber-200/90 whitespace-nowrap">
            Tahun Anggaran 2027
          </span>
        </div>

        <div className="relative z-10 max-w-xl my-8 lg:my-auto">
          <p className="text-xs font-semibold text-[#f28b28] mb-2.5">
            Wellness Medical Center · Corporate Planning Portal
          </p>
          <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.15] mb-3.5 sm:mb-5">
            Perencanaan Program &amp; Anggaran Terintegrasi
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-slate-300 max-w-[48ch] lg:mb-10">
            Satu ruang kerja untuk penyusunan program kerja, rincian RAB bulanan, jadwal Gantt
            Chart, serta alur persetujuan dan revisi antara Divisi, BOD, dan Finance.
          </p>

          <div className="hidden sm:grid sm:grid-cols-3 gap-6 pt-8 mt-6 lg:mt-0 border-t border-white/10">
            <div>
              <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1.5">
                <Building2 className="w-4 h-4 text-[#f28b28]" />
                <span>Divisi</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Susun draft, ajukan program &amp; RAB, serta pantau status revisi dan approval.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1.5">
                <ShieldCheck className="w-4 h-4 text-[#f28b28]" />
                <span>BOD</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Tinjau seluruh pengajuan, approve atau revisi langsung, maupun delegasikan ke
                Finance.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-white font-semibold text-sm mb-1.5">
                <Wallet className="w-4 h-4 text-[#f28b28]" />
                <span>Finance</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Terima arahan revisi dari BOD, koreksi detail &amp; RAB divisi, lalu teruskan ke
                BOD.
              </p>
            </div>
          </div>
        </div>

        <div className="hidden lg:block relative z-10 text-xs text-slate-400">
          WM Center · Sistem Perencanaan &amp; Budgeting 2027
        </div>
      </section>

      {/* Right Authentication Pane */}
      <section className="flex-1 flex items-center justify-center p-5 sm:p-10 bg-[#f5f7fb]">
        <div className="w-full max-w-[440px] bg-white border border-[#e4e9f2] rounded-2xl p-6 sm:p-9">
          {unregisteredEmail ? (
            <div>
              <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 mb-5">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="text-2xl font-bold text-[#0f2147] tracking-tight mb-2">
                Akun Google Belum Terdaftar
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Anda masuk sebagai{' '}
                <strong className="text-[#0f2147]">{unregisteredName || unregisteredEmail}</strong>{' '}
                (<span className="font-mono-num text-xs">{unregisteredEmail}</span>), namun email
                ini belum memiliki penetapan role (Divisi, BOD, atau Finance) di database.
              </p>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2 mb-6">
                <p className="font-semibold text-slate-800">Langkah aktivasi akses:</p>
                <p>
                  Hubungi admin / BOD WM Center untuk mendaftarkan alamat email Google Anda beserta
                  role dan divisi pada menu <strong>Manajemen Akses</strong>.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={onSignedIn}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0f2147] text-white text-sm font-semibold hover:bg-[#1a3469] transition-colors whitespace-nowrap"
                >
                  Cek Ulang Akses
                </button>
                <button
                  type="button"
                  onClick={handleSignOutUnregistered}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" />
                  Ganti Akun
                </button>
              </div>
            </div>
          ) : (
            <div>
              <h2 className="text-2xl font-bold text-[#0f2147] tracking-tight mb-2">
                Masuk ke Workspace
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mb-7">
                Gunakan akun email Google yang telah didaftarkan. Hak akses Divisi, BOD, atau
                Finance ditentukan otomatis sesuai email Anda.
              </p>

              {(localError || authError) && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                >
                  {localError || authError}
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl bg-[#0f2147] text-white text-sm font-semibold hover:bg-[#1a3469] disabled:opacity-60 transition-colors"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5.04c1.94 0 3.51.68 4.75 1.81l3.51-3.51C18.13 1.35 15.32.24 12 .24 7.31.24 3.26 2.93 1.29 6.86l4.08 3.17C6.35 7.11 8.95 5.04 12 5.04z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44c-.28 1.5-1.12 2.77-2.39 3.62l3.85 2.99c2.25-2.08 3.59-5.14 3.59-8.82z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.37 14.03a7.17 7.17 0 0 1 0-4.06L1.29 6.86a11.98 11.98 0 0 0 0 10.28l4.08-3.11z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23.76c3.24 0 5.96-1.07 7.95-2.9l-3.85-2.99c-1.07.72-2.44 1.15-4.1 1.15-3.05 0-5.65-2.07-6.63-4.99l-4.08 3.11C3.26 21.07 7.31 23.76 12 23.76z"
                  />
                </svg>
                <span>{busy ? 'Menghubungkan ke Google…' : 'Masuk dengan Google Email'}</span>
                {!busy && <ArrowRight className="w-4 h-4 ml-auto" />}
              </button>

              <div className="mt-7 pt-6 border-t border-slate-200 space-y-2.5 text-xs text-slate-600">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0f766e] shrink-0 mt-0.5" />
                  <span>
                    Login terverifikasi Google OAuth dengan pemetaan role tersimpan di PostgreSQL.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0f766e] shrink-0 mt-0.5" />
                  <span>
                    Data pengajuan Divisi terisolasi otomatis sesuai divisi yang didaftarkan.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
