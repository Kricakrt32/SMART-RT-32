import type {
  ActivityEvent,
  ActivityLog,
  Announcement,
  CashTransaction,
  EmergencyContact,
  ForumPost,
  Poll,
} from '../types';
import { getCurrentMonthKey } from '../utils/format';

const m = getCurrentMonthKey();

export const INITIAL_ANNOUNCEMENTS: Omit<Announcement, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'ann_kerja_bakti',
    visibility: 'rt32_public',
    title: 'Jadwal Kerja Bakti Lingkungan & Pembersihan Drainase RT 32',
    content:
      'Seluruh warga Blok A–D diundang hadir pada Minggu pukul 07.00 WIB di Balai Warga RT 32 untuk kerja bakti rutin menjelang musim hujan. Perlengkapan kebersihan telah disiapkan oleh seksi lingkungan.',
    priority: 'penting',
    whatsappDispatched: true,
    pushDispatched: true,
    authorUid: 'system_rt32',
    authorName: 'Pengurus RT 32',
  },
  {
    id: 'ann_iuran_digital',
    visibility: 'rt32_public',
    title: 'Pembayaran Iuran Bulanan Via Transfer Bank / No. ATM Bendahara',
    content:
      'Warga dapat melunasi iuran keamanan, kebersihan, dan kas sosial melalui transfer langsung ke rekening bank / nomor ATM Bendahara RT 32 di menu Keuangan. Bukti otomatis tercatat dan laporan kas dapat dipantau secara real-time.',
    priority: 'umum',
    whatsappDispatched: true,
    pushDispatched: true,
    authorUid: 'system_rt32',
    authorName: 'Bendahara RT 32',
  },
];

export const INITIAL_ACTIVITIES: Omit<ActivityEvent, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'act_kerja_bakti',
    visibility: 'rt32_public',
    title: 'Kerja Bakti Taman & Saluran Air',
    description: 'Pembersihan gorong-gorong blok utama serta penanaman bibit tanaman pelindung di sekitar taman warga.',
    location: 'Balai Warga & Taman RT 32',
    eventDate: 'Minggu, 14 Des 2026',
    eventTime: '07.00 – 10.00 WIB',
    category: 'kerja_bakti',
    organizerUid: 'system_rt32',
    organizerName: 'Seksi Lingkungan RT 32',
  },
  {
    id: 'act_ronda_malam',
    visibility: 'rt32_public',
    title: 'Koordinasi Keamanan & Pos Kamling Terpadu',
    description: 'Briefing jadwal ronda malam bersama koordinator keamanan serta pengecekan CCTV gerbang utama.',
    location: 'Pos Kamling Utama RT 32',
    eventDate: 'Sabtu, 20 Des 2026',
    eventTime: '20.00 – 21.30 WIB',
    category: 'keamanan',
    organizerUid: 'system_rt32',
    organizerName: 'Seksi Keamanan RT 32',
  },
];

export const INITIAL_CONTACTS: Omit<EmergencyContact, 'createdAt'>[] = [
  {
    id: 'cnt_ketua_rt',
    visibility: 'rt32_public',
    name: 'H. Ahmad Fauzi',
    role: 'Ketua RT 32',
    category: 'pengurus_rt',
    phone: '081234567832',
    whatsapp: '081234567832',
    availableHours: '07.00 – 22.00 WIB',
  },
  {
    id: 'cnt_pos_kamling',
    visibility: 'rt32_public',
    name: 'Pos Kamling Induk RT 32',
    role: 'Satpam & Ronda 24 Jam',
    category: 'keamanan',
    phone: '081398765432',
    whatsapp: '081398765432',
    availableHours: '24 Jam Siaga',
  },
  {
    id: 'cnt_klinik_siaga',
    visibility: 'rt32_public',
    name: 'Klinik & Ambulans Siaga RW 08',
    role: 'Layanan Medis Darurat',
    category: 'medis',
    phone: '119',
    whatsapp: '081122334432',
    availableHours: '24 Jam Siaga',
  },
  {
    id: 'cnt_damkar',
    visibility: 'rt32_public',
    name: 'Pemadam Kebakaran & BPBD',
    role: 'Darurat Kota / Bencana',
    category: 'darurat_kota',
    phone: '113',
    availableHours: '24 Jam Siaga',
  },
];

export const INITIAL_CASH: Omit<CashTransaction, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'tx_saldo_awal',
    visibility: 'rt32_public',
    type: 'income',
    category: 'iuran_warga',
    title: 'Akumulasi Iuran Warga Gelombang I',
    description: 'Setoran iuran keamanan & kebersihan dari 42 Kepala Keluarga.',
    amount: 4200000,
    month: m,
    recordedByUid: 'system_rt32',
    recordedByName: 'Bendahara RT 32',
  },
  {
    id: 'tx_pos_kamling',
    visibility: 'rt32_public',
    type: 'expense',
    category: 'keamanan',
    title: 'Honorarium Petugas Keamanan & Penerangan Pos',
    description: 'Pembayaran rutin petugas jaga malam serta penggantian lampu sorot gerbang.',
    amount: 1650000,
    month: m,
    recordedByUid: 'system_rt32',
    recordedByName: 'Bendahara RT 32',
  },
  {
    id: 'tx_sampah',
    visibility: 'rt32_public',
    type: 'expense',
    category: 'kebersihan',
    title: 'Retribusi Pengangkutan Sampah Lingkungan',
    description: 'Layanan pengangkutan sampah organik dan anorganik mingguan seluruh blok.',
    amount: 850000,
    month: m,
    recordedByUid: 'system_rt32',
    recordedByName: 'Bendahara RT 32',
  },
];

export const INITIAL_POLLS: Omit<Poll, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'poll_cctv_blok',
    visibility: 'rt32_public',
    question: 'Prioritas Penambahan Titik CCTV Lingkungan RT 32',
    description: 'Hasil voting menjadi dasar alokasi dana perawatan fasilitas kas RT bulan depan.',
    options: [
      { id: 'opt_1', label: 'Persimpangan Jalan Blok B & Taman' },
      { id: 'opt_2', label: 'Akses Gerbang Belakang RT 32' },
      { id: 'opt_3', label: 'Area Parkir Balai Warga' },
    ],
    optionCounts: { opt_1: 0, opt_2: 0, opt_3: 0 },
    totalVotes: 0,
    status: 'aktif',
    deadline: '28 Des 2026',
    createdByUid: 'system_rt32',
    createdByName: 'Pengurus RT 32',
  },
];

export const INITIAL_FORUM: Omit<ForumPost, 'createdAt' | 'updatedAt'>[] = [
  {
    id: 'post_lampu_blok_c',
    visibility: 'rt32_public',
    authorUid: 'system_rt32',
    authorName: 'Hendra Wijaya · Blok C-04',
    authorRole: 'warga',
    category: 'tanya_pengurus',
    title: 'Jadwal Penggantian Lampu PJU di Gang C2',
    content: 'Mohon info Pak RT, lampu PJU di sudut Gang C2 agak redup saat malam hari. Kapan teknisi dijadwalkan mengecek?',
    replyCount: 0,
    status: 'terbuka',
  },
];

export const INITIAL_LOGS: Omit<ActivityLog, 'createdAt'>[] = [
  {
    id: 'log_init_1',
    visibility: 'rt32_public',
    actorUid: 'system_rt32',
    actorName: 'Pengurus RT 32',
    module: 'pengumuman',
    action: 'Menerbitkan pengumuman Kerja Bakti & menyiarkan WhatsApp',
    detail: 'Notifikasi push dan ringkasan WhatsApp terkirim ke warga.',
  },
  {
    id: 'log_init_2',
    visibility: 'rt32_public',
    actorUid: 'system_rt32',
    actorName: 'Bendahara RT 32',
    module: 'kas',
    action: 'Memperbarui laporan kas transparan periode berjalan',
    detail: 'Pemasukan iuran gelombang I dan pengeluaran rutin keamanan tercatat.',
  },
];

export const DEFAULT_SITE_SETTINGS = {
  visibility: 'rt32_public' as const,
  portalName: 'WEB SMART RT 32',
  portalTagline: 'WEB SMART RT 32 · Portal Resmi Rukun Tetangga 32',
  heroTitle: 'Tata Kelola Warga Modern, Kas Transparan, dan Keamanan Terintegrasi',
  heroSubtitle:
    'Ekosistem digital terpadu untuk pembayaran iuran via transfer bank / nomor ATM Bendahara, laporan keuangan real-time berstandar audit, pengaduan berintegrasi WhatsApp, tombol panik 24 jam, kependudukan real-time, musyawarah warga, dan buku tamu digital.',
  heroImageUrl: '',
  heroImageCaption: 'Sinkronisasi real-time kas RT, kependudukan, pengaduan, dan pencadangan cloud otomatis',
  logoUrl: '',
  rtWhatsapp: '081234567832',
  qrisNmid: 'ID102003200032',
  qrisImageUrl: '',
  vaBri: '888320001928374',
  vaBca: '390320001928374',
  bankAccountName: 'Bendahara RT 32',
  duesRates: {
    paket_lengkap: 100000,
    keamanan: 50000,
    kebersihan: 35000,
    kas_sosial: 25000,
  },
  paymentChannelConfigs: {
    'Transfer Bank': {
      accountNumber: '888320001928374',
      accountName: 'Bendahara RT 32',
      bankName: 'Bank Bendahara RT 32',
      active: true,
    },
  },
  updatedByName: 'Super Admin RT 32',
};

export const DEFAULT_POPULATION_STATS = {
  visibility: 'rt32_public' as const,
  totalActiveResidents: 0,
  totalHouseholds: 0,
  totalAdded: 0,
  totalRemoved: 0,
  lastActionNote: 'Belum ada data kependudukan tercatat',
  updatedByName: 'Pengurus RT 32',
};

export const STAFF_POSITION_OPTIONS = [
  { position: 'ketua_rt', roleLabel: 'Ketua RT 32', division: 'Pimpinan RT' },
  { position: 'sekretaris', roleLabel: 'Sekretaris RT 32', division: 'Sekretariat & Kependudukan' },
  { position: 'bendahara', roleLabel: 'Bendahara RT 32', division: 'Keuangan & Iuran' },
  { position: 'divisi_keamanan', roleLabel: 'Koordinator Divisi Keamanan', division: 'Divisi Keamanan & Ronda' },
  { position: 'divisi_kebersihan', roleLabel: 'Koordinator Divisi Kebersihan', division: 'Divisi Kebersihan & Taman' },
  { position: 'divisi_sosial', roleLabel: 'Koordinator Divisi Sosial & Kependudukan', division: 'Divisi Sosial, Kesejahteraan & Kependudukan' },
  { position: 'divisi_sarpras', roleLabel: 'Koordinator Divisi Sarpras', division: 'Divisi Sarana & Prasarana' },
  { position: 'divisi_humas', roleLabel: 'Koordinator Divisi Humas', division: 'Divisi Humas & Pemuda' },
] as const;

