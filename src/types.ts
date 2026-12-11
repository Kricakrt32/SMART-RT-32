export type NavTab =
  | 'beranda'
  | 'keuangan'
  | 'layanan'
  | 'forum'
  | 'buku_tamu'
  | 'kependudukan'
  | 'riwayat';

export type ThemePreference = 'auto' | 'light' | 'dark';

export type UserRole = 'warga' | 'pengurus';

export type StaffPosition =
  | 'super_admin'
  | 'ketua_rt'
  | 'sekretaris'
  | 'bendahara'
  | 'divisi_keamanan'
  | 'divisi_kebersihan'
  | 'divisi_sosial'
  | 'divisi_sarpras'
  | 'divisi_humas';

export interface StaffMarker {
  uid: string;
  email: string;
  displayName: string;
  position: StaffPosition;
  roleLabel: string;
  division: string;
  active: boolean;
  activationCode?: string;
  assignedAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffInvite {
  id: string;
  email: string;
  displayName: string;
  houseBlock?: string;
  position: Exclude<StaffPosition, 'super_admin'>;
  roleLabel: string;
  division: string;
  accessCode?: string;
  active: boolean;
  assignedByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ResidentType = 'tetap' | 'kontrak';
export type ResidentStatus = 'aktif' | 'pindah' | 'meninggal';
export type ResidentChangeType = 'penambahan' | 'pembaruan' | 'pengurangan';

export interface ResidentRecord {
  id: string;
  fullName: string;
  houseBlock: string;
  kkNumber?: string;
  residentType: ResidentType;
  status: ResidentStatus;
  familyMembersCount: number;
  removedMembers?: number;
  phone?: string;
  notes?: string;
  changeType: ResidentChangeType;
  recordedByUid: string;
  recordedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PopulationStats {
  visibility: 'rt32_public';
  totalActiveResidents: number;
  totalHouseholds: number;
  totalAdded: number;
  totalRemoved: number;
  lastActionNote?: string;
  clearedCollections?: Record<string, boolean>;
  updatedByName: string;
  updatedAt?: unknown;
}

export interface DuesPackageMetaItem {
  label: string;
  desc: string;
  active: boolean;
}

export interface PaymentChannelConfigItem {
  accountNumber: string;
  accountName?: string;
  bankName?: string;
  qrisPayload?: string;
  qrisDynamicAmount?: boolean;
  active: boolean;
}

export interface SiteSettings {
  visibility: 'rt32_public';
  portalName: string;
  portalTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl?: string;
  heroImageCaption?: string;
  logoUrl?: string;
  rtWhatsapp?: string;
  qrisNmid?: string;
  qrisImageUrl?: string;
  vaBri?: string;
  vaBca?: string;
  bankAccountName: string;
  duesRates: {
    paket_lengkap: number;
    keamanan: number;
    kebersihan: number;
    kas_sosial: number;
  };
  duesPackageMeta?: Partial<Record<DuesCategory, DuesPackageMetaItem>>;
  paymentChannelConfigs?: Partial<Record<PaymentMethod, PaymentChannelConfigItem>>;
  updatedByName: string;
  updatedAt?: unknown;
}

export interface UserPublic {
  uid: string;
  displayName: string;
  houseBlock: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  whatsappNumber: string;
  fullAddress: string;
  familyCount: number;
  updatedAt?: unknown;
}

export type DuesCategory = 'keamanan' | 'kebersihan' | 'kas_sosial' | 'paket_lengkap';
export type PaymentMethod = 'QRIS' | 'VA BRI' | 'VA BCA' | 'GoPay' | 'OVO' | 'Transfer Bank';
export type PaymentStatus = 'pending' | 'verified' | 'rejected';

export interface DuesPayment {
  id: string;
  uid: string;
  residentName: string;
  houseBlock: string;
  month: string;
  category: DuesCategory;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  referenceCode: string;
  note?: string;
  proofImageUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CashType = 'income' | 'expense';
export type CashCategory =
  | 'iuran_warga'
  | 'sumbangan'
  | 'keamanan'
  | 'kebersihan'
  | 'sosial'
  | 'fasilitas'
  | 'kegiatan';

export interface CashTransaction {
  id: string;
  visibility: 'rt32_public';
  type: CashType;
  category: CashCategory;
  title: string;
  description?: string;
  amount: number;
  month: string;
  recordedByUid: string;
  recordedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AnnouncementPriority = 'penting' | 'umum' | 'kegiatan';

export interface Announcement {
  id: string;
  visibility: 'rt32_public';
  title: string;
  content: string;
  priority: AnnouncementPriority;
  whatsappDispatched: boolean;
  pushDispatched: boolean;
  authorUid: string;
  authorName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ActivityCategory = 'kerja_bakti' | 'rapat_warga' | 'sosial' | 'keamanan' | 'olahraga';

export interface ActivityEvent {
  id: string;
  visibility: 'rt32_public';
  title: string;
  description: string;
  location: string;
  eventDate: string;
  eventTime: string;
  category: ActivityCategory;
  imageUrl?: string;
  organizerUid: string;
  organizerName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ContactCategory = 'pengurus_rt' | 'keamanan' | 'medis' | 'darurat_kota';

export interface EmergencyContact {
  id: string;
  visibility: 'rt32_public';
  name: string;
  role: string;
  category: ContactCategory;
  phone: string;
  whatsapp?: string;
  availableHours?: string;
  createdAt?: unknown;
}

export type ComplaintCategory = 'infrastruktur' | 'kebersihan' | 'keamanan' | 'sosial' | 'lainnya';
export type ComplaintStatus = 'baru' | 'diproses' | 'selesai';

export interface Complaint {
  id: string;
  reporterUid: string;
  reporterName: string;
  houseBlock: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  status: ComplaintStatus;
  isPublic: boolean;
  whatsappSent: boolean;
  adminResponse?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EmergencyType = 'kebakaran' | 'medis' | 'keamanan' | 'bencana' | 'darurat_umum';
export type PanicStatus = 'aktif' | 'ditangani' | 'selesai';

export interface PanicAlert {
  id: string;
  reporterUid: string;
  reporterName: string;
  houseBlock: string;
  emergencyType: EmergencyType;
  message?: string;
  status: PanicStatus;
  whatsappDispatched: boolean;
  handledByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ForumCategory = 'tanya_pengurus' | 'usulan' | 'diskusi_umum' | 'keamanan';
export type ForumStatus = 'terbuka' | 'terjawab' | 'ditutup';

export interface ForumPost {
  id: string;
  visibility: 'rt32_public';
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  category: ForumCategory;
  title: string;
  content: string;
  replyCount: number;
  status: ForumStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ForumReply {
  id: string;
  visibility: 'rt32_public';
  postId: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  content: string;
  createdAt?: unknown;
}

export interface PollOption {
  id: string;
  label: string;
}

export interface Poll {
  id: string;
  visibility: 'rt32_public';
  question: string;
  description?: string;
  options: PollOption[];
  optionCounts: Record<string, number>;
  totalVotes: number;
  status: 'aktif' | 'ditutup';
  deadline?: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GuestbookEntry {
  id: string;
  recordedByUid: string;
  visitorName: string;
  originOrIdentity: string;
  hostName: string;
  hostBlock: string;
  purpose: string;
  vehiclePlate?: string;
  status: 'berkunjung' | 'selesai';
  checkInAt?: unknown;
  checkOutAt?: unknown;
  updatedAt?: unknown;
}

export type ActivityModule =
  | 'iuran'
  | 'kas'
  | 'pengumuman'
  | 'pengaduan'
  | 'panik'
  | 'forum'
  | 'voting'
  | 'buku_tamu'
  | 'backup'
  | 'kependudukan'
  | 'pengaturan';

export interface ActivityLog {
  id: string;
  visibility: 'rt32_public' | 'admin_only';
  actorUid: string;
  actorName: string;
  module: ActivityModule;
  action: string;
  detail?: string;
  createdAt?: unknown;
}

export interface CloudBackup {
  id: string;
  createdByUid: string;
  createdByName: string;
  triggerMode: 'otomatis' | 'manual';
  recordCounts: Record<string, number>;
  checksum: string;
  status: 'tersimpan' | 'terverifikasi';
  createdAt?: unknown;
}

export interface ToastNotice {
  id: string;
  title: string;
  message: string;
  variant: 'info' | 'success' | 'warning' | 'danger';
}
