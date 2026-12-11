import React, { useState } from 'react';
import { CheckCircle2, Clock, MessageCircle, Pencil, Send, ShieldAlert, Trash2, Vote, Wallet } from 'lucide-react';
import type { Complaint, ComplaintCategory, ComplaintStatus, PanicAlert } from '../types';
import { buildWhatsAppLink, formatDateTimeID } from '../utils/format';

interface ComplaintsViewProps {
  isAdmin: boolean;
  isSignedIn: boolean;
  onRequireLogin: () => void;
  rtWhatsapp: string;
  complaints: Complaint[];
  panicAlerts: PanicAlert[];
  onSubmitComplaint: (data: {
    title: string;
    description: string;
    category: ComplaintCategory;
    location: string;
    isPublic: boolean;
    notifyWhatsApp: boolean;
  }) => Promise<boolean>;
  onUpdateComplaint: (
    complaintId: string,
    status: ComplaintStatus,
    adminResponse: string,
  ) => Promise<void>;
  onEditComplaint: (
    complaintId: string,
    data: {
      title: string;
      description: string;
      category: ComplaintCategory;
      location: string;
      status: ComplaintStatus;
      isPublic: boolean;
      adminResponse: string;
    },
  ) => Promise<boolean>;
  onDeleteComplaint: (complaintId: string) => Promise<void>;
  onDeletePanicAlert: (alertId: string) => Promise<void>;
  onResolvePanic?: (alertId: string, nextStatus: 'ditangani' | 'selesai') => Promise<void>;
  onEscalateToPoll: (complaint: Complaint) => Promise<void>;
  onRecordRepairExpense: (complaint: Complaint, amount: number) => Promise<void>;
  onOpenPanic: () => void;
}

const CAT_LABELS: Record<ComplaintCategory, string> = {
  infrastruktur: 'Infrastruktur & Jalan',
  kebersihan: 'Kebersihan & Drainase',
  keamanan: 'Keamanan Lingkungan',
  sosial: 'Sosial & Ketertiban',
  lainnya: 'Lainnya',
};

const STATUS_LABELS: Record<ComplaintStatus, string> = {
  baru: 'Baru Masuk',
  diproses: 'Sedang Ditangani',
  selesai: 'Selesai',
};

export const ComplaintsView: React.FC<ComplaintsViewProps> = ({
  isAdmin,
  isSignedIn,
  onRequireLogin,
  rtWhatsapp,
  complaints,
  panicAlerts,
  onSubmitComplaint,
  onUpdateComplaint,
  onEditComplaint,
  onDeleteComplaint,
  onDeletePanicAlert,
  onResolvePanic,
  onEscalateToPoll,
  onRecordRepairExpense,
  onOpenPanic,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('infrastruktur');
  const [location, setLocation] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [notifyWa, setNotifyWa] = useState(true);
  const [busy, setBusy] = useState(false);
  const [lastWaUrl, setLastWaUrl] = useState('');

  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [responseDrafts, setResponseDrafts] = useState<Record<string, string>>({});
  const [repairAmounts, setRepairAmounts] = useState<Record<string, string>>({});
  const [activeRepairId, setActiveRepairId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [busyPanicId, setBusyPanicId] = useState<string | null>(null);
  const [repairErrors, setRepairErrors] = useState<Record<string, string>>({});

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editLoc, setEditLoc] = useState('');
  const [editCat, setEditCat] = useState<ComplaintCategory>('infrastruktur');
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('baru');
  const [editPublic, setEditPublic] = useState(true);
  const [editError, setEditError] = useState('');

  const filtered = complaints.filter(
    (c) => statusFilter === 'all' || c.status === statusFilter,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setBusy(true);
    try {
      const ok = await onSubmitComplaint({
        title,
        description,
        category,
        location,
        isPublic,
        notifyWhatsApp: notifyWa,
      });
      if (ok) {
        if (notifyWa) {
          const msg = `*PENGADUAN WARGA RT 32*\nKategori: ${CAT_LABELS[category]}\nLokasi: ${location}\nJudul: ${title}\nDetail: ${description}`;
          setLastWaUrl(buildWhatsAppLink(rtWhatsapp, msg));
        }
        setTitle('');
        setDescription('');
        setLocation('');
      }
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (c: Complaint) => {
    setEditingId(c.id);
    setEditTitle(c.title);
    setEditDesc(c.description);
    setEditLoc(c.location);
    setEditCat(c.category);
    setEditStatus(c.status);
    setEditPublic(c.isPublic);
    setEditError('');
  };

  const handleSaveEdit = async (e: React.FormEvent, item: Complaint) => {
    e.preventDefault();
    if (busyActionId) return;
    if (editTitle.trim().length < 3 || editLoc.trim().length < 2 || editDesc.trim().length < 5) {
      setEditError('Judul (min. 3 karakter), lokasi (min. 2), dan deskripsi (min. 5) tidak boleh kosong.');
      return;
    }
    setEditError('');
    setBusyActionId(item.id);
    try {
      const ok = await onEditComplaint(item.id, {
        title: editTitle.trim(),
        description: editDesc.trim(),
        category: editCat,
        location: editLoc.trim(),
        status: editStatus,
        isPublic: editPublic,
        adminResponse: responseDrafts[item.id] ?? item.adminResponse ?? '',
      });
      if (ok) setEditingId(null);
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6">
        <div className="min-w-0">
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 leading-tight">
            Pengaduan Cepat &amp; Layanan Darurat
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Terhubung langsung dengan notifikasi WhatsApp pengurus RT, pencatatan biaya kas, dan voting warga.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPanic}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-bold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 leading-none"
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Tombol Panik SOS</span>
        </button>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Pengaduan */}
        <div className="lg:col-span-5 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
          <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
            Kirim Pengaduan Baru
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Judul Masalah
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Lampu jalan Gang B3 padam"
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                  className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {Object.entries(CAT_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Lokasi Spesifik
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Blok / Gang..."
                  className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Deskripsi Lengkap
              </label>
              <textarea
                rows={4}
                required
                minLength={5}
                maxLength={1500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan kondisi lapangan agar tim RT dapat segera menindaklanjuti..."
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-700"
                />
                Tampilkan di daftar pengaduan warga agar transparan
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={notifyWa}
                  onChange={(e) => setNotifyWa(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-700"
                />
                Integrasi notifikasi WhatsApp ke Pengurus RT 32
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 transition-colors"
            >
              <Send className="w-4 h-4" />
              {busy
                ? 'Mengirim Pengaduan...'
                : isSignedIn
                  ? 'Kirim Pengaduan Sekarang'
                  : 'Masuk untuk Mengirim Pengaduan'}
            </button>
          </form>

          {lastWaUrl && (
            <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-2">
              <p className="text-xs text-emerald-800 dark:text-emerald-200">
                Pengaduan tersimpan di sistem RT 32. Teruskan notifikasi instan ke WhatsApp pengurus:
              </p>
              <a
                href={lastWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Kirim Notifikasi WhatsApp
              </a>
            </div>
          )}
        </div>

        {/* Daftar Pengaduan */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50 min-w-0">
              Daftar Pengaduan Lingkungan
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto max-w-full">
              {(
                [
                  ['all', 'Semua'],
                  ['baru', 'Baru'],
                  ['diproses', 'Diproses'],
                  ['selesai', 'Selesai'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStatusFilter(k)}
                  className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 leading-none ${
                    statusFilter === k
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {!isSignedIn ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Masuk dengan akun warga untuk melihat progres pengaduan lingkungan RT 32.
              </p>
              <button
                type="button"
                onClick={onRequireLogin}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46]"
              >
                Masuk Sekarang
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 dark:text-slate-400">
              Belum ada pengaduan pada filter ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((item) => (
                <article key={item.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                      <span>{CAT_LABELS[item.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.location}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num whitespace-nowrap">{formatDateTimeID(item.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          item.status === 'selesai'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : item.status === 'diproses'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {STATUS_LABELS[item.status]}
                      </span>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => (editingId === item.id ? setEditingId(null) : startEdit(item))}
                            title="Edit Pengaduan"
                            className="p-1 rounded text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyActionId === item.id}
                            onClick={async () => {
                              if (busyActionId) return;
                              setBusyActionId(item.id);
                              try {
                                await onDeleteComplaint(item.id);
                              } finally {
                                setBusyActionId(null);
                              }
                            }}
                            title="Hapus Pengaduan"
                            className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {editingId === item.id ? (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, item)}
                      className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5"
                    >
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={140}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-1.5 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={editCat}
                          onChange={(e) => setEditCat(e.target.value as ComplaintCategory)}
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        >
                          {Object.entries(CAT_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={120}
                          value={editLoc}
                          onChange={(e) => setEditLoc(e.target.value)}
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        />
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        >
                          <option value="baru">Baru Masuk</option>
                          <option value="diproses">Sedang Ditangani</option>
                          <option value="selesai">Selesai</option>
                        </select>
                      </div>
                      <textarea
                        rows={2}
                        required
                        minLength={5}
                        maxLength={1500}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                      {editError && <p className="text-xs text-red-600 dark:text-red-400">{editError}</p>}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={editPublic}
                            onChange={(e) => setEditPublic(e.target.checked)}
                          />
                          Tampilkan ke publik warga
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            disabled={busyActionId === item.id}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white disabled:opacity-60"
                          >
                            {busyActionId === item.id ? 'Menyimpan...' : 'Simpan Edit'}
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.description}
                      </p>
                    </>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Pelapor: {item.reporterName} ({item.houseBlock})
                    </span>
                    {item.whatsappSent && (
                      <a
                        href={buildWhatsAppLink(
                          rtWhatsapp,
                          `*TINDAK LANJUT PENGADUAN RT 32*\nJudul: ${item.title}\nLokasi: ${item.location}\nStatus: ${STATUS_LABELS[item.status]}`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-medium whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Follow-up WhatsApp</span>
                      </a>
                    )}
                  </div>

                  {item.adminResponse && (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        Tanggapan Pengurus RT:{' '}
                      </span>
                      {item.adminResponse}
                    </div>
                  )}

                  {isAdmin && (
                    <div className="pt-2 space-y-2">
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          maxLength={500}
                          value={responseDrafts[item.id] ?? item.adminResponse ?? ''}
                          onChange={(e) =>
                            setResponseDrafts((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="Tulis tanggapan resmi pengurus..."
                          className="flex-1 min-w-0 h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                        />
                        <div className="flex flex-wrap gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busyActionId === item.id}
                            onClick={async () => {
                              setBusyActionId(item.id);
                              try {
                                await onUpdateComplaint(
                                  item.id,
                                  'diproses',
                                  responseDrafts[item.id] ?? item.adminResponse ?? '',
                                );
                              } finally {
                                setBusyActionId(null);
                              }
                            }}
                            className="inline-flex items-center justify-center h-9 px-3 text-xs font-medium rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-60 whitespace-nowrap leading-none"
                          >
                            Proses
                          </button>
                          <button
                            type="button"
                            disabled={busyActionId === item.id}
                            onClick={async () => {
                              setBusyActionId(item.id);
                              try {
                                await onUpdateComplaint(
                                  item.id,
                                  'selesai',
                                  responseDrafts[item.id] ?? item.adminResponse ?? '',
                                );
                              } finally {
                                setBusyActionId(null);
                              }
                            }}
                            className="inline-flex items-center justify-center h-9 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 whitespace-nowrap leading-none"
                          >
                            Selesai
                          </button>
                        </div>
                      </div>

                      {/* Cross-Module Admin Escalations */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs pt-1">
                        <button
                          type="button"
                          disabled={busyActionId === item.id}
                          onClick={async () => {
                            setBusyActionId(item.id);
                            try {
                              await onEscalateToPoll(item);
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 hover:underline font-medium whitespace-nowrap disabled:opacity-60"
                        >
                          <Vote className="w-3.5 h-3.5 shrink-0" />
                          <span>Ajukan ke Voting Warga</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveRepairId((prev) => (prev === item.id ? null : item.id))
                          }
                          className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-medium whitespace-nowrap"
                        >
                          <Wallet className="w-3.5 h-3.5 shrink-0" />
                          <span>Catat Biaya Penanganan ke Kas RT</span>
                        </button>
                      </div>

                      {activeRepairId === item.id && (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <input
                              type="number"
                              min={1000}
                              max={500000000}
                              value={repairAmounts[item.id] || ''}
                              onChange={(e) => {
                                setRepairAmounts((prev) => ({ ...prev, [item.id]: e.target.value }));
                                setRepairErrors((prev) => ({ ...prev, [item.id]: '' }));
                              }}
                              placeholder="Nominal biaya perbaikan (Rp)"
                              className="flex-1 min-w-0 h-9 px-3 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                            />
                            <button
                              type="button"
                              disabled={busyActionId === item.id}
                              onClick={async () => {
                                const amt = Number(repairAmounts[item.id]);
                                if (!Number.isFinite(amt) || amt < 1000 || amt > 500_000_000) {
                                  setRepairErrors((prev) => ({
                                    ...prev,
                                    [item.id]: 'Nominal biaya harus antara Rp 1.000 hingga Rp 500.000.000.',
                                  }));
                                  return;
                                }
                                setRepairErrors((prev) => ({ ...prev, [item.id]: '' }));
                                setBusyActionId(item.id);
                                try {
                                  await onRecordRepairExpense(item, amt);
                                  setActiveRepairId(null);
                                  setRepairAmounts((prev) => ({ ...prev, [item.id]: '' }));
                                } finally {
                                  setBusyActionId(null);
                                }
                              }}
                              className="inline-flex items-center justify-center h-9 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 whitespace-nowrap shrink-0 leading-none"
                            >
                              {busyActionId === item.id ? 'Mencatat...' : 'Catat Pengeluaran'}
                            </button>
                          </div>
                          {repairErrors[item.id] && (
                            <p className="text-xs text-red-600 dark:text-red-400">{repairErrors[item.id]}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Riwayat Sinyal Panik */}
      {isSignedIn && panicAlerts.length > 0 && (
        <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
          <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
            Riwayat Sinyal Panik Darurat
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {panicAlerts.map((alert) => (
              <div key={alert.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-semibold text-red-600 dark:text-red-400 uppercase">
                    {alert.emergencyType}
                  </span>{' '}
                  · {alert.reporterName} ({alert.houseBlock})
                  {alert.message && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{alert.message}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  <span
                    className={`font-semibold ${
                      alert.status === 'selesai'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : alert.status === 'ditangani'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {alert.status.toUpperCase()} · {formatDateTimeID(alert.createdAt)}
                  </span>
                  {isAdmin && onResolvePanic && alert.status === 'aktif' && (
                    <button
                      type="button"
                      disabled={busyPanicId === alert.id}
                      onClick={async () => {
                        setBusyPanicId(alert.id);
                        try {
                          await onResolvePanic(alert.id, 'ditangani');
                        } finally {
                          setBusyPanicId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-sans font-medium rounded border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Clock className="w-3 h-3" />
                      <span>Ditangani</span>
                    </button>
                  )}
                  {isAdmin && onResolvePanic && alert.status !== 'selesai' && (
                    <button
                      type="button"
                      disabled={busyPanicId === alert.id}
                      onClick={async () => {
                        setBusyPanicId(alert.id);
                        try {
                          await onResolvePanic(alert.id, 'selesai');
                        } finally {
                          setBusyPanicId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-sans font-semibold rounded bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-50 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Selesai</span>
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={busyPanicId === alert.id}
                      onClick={async () => {
                        setBusyPanicId(alert.id);
                        try {
                          await onDeletePanicAlert(alert.id);
                        } finally {
                          setBusyPanicId(null);
                        }
                      }}
                      title="Hapus Riwayat Panik"
                      className="p-1 rounded text-slate-400 hover:text-red-600 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
