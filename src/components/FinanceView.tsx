import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  Receipt,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import type {
  CashCategory,
  CashTransaction,
  CashType,
  DuesCategory,
  DuesPayment,
  PaymentMethod,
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
import { FinanceCharts } from './FinanceCharts';

interface FinanceViewProps {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isSignedIn: boolean;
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
  }) => Promise<string>;
  onVerifyDuesPayment: (
    payment: DuesPayment,
    decision: 'verified' | 'rejected',
  ) => Promise<void>;
  onDeleteDuesPayment: (id: string) => Promise<void>;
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
  siteSettings,
  onRequireLogin,
  rtWhatsapp,
  residentName,
  houseBlock,
  duesPayments,
  transactions,
  onSubmitDuesPayment,
  onVerifyDuesPayment,
  onDeleteDuesPayment,
  onAddCashTransaction,
  onUpdateCashTransaction,
  onDeleteCashTransaction,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey());
  const [payCategory, setPayCategory] = useState<DuesCategory>('paket_lengkap');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('QRIS');
  const [payMonth, setPayMonth] = useState(getCurrentMonthKey());
  const [payNote, setPayNote] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);
  const [lastRefCode, setLastRefCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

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
      });
      if (refCode) {
        setLastRefCode(refCode);
        setPayNote('');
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
            onClick={() => exportMonthlyFinancePDF(selectedMonth, monthSummary.allInMonth)}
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

            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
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
              </div>
              {payMethod === 'QRIS' ? (
                <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-900 shrink-0">
                  <QrCode className="w-12 h-12" />
                </div>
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
              disabled={submittingPay}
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
        <div>
          <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
            {isAdmin ? 'Verifikasi & Riwayat Pembayaran Iuran Warga' : 'Riwayat & Kwitansi Pembayaran Iuran Saya'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isAdmin
              ? 'Verifikasi setoran masuk untuk langsung mencatat pemasukan ke Buku Kas RT secara real-time'
              : 'Unduh kwitansi digital resmi (PDF) untuk setiap pembayaran Anda'}
          </p>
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
        ) : duesPayments.length === 0 ? (
          <p className="py-6 text-sm text-slate-500 dark:text-slate-400">
            Belum ada riwayat pembayaran iuran tercatat.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Referensi &amp; Warga</th>
                  <th className="py-2.5 px-3 font-medium whitespace-nowrap">Bulan &amp; Metode</th>
                  <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Nominal</th>
                  <th className="py-2.5 pl-3 font-medium text-right whitespace-nowrap">Status &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {duesPayments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="py-3 pr-4 align-middle">
                      <div className="font-mono-num text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {pay.referenceCode}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {pay.residentName} · {pay.houseBlock}
                      </div>
                    </td>
                    <td className="py-3 px-3 align-middle text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <span className="font-mono-num">{pay.month}</span> · {pay.method}
                    </td>
                    <td className="py-3 px-3 align-middle text-right font-mono-num font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatRupiah(pay.amount)}
                    </td>
                    <td className="py-3 pl-3 align-middle text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <span
                          className={`text-xs font-medium whitespace-nowrap ${
                            pay.status === 'verified'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : pay.status === 'rejected'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {STATUS_LABEL[pay.status]}
                        </span>
                        <button
                          type="button"
                          onClick={() => exportDuesReceiptPDF(pay)}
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
                        {(isSuperAdmin || isAdmin) && (
                          <button
                            type="button"
                            disabled={busyVerifyId === pay.id}
                            onClick={async () => {
                              setBusyVerifyId(pay.id);
                              try {
                                await onDeleteDuesPayment(pay.id);
                              } finally {
                                setBusyVerifyId(null);
                              }
                            }}
                            title="Hapus Catatan Iuran"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 disabled:opacity-50 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
