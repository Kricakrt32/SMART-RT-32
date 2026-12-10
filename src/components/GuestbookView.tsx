import React, { useMemo, useState } from 'react';
import { LogOut, MessageCircle, Pencil, Search, Trash2, UserPlus } from 'lucide-react';
import type { GuestbookEntry } from '../types';
import { buildWhatsAppLink, formatDateTimeID } from '../utils/format';

interface GuestbookViewProps {
  isAdmin: boolean;
  isSignedIn: boolean;
  onRequireLogin: () => void;
  rtWhatsapp: string;
  entries: GuestbookEntry[];
  onCheckIn: (data: {
    visitorName: string;
    originOrIdentity: string;
    hostName: string;
    hostBlock: string;
    purpose: string;
    vehiclePlate: string;
  }) => Promise<boolean>;
  onCheckOut: (entryId: string) => Promise<void>;
  onUpdateEntry: (
    entryId: string,
    data: {
      visitorName: string;
      originOrIdentity: string;
      hostName: string;
      hostBlock: string;
      purpose: string;
      vehiclePlate: string;
      status: 'berkunjung' | 'selesai';
    },
  ) => Promise<boolean>;
  onDeleteEntry: (entryId: string) => Promise<void>;
}

export const GuestbookView: React.FC<GuestbookViewProps> = ({
  isAdmin,
  isSignedIn,
  onRequireLogin,
  rtWhatsapp,
  entries,
  onCheckIn,
  onCheckOut,
  onUpdateEntry,
  onDeleteEntry,
}) => {
  const [visitorName, setVisitorName] = useState('');
  const [originOrIdentity, setOriginOrIdentity] = useState('');
  const [hostName, setHostName] = useState('');
  const [hostBlock, setHostBlock] = useState('');
  const [purpose, setPurpose] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [filterText, setFilterText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'berkunjung' | 'selesai'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<'berkunjung' | 'selesai'>('berkunjung');

  const activeCount = useMemo(
    () => entries.filter((e) => e.status === 'berkunjung').length,
    [entries],
  );

  const filteredEntries = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return entries.filter((e) => {
      const matchesStatus = statusFilter === 'all' || e.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        e.visitorName.toLowerCase().includes(q) ||
        e.hostName.toLowerCase().includes(q) ||
        e.hostBlock.toLowerCase().includes(q) ||
        (e.vehiclePlate || '').toLowerCase().includes(q)
      );
    });
  }, [entries, filterText, statusFilter]);

  const runRowAction = async (id: string, fn: () => Promise<void>) => {
    if (busyRowId) return;
    setBusyRowId(id);
    try {
      await fn();
    } finally {
      setBusyRowId(null);
    }
  };

  const startEdit = (entry: GuestbookEntry) => {
    setEditingId(entry.id);
    setVisitorName(entry.visitorName);
    setOriginOrIdentity(entry.originOrIdentity);
    setHostName(entry.hostName);
    setHostBlock(entry.hostBlock);
    setPurpose(entry.purpose);
    setVehiclePlate(entry.vehiclePlate || '');
    setEditStatus(entry.status);
  };

  const resetForm = () => {
    setEditingId(null);
    setVisitorName('');
    setOriginOrIdentity('');
    setHostName('');
    setHostBlock('');
    setPurpose('');
    setVehiclePlate('');
    setEditStatus('berkunjung');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setBusy(true);
    try {
      const ok = editingId
        ? await onUpdateEntry(editingId, {
            visitorName,
            originOrIdentity,
            hostName,
            hostBlock,
            purpose,
            vehiclePlate,
            status: editStatus,
          })
        : await onCheckIn({
            visitorName,
            originOrIdentity,
            hostName,
            hostBlock,
            purpose,
            vehiclePlate,
          });
      if (ok) resetForm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6">
        <div className="min-w-0">
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 leading-tight">
            Buku Tamu Digital RT 32
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Pencatatan tamu, kurir, dan kerabat dengan notifikasi konfirmasi ke tuan rumah via WhatsApp.
          </p>
        </div>
        <div className="flex items-center gap-6 shrink-0 text-left sm:text-right">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">Sedang Berkunjung</div>
            <div className="text-2xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
              {activeCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">Total Catatan</div>
            <div className="text-2xl font-bold font-mono-num text-slate-900 dark:text-slate-50">
              {entries.length}
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Tamu Masuk */}
        <div className="lg:col-span-5 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              {editingId ? 'Edit Data Tamu' : 'Registrasi Tamu Berkunjung'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-500 hover:underline"
              >
                Batal Edit
              </button>
            )}
          </div>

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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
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
                  className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div className="min-w-0">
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
                  className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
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
                  className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  No. Polisi Kendaraan (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={vehiclePlate}
                  onChange={(e) => setVehiclePlate(e.target.value)}
                  placeholder="B 1234 XYZ"
                  className="w-full h-9 px-3 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            {editingId && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Status Kunjungan
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as 'berkunjung' | 'selesai')}
                  className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                >
                  <option value="berkunjung">Sedang Berkunjung</option>
                  <option value="selesai">Selesai</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              {busy
                ? 'Menyimpan...'
                : editingId
                  ? 'Simpan Perubahan Tamu'
                  : isSignedIn
                    ? 'Catat Tamu Masuk'
                    : 'Masuk untuk Mencatat Tamu'}
            </button>
          </form>
        </div>

        {/* Daftar Buku Tamu */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50 min-w-0">
              Catatan Kunjungan Tamu
            </h2>
            {isSignedIn && entries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {(
                    [
                      ['all', 'Semua'],
                      ['berkunjung', 'Berkunjung'],
                      ['selesai', 'Selesai'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap leading-none ${
                        statusFilter === key
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-48 shrink-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder="Cari nama, blok, plat..."
                    className="w-full h-9 pl-8 pr-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>
              </div>
            )}
          </div>

          {!isSignedIn ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Masuk untuk mencatat dan memantau daftar tamu kunjungan di lingkungan RT 32.
              </p>
              <button
                type="button"
                onClick={onRequireLogin}
                className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] leading-none"
              >
                Masuk Sekarang
              </button>
            </div>
          ) : filteredEntries.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 dark:text-slate-400">
              Tidak ada tamu yang cocok atau belum ada kunjungan tercatat.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredEntries.map((entry) => (
                <div key={entry.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0 flex-1">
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
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={buildWhatsAppLink(
                        rtWhatsapp,
                        `*INFO BUKU TAMU RT 32*\nTamu: ${entry.visitorName}\nTujuan: ${entry.hostName} (${entry.hostBlock})\nKeperluan: ${entry.purpose}`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Kabari via WhatsApp"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>
                    {entry.status === 'berkunjung' ? (
                      <button
                        type="button"
                        disabled={busyRowId === entry.id}
                        onClick={() => runRowAction(entry.id, () => onCheckOut(entry.id))}
                        className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 leading-none"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>Catat Keluar</span>
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        Selesai
                      </span>
                    )}
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          title="Edit Catatan Tamu"
                          className="p-1.5 rounded text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyRowId === entry.id}
                          onClick={() => runRowAction(entry.id, () => onDeleteEntry(entry.id))}
                          title="Hapus Catatan Tamu"
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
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
