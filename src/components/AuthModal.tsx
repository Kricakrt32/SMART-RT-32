import React, { useState, useEffect } from 'react';
import { LogIn, LogOut, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { UserPrivate, UserPublic } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  profile: UserPublic | null;
  privateInfo: UserPrivate | null;
  isAdmin: boolean;
  onGoogleLogin: () => Promise<void>;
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
  onGoogleLogin,
  onLogout,
  onSaveProfile,
}) => {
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

  if (!isOpen) return null;

  const handleLogin = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await onGoogleLogin();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <UserIcon className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {user ? 'Akun & Profil Warga RT 32' : 'Masuk Portal WEB SMART RT 32'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog akun"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {errorMsg && (
            <div className="p-3 text-xs rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {!user ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Masuk menggunakan akun Google terverifikasi untuk membayar iuran digital, mengirim pengaduan, menggunakan tombol panik darurat, berdiskusi di forum, serta mengikuti voting warga RT 32.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={handleLogin}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                {busy ? 'Menghubungkan...' : 'Masuk dengan Google'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {user.email}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{isAdmin ? 'Pengurus RT 32 (Akses Admin)' : 'Warga Terdaftar RT 32'}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await onLogout();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </div>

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
          )}
        </div>
      </div>
    </div>
  );
};
