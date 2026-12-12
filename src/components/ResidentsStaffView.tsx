import React, { useMemo, useState } from 'react';
import {
  Camera,
  Download,
  FileSpreadsheet,
  ImagePlus,
  Minus,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  PopulationStats,
  ResidentChangeType,
  ResidentRecord,
  ResidentStatus,
  ResidentType,
  SiteSettings,
  StaffInvite,
  StaffMarker,
  StaffPosition,
} from '../types';
import { STAFF_POSITION_OPTIONS } from '../data/seedData';
import { formatDateTimeID, isValidImageRef } from '../utils/format';
import { exportResidentsExcel, exportResidentsPDF } from '../utils/exportReports';
import { compressImageFile } from '../utils/imageUpload';
import heroCommunityImg from '../assets/images/hero_rt32_community_1796786241082.jpg';

interface ResidentsStaffViewProps {
  isSignedIn: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isCoreLeadership: boolean;
  canManageResidentsFull?: boolean;
  staffMarker: StaffMarker | null;
  pendingInvite?: StaffInvite | null;
  onRequireLogin: () => void;
  onActivateStaffRole?: (activationCode: string) => Promise<boolean>;
  populationStats: PopulationStats;
  residents: ResidentRecord[];
  staffInvites: StaffInvite[];
  staffMembers: StaffMarker[];
  siteSettings: SiteSettings;
  onAddOrUpdateResident: (
    data: {
      fullName: string;
      houseBlock: string;
      kkNumber: string;
      residentType: ResidentType;
      status: ResidentStatus;
      familyMembersCount: number;
      phone: string;
      notes: string;
      changeType: ResidentChangeType;
      cancelReduction?: boolean;
    },
    editingId?: string | null,
  ) => Promise<boolean>;
  onQuickMutateResident: (
    resident: ResidentRecord,
    action: 'add_member' | 'remove_member' | 'mark_moved' | 'reactivate' | 'cancel_reduction',
  ) => Promise<void>;
  onDeleteResident: (resident: ResidentRecord) => Promise<void>;
  onReconcilePopulationStats?: () => Promise<void>;
  onSaveStaffInvite: (data: {
    email: string;
    displayName: string;
    houseBlock: string;
    position: Exclude<StaffPosition, 'super_admin'>;
    roleLabel: string;
    division: string;
    accessCode: string;
    active: boolean;
  }) => Promise<boolean>;
  onToggleStaffInvite: (invite: StaffInvite) => Promise<void>;
  onDeleteStaffInvite: (invite: StaffInvite) => Promise<void>;
  onToggleStaffMember: (member: StaffMarker) => Promise<void>;
  onRevokeStaffMember: (member: StaffMarker) => Promise<void>;
  onSaveSiteSettings: (data: Omit<SiteSettings, 'visibility' | 'updatedByName' | 'updatedAt'>) => Promise<boolean>;
  onExportSummaryPDF?: () => void;
}

const STATUS_LABEL: Record<ResidentStatus, string> = {
  aktif: 'Aktif Tinggal',
  pindah: 'Pindah Keluar',
  meninggal: 'Meninggal Dunia',
};

export const ResidentsStaffView: React.FC<ResidentsStaffViewProps> = ({
  isSignedIn,
  isAdmin,
  isSuperAdmin,
  isCoreLeadership,
  canManageResidentsFull,
  staffMarker,
  pendingInvite,
  onRequireLogin,
  onActivateStaffRole,
  populationStats,
  residents,
  staffInvites,
  staffMembers,
  siteSettings,
  onAddOrUpdateResident,
  onQuickMutateResident,
  onDeleteResident,
  onReconcilePopulationStats,
  onSaveStaffInvite,
  onToggleStaffInvite,
  onDeleteStaffInvite,
  onToggleStaffMember,
  onRevokeStaffMember,
  onSaveSiteSettings,
  onExportSummaryPDF,
}) => {
  const canDeleteResidents = canManageResidentsFull ?? isCoreLeadership;

  // Resident state
  const [showResForm, setShowResForm] = useState(false);
  const [editingResId, setEditingResId] = useState<string | null>(null);
  const [resName, setResName] = useState('');
  const [resBlock, setResBlock] = useState('');
  const [resKk, setResKk] = useState('');
  const [resType, setResType] = useState<ResidentType>('tetap');
  const [resStatus, setResStatus] = useState<ResidentStatus>('aktif');
  const [resCount, setResCount] = useState(1);
  const [resPhone, setResPhone] = useState('');
  const [resNotes, setResNotes] = useState('');
  const [resChangeType, setResChangeType] = useState<ResidentChangeType>('penambahan');
  const [cancelReduction, setCancelReduction] = useState(false);
  const [resFilterStatus, setResFilterStatus] = useState<'all' | ResidentStatus>('all');
  const [resSearch, setResSearch] = useState('');
  const [busyRes, setBusyRes] = useState(false);
  const [mutatingRowId, setMutatingRowId] = useState<string | null>(null);
  const [reconciling, setReconciling] = useState(false);

  // Staff Invite state
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffBlock, setStaffBlock] = useState('');
  const [staffPos, setStaffPos] = useState<Exclude<StaffPosition, 'super_admin'>>('ketua_rt');
  const [staffAccessCode, setStaffAccessCode] = useState('');
  const [staffActive, setStaffActive] = useState(true);
  const [busyStaff, setBusyStaff] = useState(false);
  const [busyStaffActionId, setBusyStaffActionId] = useState<string | null>(null);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [activatingInvite, setActivatingInvite] = useState(false);
  const [inviteError, setInviteError] = useState('');

  // Site Settings state
  const [portalName, setPortalName] = useState(siteSettings.portalName);
  const [portalTagline, setPortalTagline] = useState(siteSettings.portalTagline);
  const [heroTitle, setHeroTitle] = useState(siteSettings.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(siteSettings.heroSubtitle);
  const [heroImageUrl, setHeroImageUrl] = useState(siteSettings.heroImageUrl || '');
  const [heroImageCaption, setHeroImageCaption] = useState(siteSettings.heroImageCaption || '');
  const [logoUrl, setLogoUrl] = useState(siteSettings.logoUrl || '');
  const [uploadingHeroImg, setUploadingHeroImg] = useState(false);
  const [uploadingLogoImg, setUploadingLogoImg] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [rtWhatsapp, setRtWhatsapp] = useState(siteSettings.rtWhatsapp || '081234567832');
  const [bankAccountName, setBankAccountName] = useState(siteSettings.bankAccountName);
  const [bankName, setBankName] = useState(
    siteSettings.paymentChannelConfigs?.['Transfer Bank']?.bankName || 'Bank Bendahara RT 32',
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    siteSettings.paymentChannelConfigs?.['Transfer Bank']?.accountNumber ||
      siteSettings.vaBri ||
      siteSettings.vaBca ||
      '888320001928374',
  );
  const [ratePaket, setRatePaket] = useState(siteSettings.duesRates.paket_lengkap);
  const [rateKeamanan, setRateKeamanan] = useState(siteSettings.duesRates.keamanan);
  const [rateKebersihan, setRateKebersihan] = useState(siteSettings.duesRates.kebersihan);
  const [rateSosial, setRateSosial] = useState(siteSettings.duesRates.kas_sosial);
  const [busySettings, setBusySettings] = useState(false);

  // Sync siteSettings when Firestore pushes updates
  React.useEffect(() => {
    setPortalName(siteSettings.portalName);
    setPortalTagline(siteSettings.portalTagline);
    setHeroTitle(siteSettings.heroTitle);
    setHeroSubtitle(siteSettings.heroSubtitle);
    setHeroImageUrl(siteSettings.heroImageUrl || '');
    setHeroImageCaption(siteSettings.heroImageCaption || '');
    setLogoUrl(siteSettings.logoUrl || '');
    setRtWhatsapp(siteSettings.rtWhatsapp || '081234567832');
    setBankAccountName(siteSettings.bankAccountName);
    setBankName(
      siteSettings.paymentChannelConfigs?.['Transfer Bank']?.bankName || 'Bank Bendahara RT 32',
    );
    setBankAccountNumber(
      siteSettings.paymentChannelConfigs?.['Transfer Bank']?.accountNumber ||
        siteSettings.vaBri ||
        siteSettings.vaBca ||
        '888320001928374',
    );
    setRatePaket(siteSettings.duesRates.paket_lengkap);
    setRateKeamanan(siteSettings.duesRates.keamanan);
    setRateKebersihan(siteSettings.duesRates.kebersihan);
    setRateSosial(siteSettings.duesRates.kas_sosial);
  }, [siteSettings]);

  const filteredResidents = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return residents.filter((r) => {
      const matchStatus = resFilterStatus === 'all' || r.status === resFilterStatus;
      const matchQ =
        !q ||
        r.fullName.toLowerCase().includes(q) ||
        r.houseBlock.toLowerCase().includes(q) ||
        (r.notes || '').toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [residents, resFilterStatus, resSearch]);

  const startEditResident = (r: ResidentRecord) => {
    setEditingResId(r.id);
    setResName(r.fullName);
    setResBlock(r.houseBlock);
    setResKk(r.kkNumber || '');
    setResType(r.residentType);
    setResStatus(r.status);
    setResCount(r.familyMembersCount);
    setResPhone(r.phone || '');
    setResNotes(r.notes || '');
    setResChangeType(r.status === 'aktif' ? 'pembaruan' : 'pengurangan');
    setCancelReduction(false);
    setShowResForm(true);
  };

  const resetResForm = () => {
    setEditingResId(null);
    setResName('');
    setResBlock('');
    setResKk('');
    setResType('tetap');
    setResStatus('aktif');
    setResCount(1);
    setResPhone('');
    setResNotes('');
    setResChangeType('penambahan');
    setCancelReduction(false);
    setShowResForm(false);
  };

  const editingRemovedCount = editingResId
    ? Number(residents.find((r) => r.id === editingResId)?.removedMembers) || 0
    : 0;

  const handleResidentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyRes(true);
    try {
      const ok = await onAddOrUpdateResident(
        {
          fullName: resName,
          houseBlock: resBlock,
          kkNumber: resKk,
          residentType: resType,
          status: resStatus,
          familyMembersCount: Math.max(1, Math.min(30, Number(resCount) || 1)),
          phone: resPhone,
          notes: resNotes,
          changeType: resStatus !== 'aktif' ? 'pengurangan' : editingResId ? resChangeType : 'penambahan',
          cancelReduction,
        },
        editingResId,
      );
      if (ok) resetResForm();
    } finally {
      setBusyRes(false);
    }
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const posMeta = STAFF_POSITION_OPTIONS.find((p) => p.position === staffPos) || STAFF_POSITION_OPTIONS[0];
    setBusyStaff(true);
    try {
      const ok = await onSaveStaffInvite({
        email: staffEmail.trim().toLowerCase(),
        displayName: staffName.trim(),
        houseBlock: staffBlock.trim(),
        position: staffPos,
        roleLabel: posMeta.roleLabel,
        division: posMeta.division,
        accessCode: staffAccessCode.trim(),
        active: staffActive,
      });
      if (ok) {
        setStaffEmail('');
        setStaffName('');
        setStaffBlock('');
        setStaffAccessCode('');
        setStaffActive(true);
        setShowStaffForm(false);
      }
    } finally {
      setBusyStaff(false);
    }
  };

  const startEditStaffInvite = (inv: StaffInvite) => {
    setStaffEmail(inv.email);
    setStaffName(inv.displayName);
    setStaffBlock(inv.houseBlock || '');
    setStaffPos(inv.position);
    setStaffAccessCode(inv.accessCode || '');
    setStaffActive(inv.active);
    setShowStaffForm(true);
  };

  const handleUploadHeroPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setUploadingHeroImg(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 1200,
        maxHeight: 800,
        maxChars: 280_000,
      });
      setHeroImageUrl(compressed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal memproses foto Hero.');
    } finally {
      setUploadingHeroImg(false);
      e.target.value = '';
    }
  };

  const handleUploadLogoPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    setUploadingLogoImg(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 320,
        maxHeight: 320,
        maxChars: 120_000,
      });
      setLogoUrl(compressed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal memproses foto Logo.');
    } finally {
      setUploadingLogoImg(false);
      e.target.value = '';
    }
  };

  const handleSettingsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidImageRef(heroImageUrl) || !isValidImageRef(logoUrl)) {
      setPhotoError('URL foto Hero / Logo harus diawali http:// atau https:// (atau unggah gambar langsung).');
      return;
    }
    setPhotoError('');
    setBusySettings(true);
    try {
      const cleanAccNum = bankAccountNumber.trim().slice(0, 60);
      const cleanBankName = bankName.trim().slice(0, 80) || 'Bank Bendahara RT 32';
      const cleanAccHolder = bankAccountName.trim().slice(0, 80) || 'Bendahara RT 32';
      const nextPaymentConfigs = {
        ...(siteSettings.paymentChannelConfigs || {}),
        'Transfer Bank': {
          ...(siteSettings.paymentChannelConfigs?.['Transfer Bank'] || {}),
          accountNumber: cleanAccNum,
          accountName: cleanAccHolder,
          bankName: cleanBankName,
          active: true,
        },
      };
      await onSaveSiteSettings({
        portalName: portalName.trim(),
        portalTagline: portalTagline.trim(),
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
        heroImageUrl: heroImageUrl.trim(),
        heroImageCaption: heroImageCaption.trim(),
        logoUrl: logoUrl.trim(),
        rtWhatsapp: rtWhatsapp.trim(),
        bankAccountName: cleanAccHolder,
        qrisNmid: siteSettings.qrisNmid || '',
        qrisImageUrl: siteSettings.qrisImageUrl || '',
        vaBri: siteSettings.vaBri || '',
        vaBca: siteSettings.vaBca || '',
        duesRates: {
          paket_lengkap: Math.max(1000, Math.min(50_000_000, Number(ratePaket) || 100000)),
          keamanan: Math.max(1000, Math.min(50_000_000, Number(rateKeamanan) || 50000)),
          kebersihan: Math.max(1000, Math.min(50_000_000, Number(rateKebersihan) || 35000)),
          kas_sosial: Math.max(1000, Math.min(50_000_000, Number(rateSosial) || 25000)),
        },
        duesPackageMeta: siteSettings.duesPackageMeta || {},
        paymentChannelConfigs: nextPaymentConfigs,
      });
    } finally {
      setBusySettings(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6">
        <div className="min-w-0">
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 leading-tight">
            Kependudukan Real-Time &amp; Struktur Pengurus RT 32
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Pemantauan penambahan/pengurangan penduduk secara langsung (Ketua RT, Sekretaris &amp; Koordinator Sosial), akun login khusus Pengurus, serta kendali portal Super Admin.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onExportSummaryPDF && (
            <button
              type="button"
              onClick={onExportSummaryPDF}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 whitespace-nowrap leading-none"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>Ringkasan Lengkap PDF</span>
            </button>
          )}
          {isAdmin && (
            <>
              {onReconcilePopulationStats && (
                <button
                  type="button"
                  disabled={reconciling}
                  onClick={async () => {
                    setReconciling(true);
                    try {
                      await onReconcilePopulationStats();
                    } finally {
                      setReconciling(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-60 whitespace-nowrap leading-none"
                >
                  <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${reconciling ? 'animate-spin' : ''}`} />
                  <span>{reconciling ? 'Menyinkronkan...' : 'Sinkronkan Statistik'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => exportResidentsPDF(residents, siteSettings.portalName)}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap leading-none"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Unduh PDF</span>
              </button>
              <button
                type="button"
                onClick={() => exportResidentsExcel(residents)}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] whitespace-nowrap leading-none"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                <span>Unduh Excel</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Public Real-Time Population Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Penduduk Aktif</div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-slate-900 dark:text-slate-50">
            {populationStats.totalActiveResidents} <span className="text-sm font-normal text-slate-500">jiwa</span>
          </div>
          <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-400 truncate">
            Sinkron real-time · {populationStats.updatedByName}
          </div>
        </div>
        <div className="min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Kepala Keluarga (KK) Aktif</div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-slate-900 dark:text-slate-50">
            {populationStats.totalHouseholds} <span className="text-sm font-normal text-slate-500">KK</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Blok A–D lingkungan RT 32
          </div>
        </div>
        <div className="min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Penambahan Penduduk</div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
            +{populationStats.totalAdded}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Warga baru &amp; tambahan jiwa
          </div>
        </div>
        <div className="min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pengurangan / Pindah</div>
          <div className="mt-1.5 text-2xl font-bold font-mono-num text-amber-700 dark:text-amber-400">
            -{populationStats.totalRemoved}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {populationStats.lastActionNote || 'Pindah / mutasi keluar'}
          </div>
        </div>
      </section>

      {/* Buku Induk Penduduk (Admin / Pengurus Only) */}
      <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Buku Induk Kependudukan Real-Time
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAdmin
                ? `Akses aktif (${isSuperAdmin ? 'Super Admin & Bendahara' : staffMarker?.roleLabel || 'Pengurus RT'}): Anda dapat menambah, mengedit, mutasi jiwa/pindah, menyinkronkan${canDeleteResidents ? ', dan menghapus' : ''} data kependudukan secara real-time.`
                : 'Rincian data identitas penduduk hanya dapat diakses oleh Ketua RT, Sekretaris, Bendahara, Koordinator Sosial & Kependudukan, serta Pengurus Divisi terotorisasi.'}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                if (showResForm && editingResId) {
                  resetResForm();
                } else {
                  setEditingResId(null);
                  setShowResForm((v) => !v);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] whitespace-nowrap shrink-0 leading-none"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>{showResForm ? 'Tutup Form' : 'Tambah Penduduk'}</span>
            </button>
          )}
        </div>

        {!isAdmin ? (
          <div className="p-6 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center space-y-4">
            <Users className="w-8 h-8 text-emerald-700 dark:text-emerald-400 mx-auto" />
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
              Untuk menjaga privasi KK &amp; nomor telepon warga, rincian daftar penduduk hanya tampil untuk akun Ketua RT, Sekretaris, Bendahara, Koordinator Sosial &amp; Kependudukan, serta Pengurus RT 32. Statistik jumlah penduduk di atas selalu terbuka dan sinkron secara real-time.
            </p>

            {isSignedIn && pendingInvite && pendingInvite.active && onActivateStaffRole ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setInviteError('');
                  setActivatingInvite(true);
                  try {
                    const ok = await onActivateStaffRole(inviteCodeInput.trim());
                    if (ok) setInviteCodeInput('');
                  } catch (err) {
                    setInviteError(
                      err instanceof Error ? err.message : 'Gagal mengaktifkan akses jabatan pengurus.',
                    );
                  } finally {
                    setActivatingInvite(false);
                  }
                }}
                className="max-w-md mx-auto p-4 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-left space-y-2.5"
              >
                <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                  Akun Anda Terdaftar sebagai {pendingInvite.roleLabel}
                </div>
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  Aktifkan akses jabatan untuk melihat dan mengubah data kependudukan RT 32 secara real-time.
                </p>
                {inviteError && (
                  <p className="text-xs text-red-600 dark:text-red-400 font-medium">{inviteError}</p>
                )}
                {pendingInvite.accessCode && (
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={inviteCodeInput}
                    onChange={(e) => setInviteCodeInput(e.target.value)}
                    placeholder="Masukkan kode aktivasi dari Super Admin"
                    className="w-full h-9 px-3 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800"
                  />
                )}
                <button
                  type="submit"
                  disabled={activatingInvite}
                  className="w-full h-9 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {activatingInvite ? 'Mengaktifkan...' : `Aktifkan Akses ${pendingInvite.roleLabel}`}
                </button>
              </form>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="inline-flex items-center justify-center h-9 px-4 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46]"
                >
                  {isSignedIn ? 'Ganti / Login Akun Ketua RT & Pengurus' : 'Login Khusus Pengurus RT'}
                </button>
                {isSignedIn && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Pastikan Anda masuk memakai email Google yang telah didaftarkan Super Admin sebagai Ketua RT atau Pengurus RT.
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            {showResForm && (
              <form
                onSubmit={handleResidentSubmit}
                className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3"
              >
                <div className="sm:col-span-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {editingResId ? 'Edit Data Penduduk / KK' : 'Catat Penambahan Penduduk Baru'}
                </div>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={resName}
                  onChange={(e) => setResName(e.target.value)}
                  placeholder="Nama Kepala Keluarga / Warga..."
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <input
                  type="text"
                  required
                  minLength={1}
                  maxLength={32}
                  value={resBlock}
                  onChange={(e) => setResBlock(e.target.value)}
                  placeholder="Blok / No. Rumah (mis. Blok B-09)"
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <input
                  type="text"
                  maxLength={32}
                  value={resKk}
                  onChange={(e) => setResKk(e.target.value)}
                  placeholder="Label / No. KK (opsional)"
                  className="px-3 py-2 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <select
                  value={resType}
                  onChange={(e) => setResType(e.target.value as ResidentType)}
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <option value="tetap">Warga Tetap</option>
                  <option value="kontrak">Warga Kontrak / Kos</option>
                </select>
                <select
                  value={resStatus}
                  onChange={(e) => setResStatus(e.target.value as ResidentStatus)}
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <option value="aktif">Aktif Tinggal</option>
                  <option value="pindah">Pindah Keluar (Pengurangan)</option>
                  <option value="meninggal">Meninggal Dunia (Pengurangan)</option>
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  max={30}
                  value={resCount}
                  onChange={(e) => setResCount(Number(e.target.value))}
                  placeholder="Jumlah Jiwa dalam KK"
                  className="px-3 py-2 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <input
                  type="tel"
                  maxLength={24}
                  value={resPhone}
                  onChange={(e) => setResPhone(e.target.value)}
                  placeholder="No. HP / WhatsApp (opsional)"
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <input
                  type="text"
                  maxLength={300}
                  value={resNotes}
                  onChange={(e) => setResNotes(e.target.value)}
                  placeholder="Keterangan mutasi / domisili..."
                  className="sm:col-span-2 px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                {editingResId && editingRemovedCount > 0 && (
                  <label className="sm:col-span-3 flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 text-xs text-amber-900 dark:text-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cancelReduction}
                      onChange={(e) => setCancelReduction(e.target.checked)}
                      className="rounded border-amber-400 text-amber-600"
                    />
                    <span>
                      Batalkan catatan pengurangan (<span className="font-mono-num font-semibold">-{editingRemovedCount} jiwa</span>) pada KK ini karena tidak jadi pindah/berkurang.
                    </span>
                  </label>
                )}
                <div className="sm:col-span-3 flex justify-end gap-2">
                  {editingResId && (
                    <button
                      type="button"
                      onClick={resetResForm}
                      className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      Batal
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={busyRes}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60"
                  >
                    {busyRes ? 'Menyimpan...' : editingResId ? 'Simpan Perubahan Penduduk' : 'Simpan Penduduk Baru'}
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-x-auto">
                {(
                  [
                    ['all', 'Semua'],
                    ['aktif', 'Aktif'],
                    ['pindah', 'Pindah'],
                    ['meninggal', 'Meninggal'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setResFilterStatus(k)}
                    className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 leading-none ${
                      resFilterStatus === k
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={resSearch}
                  onChange={(e) => setResSearch(e.target.value)}
                  placeholder="Cari nama warga atau blok..."
                  className="w-full h-9 pl-8 pr-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Nama &amp; Blok</th>
                    <th className="py-2.5 px-3 font-medium whitespace-nowrap">Jenis</th>
                    <th className="py-2.5 px-3 font-medium text-center whitespace-nowrap">Jumlah Jiwa</th>
                    <th className="py-2.5 px-3 font-medium whitespace-nowrap">Status</th>
                    <th className="py-2.5 pl-3 font-medium text-right whitespace-nowrap">Mutasi Real-Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {filteredResidents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                        Belum ada data penduduk tercatat pada filter ini. Klik &ldquo;Tambah Penduduk&rdquo; untuk mencatat KK baru.
                      </td>
                    </tr>
                  ) : (
                    filteredResidents.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 pr-4 align-middle">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {r.fullName}{' '}
                            <span className="font-mono-num text-xs font-normal text-emerald-700 dark:text-emerald-400">
                              · {r.houseBlock}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {r.kkNumber ? `KK ${r.kkNumber} · ` : ''}
                            {r.phone ? `${r.phone} · ` : ''}
                            {r.notes || `Dicatat ${r.recordedByName}`}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-middle text-xs text-slate-600 dark:text-slate-300 capitalize whitespace-nowrap">
                          {r.residentType === 'tetap' ? 'Warga Tetap' : 'Kontrak'}
                        </td>
                        <td className="py-3 px-3 align-middle text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={r.familyMembersCount <= 1 || r.status !== 'aktif' || mutatingRowId === r.id}
                              onClick={async () => {
                                setMutatingRowId(r.id);
                                try {
                                  await onQuickMutateResident(r, 'remove_member');
                                } finally {
                                  setMutatingRowId(null);
                                }
                              }}
                              title="Kurangi 1 Jiwa"
                              className="w-6 h-6 inline-flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-40"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100 min-w-[2rem] text-center">
                              {r.familyMembersCount}
                            </span>
                            <button
                              type="button"
                              disabled={r.status !== 'aktif' || mutatingRowId === r.id}
                              onClick={async () => {
                                setMutatingRowId(r.id);
                                try {
                                  await onQuickMutateResident(r, 'add_member');
                                } finally {
                                  setMutatingRowId(null);
                                }
                              }}
                              title="Tambah 1 Jiwa"
                              className="w-6 h-6 inline-flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 disabled:opacity-40"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3 align-middle text-xs whitespace-nowrap">
                          <div
                            className={`font-semibold ${
                              r.status === 'aktif'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {STATUS_LABEL[r.status]}
                          </div>
                          {(r.removedMembers || 0) > 0 && (
                            <div className="text-[11px] font-mono-num text-amber-600 dark:text-amber-400 mt-0.5">
                              Tercatat -{r.removedMembers} jiwa
                            </div>
                          )}
                        </td>
                        <td className="py-3 pl-3 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {(r.removedMembers || 0) > 0 && (
                              <button
                                type="button"
                                disabled={mutatingRowId === r.id}
                                onClick={async () => {
                                  setMutatingRowId(r.id);
                                  try {
                                    await onQuickMutateResident(r, 'cancel_reduction');
                                  } finally {
                                    setMutatingRowId(null);
                                  }
                                }}
                                title="Batalkan pengurangan yang tidak jadi pada KK ini"
                                className="inline-flex items-center gap-1 h-7 px-2 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Batal Kurang</span>
                              </button>
                            )}
                            {r.status === 'aktif' ? (
                              <button
                                type="button"
                                disabled={mutatingRowId === r.id}
                                onClick={async () => {
                                  setMutatingRowId(r.id);
                                  try {
                                    await onQuickMutateResident(r, 'mark_moved');
                                  } finally {
                                    setMutatingRowId(null);
                                  }
                                }}
                                title="Catat Pengurangan / Pindah"
                                className="inline-flex items-center gap-1 h-7 px-2.5 text-xs font-medium rounded border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50"
                              >
                                <UserMinus className="w-3 h-3" />
                                <span>Pindah</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={mutatingRowId === r.id}
                                onClick={async () => {
                                  setMutatingRowId(r.id);
                                  try {
                                    await onQuickMutateResident(r, 'reactivate');
                                  } finally {
                                    setMutatingRowId(null);
                                  }
                                }}
                                title="Batal pindah & aktifkan kembali"
                                className="inline-flex items-center gap-1 h-7 px-2.5 text-xs font-medium rounded border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 disabled:opacity-50"
                              >
                                <UserCheck className="w-3 h-3" />
                                <span>Aktifkan</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={mutatingRowId === r.id}
                              onClick={() => startEditResident(r)}
                              title="Edit Penduduk"
                              className="p-1.5 rounded text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 disabled:opacity-50"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {canDeleteResidents && (
                              <button
                                type="button"
                                disabled={mutatingRowId === r.id}
                                onClick={async () => {
                                  setMutatingRowId(r.id);
                                  try {
                                    await onDeleteResident(r);
                                  } finally {
                                    setMutatingRowId(null);
                                  }
                                }}
                                title="Hapus Permanen"
                                className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Manajemen Login Khusus Pengurus RT (Ketua RT, Sekretaris, Divisi) */}
      <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Struktur &amp; Login Khusus Pengurus RT 32
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Super Admin &amp; Bendahara Utama (<span className="font-mono-num font-semibold">kricakrt32@gmail.com</span>) ·{' '}
              {staffMarker?.active
                ? `Anda masuk sebagai ${staffMarker.roleLabel}`
                : isSuperAdmin
                  ? 'Status: Super Admin Penuh'
                  : 'Daftar jabatan pengurus RT'}
            </p>
          </div>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => {
                if (showStaffForm) {
                  setStaffEmail('');
                  setStaffName('');
                  setStaffBlock('');
                  setStaffPos('ketua_rt');
                  setStaffAccessCode('');
                  setStaffActive(true);
                  setShowStaffForm(false);
                } else {
                  setShowStaffForm(true);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-amber-600 text-white hover:bg-slate-800 dark:hover:bg-amber-700 whitespace-nowrap shrink-0 leading-none"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{showStaffForm ? 'Tutup Form' : 'Daftarkan Pengurus RT'}</span>
            </button>
          )}
        </div>

        {isSuperAdmin && showStaffForm && (
          <form
            onSubmit={handleStaffSubmit}
            className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            <div className="sm:col-span-2 lg:col-span-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
              Tetapkan Email Google Login Khusus Ketua RT, Sekretaris, atau Koordinator Divisi
            </div>
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="Email Google Pengurus (mis. ketuart32@gmail.com)"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Nama Lengkap Pejabat"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <select
              value={staffPos}
              onChange={(e) => setStaffPos(e.target.value as Exclude<StaffPosition, 'super_admin'>)}
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              {STAFF_POSITION_OPTIONS.map((opt) => (
                <option key={opt.position} value={opt.position}>
                  {opt.roleLabel} — {opt.division}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={32}
              value={staffBlock}
              onChange={(e) => setStaffBlock(e.target.value)}
              placeholder="Blok Rumah (opsional)"
              className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <input
              type="text"
              maxLength={32}
              value={staffAccessCode}
              onChange={(e) => setStaffAccessCode(e.target.value)}
              placeholder="Kode Aktivasi Jabatan (opsional, mis. KETUA32)"
              className="px-3 py-2 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={staffActive}
                  onChange={(e) => setStaffActive(e.target.checked)}
                />
                Aktif
              </label>
              <button
                type="submit"
                disabled={busyStaff}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 whitespace-nowrap"
              >
                {busyStaff ? 'Menyimpan...' : 'Simpan Akses Pengurus'}
              </button>
            </div>
          </form>
        )}

        {isAdmin ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Daftar Otorisasi Email Pengurus ({staffInvites.length})
              </h3>
              {staffInvites.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada email Ketua RT, Sekretaris, atau Divisi tambahan yang didaftarkan oleh Super Admin.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg px-4">
                  {staffInvites.map((inv) => (
                    <div key={inv.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {inv.displayName} ·{' '}
                          <span className="text-emerald-700 dark:text-emerald-400">{inv.roleLabel}</span>
                        </div>
                        <div className="font-mono-num text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {inv.email}
                          {inv.accessCode ? ` · Kode: ${inv.accessCode}` : ' · Tanpa kode'}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                          {inv.division} · Status: {inv.active ? 'Aktif' : 'Nonaktif'}
                        </div>
                      </div>
                      {isSuperAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditStaffInvite(inv)}
                            title="Edit Otorisasi"
                            className="p-1 text-slate-400 hover:text-emerald-700"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyStaffActionId === inv.id}
                            onClick={async () => {
                              if (busyStaffActionId) return;
                              setBusyStaffActionId(inv.id);
                              try {
                                await onToggleStaffInvite(inv);
                              } finally {
                                setBusyStaffActionId(null);
                              }
                            }}
                            className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 disabled:opacity-50"
                          >
                            {inv.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                          <button
                            type="button"
                            disabled={busyStaffActionId === inv.id}
                            onClick={async () => {
                              if (busyStaffActionId) return;
                              setBusyStaffActionId(inv.id);
                              try {
                                await onDeleteStaffInvite(inv);
                              } finally {
                                setBusyStaffActionId(null);
                              }
                            }}
                            title="Hapus Undangan"
                            className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Pengurus RT Teraktivasi ({staffMembers.length + 1})
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg px-4">
                <div className="py-3 text-xs">
                  <div className="font-semibold text-amber-700 dark:text-amber-400">
                    Super Admin &amp; Bendahara Utama RT 32
                  </div>
                  <div className="font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
                    kricakrt32@gmail.com · Akses Penuh Permanen
                  </div>
                </div>
                {staffMembers.map((m) => (
                  <div key={m.uid} className="py-3 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {m.displayName} ·{' '}
                        <span className="text-emerald-700 dark:text-emerald-400">{m.roleLabel}</span>
                      </div>
                      <div className="font-mono-num text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {m.email}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                        {m.division} · {m.active ? 'Aktif' : 'Dinonaktifkan'} · {formatDateTimeID(m.updatedAt)}
                      </div>
                    </div>
                    {isSuperAdmin && m.position !== 'super_admin' && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busyStaffActionId === m.uid}
                          onClick={async () => {
                            if (busyStaffActionId) return;
                            setBusyStaffActionId(m.uid);
                            try {
                              await onToggleStaffMember(m);
                            } finally {
                              setBusyStaffActionId(null);
                            }
                          }}
                          className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 disabled:opacity-50"
                        >
                          {m.active ? 'Bekukan' : 'Pulihkan'}
                        </button>
                        <button
                          type="button"
                          disabled={busyStaffActionId === m.uid}
                          onClick={async () => {
                            if (busyStaffActionId) return;
                            setBusyStaffActionId(m.uid);
                            try {
                              await onRevokeStaffMember(m);
                            } finally {
                              setBusyStaffActionId(null);
                            }
                          }}
                          title="Cabut Akses Pengurus"
                          className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Super Admin (<span className="font-mono-num font-semibold">kricakrt32@gmail.com</span>) bertindak sebagai pengelola penuh sekaligus Bendahara RT 32 dan dapat mendaftarkan akun login khusus untuk Ketua RT, Sekretaris, dan Kepala Divisi di panel ini.
          </div>
        )}
      </section>

      {/* Pengaturan Portal Web & Iuran (Exclusively Super Admin) */}
      {isSuperAdmin && (
        <section className="bg-white dark:bg-[#0D131F] border border-amber-300/70 dark:border-amber-900/60 rounded-xl p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <Settings2 className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                Pengaturan Portal Real-Time (Kendali Penuh Super Admin)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Ubah identitas portal, headline Beranda, rekening kas/QRIS/VA, dan tarif paket iuran secara langsung untuk seluruh warga.
              </p>
            </div>
          </div>

          <form onSubmit={handleSettingsSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nama Portal Web
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={portalName}
                  onChange={(e) => setPortalName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tagline Resmi Beranda
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={portalTagline}
                  onChange={(e) => setPortalTagline(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Judul Utama (Hero Headline)
              </label>
              <input
                type="text"
                required
                minLength={5}
                maxLength={160}
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Subjudul / Deskripsi Beranda
              </label>
              <textarea
                rows={2}
                required
                minLength={5}
                maxLength={400}
                value={heroSubtitle}
                onChange={(e) => setHeroSubtitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              />
            </div>

            {/* Foto Tampilan Web & Logo Portal */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Foto Utama Tampilan Web (Hero Beranda)
                  </span>
                  {heroImageUrl && (
                    <button
                      type="button"
                      onClick={() => setHeroImageUrl('')}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Bawaan</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <img
                    src={heroImageUrl || heroCommunityImg}
                    alt="Pratinjau foto utama"
                    referrerPolicy="no-referrer"
                    className="w-24 h-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{uploadingHeroImg ? 'Mengompres...' : 'Upload Foto Hero'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadHeroPhoto}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="text"
                      value={heroImageUrl}
                      onChange={(e) => setHeroImageUrl(e.target.value)}
                      placeholder="Atau tempel URL foto (https://...)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={220}
                  value={heroImageCaption}
                  onChange={(e) => setHeroImageCaption(e.target.value)}
                  placeholder="Keterangan singkat pada foto utama beranda"
                  className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Logo / Lambang Portal Web (Header Atas)
                  </span>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl('')}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Hapus Logo</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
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
                    <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{uploadingLogoImg ? 'Mengompres...' : 'Upload Logo RT'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadLogoPhoto}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="text"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="Atau tempel URL logo (https://...)"
                      className="w-full px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                </div>
                {photoError && <p className="text-xs text-red-600">{photoError}</p>}
              </div>
            </div>

            {/* Rekening & Nomor ATM Bendahara RT 32 */}
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Rekening &amp; Nomor ATM Tujuan Transfer Bendahara RT 32
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Nomor rekening / kartu ATM Bendahara inilah yang tampil langsung di halaman Pembayaran Iuran Warga.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nama Bank Bendahara
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="mis. Bank BRI / BCA / Mandiri"
                    className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    No. Rekening / ATM Bendahara
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    placeholder="Masukkan nomor rekening / ATM"
                    className="w-full px-3 py-2 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Atas Nama Rekening
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    WhatsApp RT / Bendahara
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={rtWhatsapp}
                    onChange={(e) => setRtWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tarif Paket Lengkap (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  max={50000000}
                  value={ratePaket}
                  onChange={(e) => setRatePaket(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tarif Keamanan (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  max={50000000}
                  value={rateKeamanan}
                  onChange={(e) => setRateKeamanan(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tarif Kebersihan (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  max={50000000}
                  value={rateKebersihan}
                  onChange={(e) => setRateKebersihan(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tarif Kas Sosial (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  max={50000000}
                  value={rateSosial}
                  onChange={(e) => setRateSosial(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busySettings}
                className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {busySettings ? 'Menyimpan Pengaturan...' : 'Simpan & Terapkan ke Seluruh Web Secara Real-Time'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
};
