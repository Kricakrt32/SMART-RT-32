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
  DuesPayment,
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
} from '../utils/format';
import {
  exportDuesReceiptPDF,
  exportMonthlyFinanceExcel,
  exportMonthlyFinancePDF,
} from '../utils/exportReports';
import { compressImageFile } from '../utils/imageUpload';
import { FinanceCharts } from './FinanceCharts';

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

const METHODS: PaymentMethod[] = ['QRIS', 'VA BRI', 'VA BCA', 'GoPay', 'OVO', 'Transfer Bank'];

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
  const [payMethod, setPayMethod] = useState<PaymentMethod>('QRIS');
  const [payMonth, setPayMonth] = useState(getCurrentMonthKey());
  const [payNote, setPayNote] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [proofUploadBusy, setProofUploadBusy] = useState(false);
  const [proofError, setProofError] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);
  const [lastRefCode, setLastRefCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // QRIS quick editor & modals
  const [showQrisEditor, setShowQrisEditor] = useState(false);
  const [draftQrisUrl, setDraftQrisUrl] = useState(siteSettings.qrisImageUrl || '');
  const [draftQrisNmid, setDraftQrisNmid] = useState(siteSettings.qrisNmid || '');
  const [qrisUploadBusy, setQrisUploadBusy] = useState(false);
  const [qrisSaveBusy, setQrisSaveBusy] = useState(false);
  const [qrisEditorError, setQrisEditorError] = useState('');
  const [qrisZoomOpen, setQrisZoomOpen] = useState(false);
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

  React.useEffect(() => {
    setDraftQrisUrl(siteSettings.qrisImageUrl || '');
    setDraftQrisNmid(siteSettings.qrisNmid || '');
  }, [siteSettings.qrisImageUrl, siteSettings.qrisNmid]);

  const duesPackages = useMemo(
    () => [
      {
        value: 'paket_lengkap' as DuesCategory,
        label: 'Paket Lengkap Bulanan',
        amount: siteSettings.duesRates.paket_lengkap,
        desc: 'Keamanan + Kebersihan + Kas Sosial',
      },
      {
        value: 'keamanan' as DuesCategory,
        label: 'Iuran Keamanan & Ronda',
        amount: siteSettings.duesRates.keamanan,
        desc: 'Operasional Pos Kamling & Satpam',
      },
      {
        value: 'kebersihan' as DuesCategory,
        label: 'Iuran Kebersihan & Sampah',
        amount: siteSettings.duesRates.kebersihan,
        desc: 'Pengangkutan sampah & taman',
      },
      {
        value: 'kas_sosial' as DuesCategory,
        label: 'Kas Sosial & Kematian',
        amount: siteSettings.duesRates.kas_sosial,
        desc: 'Dana sosial kemasyarakatan RT 32',
      },
    ],
    [siteSettings.duesRates],
  );

  const selectedPkg = duesPackages.find((p) => p.value === payCategory) || duesPackages[0];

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
    const numericAmount = Number(editDuesAmount);
    if (!numericAmount || numericAmount <= 0) {
      setEditDuesError('Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }
    setEditDuesError('');
    setSavingDuesEdit(true);
    try {
      const ok = await onUpdateDuesPayment(editingDues, {
        residentName: editDuesName.trim() || editingDues.residentName,
        houseBlock: editDuesBlock.trim() || editingDues.houseBlock,
        month: editDuesMonth,
        category: editDuesCat,
        amount: numericAmount,
        method: editDuesMethod,
        status: editDuesStatus,
        note: editDuesNote,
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
    setQrisEditorError('');
    setQrisUploadBusy(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 720,
        maxHeight: 960,
        maxChars: 240_000,
      });
      setDraftQrisUrl(compressed);
    } catch (err) {
      setQrisEditorError(err instanceof Error ? err.message : 'Gagal memproses gambar QRIS.');
    } finally {
      setQrisUploadBusy(false);
      e.target.value = '';
    }
  };

  const handleSaveQuickQris = async () => {
    if (!onSaveSiteSettings) return;
    setQrisEditorError('');
    setQrisSaveBusy(true);
    try {
      const ok = await onSaveSiteSettings({
        portalName: siteSettings.portalName,
        portalTagline: siteSettings.portalTagline,
        heroTitle: siteSettings.heroTitle,
        heroSubtitle: siteSettings.heroSubtitle,
        heroImageUrl: siteSettings.heroImageUrl || '',
        heroImageCaption: siteSettings.heroImageCaption || '',
        logoUrl: siteSettings.logoUrl || '',
        rtWhatsapp: siteSettings.rtWhatsapp || '081234567832',
        qrisNmid: draftQrisNmid.trim(),
        qrisImageUrl: draftQrisUrl.trim(),
        vaBri: siteSettings.vaBri || '',
        vaBca: siteSettings.vaBca || '',
        bankAccountName: siteSettings.bankAccountName,
        duesRates: siteSettings.duesRates,
      });
      if (ok) setShowQrisEditor(false);
    } finally {
      setQrisSaveBusy(false);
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
        setLastRefCode(refCode);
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
    setShowTxForm(false);
  };

  const handleTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyTx) return;
    const numeric = Number(txAmount);
    if (!numeric || numeric <= 0) return;
    const payload = {
      type: txType,
      category: txCat,
      title: txTitle,
      description: txDesc,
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

  const virtualAccountNumber =
    payMethod === 'VA BRI'
      ? siteSettings.vaBri || '888320001928374'
      : payMethod === 'VA BCA'
        ? siteSettings.vaBca || '390320001928374'
        : siteSettings.rtWhatsapp || rtWhatsapp;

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
          <input
            type="month"
            aria-label="Pilih bulan laporan keuangan"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-9 px-3 text-xs font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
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
      <FinanceCharts transactions={transactions} selectedMonth={selectedMonth} />

      {/* Online Dues Payment + Real-Time Cash Ledger */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Pembayaran Iuran Warga Digital
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pilih paket iuran dan kanal pembayaran otomatis
            </p>
          </div>

          <form onSubmit={handlePaySubmit} className="space-y-4">
            <div className="space-y-2">
              {duesPackages.map((pkg) => (
                <button
                  key={pkg.value}
                  type="button"
                  onClick={() => setPayCategory(pkg.value)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                    payCategory === pkg.value
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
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
              ))}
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
                  Metode Digital
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {payMethod === 'QRIS' ? 'QRIS Resmi Kas RT 32' : `Tujuan ${payMethod}`}
                  </div>
                  <div className="text-sm font-mono-num font-bold text-slate-900 dark:text-slate-100 break-all">
                    {payMethod === 'QRIS' ? `NMID: ${siteSettings.qrisNmid || 'ID102003200032'}` : virtualAccountNumber}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Atas nama: <span className="font-medium text-slate-700 dark:text-slate-200">{siteSettings.bankAccountName}</span>
                  </div>
                  {payMethod === 'QRIS' && isSuperAdmin && onSaveSiteSettings && (
                    <button
                      type="button"
                      onClick={() => setShowQrisEditor((v) => !v)}
                      className="inline-flex items-center gap-1 pt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{showQrisEditor ? 'Tutup Editor QRIS' : siteSettings.qrisImageUrl ? 'Ubah Gambar QRIS' : 'Upload Gambar QRIS'}</span>
                    </button>
                  )}
                </div>
                {payMethod === 'QRIS' ? (
                  siteSettings.qrisImageUrl ? (
                    <button
                      type="button"
                      onClick={() => setQrisZoomOpen(true)}
                      title="Perbesar & Unduh QRIS"
                      className="group relative w-24 h-24 rounded-lg bg-white border border-slate-200 p-1 overflow-hidden shrink-0 hover:border-emerald-600 transition-colors"
                    >
                      <img
                        src={siteSettings.qrisImageUrl}
                        alt="QRIS Resmi RT 32"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                      <span className="absolute inset-x-0 bottom-0 py-0.5 text-[10px] font-semibold bg-slate-900/75 text-white flex items-center justify-center gap-1">
                        <ZoomIn className="w-3 h-3" />
                        Perbesar
                      </span>
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-900 shrink-0 text-center">
                      <QrCode className="w-12 h-12 mx-auto" />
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
                    <span>{copiedCode ? 'Tersalin' : 'Salin'}</span>
                  </button>
                )}
              </div>

              {payMethod === 'QRIS' && isSuperAdmin && showQrisEditor && onSaveSiteSettings && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      Pengaturan Gambar QRIS Real-Time (Super Admin)
                    </span>
                    {draftQrisUrl && (
                      <button
                        type="button"
                        onClick={() => setDraftQrisUrl('')}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Hapus Gambar</span>
                      </button>
                    )}
                  </div>
                  {qrisEditorError && (
                    <p className="text-[11px] text-red-600 dark:text-red-400">{qrisEditorError}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{qrisUploadBusy ? 'Mengompres...' : 'Pilih Foto QRIS'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleQuickQrisUpload}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="text"
                      value={draftQrisNmid}
                      onChange={(e) => setDraftQrisNmid(e.target.value)}
                      placeholder="NMID QRIS"
                      className="flex-1 min-w-[140px] h-8 px-2.5 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                    />
                  </div>
                  <input
                    type="text"
                    value={draftQrisUrl}
                    onChange={(e) => setDraftQrisUrl(e.target.value)}
                    placeholder="Atau tempel URL gambar QRIS (https://...)"
                    className="w-full h-8 px-2.5 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                  />
                  {draftQrisUrl && (
                    <img
                      src={draftQrisUrl}
                      alt="Pratinjau QRIS baru"
                      referrerPolicy="no-referrer"
                      className="w-24 h-24 rounded-lg object-contain bg-white p-1 border border-slate-200"
                    />
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQrisEditor(false)}
                      className="h-8 px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={qrisSaveBusy || qrisUploadBusy}
                      onClick={handleSaveQuickQris}
                      className="h-8 px-3.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-60"
                    >
                      {qrisSaveBusy ? 'Menyimpan...' : 'Simpan QRIS Real-Time'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Upload Bukti Pembayaran Warga */}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Bukti Transfer / Screenshot QRIS (Disarankan)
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

            {lastRefCode && (
              <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-200 space-y-2">
                <div>
                  Pembayaran tercatat dengan kode{' '}
                  <span className="font-mono-num font-bold">{lastRefCode}</span>.
                </div>
                <a
                  href={buildWhatsAppLink(
                    rtWhatsapp,
                    `Halo Bendahara RT 32, saya ${residentName} (${houseBlock}) baru saja melakukan pembayaran iuran ${payMonth} via ${payMethod} sebesar ${formatRupiah(selectedPkg.amount)}. Kode Ref: ${lastRefCode}.`,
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
                              onClick={() => onDeleteCashTransaction(tx.id)}
                              title="Hapus Transaksi"
                              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400"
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
                        <span className="font-mono-num">{pay.month}</span> · {pay.method}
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

      {/* Modal Perbesar QRIS */}
      {qrisZoomOpen && siteSettings.qrisImageUrl && (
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
                  NMID: {siteSettings.qrisNmid || 'ID102003200032'} · {siteSettings.bankAccountName}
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
            <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-center">
              <img
                src={siteSettings.qrisImageUrl}
                alt="QRIS Resmi RT 32"
                referrerPolicy="no-referrer"
                className="w-full max-h-[60vh] object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <a
                href={siteSettings.qrisImageUrl}
                download={`QRIS_${siteSettings.portalName.replace(/\s+/g, '_')}.jpg`}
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
                        {m}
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
