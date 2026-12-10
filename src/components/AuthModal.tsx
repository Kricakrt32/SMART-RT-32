import React, { useEffect, useState } from 'react';
import { KeyRound, LogIn, LogOut, ShieldCheck, User as UserIcon, UserCog, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { StaffInvite, StaffMarker, UserPrivate, UserPublic } from '../types';

export type LoginMode = 'warga' | 'pengurus';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  profile: UserPublic | null;
  privateInfo: UserPrivate | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  staffMarker: StaffMarker | null;
  pendingInvite: StaffInvite | null;
  portalName: string;
  onGoogleLogin: (mode: LoginMode, activationCode?: string) => Promise<void>;
  onActivateStaffRole: (activationCode: string) => Promise<boolean>;
  onLogout: () => Promise<void>;
  onSaveProfile: (data: {
    displayName: string;
    houseBlock: string;
    whatsappNumber: string;
    fullAddress: string;
    familyCount: number;
  }) => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  user,
  profile,
  privateInfo,
  isAdmin,
  isSuperAdmin,
  staffMarker,
  pendingInvite,
  portalName,
  onGoogleLogin,
  onActivateStaffRole,
  onLogout,
  onSaveProfile,
}) => {
  const [loginMode, setLoginMode] = useState<LoginMode>('warga');
  const [activationCode, setActivationCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [houseBlock, setHouseBlock] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [familyCount, setFamilyCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setHouseBlock(profile?.houseBlock || 'Blok A-01');
    setWhatsappNumber(privateInfo?.whatsappNumber || '');
    setFullAddress(privateInfo?.fullAddress || '');
    setFamilyCount(privateInfo?.familyCount || 1);
  }, [profile, privateInfo, user]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLogin = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await onGoogleLogin(loginMode, activationCode.trim());
      setActivationCode('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setBusy(false);
    }
  };

  const handleActivateExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const ok = await onActivateStaffRole(activationCode.trim());
      if (ok) setActivationCode('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengaktifkan akses pengurus.');
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      await onSaveProfile({
        displayName: displayName.trim() || 'Warga RT 32',
        houseBlock: houseBlock.trim() || 'Blok A-01',
        whatsappNumber: whatsappNumber.trim(),
        fullAddress: fullAddress.trim(),
        familyCount: Math.max(1, Math.min(30, Number(familyCount) || 1)),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
    } finally {
      setBusy(false);
    }
  };

  const activeRoleText = isSuperAdmin
    ? 'Super Admin & Bendahara RT 32 · Akses Penuh'
    : staffMarker?.active
      ? `${staffMarker.roleLabel} · ${staffMarker.division}`
      : isAdmin
        ? 'Pengurus RT 32 (Akses Admin)'
        : 'Warga Terdaftar RT 32';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {loginMode === 'pengurus' && !user ? (
              <UserCog className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            ) : (
              <UserIcon className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            )}
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user ? 'Akun & Jabatan Portal' : `Masuk ${portalName}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog akun"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {errorMsg && (
            <div className="p-3 text-xs rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {!user ? (
            <div className="space-y-4">
              {/* Dual Login Mode Switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('warga');
                    setErrorMsg('');
                  }}
                  className={`h-8 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap leading-none ${
                    loginMode === 'warga'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Login Warga
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('pengurus');
                    setErrorMsg('');
                  }}
                  className={`h-8 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap leading-none ${
                    loginMode === 'pengurus'
                      ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Login Pengurus RT
                </button>
              </div>

              {loginMode === 'warga' ? (
                <div className="space-y-3">
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Masuk dengan akun Google terverifikasi untuk membayar iuran digital, mengirim pengaduan, mengakses tombol panik SOS, berdiskusi di forum, serta mengikuti voting warga RT 32.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/70 space-y-1.5 text-xs">
                    <div className="font-semibold text-amber-900 dark:text-amber-200">
                      Akses Khusus Ketua RT · Sekretaris · Divisi · Super Admin
                    </div>
                    <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                      Gunakan akun Google resmi yang telah didaftarkan oleh Super Admin &amp; Bendahara (<span className="font-mono-num font-semibold">kricakrt32@gmail.com</span>).
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Kode Aktivasi Jabatan (Jika Disyaratkan Super Admin)
                    </label>
                    <div className="relative">
                      <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        maxLength={32}
                        value={activationCode}
                        onChange={(e) => setActivationCode(e.target.value)}
                        placeholder="Opsional, contoh: KETUA32 / SEKRE32"
                        className="w-full h-9 pl-8 pr-3 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleLogin}
                className={`w-full flex items-center justify-center gap-2.5 h-10 px-4 text-sm font-semibold rounded-lg text-white disabled:opacity-60 transition-colors whitespace-nowrap leading-none ${
                  loginMode === 'pengurus'
                    ? 'bg-slate-900 hover:bg-slate-800 dark:bg-amber-600 dark:hover:bg-amber-700'
                    : 'bg-emerald-700 hover:bg-emerald-800'
                }`}
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>
                  {busy
                    ? 'Menghubungkan...'
                    : loginMode === 'pengurus'
                      ? 'Masuk dengan Google (Pengurus RT)'
                      : 'Masuk dengan Google'}
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {user.email}
                  </p>
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1">
                    <ShieldCheck
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSuperAdmin
                          ? 'text-amber-600 dark:text-amber-400'
                          : isAdmin
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400'
                      }`}
                    />
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {activeRoleText}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onLogout();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 whitespace-nowrap leading-none"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>Keluar</span>
                </button>
              </div>

              {/* Aktivasi Undangan Jabatan Pengurus jika tersedia */}
              {!isSuperAdmin && !isAdmin && pendingInvite && pendingInvite.active && (
                <form
                  onSubmit={handleActivateExisting}
                  className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 space-y-2.5"
                >
                  <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                    Akun Anda Terdaftar sebagai {pendingInvite.roleLabel}
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-300">
                    Divisi: {pendingInvite.division}. Klik aktivasi untuk membuka menu Pengurus RT secara real-time.
                  </p>
                  {pendingInvite.accessCode && (
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={activationCode}
                      onChange={(e) => setActivationCode(e.target.value)}
                      placeholder="Masukkan kode aktivasi dari Super Admin"
                      className="w-full h-8 px-3 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800"
                    />
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-8 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
                  >
                    {busy ? 'Mengaktifkan...' : `Aktifkan Akses ${pendingInvite.roleLabel}`}
                  </button>
                </form>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Blok / Nomor Rumah
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      placeholder="Contoh: Blok B-12"
                      value={houseBlock}
                      onChange={(e) => setHouseBlock(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Nomor WhatsApp
                    </label>
                    <input
                      type="tel"
                      maxLength={24}
                      placeholder="0812xxxxxxxx"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Jumlah Anggota Keluarga
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={familyCount}
                      onChange={(e) => setFamilyCount(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono-num"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Alamat Lengkap (Tersimpan Privat)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    placeholder="Jl. Damai Sejahtera RT 32..."
                    value={fullAddress}
                    onChange={(e) => setFullAddress(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors"
                  >
                    {busy ? 'Menyimpan...' : 'Simpan Profil'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
