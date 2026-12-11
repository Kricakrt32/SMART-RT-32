import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  ImagePlus,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import type {
  CashCategory,
  CashTransaction,
  CashType,
  DuesCategory,
  DuesPackageMetaItem,
  DuesPayment,
  PaymentChannelConfigItem,
  PaymentMethod,
  PaymentStatus,
  SiteSettings,
} from '../types';
import {
  buildWhatsAppLink,
  formatDateTimeID,
  formatMonthLabel,
  formatRupiah,
  getCurrentMonthKey,
  isValidImageRef,
} from '../utils/format';
import {
  exportDuesReceiptPDF,
  exportMonthlyFinanceExcel,
  exportMonthlyFinancePDF,
} from '../utils/exportReports';
import { compressImageFile } from '../utils/imageUpload';
import {
  buildDynamicQrisPayload,
  decodeQrisFromFile,
  decodeQrisFromImageSrc,
  generateQrisDataUrl,
  parseQrisPayload,
} from '../utils/qris';
import { FinanceCharts } from './FinanceCharts';
import { MonthYearPicker } from './MonthYearPicker';

interface FinanceViewProps {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isSignedIn: boolean;
  currentUserUid?: string;
  siteSettings: SiteSettings;
  onRequireLogin: () => void;
  rtWhatsapp: string;
  residentName: string;
  houseBlock: string;
  duesPayments: DuesPayment[];
  transactions: CashTransaction[];
  onSubmitDuesPayment: (data: {
    month: string;
    category: DuesCategory;
    amount: number;
    method: PaymentMethod;
    note: string;
    proofImageUrl?: string;
  }) => Promise<string>;
  onUpdateDuesPayment: (
    payment: DuesPayment,
    data: {
      residentName: string;
      houseBlock: string;
      month: string;
      category: DuesCategory;
      amount: number;
      method: PaymentMethod;
      status: PaymentStatus;
      note: string;
      proofImageUrl?: string;
    },
  ) => Promise<boolean>;
  onVerifyDuesPayment: (
    payment: DuesPayment,
    decision: 'verified' | 'rejected',
  ) => Promise<void>;
  onDeleteDuesPayment: (payment: DuesPayment, deleteLinkedCash?: boolean) => Promise<void>;
  onAddCashTransaction: (data: {
    type: CashType;
    category: CashCategory;
    title: string;
    description: string;
    amount: number;
    month: string;
  }) => Promise<boolean>;
  onUpdateCashTransaction: (
    id: string,
    data: {
      type: CashType;
      category: CashCategory;
      title: string;
      description: string;
      amount: number;
      month: string;
    },
  ) => Promise<boolean>;
  onDeleteCashTransaction: (id: string) => Promise<void>;
  onSaveSiteSettings?: (data: Omit<SiteSettings, 'visibility' | 'updatedByName' | 'updatedAt'>) => Promise<boolean>;
  onExportSummaryPDF?: (monthKey: string) => void;
}

const METHODS: PaymentMethod[] = ['Transfer Bank', 'GoPay', 'OVO', 'QRIS', 'VA BRI', 'VA BCA'];

const METHOD_DISPLAY_LABEL: Record<PaymentMethod, string> = {
  'Transfer Bank': 'Transfer Bank / No. ATM Bendahara',
  GoPay: 'GoPay',
  OVO: 'OVO',
  QRIS: 'QRIS',
  'VA BRI': 'VA BRI',
  'VA BCA': 'VA BCA',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Menunggu Verifikasi',
  verified: 'Terverifikasi Lunas',
  rejected: 'Ditolak',
};

export const FinanceView: React.FC<FinanceViewProps> = ({
  isAdmin,
  isSuperAdmin,
  isSignedIn,
  currentUserUid = '',
  siteSettings,
  onRequireLogin,
  rtWhatsapp,
  residentName,
  houseBlock,
  duesPayments,
  transactions,
  onSubmitDuesPayment,
  onUpdateDuesPayment,
  onVerifyDuesPayment,
  onDeleteDuesPayment,
  onAddCashTransaction,
  onUpdateCashTransaction,
  onDeleteCashTransaction,
  onSaveSiteSettings,
  onExportSummaryPDF,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [payCategory, setPayCategory] = useState<DuesCategory>('paket_lengkap');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Transfer Bank');
  const [payMonth, setPayMonth] = useState(getCurrentMonthKey());
  const [payNote, setPayNote] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [proofUploadBusy, setProofUploadBusy] = useState(false);
  const [proofError, setProofError] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);
  const [lastSubmittedPay, setLastSubmittedPay] = useState<{
    refCode: string;
    month: string;
    method: PaymentMethod;
    amount: number;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Package & Payment Channel quick editor (Super Admin)
  const [editingPkgKey, setEditingPkgKey] = useState<DuesCategory | null>(null);
  const [draftPkgLabel, setDraftPkgLabel] = useState('');
  const [draftPkgDesc, setDraftPkgDesc] = useState('');
  const [draftPkgAmount, setDraftPkgAmount] = useState('');
  const [savingPkg, setSavingPkg] = useState(false);
  const [pkgError, setPkgError] = useState('');

  // Payment channel inline editor (works for QRIS, VA BRI, VA BCA, GoPay, OVO, Transfer Bank)
  const [showChannelEditor, setShowChannelEditor] = useState(false);
  const [draftQrisUrl, setDraftQrisUrl] = useState(siteSettings.qrisImageUrl || '');
  const [draftQrisPayload, setDraftQrisPayload] = useState(
    siteSettings.paymentChannelConfigs?.QRIS?.qrisPayload || '',
  );
  const [draftQrisDynamic, setDraftQrisDynamic] = useState(
    siteSettings.paymentChannelConfigs?.QRIS?.qrisDynamicAmount !== false,
  );
  const [draftChannelNumber, setDraftChannelNumber] = useState('');
  const [draftChannelHolder, setDraftChannelHolder] = useState(siteSettings.bankAccountName);
  const [draftChannelBankName, setDraftChannelBankName] = useState('');
  const [qrisUploadBusy, setQrisUploadBusy] = useState(false);
  const [qrisDecodeHint, setQrisDecodeHint] = useState('');
  const [channelSaveBusy, setChannelSaveBusy] = useState(false);
  const [channelEditorError, setChannelEditorError] = useState('');
  const [qrisZoomOpen, setQrisZoomOpen] = useState(false);
  const [qrisAutoAmount, setQrisAutoAmount] = useState(
    siteSettings.paymentChannelConfigs?.QRIS?.qrisDynamicAmount !== false,
  );
  const [decodedFallbackQris, setDecodedFallbackQris] = useState('');
  const [generatedQrisImage, setGeneratedQrisImage] = useState('');
  const [viewingProofPayment, setViewingProofPayment] = useState<DuesPayment | null>(null);

  const [showTxForm, setShowTxForm] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [txType, setTxType] = useState<CashType>('income');
  const [txCat, setTxCat] = useState<CashCategory>('iuran_warga');
  const [txTitle, setTxTitle] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txMonth, setTxMonth] = useState(getCurrentMonthKey());
  const [busyTx, setBusyTx] = useState(false);
  const [txError, setTxError] = useState('');
  const [busyDeleteTxId, setBusyDeleteTxId] = useState<string | null>(null);
  const [busyVerifyId, setBusyVerifyId] = useState<string | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState<'all' | CashType>('all');

  // Dues history filter + Edit/Delete modals
  const [duesFilter, setDuesFilter] = useState<'all' | PaymentStatus>('all');
  const [duesSearch, setDuesSearch] = useState('');
  const [editingDues, setEditingDues] = useState<DuesPayment | null>(null);
  const [editDuesName, setEditDuesName] = useState('');
  const [editDuesBlock, setEditDuesBlock] = useState('');
  const [editDuesMonth, setEditDuesMonth] = useState('');
  const [editDuesCat, setEditDuesCat] = useState<DuesCategory>('paket_lengkap');
  const [editDuesAmount, setEditDuesAmount] = useState('');
  const [editDuesMethod, setEditDuesMethod] = useState<PaymentMethod>('QRIS');
  const [editDuesStatus, setEditDuesStatus] = useState<PaymentStatus>('pending');
  const [editDuesNote, setEditDuesNote] = useState('');
  const [editDuesProofUrl, setEditDuesProofUrl] = useState('');
  const [editDuesProofBusy, setEditDuesProofBusy] = useState(false);
  const [editDuesError, setEditDuesError] = useState('');
  const [savingDuesEdit, setSavingDuesEdit] = useState(false);

  const [deletingDues, setDeletingDues] = useState<DuesPayment | null>(null);
  const [deleteLinkedCash, setDeleteLinkedCash] = useState(true);
  const [deletingDuesBusy, setDeletingDuesBusy] = useState(false);

  const duesPackages = useMemo(() => {
    const meta = siteSettings.duesPackageMeta || {};
    const defaults: { value: DuesCategory; label: string; amount: number; desc: string }[] = [
      {
        value: 'paket_lengkap',
        label: 'Paket Lengkap Bulanan',
        amount: siteSettings.duesRates.paket_lengkap,
        desc: 'Keamanan + Kebersihan + Kas Sosial',
      },
      {
        value: 'keamanan',
        label: 'Iuran Keamanan & Ronda',
        amount: siteSettings.duesRates.keamanan,
        desc: 'Operasional Pos Kamling & Satpam',
      },
      {
        value: 'kebersihan',
        label: 'Iuran Kebersihan & Sampah',
        amount: siteSettings.duesRates.kebersihan,
        desc: 'Pengangkutan sampah & taman',
      },
      {
        value: 'kas_sosial',
        label: 'Kas Sosial & Kematian',
        amount: siteSettings.duesRates.kas_sosial,
        desc: 'Dana sosial kemasyarakatan RT 32',
      },
    ];
    return defaults.map((def) => {
      const m = meta[def.value];
      return {
        value: def.value,
        label: m?.label?.trim() || def.label,
        desc: m?.desc?.trim() || def.desc,
        amount: def.amount,
        active: m?.active !== false,
      };
    });
  }, [siteSettings.duesRates, siteSettings.duesPackageMeta]);

  const activeDuesPackages = useMemo(() => {
    const active = duesPackages.filter((p) => p.active);
    return active.length > 0 ? active : [duesPackages[0]];
  }, [duesPackages]);

  const hiddenDuesPackages = useMemo(
    () => duesPackages.filter((p) => !p.active),
    [duesPackages],
  );

  const paymentChannels = useMemo(() => {
    const cfgs = siteSettings.paymentChannelConfigs || {};
    return METHODS.map((method) => {
      const cfg = cfgs[method];
      let accountNumber = cfg?.accountNumber?.trim() || siteSettings.rtWhatsapp || rtWhatsapp;
      let bankName = cfg?.bankName?.trim() || '';
      if (method === 'Transfer Bank') {
        accountNumber =
          cfg?.accountNumber?.trim() || siteSettings.vaBri || siteSettings.vaBca || siteSettings.rtWhatsapp || rtWhatsapp;
        bankName = bankName || 'Bank Bendahara RT 32';
      } else if (method === 'QRIS') {
        accountNumber = siteSettings.qrisNmid || cfg?.accountNumber?.trim() || 'ID102003200032';
        bankName = bankName || 'Semua Bank & E-Wallet (Standar BI)';
      } else if (method === 'VA BRI') {
        accountNumber = siteSettings.vaBri || cfg?.accountNumber?.trim() || '888320001928374';
        bankName = bankName || 'Bank BRI';
      } else if (method === 'VA BCA') {
        accountNumber = siteSettings.vaBca || cfg?.accountNumber?.trim() || '390320001928374';
        bankName = bankName || 'Bank BCA';
      }
      // Hanya Transfer Bank (No. ATM / Rekening Bendahara) aktif secara default;
      // QRIS, VA BRI, VA BCA, GoPay, OVO nonaktif kecuali diaktifkan khusus oleh Super Admin.
      const isDefaultActive = method === 'Transfer Bank' ? cfg?.active !== false : cfg?.active === true;
      return {
        method,
        accountNumber,
        accountName: cfg?.accountName?.trim() || siteSettings.bankAccountName,
        bankName,
        qrisPayload: cfg?.qrisPayload?.trim() || '',
        qrisDynamicAmount: cfg?.qrisDynamicAmount !== false,
        active: isDefaultActive,
      };
    });
  }, [siteSettings, rtWhatsapp]);

  const activePaymentChannels = useMemo(() => {
    const active = paymentChannels.filter((c) => c.active);
    return active.length > 0 ? active : [paymentChannels[0]];
  }, [paymentChannels]);

  const hiddenPaymentChannels = useMemo(
    () => paymentChannels.filter((c) => !c.active),
    [paymentChannels],
  );

  const activeChannel =
    activePaymentChannels.find((c) => c.method === payMethod) || activePaymentChannels[0];

  React.useEffect(() => {
    if (!activeDuesPackages.some((p) => p.value === payCategory)) {
      setPayCategory(activeDuesPackages[0].value);
    }
  }, [activeDuesPackages, payCategory]);

  React.useEffect(() => {
    if (!activePaymentChannels.some((c) => c.method === payMethod)) {
      setPayMethod(activePaymentChannels[0].method);
    }
  }, [activePaymentChannels, payMethod]);

  React.useEffect(() => {
    const qrisCfg = siteSettings.paymentChannelConfigs?.QRIS;
    setDraftQrisUrl(siteSettings.qrisImageUrl || '');
    setDraftQrisPayload(qrisCfg?.qrisPayload || '');
    setDraftQrisDynamic(qrisCfg?.qrisDynamicAmount !== false);
    setQrisAutoAmount(qrisCfg?.qrisDynamicAmount !== false);
    setDraftChannelNumber(activeChannel?.accountNumber || '');
    setDraftChannelHolder(activeChannel?.accountName || siteSettings.bankAccountName);
    setDraftChannelBankName(activeChannel?.bankName || '');
    setQrisDecodeHint('');
  }, [siteSettings.qrisImageUrl, siteSettings.bankAccountName, siteSettings.paymentChannelConfigs, activeChannel]);

  const selectedPkg = activeDuesPackages.find((p) => p.value === payCategory) || activeDuesPackages[0];

  // Auto-decode QRIS string jika admin sebelumnya baru mengunggah gambar QRIS saja
  React.useEffect(() => {
    const savedPayload = siteSettings.paymentChannelConfigs?.QRIS?.qrisPayload?.trim() || '';
    if (savedPayload) {
      setDecodedFallbackQris('');
      return;
    }
    if (!siteSettings.qrisImageUrl) {
      setDecodedFallbackQris('');
      return;
    }
    let cancelled = false;
    void decodeQrisFromImageSrc(siteSettings.qrisImageUrl).then((decoded) => {
      if (cancelled || !decoded) return;
      if (parseQrisPayload(decoded).valid) {
        setDecodedFallbackQris(decoded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [siteSettings.qrisImageUrl, siteSettings.paymentChannelConfigs]);

  const rawQrisPayload =
    siteSettings.paymentChannelConfigs?.QRIS?.qrisPayload?.trim() || decodedFallbackQris;
  const parsedQris = useMemo(() => parseQrisPayload(rawQrisPayload), [rawQrisPayload]);

  const effectiveQrisPayload = useMemo(() => {
    if (!parsedQris.valid) return '';
    if (qrisAutoAmount) {
      return buildDynamicQrisPayload(parsedQris.rawPayload, selectedPkg.amount) || parsedQris.rawPayload;
    }
    return parsedQris.rawPayload;
  }, [parsedQris, qrisAutoAmount, selectedPkg.amount]);

  React.useEffect(() => {
    if (!effectiveQrisPayload) {
      setGeneratedQrisImage('');
      return;
    }
    let cancelled = false;
    void generateQrisDataUrl(effectiveQrisPayload, 480)
      .then((url) => {
        if (!cancelled) setGeneratedQrisImage(url);
      })
      .catch(() => {
        if (!cancelled) setGeneratedQrisImage('');
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveQrisPayload]);

  const displayQrisImage = generatedQrisImage || siteSettings.qrisImageUrl || '';

  const monthTransactions = useMemo(
    () =>
      transactions.filter(
        (t) =>
          t.month === selectedMonth &&
          (ledgerFilter === 'all' || t.type === ledgerFilter),
      ),
    [transactions, selectedMonth, ledgerFilter],
  );

  const monthSummary = useMemo(() => {
    const allInMonth = transactions.filter((t) => t.month === selectedMonth);
    const income = allInMonth
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);
    const expense = allInMonth
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0);
    return { income, expense, net: income - expense, allInMonth };
  }, [transactions, selectedMonth]);

  const totalAllTimeNet = useMemo(() => {
    return transactions.reduce(
      (acc, t) => (t.type === 'income' ? acc + t.amount : acc - t.amount),
      0,
    );
  }, [transactions]);

  const filteredDuesPayments = useMemo(() => {
    const q = duesSearch.trim().toLowerCase();
    return duesPayments.filter((d) => {
      const matchStatus = duesFilter === 'all' || d.status === duesFilter;
      const matchSearch =
        !q ||
        d.residentName.toLowerCase().includes(q) ||
        d.houseBlock.toLowerCase().includes(q) ||
        d.referenceCode.toLowerCase().includes(q) ||
        d.month.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [duesPayments, duesFilter, duesSearch]);

  const openEditDuesModal = (pay: DuesPayment) => {
    setEditingDues(pay);
    setEditDuesName(pay.residentName);
    setEditDuesBlock(pay.houseBlock);
    setEditDuesMonth(pay.month);
    setEditDuesCat(pay.category);
    setEditDuesAmount(String(pay.amount));
    setEditDuesMethod(pay.method);
    setEditDuesStatus(pay.status);
    setEditDuesNote(pay.note || '');
    setEditDuesProofUrl(pay.proofImageUrl || '');
    setEditDuesError('');
  };

  const handleEditDuesProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditDuesError('');
    setEditDuesProofBusy(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 960,
        maxHeight: 1280,
        maxChars: 240_000,
      });
      setEditDuesProofUrl(compressed);
    } catch (err) {
      setEditDuesError(err instanceof Error ? err.message : 'Gagal memproses foto bukti transfer.');
    } finally {
      setEditDuesProofBusy(false);
      e.target.value = '';
    }
  };

  const handleSaveDuesEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDues || savingDuesEdit) return;
    const cleanName = isAdmin ? editDuesName.trim() : editingDues.residentName;
    const cleanBlock = isAdmin ? editDuesBlock.trim() : editingDues.houseBlock;
    if (cleanName.length < 1 || cleanBlock.length < 1) {
      setEditDuesError('Nama warga dan blok rumah tidak boleh kosong.');
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(editDuesMonth)) {
      setEditDuesError('Format bulan iuran tidak valid (YYYY-MM).');
      return;
    }
    const numericAmount = Number(editDuesAmount);
    if (!Number.isFinite(numericAmount) || numericAmount < 1000 || numericAmount > 50_000_000) {
      setEditDuesError('Nominal pembayaran harus antara Rp 1.000 hingga Rp 50.000.000.');
      return;
    }
    setEditDuesError('');
    setSavingDuesEdit(true);
    try {
      const ok = await onUpdateDuesPayment(editingDues, {
        residentName: cleanName,
        houseBlock: cleanBlock,
        month: editDuesMonth,
        category: editDuesCat,
        amount: numericAmount,
        method: editDuesMethod,
        status: editDuesStatus,
        note: editDuesNote.trim(),
        proofImageUrl: editDuesProofUrl,
      });
      if (ok) setEditingDues(null);
    } finally {
      setSavingDuesEdit(false);
    }
  };

  const hasLinkedCashForDues = (pay: DuesPayment | null): boolean =>
    Boolean(
      pay &&
        transactions.some((t) =>
          Boolean(t.description && pay.referenceCode && t.description.includes(pay.referenceCode)),
        ),
    );

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofError('');
    setProofUploadBusy(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 960,
        maxHeight: 1280,
        maxChars: 240_000,
      });
      setProofImageUrl(compressed);
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Gagal memproses foto bukti transfer.');
    } finally {
      setProofUploadBusy(false);
      e.target.value = '';
    }
  };

  const handleQuickQrisUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setChannelEditorError('');
    setQrisDecodeHint('');
    setQrisUploadBusy(true);
    try {
      const [compressed, decoded] = await Promise.all([
        compressImageFile(file, {
          maxWidth: 720,
          maxHeight: 960,
          maxChars: 240_000,
        }),
        decodeQrisFromFile(file),
      ]);
      setDraftQrisUrl(compressed);
      if (decoded) {
        const info = parseQrisPayload(decoded);
        if (info.valid) {
          setDraftQrisPayload(info.rawPayload);
          if (
            info.nmid &&
            (!draftChannelNumber.trim() || draftChannelNumber.trim() === 'ID102003200032')
          ) {
            setDraftChannelNumber(info.nmid);
          }
          if (
            info.merchantName &&
            (!draftChannelHolder.trim() || draftChannelHolder.trim() === 'Kas Resmi RT 32')
          ) {
            setDraftChannelHolder(info.merchantName);
          }
          setQrisDecodeHint(
            `Kode QRIS standar BI terbaca otomatis (${info.merchantName || 'Merchant RT 32'}) — siap di-scan dari semua bank & e-wallet.`,
          );
        } else {
          setQrisDecodeHint('Gambar QRIS tersimpan. Tempel kode string QRIS (000201...) bila ingin fitur nominal otomatis.');
        }
      } else {
        setQrisDecodeHint('Gambar QRIS tersimpan. Untuk nominal otomatis di semua bank, pastikan gambar QR tajam atau tempel string 000201...');
      }
    } catch (err) {
      setChannelEditorError(err instanceof Error ? err.message : 'Gagal memproses gambar QRIS.');
    } finally {
      setQrisUploadBusy(false);
      e.target.value = '';
    }
  };

  const buildSettingsPayload = (
    overrides: Partial<Omit<SiteSettings, 'visibility' | 'updatedByName' | 'updatedAt'>>,
  ): Omit<SiteSettings, 'visibility' | 'updatedByName' | 'updatedAt'> => ({
    portalName: siteSettings.portalName,
    portalTagline: siteSettings.portalTagline,
    heroTitle: siteSettings.heroTitle,
    heroSubtitle: siteSettings.heroSubtitle,
    heroImageUrl: siteSettings.heroImageUrl || '',
    heroImageCaption: siteSettings.heroImageCaption || '',
    logoUrl: siteSettings.logoUrl || '',
    rtWhatsapp: siteSettings.rtWhatsapp || '081234567832',
    qrisNmid: siteSettings.qrisNmid || '',
    qrisImageUrl: siteSettings.qrisImageUrl || '',
    vaBri: siteSettings.vaBri || '',
    vaBca: siteSettings.vaBca || '',
    bankAccountName: siteSettings.bankAccountName,
    duesRates: siteSettings.duesRates,
    duesPackageMeta: siteSettings.duesPackageMeta || {},
    paymentChannelConfigs: siteSettings.paymentChannelConfigs || {},
    ...overrides,
  });

  const startEditPackage = (pkg: (typeof duesPackages)[number]) => {
    setEditingPkgKey(pkg.value);
    setDraftPkgLabel(pkg.label);
    setDraftPkgDesc(pkg.desc);
    setDraftPkgAmount(String(pkg.amount));
    setPkgError('');
  };

  const handleSavePackage = async () => {
    if (!onSaveSiteSettings || !editingPkgKey || savingPkg) return;
    const numeric = Number(draftPkgAmount);
    if (!Number.isFinite(numeric) || numeric < 1000 || numeric > 50_000_000) {
      setPkgError('Nominal paket harus antara Rp 1.000 hingga Rp 50.000.000.');
      return;
    }
    if (!draftPkgLabel.trim()) {
      setPkgError('Nama paket tidak boleh kosong.');
      return;
    }
    setPkgError('');
    setSavingPkg(true);
    try {
      const nextMeta: Partial<Record<DuesCategory, DuesPackageMetaItem>> = {
        ...(siteSettings.duesPackageMeta || {}),
        [editingPkgKey]: {
          label: draftPkgLabel.trim().slice(0, 60),
          desc: draftPkgDesc.trim().slice(0, 120),
          active: true,
        },
      };
      const nextRates = {
        ...siteSettings.duesRates,
        [editingPkgKey]: numeric,
      };
      const ok = await onSaveSiteSettings(
        buildSettingsPayload({ duesRates: nextRates, duesPackageMeta: nextMeta }),
      );
      if (ok) setEditingPkgKey(null);
    } finally {
      setSavingPkg(false);
    }
  };

  const handleTogglePackageActive = async (pkg: (typeof duesPackages)[number], active: boolean) => {
    if (!onSaveSiteSettings || savingPkg) return;
    if (!active && activeDuesPackages.length <= 1) return;
    setSavingPkg(true);
    try {
      const nextMeta: Partial<Record<DuesCategory, DuesPackageMetaItem>> = {
        ...(siteSettings.duesPackageMeta || {}),
        [pkg.value]: {
          label: pkg.label,
          desc: pkg.desc,
          active,
        },
      };
      await onSaveSiteSettings(buildSettingsPayload({ duesPackageMeta: nextMeta }));
      if (!active && editingPkgKey === pkg.value) setEditingPkgKey(null);
    } finally {
      setSavingPkg(false);
    }
  };

  const handleSaveChannel = async () => {
    if (!onSaveSiteSettings || channelSaveBusy) return;
    const cleanPayload = draftQrisPayload.trim();
    const parsedDraft = cleanPayload ? parseQrisPayload(cleanPayload) : null;
    if (payMethod === 'QRIS' && cleanPayload && !parsedDraft?.valid) {
      setChannelEditorError('Kode string QRIS tidak valid. Pastikan diawali 000201... dan disalin utuh beserta checksum akhirnya.');
      return;
    }

    const cleanNum =
      draftChannelNumber.trim() ||
      (payMethod === 'QRIS' ? parsedDraft?.nmid || siteSettings.qrisNmid || 'ID102003200032' : '');
    const cleanHolder =
      draftChannelHolder.trim() ||
      (payMethod === 'QRIS' ? parsedDraft?.merchantName || siteSettings.bankAccountName : siteSettings.bankAccountName);
    if (!cleanNum) {
      setChannelEditorError('Nomor tujuan / NMID tidak boleh kosong.');
      return;
    }
    if (payMethod === 'QRIS' && !isValidImageRef(draftQrisUrl)) {
      setChannelEditorError('URL gambar QRIS harus diawali http:// atau https:// (atau unggah file QRIS).');
      return;
    }
    setChannelEditorError('');
    setChannelSaveBusy(true);
    try {
      let nextQrisImageUrl = draftQrisUrl.trim();
      if (payMethod === 'QRIS' && !nextQrisImageUrl && parsedDraft?.valid) {
        nextQrisImageUrl = await generateQrisDataUrl(parsedDraft.rawPayload, 420);
      }

      const nextChannelItem: PaymentChannelConfigItem = {
        accountNumber: cleanNum.slice(0, 60),
        accountName: cleanHolder.slice(0, 80),
        bankName: draftChannelBankName.trim().slice(0, 80),
        active: true,
        ...(payMethod === 'QRIS'
          ? {
              qrisPayload: cleanPayload.slice(0, 1200),
              qrisDynamicAmount: draftQrisDynamic,
            }
          : {}),
      };

      const nextConfigs: Partial<Record<PaymentMethod, PaymentChannelConfigItem>> = {
        ...(siteSettings.paymentChannelConfigs || {}),
        [payMethod]: nextChannelItem,
      };
      const overrides: Partial<Omit<SiteSettings, 'visibility' | 'updatedByName' | 'updatedAt'>> = {
        paymentChannelConfigs: nextConfigs,
      };
      if (payMethod === 'QRIS') {
        overrides.qrisNmid = cleanNum.slice(0, 60);
        overrides.qrisImageUrl = nextQrisImageUrl;
        overrides.bankAccountName = cleanHolder.slice(0, 80);
      } else if (payMethod === 'VA BRI') {
        overrides.vaBri = cleanNum.slice(0, 40);
      } else if (payMethod === 'VA BCA') {
        overrides.vaBca = cleanNum.slice(0, 40);
      }
      const ok = await onSaveSiteSettings(buildSettingsPayload(overrides));
      if (ok) setShowChannelEditor(false);
    } finally {
      setChannelSaveBusy(false);
    }
  };

  const handleToggleChannelActive = async (method: PaymentMethod, active: boolean) => {
    if (!onSaveSiteSettings || channelSaveBusy) return;
    if (!active && activePaymentChannels.length <= 1) return;
    const target = paymentChannels.find((c) => c.method === method);
    if (!target) return;
    setChannelSaveBusy(true);
    try {
      const prevCfg = siteSettings.paymentChannelConfigs?.[method];
      const nextConfigs: Partial<Record<PaymentMethod, PaymentChannelConfigItem>> = {
        ...(siteSettings.paymentChannelConfigs || {}),
        [method]: {
          ...prevCfg,
          accountNumber: target.accountNumber,
          accountName: target.accountName,
          bankName: target.bankName,
          active,
        },
      };
      await onSaveSiteSettings(buildSettingsPayload({ paymentChannelConfigs: nextConfigs }));
      if (!active && method === payMethod) setShowChannelEditor(false);
    } finally {
      setChannelSaveBusy(false);
    }
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setSubmittingPay(true);
    try {
      const refCode = await onSubmitDuesPayment({
        month: payMonth,
        category: payCategory,
        amount: selectedPkg.amount,
        method: payMethod,
        note: payNote,
        proofImageUrl: proofImageUrl.trim(),
      });
      if (refCode) {
        setLastSubmittedPay({
          refCode,
          month: payMonth,
          method: payMethod,
          amount: selectedPkg.amount,
        });
        setPayNote('');
        setProofImageUrl('');
        setProofError('');
      }
    } finally {
      setSubmittingPay(false);
    }
  };

  const startEditTx = (tx: CashTransaction) => {
    setEditingTxId(tx.id);
    setTxType(tx.type);
    setTxCat(tx.category);
    setTxTitle(tx.title);
    setTxDesc(tx.description || '');
    setTxAmount(String(tx.amount));
    setTxMonth(tx.month);
    setTxError('');
    setShowTxForm(true);
  };

  const resetTxForm = () => {
    setEditingTxId(null);
    setTxType('income');
    setTxCat('iuran_warga');
    setTxTitle('');
    setTxDesc('');
    setTxAmount('');
    setTxMonth(getCurrentMonthKey());
    setTxError('');
    setShowTxForm(false);
  };

  const handleTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyTx) return;
    if (txTitle.trim().length < 2) {
      setTxError('Judul transaksi minimal 2 karakter.');
      return;
    }
    const numeric = Number(txAmount);
    if (!Number.isFinite(numeric) || numeric < 1000 || numeric > 500_000_000) {
      setTxError('Nominal transaksi harus antara Rp 1.000 hingga Rp 500.000.000.');
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(txMonth)) {
      setTxError('Bulan transaksi tidak valid (YYYY-MM).');
      return;
    }
    setTxError('');
    const payload = {
      type: txType,
      category: txCat,
      title: txTitle.trim(),
      description: txDesc.trim(),
      amount: numeric,
      month: txMonth,
    };
    setBusyTx(true);
    try {
      const ok = editingTxId
        ? await onUpdateCashTransaction(editingTxId, payload)
        : await onAddCashTransaction(payload);
      if (ok) resetTxForm();
    } finally {
      setBusyTx(false);
    }
  };

  const virtualAccountNumber = activeChannel?.accountNumber || siteSettings.rtWhatsapp || rtWhatsapp;

  return (
    <div className="space-y-8">
      {/* Header & Monthly Download Controls */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6">
        <div className="min-w-0">
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 leading-tight">
            Iuran Digital &amp; Transparansi Kas RT 32
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Pembayaran iuran warga online, mutasi kas sinkron real-time, kwitansi PDF, dan laporan keuangan bulanan terbuka.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <MonthYearPicker
            value={selectedMonth}
            onChange={setSelectedMonth}
            availableYears={transactions
              .map((t) => Number((t.month || '').split('-')[0]))
              .filter((y) => Number.isFinite(y))}
            ariaLabel="Pilih bulan dan tahun laporan keuangan"
          />
          <button
            type="button"
            onClick={() => exportMonthlyFinancePDF(selectedMonth, monthSummary.allInMonth, siteSettings.portalName)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 leading-none"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Unduh PDF</span>
          </button>
          <button
            type="button"
            onClick={() => exportMonthlyFinanceExcel(selectedMonth, monthSummary.allInMonth)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0 leading-none"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
            <span>Unduh Excel</span>
          </button>
          {onExportSummaryPDF && (
            <button
              type="button"
              onClick={() => onExportSummaryPDF(selectedMonth)}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0 leading-none"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>Ringkasan Lengkap PDF</span>
            </button>
          )}
        </div>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            Pemasukan ({formatMonthLabel(selectedMonth)})
          </div>
          <div className="mt-1.5 text-lg xl:text-xl font-bold text-emerald-700 dark:text-emerald-400 font-mono-num whitespace-nowrap truncate">
            +{formatRupiah(monthSummary.income)}
          </div>
        </div>
        <div className="min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            Pengeluaran ({formatMonthLabel(selectedMonth)})
          </div>
          <div className="mt-1.5 text-lg xl:text-xl font-bold text-amber-700 dark:text-amber-400 font-mono-num whitespace-nowrap truncate">
            -{formatRupiah(monthSummary.expense)}
          </div>
        </div>
        <div className="min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            Surplus / Defisit Bulan Ini
          </div>
          <div className="mt-1.5 text-lg xl:text-xl font-bold text-slate-900 dark:text-slate-50 font-mono-num whitespace-nowrap truncate">
            {formatRupiah(monthSummary.net)}
          </div>
        </div>
        <div className="min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            Total Saldo Kas RT Kumulatif
          </div>
          <div className="mt-1.5 text-lg xl:text-xl font-bold text-slate-900 dark:text-slate-50 font-mono-num whitespace-nowrap truncate">
            {formatRupiah(totalAllTimeNet)}
          </div>
        </div>
      </section>

      {/* Interactive Cashflow & Expense Allocation Charts */}
      <FinanceCharts
        transactions={transactions}
        selectedMonth={selectedMonth}
        onSelectMonth={setSelectedMonth}
      />

      {/* Online Dues Payment + Real-Time Cash Ledger */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Pembayaran Iuran Warga Digital
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pilih paket iuran dan transfer langsung via nomor ATM / rekening bank Bendahara RT 32
            </p>
          </div>

          <form onSubmit={handlePaySubmit} className="space-y-4">
            <div className="space-y-2">
              {activeDuesPackages.map((pkg) => (
                <div key={pkg.value} className="space-y-2">
                  <div
                    className={`w-full rounded-lg border transition-colors flex items-center justify-between gap-2 p-3 ${
                      payCategory === pkg.value
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPayCategory(pkg.value)}
                      className="flex-1 min-w-0 text-left flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {pkg.label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{pkg.desc}</div>
                      </div>
                      <div className="text-sm font-bold font-mono-num text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                        {formatRupiah(pkg.amount)}
                      </div>
                    </button>
                    {isSuperAdmin && onSaveSiteSettings && (
                      <div className="flex items-center gap-0.5 pl-1 border-l border-slate-200 dark:border-slate-700 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            editingPkgKey === pkg.value ? setEditingPkgKey(null) : startEditPackage(pkg)
                          }
                          title={`Edit paket ${pkg.label}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-emerald-700 hover:bg-emerald-100/70 dark:text-slate-400 dark:hover:text-emerald-300 dark:hover:bg-emerald-950/50"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {activeDuesPackages.length > 1 && (
                          <button
                            type="button"
                            disabled={savingPkg}
                            onClick={() => handleTogglePackageActive(pkg, false)}
                            title={`Hapus paket ${pkg.label}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isSuperAdmin && editingPkgKey === pkg.value && (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-emerald-300 dark:border-emerald-800 space-y-2.5">
                      <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                        Edit Paket Iuran (Real-Time)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={draftPkgLabel}
                          maxLength={60}
                          onChange={(e) => setDraftPkgLabel(e.target.value)}
                          placeholder="Nama paket iuran"
                          className="h-8 px-2.5 text-xs rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        />
                        <input
                          type="number"
                          min={1000}
                          max={50000000}
                          value={draftPkgAmount}
                          onChange={(e) => setDraftPkgAmount(e.target.value)}
                          placeholder="Nominal (Rp)"
                          className="h-8 px-2.5 text-xs font-mono-num rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        />
                      </div>
                      <input
                        type="text"
                        value={draftPkgDesc}
                        maxLength={120}
                        onChange={(e) => setDraftPkgDesc(e.target.value)}
                        placeholder="Keterangan singkat paket"
                        className="w-full h-8 px-2.5 text-xs rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      />
                      {pkgError && <p className="text-[11px] text-red-600">{pkgError}</p>}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={savingPkg}
                          onClick={() => setEditingPkgKey(null)}
                          className="h-7 px-3 text-xs rounded-md border border-slate-200 dark:border-slate-700"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={savingPkg}
                          onClick={handleSavePackage}
                          className="h-7 px-3 text-xs font-semibold rounded-md bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60"
                        >
                          {savingPkg ? 'Menyimpan...' : 'Simpan Paket'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {isSuperAdmin && onSaveSiteSettings && hiddenDuesPackages.length > 0 && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-dashed border-slate-300 dark:border-slate-700 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">Paket terhapus:</span>
                  {hiddenDuesPackages.map((hp) => (
                    <button
                      key={hp.value}
                      type="button"
                      disabled={savingPkg}
                      onClick={() => handleTogglePackageActive(hp, true)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 font-medium"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Pulihkan {hp.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Bulan Iuran
                </label>
                <input
                  type="month"
                  required
                  value={payMonth}
                  onChange={(e) => setPayMonth(e.target.value)}
                  className="w-full h-9 px-3 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Metode Pembayaran
                </label>
                {activePaymentChannels.length === 1 ? (
                  <div className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center font-medium truncate">
                    {activeChannel?.method === 'Transfer Bank'
                      ? 'Transfer Bank / No. ATM Bendahara'
                      : METHOD_DISPLAY_LABEL[activeChannel.method]}
                  </div>
                ) : (
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {activePaymentChannels.map((c) => (
                      <option key={c.method} value={c.method}>
                        {c.method === 'Transfer Bank'
                          ? c.bankName
                            ? `Transfer Bank · ${c.bankName}`
                            : 'Transfer Bank / No. ATM Bendahara'
                          : c.method === 'QRIS'
                            ? 'QRIS (Semua Bank & E-Wallet)'
                            : c.method}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {payMethod === 'QRIS'
                      ? 'QRIS Nasional · Bisa Scan dari Semua Bank & E-Wallet'
                      : payMethod === 'Transfer Bank'
                        ? `Transfer ke Nomor ATM / Bank Bendahara · ${activeChannel?.bankName || 'Bank Bendahara RT 32'}`
                        : activeChannel?.bankName
                          ? `Tujuan ${payMethod} (${activeChannel.bankName})`
                          : `Tujuan ${payMethod}`}
                  </div>
                  <div className="text-base font-mono-num font-bold text-slate-900 dark:text-slate-100 break-all">
                    {payMethod === 'QRIS'
                      ? `NMID: ${parsedQris.nmid || activeChannel?.accountNumber || siteSettings.qrisNmid || 'ID102003200032'}`
                      : virtualAccountNumber}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Atas nama:{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {payMethod === 'QRIS'
                        ? parsedQris.merchantName || activeChannel?.accountName || siteSettings.bankAccountName
                        : activeChannel?.accountName || siteSettings.bankAccountName}
                    </span>
                  </div>
                  {payMethod === 'Transfer Bank' && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-0.5">
                      Transfer langsung via ATM, M-Banking, atau Internet Banking ke nomor rekening / ATM Bendahara di atas, lalu unggah bukti transfer.
                    </div>
                  )}
                  {payMethod === 'QRIS' && (
                    <div className="pt-1 space-y-1.5">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        Didukung semua m-banking &amp; dompet digital: BCA, BRI, Mandiri, BNI, BSI, SeaBank, Jago, CIMB, GoPay, OVO, DANA, ShopeePay, LinkAja.
                      </div>
                      {parsedQris.valid && (
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={qrisAutoAmount}
                            onChange={(e) => setQrisAutoAmount(e.target.checked)}
                            className="rounded border-slate-300 text-emerald-700"
                          />
                          <span>
                            Isi nominal otomatis (<span className="font-mono-num font-semibold">{formatRupiah(selectedPkg.amount)}</span>) saat di-scan
                          </span>
                        </label>
                      )}
                    </div>
                  )}
                  {isSuperAdmin && onSaveSiteSettings && (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowChannelEditor((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        <Pencil className="w-3 h-3 shrink-0" />
                        <span>
                          {showChannelEditor
                            ? 'Tutup Editor Rekening'
                            : payMethod === 'Transfer Bank'
                              ? 'Edit No. ATM / Bank Bendahara'
                              : `Edit Kanal ${payMethod}`}
                        </span>
                      </button>
                      {activePaymentChannels.length > 1 && (
                        <button
                          type="button"
                          disabled={channelSaveBusy}
                          onClick={() => handleToggleChannelActive(payMethod, false)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline disabled:opacity-50"
                        >
                          <Trash2 className="w-3 h-3 shrink-0" />
                          <span>Hapus Kanal {payMethod}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {payMethod === 'QRIS' ? (
                  displayQrisImage ? (
                    <button
                      type="button"
                      onClick={() => setQrisZoomOpen(true)}
                      title="Perbesar & Unduh QRIS Semua Bank"
                      className="group relative w-24 h-24 rounded-lg bg-white border border-slate-200 p-1 overflow-hidden shrink-0 hover:border-emerald-600 transition-colors"
                    >
                      <img
                        src={displayQrisImage}
                        alt="QRIS Resmi RT 32 Semua Bank"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                      <span className="absolute inset-x-0 bottom-0 py-0.5 text-[10px] font-semibold bg-slate-900/75 text-white flex items-center justify-center gap-1">
                        <ZoomIn className="w-3 h-3" />
                        Perbesar
                      </span>
                    </button>
                  ) : (
                    <div className="w-24 h-24 p-2 rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 shrink-0 flex flex-col items-center justify-center text-center gap-1">
                      <QrCode className="w-7 h-7 opacity-60" />
                      <span className="text-[10px] leading-tight">
                        {isSuperAdmin ? 'Atur QRIS' : 'Belum diunggah'}
                      </span>
                    </div>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(virtualAccountNumber);
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 1800);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 whitespace-nowrap shrink-0 leading-none"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    <span>{copiedCode ? 'Tersalin' : 'Salin No. Rek'}</span>
                  </button>
                )}
              </div>

              {isSuperAdmin && showChannelEditor && onSaveSiteSettings && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {payMethod === 'Transfer Bank'
                        ? 'Edit Nomor ATM / Rekening Bank Bendahara (Real-Time)'
                        : `Edit Kanal Pembayaran ${payMethod} (Real-Time)`}
                    </span>
                    {payMethod === 'QRIS' && (draftQrisUrl || draftQrisPayload) && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftQrisUrl('');
                          setDraftQrisPayload('');
                          setQrisDecodeHint('');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset QRIS</span>
                      </button>
                    )}
                  </div>
                  {channelEditorError && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">{channelEditorError}</p>
                  )}
                  {qrisDecodeHint && (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">{qrisDecodeHint}</p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={draftChannelNumber}
                      onChange={(e) => setDraftChannelNumber(e.target.value)}
                      placeholder={
                        payMethod === 'QRIS'
                          ? 'NMID QRIS'
                          : payMethod === 'Transfer Bank'
                            ? 'Nomor Rekening / No. ATM Bendahara'
                            : `Nomor ${payMethod}`
                      }
                      className="h-8 px-2.5 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                    <input
                      type="text"
                      value={draftChannelHolder}
                      onChange={(e) => setDraftChannelHolder(e.target.value)}
                      placeholder="Atas Nama Bendahara / Pemilik Rekening"
                      className="h-8 px-2.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                  {payMethod !== 'QRIS' && (
                    <input
                      type="text"
                      value={draftChannelBankName}
                      onChange={(e) => setDraftChannelBankName(e.target.value)}
                      placeholder="Nama Bank Bendahara (mis. Bank BRI / Bank BCA / Bank Mandiri / BNI / BSI)"
                      className="w-full h-8 px-2.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  )}
                  {payMethod === 'QRIS' && (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] cursor-pointer whitespace-nowrap">
                          <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                          <span>{qrisUploadBusy ? 'Membaca QRIS...' : 'Upload Foto QRIS (Bank Mana Saja)'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleQuickQrisUpload}
                            className="sr-only"
                          />
                        </label>
                        <input
                          type="text"
                          value={draftQrisUrl}
                          onChange={(e) => setDraftQrisUrl(e.target.value)}
                          placeholder="Atau tempel URL gambar QRIS (https://...)"
                          className="flex-1 min-w-[140px] h-8 px-2.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          Kode String QRIS Standar BI (otomatis terisi dari foto QRIS, atau tempel manual 000201...)
                        </label>
                        <textarea
                          rows={2}
                          value={draftQrisPayload}
                          onChange={(e) => setDraftQrisPayload(e.target.value)}
                          placeholder="00020101021126...5802ID59...6304XXXX (opsional jika hanya upload gambar)"
                          className="w-full px-2.5 py-1.5 text-[11px] font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        />
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftQrisDynamic}
                            onChange={(e) => setDraftQrisDynamic(e.target.checked)}
                            className="rounded border-slate-300 text-emerald-700"
                          />
                          <span>Aktifkan QRIS Dinamis (nominal iuran otomatis terisi di aplikasi semua bank)</span>
                        </label>
                      </div>
                      {draftQrisUrl && (
                        <img
                          src={draftQrisUrl}
                          alt="Pratinjau QRIS baru"
                          referrerPolicy="no-referrer"
                          className="w-24 h-24 rounded-lg object-contain bg-white p-1 border border-slate-200"
                        />
                      )}
                    </>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowChannelEditor(false)}
                      className="h-8 px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={channelSaveBusy || qrisUploadBusy}
                      onClick={handleSaveChannel}
                      className="h-8 px-3.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
                    >
                      {channelSaveBusy ? 'Menyimpan...' : `Simpan Kanal ${payMethod}`}
                    </button>
                  </div>
                </div>
              )}

              {isSuperAdmin && onSaveSiteSettings && hiddenPaymentChannels.length > 0 && (
                <div className="pt-2.5 border-t border-dashed border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">Opsi tambahan (opsional):</span>
                  {hiddenPaymentChannels.map((hc) => (
                    <button
                      key={hc.method}
                      type="button"
                      disabled={channelSaveBusy}
                      onClick={() => handleToggleChannelActive(hc.method, true)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 font-medium"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Aktifkan {hc.method}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Upload Bukti Pembayaran Warga */}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Bukti Transfer ATM / M-Banking (Disarankan)
                </span>
                {proofImageUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setProofImageUrl('');
                      setProofError('');
                    }}
                    className="text-[11px] text-red-600 hover:underline"
                  >
                    Hapus Bukti
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0">
                  <ImagePlus className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  <span>{proofUploadBusy ? 'Mengompres...' : proofImageUrl ? 'Ganti Foto Bukti' : 'Upload Bukti Bayar'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProofUpload}
                    className="sr-only"
                  />
                </label>
                {proofImageUrl ? (
                  <img
                    src={proofImageUrl}
                    alt="Pratinjau bukti bayar"
                    className="w-12 h-12 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Format JPG/PNG/WebP otomatis dikompres.
                  </span>
                )}
              </div>
              {proofError && <p className="text-[11px] text-red-600">{proofError}</p>}
            </div>

            <input
              type="text"
              maxLength={200}
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder={`Catatan opsional (${residentName} · ${houseBlock})`}
              className="w-full px-3 py-2 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
            />

            <button
              type="submit"
              disabled={submittingPay || proofUploadBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 transition-colors"
            >
              <Wallet className="w-4 h-4" />
              {submittingPay
                ? 'Memproses Pembayaran...'
                : isSignedIn
                  ? `Konfirmasi Bayar ${formatRupiah(selectedPkg.amount)}`
                  : 'Masuk untuk Bayar Iuran'}
            </button>

            {lastSubmittedPay && (
              <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 space-y-2">
                <div>
                  Pembayaran tercatat dengan kode{' '}
                  <span className="font-mono-num font-bold">{lastSubmittedPay.refCode}</span>.
                </div>
                <a
                  href={buildWhatsAppLink(
                    rtWhatsapp,
                    `Halo Bendahara RT 32, saya ${residentName} (${houseBlock}) baru saja melakukan pembayaran iuran ${lastSubmittedPay.month} via ${lastSubmittedPay.method} sebesar ${formatRupiah(lastSubmittedPay.amount)}. Kode Ref: ${lastSubmittedPay.refCode}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Kirim Konfirmasi ke WhatsApp Bendahara
                </a>
              </div>
            )}
          </form>
        </div>

        {/* Real-Time Cash Ledger Table */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                Buku Kas RT 32 Real-Time
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Mutasi pemasukan dan pengeluaran periode {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    ['all', 'Semua'],
                    ['income', 'Masuk'],
                    ['expense', 'Keluar'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setLedgerFilter(k)}
                    className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap leading-none ${
                      ledgerFilter === k
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    if (showTxForm && editingTxId) {
                      resetTxForm();
                    } else {
                      setEditingTxId(null);
                      setShowTxForm((v) => !v);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1 h-9 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] whitespace-nowrap shrink-0 leading-none"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>{showTxForm ? 'Tutup Form' : 'Catat Kas'}</span>
                </button>
              )}
            </div>
          </div>

          {isAdmin && showTxForm && (
            <form
              onSubmit={handleTxSubmit}
              className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <div className="sm:col-span-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                {editingTxId ? 'Edit Transaksi Kas RT' : 'Catat Transaksi Kas Baru'}
              </div>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as CashType)}
                className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <option value="income">Pemasukan Kas</option>
                <option value="expense">Pengeluaran Kas</option>
              </select>
              <select
                value={txCat}
                onChange={(e) => setTxCat(e.target.value as CashCategory)}
                className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              >
                <option value="iuran_warga">Iuran Warga</option>
                <option value="sumbangan">Sumbangan</option>
                <option value="keamanan">Keamanan</option>
                <option value="kebersihan">Kebersihan</option>
                <option value="sosial">Sosial</option>
                <option value="fasilitas">Perawatan Fasilitas</option>
                <option value="kegiatan">Kegiatan Warga</option>
              </select>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                placeholder="Judul transaksi..."
                className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  required
                  min={1000}
                  max={500000000}
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="Nominal (Rp)"
                  className="flex-1 px-3 py-2 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
                <input
                  type="month"
                  required
                  value={txMonth}
                  onChange={(e) => setTxMonth(e.target.value)}
                  className="px-2 py-2 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                />
              </div>
              <input
                type="text"
                maxLength={350}
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
                placeholder="Keterangan tambahan..."
                className="sm:col-span-2 px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
              />
              {txError && <p className="sm:col-span-2 text-xs text-red-600 dark:text-red-400">{txError}</p>}
              <div className="sm:col-span-2 flex gap-2">
                {editingTxId && (
                  <button
                    type="button"
                    onClick={resetTxForm}
                    className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busyTx}
                  className="flex-1 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60"
                >
                  {busyTx
                    ? 'Menyimpan...'
                    : editingTxId
                      ? 'Simpan Perubahan Kas'
                      : 'Simpan ke Buku Kas Transparan'}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Transaksi</th>
                  <th className="py-2.5 px-3 font-medium whitespace-nowrap">Kategori</th>
                  <th className="py-2.5 pl-3 font-medium text-right whitespace-nowrap">Nominal</th>
                  {isAdmin && <th className="py-2.5 pl-3 font-medium text-right whitespace-nowrap">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {monthTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 4 : 3} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                      Belum ada transaksi kas pada bulan {formatMonthLabel(selectedMonth)}.
                    </td>
                  </tr>
                ) : (
                  monthTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-4 align-top">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {tx.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {tx.description || tx.recordedByName} ·{' '}
                          <span className="font-mono-num whitespace-nowrap">{formatDateTimeID(tx.createdAt)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top text-xs text-slate-600 dark:text-slate-300 capitalize whitespace-nowrap">
                        {tx.category.replace('_', ' ')}
                      </td>
                      <td
                        className={`py-3 pl-3 align-top text-right font-mono-num font-semibold whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </td>
                      {isAdmin && (
                        <td className="py-3 pl-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditTx(tx)}
                              title="Edit Transaksi"
                              className="p-1.5 rounded-md text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busyDeleteTxId === tx.id}
                              onClick={async () => {
                                if (busyDeleteTxId) return;
                                setBusyDeleteTxId(tx.id);
                                try {
                                  await onDeleteCashTransaction(tx.id);
                                } finally {
                                  setBusyDeleteTxId(null);
                                }
                              }}
                              title="Hapus Transaksi"
                              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Dues Payment History & Official Receipt Download */}
      <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              {isAdmin ? 'Verifikasi & Riwayat Pembayaran Iuran Warga' : 'Riwayat & Kwitansi Pembayaran Iuran Saya'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAdmin
                ? 'Verifikasi, edit rincian setoran (otomatis sinkron dengan Buku Kas RT), atau hapus catatan iuran warga'
                : 'Unduh kwitansi PDF atau ubah/batalkan setoran yang masih berstatus Menunggu Verifikasi'}
            </p>
          </div>
          {isSignedIn && duesPayments.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={duesSearch}
                  onChange={(e) => setDuesSearch(e.target.value)}
                  placeholder="Cari nama, blok, kode..."
                  className="h-8 pl-8 pr-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 w-44 sm:w-52"
                />
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    ['all', 'Semua'],
                    ['pending', 'Menunggu'],
                    ['verified', 'Lunas'],
                    ['rejected', 'Ditolak'],
                  ] as const
                ).map(([st, lbl]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setDuesFilter(st)}
                    className={`h-6 px-2.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap leading-none ${
                      duesFilter === st
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {!isSignedIn ? (
          <div className="py-8 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Masuk dengan akun warga untuk melihat riwayat tagihan dan kwitansi pembayaran iuran Anda.
            </p>
            <button
              type="button"
              onClick={onRequireLogin}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46]"
            >
              Masuk Sekarang
            </button>
          </div>
        ) : filteredDuesPayments.length === 0 ? (
          <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
            {duesPayments.length === 0
              ? 'Belum ada riwayat pembayaran iuran tercatat.'
              : 'Tidak ada pembayaran iuran yang cocok dengan filter pencarian ini.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Referensi &amp; Warga</th>
                  <th className="py-2.5 px-3 font-medium whitespace-nowrap">Bulan &amp; Metode</th>
                  <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Nominal</th>
                  <th className="py-2.5 pl-3 font-medium text-right whitespace-nowrap">Status &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredDuesPayments.map((pay) => {
                  const canEditDues =
                    isAdmin || (isSignedIn && Boolean(currentUserUid) && pay.uid === currentUserUid && pay.status === 'pending');
                  const canDeleteDues =
                    isAdmin || (isSignedIn && Boolean(currentUserUid) && pay.uid === currentUserUid && pay.status === 'pending');

                  return (
                    <tr key={pay.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 pr-4 align-middle">
                        <div className="font-mono-num text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {pay.referenceCode}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {pay.residentName} · {pay.houseBlock}
                          {pay.note ? ` · "${pay.note}"` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-middle text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <span className="font-mono-num">{pay.month}</span> · {METHOD_DISPLAY_LABEL[pay.method] || pay.method}
                      </td>
                      <td className="py-3 px-3 align-middle text-right font-mono-num font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatRupiah(pay.amount)}
                      </td>
                      <td className="py-3 pl-3 align-middle text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <span
                            className={`text-xs font-medium whitespace-nowrap mr-1 ${
                              pay.status === 'verified'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : pay.status === 'rejected'
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {STATUS_LABEL[pay.status]}
                          </span>
                          {pay.proofImageUrl && (
                            <button
                              type="button"
                              onClick={() => setViewingProofPayment(pay)}
                              title="Lihat Bukti Pembayaran"
                              className="inline-flex items-center justify-center gap-1 h-8 px-2.5 text-xs font-medium rounded-md border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 whitespace-nowrap shrink-0 leading-none"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" />
                              <span>Bukti</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => exportDuesReceiptPDF(pay, siteSettings.portalName)}
                            title="Unduh Kwitansi PDF"
                            className="inline-flex items-center justify-center gap-1 h-8 px-2.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 leading-none"
                          >
                            <Receipt className="w-3.5 h-3.5 shrink-0" />
                            <span>Kwitansi</span>
                          </button>
                          {isAdmin && pay.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={busyVerifyId === pay.id}
                                onClick={async () => {
                                  setBusyVerifyId(pay.id);
                                  try {
                                    await onVerifyDuesPayment(pay, 'verified');
                                  } finally {
                                    setBusyVerifyId(null);
                                  }
                                }}
                                title="Verifikasi & Catat ke Kas"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-md text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50 disabled:opacity-50 shrink-0"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={busyVerifyId === pay.id}
                                onClick={async () => {
                                  setBusyVerifyId(pay.id);
                                  try {
                                    await onVerifyDuesPayment(pay, 'rejected');
                                  } finally {
                                    setBusyVerifyId(null);
                                  }
                                }}
                                title="Tolak Pembayaran"
                                className="inline-flex items-center justify-center w-8 h-8 rounded-md text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50 disabled:opacity-50 shrink-0"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {canEditDues && (
                            <button
                              type="button"
                              onClick={() => openEditDuesModal(pay)}
                              title="Edit Pembayaran Iuran"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 dark:text-slate-400 dark:hover:text-emerald-400 dark:hover:bg-emerald-950/40 shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {(isSuperAdmin || canDeleteDues) && (
                            <button
                              type="button"
                              disabled={busyVerifyId === pay.id}
                              onClick={() => {
                                setDeletingDues(pay);
                                setDeleteLinkedCash(true);
                              }}
                              title="Hapus Pembayaran Iuran"
                              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-50 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Perbesar QRIS Semua Bank */}
      {qrisZoomOpen && displayQrisImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setQrisZoomOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-editorial text-lg font-semibold text-slate-900 dark:text-slate-50 truncate">
                  QRIS Resmi {siteSettings.portalName}
                </h3>
                <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                  NMID: {parsedQris.nmid || siteSettings.qrisNmid || 'ID102003200032'} · {parsedQris.merchantName || siteSettings.bankAccountName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrisZoomOpen(false)}
                aria-label="Tutup pratinjau QRIS"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {parsedQris.valid && qrisAutoAmount && (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
                <span>Nominal QRIS Otomatis:</span>
                <span className="font-mono-num font-bold">{formatRupiah(selectedPkg.amount)}</span>
              </div>
            )}
            <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-center">
              <img
                src={displayQrisImage}
                alt="QRIS Resmi RT 32 Semua Bank"
                referrerPolicy="no-referrer"
                className="w-full max-h-[54vh] object-contain"
              />
            </div>
            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
              Scan langsung atau simpan gambar lalu pilih <strong>Upload QR dari Galeri</strong> melalui m-banking bank apa saja (BCA, BRI, Mandiri, BNI, BSI, SeaBank, Jago) maupun GoPay, OVO, DANA &amp; ShopeePay.
            </p>
            <div className="flex items-center justify-between gap-2">
              <a
                href={displayQrisImage}
                download={`QRIS_${siteSettings.portalName.replace(/\s+/g, '_')}.png`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Simpan Gambar QRIS</span>
              </a>
              <button
                type="button"
                onClick={() => setQrisZoomOpen(false)}
                className="h-9 px-4 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Lihat Bukti Transfer Iuran */}
      {viewingProofPayment && viewingProofPayment.proofImageUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setViewingProofPayment(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-editorial text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Bukti Pembayaran Iuran
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {viewingProofPayment.residentName} ({viewingProofPayment.houseBlock}) ·{' '}
                  <span className="font-mono-num font-semibold">{viewingProofPayment.referenceCode}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingProofPayment(null)}
                aria-label="Tutup bukti pembayaran"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
              <img
                src={viewingProofPayment.proofImageUrl}
                alt={`Bukti bayar ${viewingProofPayment.referenceCode}`}
                referrerPolicy="no-referrer"
                className="w-full max-h-[55vh] object-contain mx-auto"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>
                {viewingProofPayment.month} · {viewingProofPayment.method}
              </span>
              <span className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
                {formatRupiah(viewingProofPayment.amount)}
              </span>
            </div>

            {isAdmin && viewingProofPayment.status === 'pending' && (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={busyVerifyId === viewingProofPayment.id}
                  onClick={async () => {
                    const target = viewingProofPayment;
                    setBusyVerifyId(target.id);
                    try {
                      await onVerifyDuesPayment(target, 'verified');
                      setViewingProofPayment(null);
                    } finally {
                      setBusyVerifyId(null);
                    }
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verifikasi &amp; Catat ke Kas</span>
                </button>
                <button
                  type="button"
                  disabled={busyVerifyId === viewingProofPayment.id}
                  onClick={async () => {
                    const target = viewingProofPayment;
                    setBusyVerifyId(target.id);
                    try {
                      await onVerifyDuesPayment(target, 'rejected');
                      setViewingProofPayment(null);
                    } finally {
                      setBusyVerifyId(null);
                    }
                  }}
                  className="h-9 px-3 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-60"
                >
                  Tolak
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Edit Pembayaran Iuran Digital */}
      {editingDues && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !savingDuesEdit && setEditingDues(null)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-editorial text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Edit Pembayaran Iuran Digital
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Kode Ref: <span className="font-mono-num font-semibold">{editingDues.referenceCode}</span>
                  {isAdmin ? ' · Perubahan terverifikasi otomatis sinkron ke Buku Kas RT' : ' · Berlaku selama belum diverifikasi'}
                </p>
              </div>
              <button
                type="button"
                disabled={savingDuesEdit}
                onClick={() => setEditingDues(null)}
                aria-label="Tutup form edit iuran"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDuesEdit} className="space-y-3.5">
              {isAdmin && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Nama Warga
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={editDuesName}
                      onChange={(e) => setEditDuesName(e.target.value)}
                      className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Blok / No. Rumah
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={32}
                      value={editDuesBlock}
                      onChange={(e) => setEditDuesBlock(e.target.value)}
                      className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Bulan Iuran
                  </label>
                  <input
                    type="month"
                    required
                    value={editDuesMonth}
                    onChange={(e) => setEditDuesMonth(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Metode Pembayaran
                  </label>
                  <select
                    value={editDuesMethod}
                    onChange={(e) => setEditDuesMethod(e.target.value as PaymentMethod)}
                    className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    {METHODS.map((m) => (
                      <option key={m} value={m}>
                        {METHOD_DISPLAY_LABEL[m]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Paket Iuran
                  </label>
                  <select
                    value={editDuesCat}
                    onChange={(e) => {
                      const nextCat = e.target.value as DuesCategory;
                      setEditDuesCat(nextCat);
                      const matched = duesPackages.find((p) => p.value === nextCat);
                      if (matched) setEditDuesAmount(String(matched.amount));
                    }}
                    className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    {duesPackages.map((pkg) => (
                      <option key={pkg.value} value={pkg.value}>
                        {pkg.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    max={50000000}
                    disabled={!isAdmin}
                    value={editDuesAmount}
                    onChange={(e) => setEditDuesAmount(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 disabled:opacity-70"
                  />
                </div>
              </div>

              {isAdmin && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Status Verifikasi
                  </label>
                  <select
                    value={editDuesStatus}
                    onChange={(e) => setEditDuesStatus(e.target.value as PaymentStatus)}
                    className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <option value="pending">Menunggu Verifikasi</option>
                    <option value="verified">Terverifikasi Lunas (Masuk Buku Kas)</option>
                    <option value="rejected">Ditolak</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Tambahan
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={editDuesNote}
                  onChange={(e) => setEditDuesNote(e.target.value)}
                  placeholder="Catatan opsional pembayaran..."
                  className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Bukti Transfer / Screenshot
                  </span>
                  {editDuesProofUrl && (
                    <button
                      type="button"
                      onClick={() => setEditDuesProofUrl('')}
                      className="text-[11px] text-red-600 hover:underline"
                    >
                      Hapus Bukti
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0">
                    <ImagePlus className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                    <span>{editDuesProofBusy ? 'Mengompres...' : editDuesProofUrl ? 'Ganti Foto Bukti' : 'Upload Bukti'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleEditDuesProofUpload}
                      className="sr-only"
                    />
                  </label>
                  {editDuesProofUrl ? (
                    <img
                      src={editDuesProofUrl}
                      alt="Pratinjau bukti transfer"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Belum ada lampiran bukti foto.
                    </span>
                  )}
                </div>
              </div>

              {editDuesError && (
                <p className="text-xs text-red-600 dark:text-red-400">{editDuesError}</p>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingDuesEdit}
                  onClick={() => setEditingDues(null)}
                  className="h-9 px-4 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingDuesEdit || editDuesProofBusy}
                  className="h-9 px-5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60"
                >
                  {savingDuesEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Pembayaran Iuran */}
      {deletingDues && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingDuesBusy && setDeletingDues(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-editorial text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Hapus Pembayaran Iuran?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tindakan ini akan menghapus catatan setoran iuran secara permanen.
                </p>
              </div>
              <button
                type="button"
                disabled={deletingDuesBusy}
                onClick={() => setDeletingDues(null)}
                aria-label="Tutup konfirmasi hapus"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
              <div className="font-mono-num font-bold text-slate-900 dark:text-slate-100">
                {deletingDues.referenceCode} · {deletingDues.month}
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                {deletingDues.residentName} ({deletingDues.houseBlock}) · {deletingDues.method}
              </div>
              <div className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                {formatRupiah(deletingDues.amount)} ({STATUS_LABEL[deletingDues.status]})
              </div>
            </div>

            {isAdmin && hasLinkedCashForDues(deletingDues) && (
              <label className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/70 text-xs text-amber-900 dark:text-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteLinkedCash}
                  onChange={(e) => setDeleteLinkedCash(e.target.checked)}
                  className="mt-0.5 rounded border-amber-400 text-amber-600"
                />
                <span>
                  Hapus juga catatan pemasukan kas terkait (<span className="font-mono-num font-semibold">Ref {deletingDues.referenceCode}</span>) di Buku Kas RT agar saldo kas tetap akurat.
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingDuesBusy}
                onClick={() => setDeletingDues(null)}
                className="h-9 px-4 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingDuesBusy}
                onClick={async () => {
                  const target = deletingDues;
                  setDeletingDuesBusy(true);
                  try {
                    await onDeleteDuesPayment(target, deleteLinkedCash);
                    setDeletingDues(null);
                  } finally {
                    setDeletingDuesBusy(false);
                  }
                }}
                className="h-9 px-4 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deletingDuesBusy ? 'Menghapus...' : 'Ya, Hapus Pembayaran'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
