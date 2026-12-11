import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BellRing,
  Calendar,
  Camera,
  Check,
  Copy,
  ImagePlus,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  Send,
  ShieldAlert,
  Trash2,
  Users,
  Wallet,
  X,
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
  ResidentRecord,
  SiteSettings,
} from '../types';
import { buildWhatsAppLink, formatDateTimeID, formatRupiah, isValidImageRef } from '../utils/format';
import { compressImageFile } from '../utils/imageUpload';
import heroCommunityImg from '../assets/images/hero_rt32_community_1796786241082.jpg';
import activityGotongRoyongImg from '../assets/images/activity_gotong_royong_1796786240650.jpg';
import activityPosKamlingImg from '../assets/images/activity_pos_kamling_1796786242225.jpg';

interface HomeViewProps {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isSignedIn: boolean;
  siteSettings: SiteSettings;
  rtWhatsapp: string;
  populationStats: PopulationStats;
  netCashBalance: number;
  announcements: Announcement[];
  activities: ActivityEvent[];
  contacts: EmergencyContact[];
  residents?: ResidentRecord[];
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
    imageUrl?: string;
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
      imageUrl?: string;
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
  onSaveSiteSettings: (data: Omit<SiteSettings, 'visibility' | 'updatedByName' | 'updatedAt'>) => Promise<boolean>;
  onExportSummaryPDF?: () => void;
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
  rtWhatsapp,
  populationStats,
  netCashBalance,
  announcements,
  activities,
  contacts,
  residents = [],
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
  onSaveSiteSettings,
  onExportSummaryPDF,
  onSeedInitialData,
  needsSeeding,
}) => {
  const [showAnnForm, setShowAnnForm] = useState(false);
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>('penting');
  const [annWa, setAnnWa] = useState(true);
  const [annWaTarget, setAnnWaTarget] = useState('');
  const [lastPublishedWa, setLastPublishedWa] = useState<{
    title: string;
    targetPhone: string;
    text: string;
    url: string;
  } | null>(null);
  const [copiedWaKey, setCopiedWaKey] = useState<string | null>(null);
  const [sentWaTargets, setSentWaTargets] = useState<Record<string, boolean>>({});
  const [activeWaChooserId, setActiveWaChooserId] = useState<string | null>(null);
  const [cardWaTargets, setCardWaTargets] = useState<Record<string, string>>({});
  const [busyAnn, setBusyAnn] = useState(false);
  const [annFormError, setAnnFormError] = useState('');

  const [showActForm, setShowActForm] = useState(false);
  const [editingActId, setEditingActId] = useState<string | null>(null);
  const [actTitle, setActTitle] = useState('');
  const [actDesc, setActDesc] = useState('');
  const [actLoc, setActLoc] = useState('');
  const [actDate, setActDate] = useState('');
  const [actTime, setActTime] = useState('');
  const [actCat, setActCat] = useState<ActivityCategory>('kerja_bakti');
  const [actImageUrl, setActImageUrl] = useState('');
  const [actImgUploading, setActImgUploading] = useState(false);
  const [actImgError, setActImgError] = useState('');
  const [busyAct, setBusyAct] = useState(false);

  const [showCntForm, setShowCntForm] = useState(false);
  const [editingCntId, setEditingCntId] = useState<string | null>(null);
  const [cntName, setCntName] = useState('');
  const [cntRole, setCntRole] = useState('');
  const [cntCat, setCntCat] = useState<ContactCategory>('pengurus_rt');
  const [cntPhone, setCntPhone] = useState('');
  const [cntWa, setCntWa] = useState('');
  const [cntHours, setCntHours] = useState('24 Jam Siaga');
  const [busyCnt, setBusyCnt] = useState(false);
  const [cntFormError, setCntFormError] = useState('');

  const [contactFilter, setContactFilter] = useState<'all' | ContactCategory>('all');
  const [heroImgError, setHeroImgError] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const runWithBusy = async (id: string, fn: () => Promise<void>) => {
    if (busyItemId) return;
    setBusyItemId(id);
    try {
      await fn();
    } finally {
      setBusyItemId(null);
    }
  };

  // Inline Super Admin Hero & Web Display Photo Editor
  const [showHeroEditor, setShowHeroEditor] = useState(false);
  const [editPortalName, setEditPortalName] = useState(siteSettings.portalName);
  const [editHeroTitle, setEditHeroTitle] = useState(siteSettings.heroTitle);
  const [editHeroSubtitle, setEditHeroSubtitle] = useState(siteSettings.heroSubtitle);
  const [editHeroImageUrl, setEditHeroImageUrl] = useState(siteSettings.heroImageUrl || '');
  const [editHeroCaption, setEditHeroCaption] = useState(
    siteSettings.heroImageCaption ||
      'Sinkronisasi real-time kas RT, kependudukan, pengaduan, dan pencadangan cloud otomatis',
  );
  const [editLogoUrl, setEditLogoUrl] = useState(siteSettings.logoUrl || '');
  const [heroUploadBusy, setHeroUploadBusy] = useState(false);
  const [logoUploadBusy, setLogoUploadBusy] = useState(false);
  const [heroEditorError, setHeroEditorError] = useState('');
  const [busyHeroSave, setBusyHeroSave] = useState(false);

  useEffect(() => {
    setHeroImgError(false);
  }, [siteSettings.heroImageUrl]);

  useEffect(() => {
    setEditPortalName(siteSettings.portalName);
    setEditHeroTitle(siteSettings.heroTitle);
    setEditHeroSubtitle(siteSettings.heroSubtitle);
    setEditHeroImageUrl(siteSettings.heroImageUrl || '');
    setEditHeroCaption(
      siteSettings.heroImageCaption ||
        'Sinkronisasi real-time kas RT, kependudukan, pengaduan, dan pencadangan cloud otomatis',
    );
    setEditLogoUrl(siteSettings.logoUrl || '');
  }, [siteSettings]);

  const filteredContacts = contacts.filter(
    (c) => contactFilter === 'all' || c.category === contactFilter,
  );

  const buildAnnouncementWaMessage = (
    title: string,
    content: string,
    priority: AnnouncementPriority,
  ) => {
    const tag =
      priority === 'penting'
        ? 'PENGUMUMAN PENTING'
        : priority === 'kegiatan'
          ? 'INFO KEGIATAN'
          : 'PENGUMUMAN RESMI';
    return `*${tag} ${siteSettings.portalName}*\n*${title.trim()}*\n\n${content.trim()}\n\n— Pengurus RT 32`;
  };

  const waDirectoryOptions = React.useMemo(() => {
    const items: { label: string; phone: string }[] = [];
    const seen = new Set<string>();
    const pushOpt = (label: string, phone: string) => {
      const clean = phone.trim();
      if (!clean) return;
      const digits = clean.replace(/\D/g, '');
      if (!digits || seen.has(digits)) return;
      seen.add(digits);
      items.push({ label, phone: clean });
    };
    if (rtWhatsapp) pushOpt(`Nomor WA RT / Pengurus (${rtWhatsapp})`, rtWhatsapp);
    contacts.forEach((c) => {
      const num = c.whatsapp || c.phone;
      if (num && num.replace(/\D/g, '').length >= 7) {
        pushOpt(`${c.name} · ${c.role} (${num})`, num);
      }
    });
    residents.forEach((r) => {
      if (r.phone && r.phone.replace(/\D/g, '').length >= 7) {
        pushOpt(`${r.fullName} · ${r.houseBlock} (${r.phone})`, r.phone);
      }
    });
    return items;
  }, [rtWhatsapp, contacts, residents]);

  const handleCopyWaMessage = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWaKey(key);
      setTimeout(() => {
        setCopiedWaKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard failures in restricted browser frames
    }
  };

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
    setAnnWaTarget('');
    setAnnFormError('');
    setShowAnnForm(false);
  };

  const handleAnnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (annTitle.trim().length < 3 || annContent.trim().length < 5) {
      setAnnFormError('Judul minimal 3 karakter dan isi pengumuman minimal 5 karakter.');
      return;
    }
    setAnnFormError('');
    setBusyAnn(true);
    try {
      const payload = {
        title: annTitle.trim(),
        content: annContent.trim(),
        priority: annPriority,
        dispatchWhatsApp: annWa,
      };
      const ok = editingAnnId
        ? await onUpdateAnnouncement(editingAnnId, payload)
        : await onCreateAnnouncement(payload);
      if (ok) {
        if (annWa) {
          const waText = buildAnnouncementWaMessage(annTitle, annContent, annPriority);
          const cleanTarget = annWaTarget.trim();
          setSentWaTargets({});
          setLastPublishedWa({
            title: annTitle.trim(),
            targetPhone: cleanTarget,
            text: waText,
            url: buildWhatsAppLink(cleanTarget, waText),
          });
        }
        resetAnnForm();
      }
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
    setActImageUrl(act.imageUrl || '');
    setActImgError('');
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
    setActImageUrl('');
    setActImgError('');
    setShowActForm(false);
  };

  const handleActImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setActImgError('');
    setActImgUploading(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 960,
        maxHeight: 640,
        maxChars: 250_000,
      });
      setActImageUrl(compressed);
    } catch (err) {
      setActImgError(err instanceof Error ? err.message : 'Gagal memproses foto kegiatan.');
    } finally {
      setActImgUploading(false);
      e.target.value = '';
    }
  };

  const handleActSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      actTitle.trim().length < 3 ||
      actDate.trim().length < 4 ||
      actTime.trim().length < 2 ||
      actLoc.trim().length < 2 ||
      actDesc.trim().length < 5
    ) {
      setActImgError('Pastikan judul, tanggal, waktu, lokasi, dan deskripsi agenda terisi lengkap.');
      return;
    }
    if (!isValidImageRef(actImageUrl)) {
      setActImgError('URL foto kegiatan harus diawali http:// atau https:// (atau unggah file foto).');
      return;
    }
    setActImgError('');
    setBusyAct(true);
    try {
      const payload = {
        title: actTitle.trim(),
        description: actDesc.trim(),
        location: actLoc.trim(),
        eventDate: actDate.trim(),
        eventTime: actTime.trim(),
        category: actCat,
        imageUrl: actImageUrl.trim(),
      };
      const ok = editingActId
        ? await onUpdateActivity(editingActId, payload)
        : await onCreateActivity(payload);
      if (ok) resetActForm();
    } finally {
      setBusyAct(false);
    }
  };

  const handleHeroFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setHeroEditorError('');
    setHeroUploadBusy(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 1200,
        maxHeight: 800,
        maxChars: 280_000,
      });
      setEditHeroImageUrl(compressed);
    } catch (err) {
      setHeroEditorError(err instanceof Error ? err.message : 'Gagal memproses foto Hero.');
    } finally {
      setHeroUploadBusy(false);
      e.target.value = '';
    }
  };

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setHeroEditorError('');
    setLogoUploadBusy(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 320,
        maxHeight: 320,
        maxChars: 120_000,
      });
      setEditLogoUrl(compressed);
    } catch (err) {
      setHeroEditorError(err instanceof Error ? err.message : 'Gagal memproses foto Logo.');
    } finally {
      setLogoUploadBusy(false);
      e.target.value = '';
    }
  };

  const handleSaveHeroAppearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      editPortalName.trim().length < 2 ||
      editHeroTitle.trim().length < 5 ||
      editHeroSubtitle.trim().length < 5
    ) {
      setHeroEditorError('Nama portal, judul utama, dan subjudul tidak boleh kosong atau terlalu pendek.');
      return;
    }
    if (!isValidImageRef(editHeroImageUrl) || !isValidImageRef(editLogoUrl)) {
      setHeroEditorError('URL foto Hero / Logo harus diawali http:// atau https:// (atau unggah gambar langsung).');
      return;
    }
    setHeroEditorError('');
    setBusyHeroSave(true);
    try {
      const ok = await onSaveSiteSettings({
        portalName: editPortalName.trim(),
        portalTagline: siteSettings.portalTagline,
        heroTitle: editHeroTitle.trim(),
        heroSubtitle: editHeroSubtitle.trim(),
        heroImageUrl: editHeroImageUrl.trim(),
        heroImageCaption: editHeroCaption.trim(),
        logoUrl: editLogoUrl.trim(),
        rtWhatsapp: siteSettings.rtWhatsapp || '081234567832',
        qrisNmid: siteSettings.qrisNmid || '',
        qrisImageUrl: siteSettings.qrisImageUrl || '',
        vaBri: siteSettings.vaBri || '',
        vaBca: siteSettings.vaBca || '',
        bankAccountName: siteSettings.bankAccountName,
        duesRates: siteSettings.duesRates,
        duesPackageMeta: siteSettings.duesPackageMeta || {},
        paymentChannelConfigs: siteSettings.paymentChannelConfigs || {},
      });
      if (ok) setShowHeroEditor(false);
    } finally {
      setBusyHeroSave(false);
    }
  };

  const startEditContact = (c: EmergencyContact) => {
    setEditingCntId(c.id);
    setCntName(c.name);
    setCntRole(c.role);
    setCntCat(c.category);
    setCntPhone(c.phone);
    setCntWa(c.whatsapp || '');
    setCntHours(c.availableHours || '24 Jam Siaga');
    setCntFormError('');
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
    setCntFormError('');
    setShowCntForm(false);
  };

  const handleCntSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cntName.trim().length < 2 || cntRole.trim().length < 2 || cntPhone.trim().length < 3) {
      setCntFormError('Nama, jabatan, dan nomor telepon kontak harus diisi dengan benar.');
      return;
    }
    setCntFormError('');
    setBusyCnt(true);
    try {
      const payload = {
        name: cntName.trim(),
        role: cntRole.trim(),
        category: cntCat,
        phone: cntPhone.trim(),
        whatsapp: cntWa.trim(),
        availableHours: cntHours.trim(),
      };
      const ok = editingCntId
        ? await onUpdateContact(editingCntId, payload)
        : await onCreateContact(payload);
      if (ok) resetCntForm();
    } finally {
      setBusyCnt(false);
    }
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
                      disabled={busyItemId === alert.id}
                      onClick={() => runWithBusy(alert.id, () => onResolvePanic(alert.id, 'ditangani'))}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60 transition-colors"
                    >
                      Tandai Ditangani
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyItemId === alert.id}
                    onClick={() => runWithBusy(alert.id, () => onResolvePanic(alert.id, 'selesai'))}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors"
                  >
                    Selesai
                  </button>
                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={busyItemId === alert.id}
                      onClick={() => runWithBusy(alert.id, () => onDeletePanic(alert.id))}
                      title="Hapus Peringatan"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 disabled:opacity-50"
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
      <section className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 tracking-wide">
                  {siteSettings.portalTagline}
                </p>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowHeroEditor((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                  >
                    <Camera className="w-3.5 h-3.5 shrink-0" />
                    <span>{showHeroEditor ? 'Tutup Editor Tampilan' : 'Edit Foto & Tampilan Web'}</span>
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
                src={siteSettings.heroImageUrl || heroCommunityImg}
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
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setShowHeroEditor((v) => !v)}
                className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg bg-slate-950/75 hover:bg-slate-950 text-white border border-white/20 backdrop-blur-xs transition-colors whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>Ubah Foto</span>
              </button>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex items-end p-6 pointer-events-none">
              <div className="text-white space-y-1 min-w-0">
                <div className="text-xs text-amber-300 font-medium">{siteSettings.portalName} · Balai Warga</div>
                <div className="text-sm font-semibold leading-snug">
                  {siteSettings.heroImageCaption ||
                    'Sinkronisasi real-time kas RT, kependudukan, pengaduan, dan pencadangan cloud otomatis'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {isSuperAdmin && showHeroEditor && (
          <form
            onSubmit={handleSaveHeroAppearance}
            className="bg-white dark:bg-[#0D131F] border border-amber-300/80 dark:border-amber-900/60 rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Editor Foto &amp; Tampilan Utama Portal (Super Admin)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Unggah foto langsung dari HP/komputer atau tempel tautan gambar. Perubahan langsung tampil real-time untuk semua warga.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('kependudukan')}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
              >
                Pengaturan Pembayaran &amp; Tarif →
              </button>
            </div>

            {heroEditorError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {heroEditorError}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Foto Hero */}
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Foto Utama Beranda (Hero Banner)
                  </span>
                  {editHeroImageUrl && (
                    <button
                      type="button"
                      onClick={() => setEditHeroImageUrl('')}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Bawaan</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <img
                    src={editHeroImageUrl || heroCommunityImg}
                    alt="Pratinjau foto Hero"
                    referrerPolicy="no-referrer"
                    className="w-24 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-200"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{heroUploadBusy ? 'Mengompres...' : 'Upload Foto dari Perangkat'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleHeroFileUpload}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="text"
                      value={editHeroImageUrl}
                      onChange={(e) => setEditHeroImageUrl(e.target.value)}
                      placeholder="Atau tempel URL foto (https://...)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={220}
                  value={editHeroCaption}
                  onChange={(e) => setEditHeroCaption(e.target.value)}
                  placeholder="Keterangan singkat di atas foto beranda..."
                  className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>

              {/* Logo & Teks Judul */}
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Logo Portal &amp; Identitas Header
                  </span>
                  {editLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setEditLogoUrl('')}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Hapus Logo</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {editLogoUrl ? (
                    <img
                      src={editLogoUrl}
                      alt="Pratinjau logo"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                      <Camera className="w-4 h-4" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-2">
                    <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{logoUploadBusy ? 'Mengompres...' : 'Upload Logo / Lambang RT'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoFileUpload}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="text"
                      value={editLogoUrl}
                      onChange={(e) => setEditLogoUrl(e.target.value)}
                      placeholder="Atau URL logo (https://...)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={editPortalName}
                  onChange={(e) => setEditPortalName(e.target.value)}
                  placeholder="Nama Portal Web"
                  className="w-full px-3 py-2 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <input
                type="text"
                required
                minLength={5}
                maxLength={160}
                value={editHeroTitle}
                onChange={(e) => setEditHeroTitle(e.target.value)}
                placeholder="Judul Utama Beranda"
                className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
              <input
                type="text"
                required
                minLength={5}
                maxLength={400}
                value={editHeroSubtitle}
                onChange={(e) => setEditHeroSubtitle(e.target.value)}
                placeholder="Subjudul singkat beranda"
                className="px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowHeroEditor(false)}
                className="h-9 px-4 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyHeroSave || heroUploadBusy || logoUploadBusy}
                className="h-9 px-5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {busyHeroSave ? 'Menyimpan...' : 'Simpan Foto & Tampilan Real-Time'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Executive Cross-Module KPI Strip */}
      {onExportSummaryPDF && (
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ringkasan Keuangan &amp; Kependudukan Terintegrasi
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cetak dokumen PDF resmi berisi saldo kas, mutasi periode berjalan, statistik warga real-time, dan kolom pengesahan pengurus.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportSummaryPDF}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0 leading-none"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>Cetak Ringkasan PDF</span>
          </button>
        </section>
      )}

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
              {annFormError && <p className="text-xs text-red-600 dark:text-red-400">{annFormError}</p>}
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
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={annWa}
                        onChange={(e) => setAnnWa(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-700"
                      />
                      Kirim notifikasi ke WhatsApp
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

                {annWa && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Nomor WA Tujuan (kosongkan untuk pilih kontak/grup di WA)
                        </label>
                        <input
                          type="tel"
                          maxLength={24}
                          value={annWaTarget}
                          onChange={(e) => setAnnWaTarget(e.target.value)}
                          placeholder={`Contoh: ${rtWhatsapp || '0812xxxxxxxx'}`}
                          className="w-full h-9 px-3 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        />
                      </div>
                      {waDirectoryOptions.length > 0 && (
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                            Atau Pilih Nomor dari Kontak / Warga
                          </label>
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) setAnnWaTarget(e.target.value);
                            }}
                            className="w-full h-9 px-3 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                          >
                            <option value="">-- Pilih Nomor Tujuan Cepat --</option>
                            {waDirectoryOptions.map((opt) => (
                              <option key={`${opt.label}-${opt.phone}`} value={opt.phone}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      100% gratis tanpa biaya API — langsung membuka WhatsApp resmi (`wa.me`) dengan teks siap kirim &amp; notifikasi push browser gratis.
                    </p>
                  </div>
                )}
              </form>
            )}

          {lastPublishedWa && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    Pengumuman Terbit · Siap Kirim Gratis ke WhatsApp
                  </div>
                  <div className="text-xs text-emerald-800 dark:text-emerald-300 truncate">
                    {lastPublishedWa.title} ·{' '}
                    {lastPublishedWa.targetPhone
                      ? `Tujuan: ${lastPublishedWa.targetPhone}`
                      : 'Pilih kontak atau grup warga langsung di WhatsApp'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLastPublishedWa(null)}
                  aria-label="Tutup panel WhatsApp"
                  className="p-1 rounded-md text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={lastPublishedWa.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] whitespace-nowrap leading-none"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {lastPublishedWa.targetPhone
                      ? `Kirim ke WA (${lastPublishedWa.targetPhone})`
                      : 'Buka & Kirim ke WhatsApp'}
                  </span>
                </a>
                {lastPublishedWa.targetPhone && (
                  <a
                    href={buildWhatsAppLink('', lastPublishedWa.text)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 whitespace-nowrap leading-none"
                  >
                    <span>Pilih Grup / Kontak Lain</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopyWaMessage('last_published', lastPublishedWa.text)}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/50 whitespace-nowrap leading-none"
                >
                  {copiedWaKey === 'last_published' ? (
                    <>
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span>Salin Teks WA</span>
                    </>
                  )}
                </button>
              </div>
              {waDirectoryOptions.length > 0 && (
                <div className="pt-2 border-t border-emerald-200/80 dark:border-emerald-900/70 space-y-1.5">
                  <div className="text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                    Kirim Cepat ke Daftar Pengurus &amp; Warga (Gratis via WhatsApp):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {waDirectoryOptions.slice(0, 8).map((opt) => {
                      const isSent = Boolean(sentWaTargets[opt.phone]);
                      return (
                        <a
                          key={`quick-${opt.phone}`}
                          href={buildWhatsAppLink(opt.phone, lastPublishedWa.text)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            setSentWaTargets((prev) => ({ ...prev, [opt.phone]: true }))
                          }
                          className={`inline-flex items-center gap-1 h-7 px-2.5 text-[11px] font-medium rounded-md border transition-colors ${
                            isSent
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/70'
                          }`}
                        >
                          {isSent ? (
                            <Check className="w-3 h-3 shrink-0" />
                          ) : (
                            <MessageCircle className="w-3 h-3 shrink-0" />
                          )}
                          <span className="truncate max-w-[180px]">{opt.label}</span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {announcements.length === 0 ? (
              <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
                Belum ada pengumuman diterbitkan.
              </p>
            ) : (
              announcements.map((ann) => {
                const annWaText = buildAnnouncementWaMessage(ann.title, ann.content, ann.priority);
                const selectedCardPhone = cardWaTargets[ann.id] ?? '';
                return (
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
                            disabled={busyItemId === ann.id}
                            onClick={() => runWithBusy(ann.id, () => onDeleteAnnouncement(ann.id))}
                            title="Hapus Pengumuman"
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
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
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs">
                      {ann.pushDispatched && (
                        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <BellRing className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>Notifikasi Push Aktif</span>
                        </span>
                      )}
                      <a
                        href={buildWhatsAppLink(selectedCardPhone, annWaText)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 hover:underline font-medium"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {selectedCardPhone
                            ? `Kirim ke WA (${selectedCardPhone})`
                            : 'Kirim / Bagikan ke WhatsApp'}
                        </span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveWaChooserId((prev) => (prev === ann.id ? null : ann.id))
                        }
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 font-medium"
                      >
                        <span>Pilih Nomor WA</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyWaMessage(ann.id, annWaText)}
                        className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                      >
                        {copiedWaKey === ann.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="text-emerald-700 dark:text-emerald-400">Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 shrink-0" />
                            <span>Salin Teks</span>
                          </>
                        )}
                      </button>
                    </div>
                    {activeWaChooserId === ann.id && (
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                        <input
                          type="tel"
                          maxLength={24}
                          value={selectedCardPhone}
                          onChange={(e) =>
                            setCardWaTargets((prev) => ({ ...prev, [ann.id]: e.target.value }))
                          }
                          placeholder={`Ketik nomor WA tujuan (mis. ${rtWhatsapp || '0812...'})`}
                          className="h-8 px-2.5 text-xs font-mono-num rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex-1 min-w-[180px]"
                        />
                        {waDirectoryOptions.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) {
                                setCardWaTargets((prev) => ({ ...prev, [ann.id]: e.target.value }));
                              }
                            }}
                            className="h-8 px-2.5 text-xs rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 max-w-[220px]"
                          >
                            <option value="">-- Pilih Kontak / Warga --</option>
                            {waDirectoryOptions.map((opt) => (
                              <option key={`${ann.id}-${opt.label}`} value={opt.phone}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                        <a
                          href={buildWhatsAppLink(selectedCardPhone, annWaText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 h-8 px-3 text-xs font-semibold rounded-md bg-[#064E3B] text-white hover:bg-[#065F46] whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>Kirim WA</span>
                        </a>
                      </div>
                    )}
                  </article>
                );
              })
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
                  minLength={4}
                  maxLength={40}
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  placeholder="Tanggal (Minggu, 21 Des)"
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={40}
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
                  minLength={2}
                  maxLength={120}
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
                minLength={5}
                maxLength={1000}
                value={actDesc}
                onChange={(e) => setActDesc(e.target.value)}
                placeholder="Deskripsi singkat kegiatan..."
                className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Foto Kegiatan (opsional)
                  </span>
                  {actImageUrl && (
                    <button
                      type="button"
                      onClick={() => setActImageUrl('')}
                      className="text-[11px] text-red-600 hover:underline"
                    >
                      Gunakan Foto Bawaan
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center justify-center gap-1 h-8 px-2.5 text-[11px] font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0">
                    <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                    <span>{actImgUploading ? 'Memproses...' : 'Upload Foto'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleActImageUpload}
                      className="sr-only"
                    />
                  </label>
                  <input
                    type="text"
                    value={actImageUrl}
                    onChange={(e) => setActImageUrl(e.target.value)}
                    placeholder="Atau URL foto (https://...)"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>
                {actImageUrl && (
                  <img
                    src={actImageUrl}
                    alt="Pratinjau foto kegiatan"
                    referrerPolicy="no-referrer"
                    className="w-full h-24 object-cover rounded-md border border-slate-200 dark:border-slate-700"
                  />
                )}
                {actImgError && <p className="text-[11px] text-red-600">{actImgError}</p>}
              </div>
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
                  disabled={busyAct || actImgUploading}
                  className="flex-1 h-9 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60"
                >
                  {busyAct ? 'Menyimpan...' : editingActId ? 'Simpan Perubahan' : 'Simpan Kegiatan'}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-4">
            {activities.map((act, index) => {
              const imgPath = act.imageUrl || (index % 2 === 0 ? activityGotongRoyongImg : activityPosKamlingImg);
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
                            disabled={busyItemId === act.id}
                            onClick={() => runWithBusy(act.id, () => onDeleteActivity(act.id))}
                            title="Hapus Agenda"
                            className="p-1 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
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
            <div className="sm:col-span-3 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
              <span>{editingCntId ? 'Edit Kontak Darurat / Pengurus' : 'Tambah Kontak Baru'}</span>
              {editingCntId && (
                <button
                  type="button"
                  onClick={resetCntForm}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Batal Edit
                </button>
              )}
            </div>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={cntName}
              onChange={(e) => setCntName(e.target.value)}
              placeholder="Nama kontak / instansi"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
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
              minLength={3}
              maxLength={24}
              value={cntPhone}
              onChange={(e) => setCntPhone(e.target.value)}
              placeholder="No. Telepon"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <input
              type="tel"
              maxLength={24}
              value={cntWa}
              onChange={(e) => setCntWa(e.target.value)}
              placeholder="No. WhatsApp (opsional)"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={60}
                value={cntHours}
                onChange={(e) => setCntHours(e.target.value)}
                placeholder="Jam siaga"
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              <button
                type="submit"
                disabled={busyCnt}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 shrink-0 whitespace-nowrap"
              >
                {busyCnt ? 'Menyimpan...' : editingCntId ? 'Perbarui' : 'Simpan'}
              </button>
            </div>
            {cntFormError && (
              <p className="sm:col-span-3 text-xs text-red-600 dark:text-red-400">{cntFormError}</p>
            )}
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
                        disabled={busyItemId === c.id}
                        onClick={() => runWithBusy(c.id, () => onDeleteContact(c.id))}
                        title="Hapus Kontak"
                        className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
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
