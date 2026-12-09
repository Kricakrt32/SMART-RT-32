import React, { useState } from 'react';
import {
  ArrowUpRight,
  BellRing,
  Calendar,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  ActivityCategory,
  ActivityEvent,
  ActivityLog,
  Announcement,
  AnnouncementPriority,
  ContactCategory,
  EmergencyContact,
  NavTab,
  PanicAlert,
  PopulationStats,
  SiteSettings,
} from '../types';
import { buildWhatsAppLink, formatDateTimeID, formatRupiah } from '../utils/format';
import heroCommunityImg from '../assets/images/hero_rt32_community_1796786241082.jpg';
import activityGotongRoyongImg from '../assets/images/activity_gotong_royong_1796786240650.jpg';
import activityPosKamlingImg from '../assets/images/activity_pos_kamling_1796786242225.jpg';

interface HomeViewProps {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isSignedIn: boolean;
  siteSettings: SiteSettings;
  populationStats: PopulationStats;
  netCashBalance: number;
  announcements: Announcement[];
  activities: ActivityEvent[];
  contacts: EmergencyContact[];
  activePanicAlerts: PanicAlert[];
  openComplaintsCount: number;
  activePollsCount: number;
  activeGuestsCount: number;
  recentLogs: ActivityLog[];
  lastBackupLabel: string;
  onNavigate: (tab: NavTab) => void;
  onOpenPanic: () => void;
  onCreateAnnouncement: (data: {
    title: string;
    content: string;
    priority: AnnouncementPriority;
    dispatchWhatsApp: boolean;
  }) => Promise<boolean>;
  onUpdateAnnouncement: (
    id: string,
    data: {
      title: string;
      content: string;
      priority: AnnouncementPriority;
      dispatchWhatsApp: boolean;
    },
  ) => Promise<boolean>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  onCreateActivity: (data: {
    title: string;
    description: string;
    location: string;
    eventDate: string;
    eventTime: string;
    category: ActivityCategory;
  }) => Promise<boolean>;
  onUpdateActivity: (
    id: string,
    data: {
      title: string;
      description: string;
      location: string;
      eventDate: string;
      eventTime: string;
      category: ActivityCategory;
    },
  ) => Promise<boolean>;
  onDeleteActivity: (id: string) => Promise<void>;
  onCreateContact: (data: {
    name: string;
    role: string;
    category: ContactCategory;
    phone: string;
    whatsapp: string;
    availableHours: string;
  }) => Promise<boolean>;
  onUpdateContact: (
    id: string,
    data: {
      name: string;
      role: string;
      category: ContactCategory;
      phone: string;
      whatsapp: string;
      availableHours: string;
    },
  ) => Promise<boolean>;
  onDeleteContact: (id: string) => Promise<void>;
  onResolvePanic: (alertId: string, nextStatus: 'ditangani' | 'selesai') => Promise<void>;
  onDeletePanic: (alertId: string) => Promise<void>;
  onSeedInitialData?: () => Promise<void>;
  needsSeeding: boolean;
}

const PRIORITY_LABEL: Record<AnnouncementPriority, string> = {
  penting: 'Penting · Prioritas Tinggi',
  kegiatan: 'Info Kegiatan',
  umum: 'Pengumuman Umum',
};

const CONTACT_CAT_LABEL: Record<ContactCategory, string> = {
  pengurus_rt: 'Pengurus RT',
  keamanan: 'Keamanan & Ronda',
  medis: 'Layanan Medis',
  darurat_kota: 'Darurat Kota',
};

export const HomeView: React.FC<HomeViewProps> = ({
  isAdmin,
  isSuperAdmin,
  siteSettings,
  populationStats,
  netCashBalance,
  announcements,
  activities,
  contacts,
  activePanicAlerts,
  openComplaintsCount,
  activePollsCount,
  activeGuestsCount,
  recentLogs,
  onNavigate,
  onOpenPanic,
  onCreateAnnouncement,
  onUpdateAnnouncement,
  onDeleteAnnouncement,
  onCreateActivity,
  onUpdateActivity,
  onDeleteActivity,
  onCreateContact,
  onUpdateContact,
  onDeleteContact,
  onResolvePanic,
  onDeletePanic,
  onSeedInitialData,
  needsSeeding,
}) => {
  const [showAnnForm, setShowAnnForm] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>('penting');
  const [annWa, setAnnWa] = useState(true);
  const [busyAnn, setBusyAnn] = useState(false);

  const [showActForm, setShowActForm] = useState(false);
  const [editingActId, setEditingActId] = useState<string | null>(null);
  const [actTitle, setActTitle] = useState('');
  const [actDesc, setActDesc] = useState('');
  const [actLoc, setActLoc] = useState('');
  const [actDate, setActDate] = useState('');
  const [actTime, setActTime] = useState('');
  const [actCat, setActCat] = useState<ActivityCategory>('kerja_bakti');

  const [showCntForm, setShowCntForm] = useState(false);
  const [editingCntId, setEditingCntId] = useState<string | null>(null);
  const [cntName, setCntName] = useState('');
  const [cntRole, setCntRole] = useState('');
  const [cntCat, setCntCat] = useState<ContactCategory>('pengurus_rt');
  const [cntPhone, setCntPhone] = useState('');
  const [cntWa, setCntWa] = useState('');
  const [cntHours, setCntHours] = useState('24 Jam Siaga');

  const [contactFilter, setContactFilter] = useState<'all' | ContactCategory>('all');
  const [heroImgError, setHeroImgError] = useState(false);

  const filteredContacts = contacts.filter(
    (c) => contactFilter === 'all' || c.category === contactFilter,
  );

  const startEditAnnouncement = (ann: Announcement) => {
    setEditingAnnId(ann.id);
    setAnnTitle(ann.title);
    setAnnContent(ann.content);
    setAnnPriority(ann.priority);
    setAnnWa(ann.whatsappDispatched);
    setShowAnnForm(true);
  };

  const resetAnnForm = () => {
    setEditingAnnId(null);
    setAnnTitle('');
    setAnnContent('');
    setAnnPriority('penting');
    setAnnWa(true);
    setShowAnnForm(false);
  };

  const handleAnnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAnn(true);
    try {
      const payload = {
        title: annTitle,
        content: annContent,
        priority: annPriority,
        dispatchWhatsApp: annWa,
      };
      const ok = editingAnnId
        ? await onUpdateAnnouncement(editingAnnId, payload)
        : await onCreateAnnouncement(payload);
      if (ok) resetAnnForm();
    } finally {
      setBusyAnn(false);
    }
  };

  const startEditActivity = (act: ActivityEvent) => {
    setEditingActId(act.id);
    setActTitle(act.title);
    setActDesc(act.description);
    setActLoc(act.location);
    setActDate(act.eventDate);
    setActTime(act.eventTime);
    setActCat(act.category);
    setShowActForm(true);
  };

  const resetActForm = () => {
    setEditingActId(null);
    setActTitle('');
    setActDesc('');
    setActLoc('');
    setActDate('');
    setActTime('');
    setActCat('kerja_bakti');
    setShowActForm(false);
  };

  const handleActSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: actTitle,
      description: actDesc,
      location: actLoc,
      eventDate: actDate,
      eventTime: actTime,
      category: actCat,
    };
    const ok = editingActId
      ? await onUpdateActivity(editingActId, payload)
      : await onCreateActivity(payload);
    if (ok) resetActForm();
  };

  const startEditContact = (c: EmergencyContact) => {
    setEditingCntId(c.id);
    setCntName(c.name);
    setCntRole(c.role);
    setCntCat(c.category);
    setCntPhone(c.phone);
    setCntWa(c.whatsapp || '');
    setCntHours(c.availableHours || '24 Jam Siaga');
    setShowCntForm(true);
  };

  const resetCntForm = () => {
    setEditingCntId(null);
    setCntName('');
    setCntRole('');
    setCntCat('pengurus_rt');
    setCntPhone('');
    setCntWa('');
    setCntHours('24 Jam Siaga');
    setShowCntForm(false);
  };

  const handleCntSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: cntName,
      role: cntRole,
      category: cntCat,
      phone: cntPhone,
      whatsapp: cntWa,
      availableHours: cntHours,
    };
    const ok = editingCntId
      ? await onUpdateContact(editingCntId, payload)
      : await onCreateContact(payload);
    if (ok) resetCntForm();
  };

  return (
    <div className="space-y-8">
      {/* Active Panic Banner for Admins */}
      {isAdmin && activePanicAlerts.length > 0 && (
        <section className="p-5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-900 space-y-3">
          <div className="flex items-center gap-2.5 text-red-700 dark:text-red-300">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <h2 className="text-sm font-bold">
              Peringatan Darurat Aktif ({activePanicAlerts.length})
            </h2>
          </div>
          <div className="divide-y divide-red-200 dark:divide-red-900/60">
            {activePanicAlerts.map((alert) => (
              <div key={alert.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-red-900 dark:text-red-100">
                    {alert.emergencyType.toUpperCase()} — {alert.reporterName} ({alert.houseBlock})
                  </div>
                  <div className="text-xs text-red-700 dark:text-red-300 mt-0.5">
                    {alert.message || 'Membutuhkan bantuan darurat segera'} · {formatDateTimeID(alert.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {alert.status === 'aktif' && (
                    <button
                      type="button"
                      onClick={() => onResolvePanic(alert.id, 'ditangani')}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors"
                    >
                      Tandai Ditangani
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onResolvePanic(alert.id, 'selesai')}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
                  >
                    Selesai
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeletePanic(alert.id)}
                      title="Hapus Peringatan"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40"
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

      {/* Executive Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 tracking-wide">
                {siteSettings.portalTagline}
              </p>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => onNavigate('kependudukan')}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                >
                  Edit Teks Portal →
                </button>
              )}
            </div>
            <h1 className="font-editorial text-2xl sm:text-3xl lg:text-[38px] font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance leading-[1.18]">
              {siteSettings.heroTitle}
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {siteSettings.heroSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('keuangan')}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0 leading-none"
            >
              <Wallet className="w-4 h-4 shrink-0" />
              <span>Bayar Iuran &amp; Kas</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('kependudukan')}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 leading-none"
            >
              <Users className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              <span>Data Penduduk</span>
            </button>
            <button
              type="button"
              onClick={onOpenPanic}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 leading-none"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Tombol Panik SOS</span>
            </button>
            {isAdmin && needsSeeding && onSeedInitialData && (
              <button
                type="button"
                onClick={onSeedInitialData}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-medium rounded-lg border border-amber-600/40 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-colors whitespace-nowrap shrink-0 leading-none"
              >
                Inisialisasi Data RT 32
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-slate-200/90 dark:border-slate-800/80 min-h-[260px] lg:min-h-[320px] bg-slate-200 dark:bg-slate-900">
          {!heroImgError ? (
            <img
              src={heroCommunityImg}
              alt={`Balai Warga dan lingkungan hijau ${siteSettings.portalName}`}
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 w-full h-full flex items-center justify-center p-6 bg-gradient-to-br from-emerald-950 to-slate-950 text-white">
              <span className="font-editorial text-xl font-semibold">{siteSettings.portalName}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex items-end p-6">
            <div className="text-white space-y-1 min-w-0">
              <div className="text-xs text-amber-300 font-medium">{siteSettings.portalName} · Balai Warga</div>
              <div className="text-sm font-semibold leading-snug">
                Sinkronisasi real-time kas RT, kependudukan, pengaduan, dan pencadangan cloud otomatis
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Executive Cross-Module KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('keuangan')}
          className="text-left min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5 hover:border-emerald-700/50 transition-colors group"
        >
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">Saldo Kas Real-Time</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </div>
          <div className="mt-2 text-xl xl:text-2xl font-bold text-slate-900 dark:text-slate-50 font-mono-num whitespace-nowrap truncate">
            {formatRupiah(netCashBalance)}
          </div>
          <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-400 truncate">
            Audit terbuka · Unduh PDF &amp; Excel
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('kependudukan')}
          className="text-left min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5 hover:border-emerald-700/50 transition-colors group"
        >
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">Penduduk Aktif Real-Time</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </div>
          <div className="mt-2 text-xl xl:text-2xl font-bold text-slate-900 dark:text-slate-50 font-mono-num whitespace-nowrap truncate">
            {populationStats.totalActiveResidents}{' '}
            <span className="text-sm font-normal text-slate-500">
              jiwa · {populationStats.totalHouseholds} KK
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num truncate">
            +{populationStats.totalAdded} masuk · -{populationStats.totalRemoved} keluar
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('layanan')}
          className="text-left min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5 hover:border-emerald-700/50 transition-colors group"
        >
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">Pengaduan &amp; Respon</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </div>
          <div className="mt-2 text-xl xl:text-2xl font-bold text-slate-900 dark:text-slate-50 font-mono-num whitespace-nowrap">
            {openComplaintsCount} <span className="text-sm font-normal text-slate-500">aktif</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Notifikasi WhatsApp ke pengurus
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('forum')}
          className="text-left min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5 hover:border-emerald-700/50 transition-colors group"
        >
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="truncate">Musyawarah &amp; Buku Tamu</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </div>
          <div className="mt-2 text-xl xl:text-2xl font-bold text-slate-900 dark:text-slate-50 font-mono-num whitespace-nowrap truncate">
            {activePollsCount}{' '}
            <span className="text-sm font-normal text-slate-500">voting · {activeGuestsCount} tamu</span>
          </div>
          <div className="mt-1 text-xs text-amber-700 dark:text-amber-400 truncate">
            Pembaruan real-time lintas perangkat
          </div>
        </button>
      </section>

      {/* Pengumuman Penting & Informasi Kegiatan */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                Pengumuman Penting Pengurus
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Siaran instan melalui Push Notification dan WhatsApp Warga RT 32
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  if (showAnnForm && editingAnnId) {
                    resetAnnForm();
                  } else {
                    setEditingAnnId(null);
                    setShowAnnForm((v) => !v);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0 leading-none"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>{showAnnForm ? 'Tutup Form' : 'Buat Pengumuman'}</span>
              </button>
            )}
          </div>

          {isAdmin && showAnnForm && (
            <form
              onSubmit={handleAnnSubmit}
              className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {editingAnnId ? 'Edit Pengumuman' : 'Terbitkan Pengumuman Baru'}
              </div>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Judul pengumuman..."
                className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={2000}
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                placeholder="Isi pengumuman lengkap untuk seluruh warga RT 32..."
                className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={annPriority}
                    onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
                    className="h-9 px-3 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                  >
                    <option value="penting">Penting (Push Instan)</option>
                    <option value="kegiatan">Info Kegiatan</option>
                    <option value="umum">Umum</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={annWa}
                      onChange={(e) => setAnnWa(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-700"
                    />
                    Siapkan siaran WhatsApp
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  {editingAnnId && (
                    <button
                      type="button"
                      onClick={resetAnnForm}
                      className="h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busyAnn}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 whitespace-nowrap leading-none"
                  >
                    <Send className="w-3.5 h-3.5 shrink-0" />
                    <span>{busyAnn ? 'Menyimpan...' : editingAnnId ? 'Simpan Perubahan' : 'Terbitkan'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {announcements.length === 0 ? (
              <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
                Belum ada pengumuman diterbitkan.
              </p>
            ) : (
              announcements.map((ann) => (
                <article key={ann.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 min-w-0">
                      <span
                        className={
                          ann.priority === 'penting'
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : 'text-amber-700 dark:text-amber-400 font-medium'
                        }
                      >
                        {PRIORITY_LABEL[ann.priority]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ann.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{formatDateTimeID(ann.createdAt)}</span>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditAnnouncement(ann)}
                          title="Edit Pengumuman"
                          className="p-1.5 rounded-md text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAnnouncement(ann.id)}
                          title="Hapus Pengumuman"
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                    {ann.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {ann.content}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                    {ann.pushDispatched && (
                      <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                        <BellRing className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Notifikasi Push Aktif</span>
                      </span>
                    )}
                    <a
                      href={buildWhatsAppLink('', `*PENGUMUMAN RESMI ${siteSettings.portalName}*\n${ann.title}\n\n${ann.content}`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 hover:underline font-medium"
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Bagikan ke WhatsApp</span>
                    </a>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>

        {/* Informasi Kegiatan Warga */}
        <div className="lg:col-span-5 min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                Agenda Kegiatan Warga
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Jadwal kerja bakti, rapat warga, dan kegiatan sosial
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  if (showActForm && editingActId) {
                    resetActForm();
                  } else {
                    setEditingActId(null);
                    setShowActForm((v) => !v);
                  }
                }}
                className="inline-flex items-center justify-center gap-1 h-9 px-3 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 leading-none"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>{showActForm ? 'Tutup' : 'Agenda'}</span>
              </button>
            )}
          </div>

          {isAdmin && showActForm && (
            <form
              onSubmit={handleActSubmit}
              className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {editingActId ? 'Edit Agenda Kegiatan' : 'Tambah Agenda Baru'}
              </div>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={actTitle}
                onChange={(e) => setActTitle(e.target.value)}
                placeholder="Nama kegiatan..."
                className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  placeholder="Tanggal (Minggu, 21 Des)"
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <input
                  type="text"
                  required
                  value={actTime}
                  onChange={(e) => setActTime(e.target.value)}
                  placeholder="Waktu (07.00 WIB)"
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={actLoc}
                  onChange={(e) => setActLoc(e.target.value)}
                  placeholder="Lokasi kegiatan..."
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <select
                  value={actCat}
                  onChange={(e) => setActCat(e.target.value as ActivityCategory)}
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <option value="kerja_bakti">Kerja Bakti</option>
                  <option value="rapat_warga">Rapat Warga</option>
                  <option value="sosial">Sosial</option>
                  <option value="keamanan">Keamanan</option>
                  <option value="olahraga">Olahraga</option>
                </select>
              </div>
              <textarea
                rows={2}
                required
                value={actDesc}
                onChange={(e) => setActDesc(e.target.value)}
                placeholder="Deskripsi singkat kegiatan..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              <div className="flex gap-2">
                {editingActId && (
                  <button
                    type="button"
                    onClick={resetActForm}
                    className="h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 h-9 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46]"
                >
                  {editingActId ? 'Simpan Perubahan' : 'Simpan Kegiatan'}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-4">
            {activities.map((act, index) => {
              const imgPath = index % 2 === 0 ? activityGotongRoyongImg : activityPosKamlingImg;
              return (
                <div
                  key={act.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden"
                >
                  <div className="relative h-36 bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <img
                      src={imgPath}
                      alt={act.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{act.eventDate}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{act.eventTime}</span>
                      </div>
                      {isAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditActivity(act)}
                            title="Edit Agenda"
                            className="p-1 rounded-md text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteActivity(act.id)}
                            title="Hapus Agenda"
                            className="p-1 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {act.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {act.description}
                    </p>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pt-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{act.location}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Direktori Kontak Darurat */}
      <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Direktori Kontak Darurat &amp; Pengurus RT 32
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Akses cepat telepon dan WhatsApp siaga lingkungan
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto max-w-full">
              {(
                [
                  ['all', 'Semua'],
                  ['pengurus_rt', 'Pengurus'],
                  ['keamanan', 'Keamanan'],
                  ['medis', 'Medis'],
                  ['darurat_kota', 'Darurat Kota'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setContactFilter(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 leading-none ${
                    contactFilter === key
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  if (showCntForm && editingCntId) {
                    resetCntForm();
                  } else {
                    setEditingCntId(null);
                    setShowCntForm((v) => !v);
                  }
                }}
                className="inline-flex items-center justify-center gap-1 h-9 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] whitespace-nowrap shrink-0 leading-none"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>{showCntForm ? 'Tutup' : 'Kontak'}</span>
              </button>
            )}
          </div>
        </div>

        {isAdmin && showCntForm && (
          <form
            onSubmit={handleCntSubmit}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
          >
            <input
              type="text"
              required
              value={cntName}
              onChange={(e) => setCntName(e.target.value)}
              placeholder="Nama kontak / instansi"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <input
              type="text"
              required
              value={cntRole}
              onChange={(e) => setCntRole(e.target.value)}
              placeholder="Jabatan / peran"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <select
              value={cntCat}
              onChange={(e) => setCntCat(e.target.value as ContactCategory)}
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              <option value="pengurus_rt">Pengurus RT</option>
              <option value="keamanan">Keamanan</option>
              <option value="medis">Medis</option>
              <option value="darurat_kota">Darurat Kota</option>
            </select>
            <input
              type="tel"
              required
              value={cntPhone}
              onChange={(e) => setCntPhone(e.target.value)}
              placeholder="No. Telepon"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <input
              type="tel"
              value={cntWa}
              onChange={(e) => setCntWa(e.target.value)}
              placeholder="No. WhatsApp (opsional)"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={cntHours}
                onChange={(e) => setCntHours(e.target.value)}
                placeholder="Jam siaga"
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] shrink-0 whitespace-nowrap"
              >
                {editingCntId ? 'Perbarui' : 'Simpan'}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {filteredContacts.map((c) => (
            <div
              key={c.id}
              className="min-w-0 p-4 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {CONTACT_CAT_LABEL[c.category]} · {c.availableHours || 'Siaga'}
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditContact(c)}
                        title="Edit Kontak"
                        className="p-1 rounded text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteContact(c.id)}
                        title="Hapus Kontak"
                        className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 truncate">
                  {c.name}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                  {c.role}
                </div>
                <div className="text-sm font-mono-num font-semibold text-slate-900 dark:text-slate-100 mt-2 truncate">
                  {c.phone}
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <a
                  href={`tel:${c.phone}`}
                  className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap leading-none"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>Telepon</span>
                </a>
                {c.whatsapp && (
                  <a
                    href={buildWhatsAppLink(c.whatsapp, `Halo ${c.name}, saya warga RT 32 ingin berkoordinasi.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 h-8 px-2.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] transition-colors whitespace-nowrap leading-none"
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ringkasan Aktivitas Terintegrasi Terbaru */}
      {recentLogs.length > 0 && (
        <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                Jejak Aktivitas Lingkungan Terbaru
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Rekaman otomatis lintas modul iuran, kas, kependudukan, pengaduan, forum, dan pencadangan cloud
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('riwayat')}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
            >
              Ekspor PDF / Excel →
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {recentLogs.slice(0, 4).map((log) => (
              <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0 truncate">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 uppercase">
                    {log.module.replace('_', ' ')}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className="text-slate-900 dark:text-slate-100 font-medium">{log.action}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="text-slate-500 dark:text-slate-400">{log.actorName}</span>
                </div>
                <span className="font-mono-num text-slate-400 shrink-0 whitespace-nowrap">
                  {formatDateTimeID(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
