import React, { useState } from 'react';
import { LogOut, UserPlus } from 'lucide-react';
import type { GuestbookEntry } from '../types';
import { formatDateTimeID } from '../utils/format';

interface GuestbookViewProps {
  isSignedIn: boolean;
  onRequireLogin: () => void;
  entries: GuestbookEntry[];
  onCheckIn: (data: {
    visitorName: string;
    originOrIdentity: string;
    hostName: string;
    hostBlock: string;
    purpose: string;
    vehiclePlate: string;
  }) => Promise<void>;
  onCheckOut: (entryId: string) => Promise<void>;
}

export const GuestbookView: React.FC<GuestbookViewProps> = ({
  isSignedIn,
  onRequireLogin,
  entries,
  onCheckIn,
  onCheckOut,
}) => {
  const [visitorName, setVisitorName] = useState('');
  const [originOrIdentity, setOriginOrIdentity] = useState('');
  const [hostName, setHostName] = useState('');
  const [hostBlock, setHostBlock] = useState('');
  const [purpose, setPurpose] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setBusy(true);
    try {
      await onCheckIn({
        visitorName,
        originOrIdentity,
        hostName,
        hostBlock,
        purpose,
        vehiclePlate,
      });
      setVisitorName('');
      setOriginOrIdentity('');
      setHostName('');
      setHostBlock('');
      setPurpose('');
      setVehiclePlate('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Buku Tamu Digital RT 32
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Catat tamu, kurir, atau kerabat yang berkunjung ke lingkungan RT 32 demi ketertiban dan keamanan bersama.
        </p>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Tamu Masuk */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Registrasi Tamu Berkunjung
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nama Lengkap Tamu
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="Contoh: Andi Pratama"
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Asal / Nomor Identitas Singkat
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={originOrIdentity}
                onChange={(e) => setOriginOrIdentity(e.target.value)}
                placeholder="Contoh: Bekasi / KTP 3275xxxx"
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Tuan Rumah
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={hostName}
                  onChange={(e) => setHostName(e.target.value)}
                  placeholder="Pak Budi"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Blok Rumah Tujuan
                </label>
                <input
                  type="text"
                  required
                  minLength={1}
                  maxLength={32}
                  value={hostBlock}
                  onChange={(e) => setHostBlock(e.target.value)}
                  placeholder="Blok C-08"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Keperluan Kunjungan
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={200}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Silaturahmi / Paket / Teknisi"
                  className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  No. Polisi Kendaraan (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={vehiclePlate}
                  onChange={(e) => setVehiclePlate(e.target.value)}
                  placeholder="B 1234 XYZ"
                  className="w-full px-3 py-2 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              {busy
                ? 'Mencatat Tamu...'
                : isSignedIn
                  ? 'Catat Tamu Masuk'
                  : 'Masuk untuk Mencatat Tamu'}
            </button>
          </form>
        </div>

        {/* Daftar Buku Tamu */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Catatan Kunjungan Tamu
          </h2>

          {!isSignedIn ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Masuk untuk mencatat dan memantau daftar tamu kunjungan di lingkungan RT 32.
              </p>
              <button
                type="button"
                onClick={onRequireLogin}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800"
              >
                Masuk Sekarang
              </button>
            </div>
          ) : entries.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 dark:text-slate-400">
              Belum ada tamu yang tercatat.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {entries.map((entry) => (
                <div key={entry.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {entry.visitorName}{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        ({entry.originOrIdentity})
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      Tujuan: {entry.hostName} ({entry.hostBlock}) · {entry.purpose}
                      {entry.vehiclePlate ? ` · Plat ${entry.vehiclePlate}` : ''}
                    </div>
                    <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      Masuk: {formatDateTimeID(entry.checkInAt)}
                      {entry.checkOutAt ? ` · Keluar: ${formatDateTimeID(entry.checkOutAt)}` : ''}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {entry.status === 'berkunjung' ? (
                      <button
                        type="button"
                        onClick={() => onCheckOut(entry.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Catat Keluar
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        Kunjungan Selesai
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
