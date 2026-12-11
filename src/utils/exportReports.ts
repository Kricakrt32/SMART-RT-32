import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  ActivityLog,
  CashTransaction,
  DuesPayment,
  PopulationStats,
  ResidentRecord,
} from '../types';
import { formatDateTimeID, formatMonthLabel, formatRupiah, getCurrentMonthKey } from './format';

const CATEGORY_LABEL: Record<string, string> = {
  iuran_warga: 'Iuran Warga',
  sumbangan: 'Sumbangan',
  keamanan: 'Keamanan',
  kebersihan: 'Kebersihan',
  sosial: 'Sosial',
  fasilitas: 'Perawatan Fasilitas',
  kegiatan: 'Kegiatan Warga',
};

const DUES_LABEL: Record<string, string> = {
  paket_lengkap: 'Paket Lengkap Bulanan',
  keamanan: 'Iuran Keamanan & Ronda',
  kebersihan: 'Iuran Kebersihan & Sampah',
  kas_sosial: 'Kas Sosial & Kematian',
};

export function exportDuesReceiptPDF(payment: DuesPayment, portalName = 'WEB SMART RT 32'): void {
  const brand = portalName.trim() || 'WEB SMART RT 32';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 148, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('KWITANSI PEMBAYARAN DIGITAL', 12, 13);
  doc.setFontSize(9);
  doc.text(`${brand.toUpperCase()} · RUKUN TETANGGA 32`, 12, 20);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(`Kode Referensi : ${payment.referenceCode}`, 12, 40);
  doc.text(`Nama Warga     : ${payment.residentName}`, 12, 47);
  doc.text(`Blok Rumah     : ${payment.houseBlock}`, 12, 54);
  doc.text(`Periode Iuran  : ${formatMonthLabel(payment.month)}`, 12, 61);
  doc.text(`Jenis Iuran    : ${DUES_LABEL[payment.category] || payment.category}`, 12, 68);
  doc.text(`Metode         : ${payment.method}`, 12, 75);
  doc.text(`Status         : ${payment.status.toUpperCase()}`, 12, 82);
  doc.text(`Waktu Catat    : ${formatDateTimeID(payment.createdAt)}`, 12, 89);

  doc.setDrawColor(203, 213, 225);
  doc.line(12, 97, 136, 97);

  doc.setFontSize(13);
  doc.setTextColor(4, 120, 87);
  doc.text(`Nominal Dibayarkan: ${formatRupiah(payment.amount)}`, 12, 108);

  if (payment.note) {
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Catatan: ${payment.note}`, 12, 118);
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Dokumen diterbitkan otomatis oleh sistem transparansi kas ${brand}.`, 12, 195);

  doc.save(`Kwitansi_RT32_${payment.referenceCode}.pdf`);
}

export function exportMonthlyFinancePDF(
  monthKey: string,
  transactions: CashTransaction[],
  portalName = 'WEB SMART RT 32',
): void {
  const brand = (portalName.trim() || 'WEB SMART RT 32').toUpperCase();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const monthLabel = formatMonthLabel(monthKey);

  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const netBalance = totalIncome - totalExpense;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(`LAPORAN KEUANGAN BULANAN — ${brand}`, 14, 13);
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Periode: ${monthLabel} | Dicetak: ${formatDateTimeID(new Date())}`, 14, 20);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.text(`Total Pemasukan      : ${formatRupiah(totalIncome)}`, 14, 36);
  doc.text(`Total Pengeluaran    : ${formatRupiah(totalExpense)}`, 14, 42);
  doc.text(`Saldo Bersih Periode : ${formatRupiah(netBalance)}`, 14, 48);

  const rows = transactions.map((t, index) => [
    String(index + 1),
    formatDateTimeID(t.createdAt),
    t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
    CATEGORY_LABEL[t.category] || t.category,
    t.title,
    formatRupiah(t.amount),
    t.recordedByName,
  ]);

  autoTable(doc, {
    startY: 55,
    head: [['No', 'Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Nominal', 'Petugas']],
    body: rows.length ? rows : [['-', '-', '-', '-', 'Belum ada transaksi pada periode ini', '-', '-']],
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [6, 78, 59] },
  });

  doc.save(`Laporan_Keuangan_RT32_${monthKey}.pdf`);
}

export function exportMonthlyFinanceExcel(
  monthKey: string,
  transactions: CashTransaction[],
): void {
  const rows = transactions.map((t, idx) => ({
    No: idx + 1,
    Periode: monthKey,
    Tanggal: formatDateTimeID(t.createdAt),
    Jenis: t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
    Kategori: CATEGORY_LABEL[t.category] || t.category,
    Judul: t.title,
    Deskripsi: t.description || '',
    Nominal_IDR: t.amount,
    Dicatat_Oleh: t.recordedByName,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Kas RT 32');
  XLSX.writeFile(wb, `Laporan_Keuangan_RT32_${monthKey}.xlsx`);
}

export function exportActivityHistoryPDF(
  logs: ActivityLog[],
  portalName = 'WEB SMART RT 32',
): void {
  const brand = (portalName.trim() || 'WEB SMART RT 32').toUpperCase();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(`RIWAYAT AKTIVITAS WARGA — ${brand}`, 14, 13);
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Dicetak: ${formatDateTimeID(new Date())} | Total Catatan: ${logs.length}`, 14, 20);

  const rows = logs.map((l, idx) => [
    String(idx + 1),
    formatDateTimeID(l.createdAt),
    l.module.toUpperCase(),
    l.actorName,
    l.action,
    l.detail || '-',
  ]);

  autoTable(doc, {
    startY: 32,
    head: [['No', 'Waktu', 'Modul', 'Pelaku', 'Aktivitas', 'Detail']],
    body: rows.length ? rows : [['-', '-', '-', '-', 'Belum ada riwayat aktivitas', '-']],
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42] },
  });

  doc.save(`Riwayat_Aktivitas_RT32_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportActivityHistoryExcel(logs: ActivityLog[]): void {
  const rows = logs.map((l, idx) => ({
    No: idx + 1,
    Waktu: formatDateTimeID(l.createdAt),
    Modul: l.module,
    Pelaku: l.actorName,
    Aktivitas: l.action,
    Detail: l.detail || '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Riwayat Aktivitas');
  XLSX.writeFile(wb, `Riwayat_Aktivitas_RT32_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportResidentsPDF(
  residents: ResidentRecord[],
  portalName = 'WEB SMART RT 32',
): void {
  const brand = (portalName.trim() || 'WEB SMART RT 32').toUpperCase();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text(`DATA KEPENDUDUKAN WARGA — ${brand}`, 14, 13);
  doc.setFontSize(9.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`Dicetak: ${formatDateTimeID(new Date())} | Total Catatan KK/Warga: ${residents.length}`, 14, 20);

  const rows = residents.map((r, idx) => [
    String(idx + 1),
    r.fullName,
    r.houseBlock,
    String(r.familyMembersCount),
    r.residentType === 'tetap' ? 'Warga Tetap' : 'Kontrak',
    r.status.toUpperCase(),
    r.notes || '-',
  ]);

  autoTable(doc, {
    startY: 32,
    head: [['No', 'Nama Kepala / Warga', 'Blok', 'Jiwa', 'Jenis', 'Status', 'Catatan']],
    body: rows.length ? rows : [['-', '-', '-', '-', '-', '-', 'Belum ada data warga tercatat']],
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [6, 78, 59] },
  });

  doc.save(`Data_Penduduk_RT32_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportResidentsExcel(residents: ResidentRecord[]): void {
  const rows = residents.map((r, idx) => ({
    No: idx + 1,
    Nama_Lengkap: r.fullName,
    Blok_Rumah: r.houseBlock,
    No_KK_Label: r.kkNumber || '',
    Jumlah_Jiwa: r.familyMembersCount,
    Jenis_Warga: r.residentType,
    Status_Huni: r.status,
    Telepon: r.phone || '',
    Catatan: r.notes || '',
    Diperbarui: formatDateTimeID(r.updatedAt),
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Penduduk RT 32');
  XLSX.writeFile(wb, `Data_Penduduk_RT32_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export interface ExecutiveSummaryPDFInput {
  portalName?: string;
  portalTagline?: string;
  monthKey?: string;
  netCashBalance: number;
  transactions: CashTransaction[];
  duesPayments: DuesPayment[];
  populationStats: PopulationStats;
  residents?: ResidentRecord[];
  includeResidentDetails?: boolean;
  printedByName?: string;
  leadershipNames?: {
    ketuaRt?: string;
    sekretaris?: string;
    bendahara?: string;
  };
}

interface JsPDFWithAutoTable {
  lastAutoTable?: { finalY?: number };
}

function getAutoTableY(doc: jsPDF, fallback: number): number {
  const finalY = (doc as unknown as JsPDFWithAutoTable).lastAutoTable?.finalY;
  return typeof finalY === 'number' ? finalY : fallback;
}

function drawSectionHeading(doc: jsPDF, title: string, y: number): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(6, 78, 59);
  doc.text(title, 14, y);
  doc.setDrawColor(6, 78, 59);
  doc.setLineWidth(0.5);
  doc.line(14, y + 2, 196, y + 2);
  doc.setLineWidth(0.2);
  return y + 7;
}

function drawMetricBox(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: string,
  subtext: string,
  accentRgb: [number, number, number],
): void {
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(x, y, w, h, 2, 2, 'FD');

  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.rect(x, y + 2, 1.5, h - 4, 'F');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(label, x + 5, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text(value, x + 5, y + 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(subtext, x + 5, y + 16);
}

export function exportExecutiveSummaryPDF(input: ExecutiveSummaryPDFInput): void {
  const brand = (input.portalName?.trim() || 'WEB SMART RT 32').toUpperCase();
  const tagline = input.portalTagline?.trim() || 'Portal Transparansi Keuangan & Kependudukan RT 32';
  const monthKey = input.monthKey || getCurrentMonthKey();
  const monthLabel = formatMonthLabel(monthKey);
  const now = new Date();
  const printedAt = formatDateTimeID(now);
  const printedBy = input.printedByName?.trim() || 'Pengunjung / Warga RT 32';
  const includeDetails = Boolean(input.includeResidentDetails);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageHeight = doc.internal.pageSize.getHeight();
  const safeBottom = pageHeight - 20;

  const ensureSpace = (currentY: number, neededHeight: number): number => {
    if (currentY + neededHeight > safeBottom) {
      doc.addPage();
      return 18;
    }
    return currentY;
  };

  // --- Executive Header Banner ---
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setFillColor(217, 119, 6);
  doc.rect(0, 34, 210, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  doc.text('LAPORAN RINGKASAN KEUANGAN & KEPENDUDUKAN', 14, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(209, 250, 229);
  doc.text(`${brand} - ${tagline}`, 14, 20);

  doc.setFontSize(8.2);
  doc.setTextColor(226, 232, 240);
  doc.text(`Periode Laporan: ${monthLabel}  |  Dicetak: ${printedAt}  |  Oleh: ${printedBy}`, 14, 28);

  let y = 44;

  // --- BAGIAN I: RINGKASAN KEUANGAN & IURAN RT ---
  y = drawSectionHeading(doc, `BAGIAN I. RINGKASAN KEUANGAN & KAS RT (${monthLabel.toUpperCase()})`, y);

  const monthTransactions = input.transactions.filter((t) => t.month === monthKey);
  const monthIncome = monthTransactions
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);
  const monthExpense = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);
  const monthNet = monthIncome - monthExpense;

  const allIncomeCount = input.transactions.filter((t) => t.type === 'income').length;
  const allExpenseCount = input.transactions.filter((t) => t.type === 'expense').length;

  const boxW = 89;
  const boxH = 19;
  drawMetricBox(
    doc,
    14,
    y,
    boxW,
    boxH,
    'Saldo Kas Bersih Total (Keseluruhan)',
    formatRupiah(input.netCashBalance),
    `Total ${allIncomeCount} pemasukan & ${allExpenseCount} pengeluaran tercatat`,
    input.netCashBalance >= 0 ? [6, 78, 59] : [185, 28, 28],
  );
  drawMetricBox(
    doc,
    107,
    y,
    boxW,
    boxH,
    `Surplus / Defisit Periode (${monthLabel})`,
    `${monthNet >= 0 ? '+' : ''}${formatRupiah(monthNet)}`,
    `${monthTransactions.length} mutasi kas pada bulan ${monthLabel}`,
    monthNet >= 0 ? [5, 150, 105] : [217, 119, 6],
  );
  y += boxH + 3.5;

  drawMetricBox(
    doc,
    14,
    y,
    boxW,
    boxH,
    `Total Pemasukan (${monthLabel})`,
    `+${formatRupiah(monthIncome)}`,
    `${monthTransactions.filter((t) => t.type === 'income').length} transaksi masuk`,
    [16, 185, 129],
  );
  drawMetricBox(
    doc,
    107,
    y,
    boxW,
    boxH,
    `Total Pengeluaran (${monthLabel})`,
    `-${formatRupiah(monthExpense)}`,
    `${monthTransactions.filter((t) => t.type === 'expense').length} transaksi keluar`,
    [217, 119, 6],
  );
  y += boxH + 6;

  // Dues breakdown for the period (only shown if dues rows exist)
  const monthDues = input.duesPayments.filter((d) => d.month === monthKey);
  if (monthDues.length > 0) {
    const verifiedDues = monthDues.filter((d) => d.status === 'verified');
    const pendingDues = monthDues.filter((d) => d.status === 'pending');
    const rejectedDues = monthDues.filter((d) => d.status === 'rejected');

    const sumAmt = (arr: DuesPayment[]) => arr.reduce((s, d) => s + d.amount, 0);

    y = ensureSpace(y, 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      includeDetails
        ? `Rekapitulasi Iuran Warga Periode ${monthLabel}`
        : `Rekapitulasi Iuran Pribadi Anda Periode ${monthLabel}`,
      14,
      y,
    );

    autoTable(doc, {
      startY: y + 2.5,
      margin: { left: 14, right: 14 },
      head: [['Status Verifikasi Iuran', 'Jumlah Transaksi', 'Total Nominal']],
      body: [
        ['Terverifikasi Lunas', `${verifiedDues.length} setoran`, formatRupiah(sumAmt(verifiedDues))],
        ['Menunggu Verifikasi', `${pendingDues.length} setoran`, formatRupiah(sumAmt(pendingDues))],
        ['Ditolak', `${rejectedDues.length} setoran`, formatRupiah(sumAmt(rejectedDues))],
      ],
      styles: { fontSize: 8.2, cellPadding: 2.2 },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
      columnStyles: {
        1: { halign: 'center', cellWidth: 38 },
        2: { halign: 'right', cellWidth: 46 },
      },
    });
    y = getAutoTableY(doc, y + 28) + 6;
  }

  // Cash transactions ledger table for selected month
  y = ensureSpace(y, 34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Rincian Mutasi Kas RT (${monthLabel})`, 14, y);

  const txRows = monthTransactions.map((t, idx) => [
    String(idx + 1),
    formatDateTimeID(t.createdAt),
    t.type === 'income' ? 'Masuk' : 'Keluar',
    CATEGORY_LABEL[t.category] || t.category,
    t.title,
    `${t.type === 'income' ? '+' : '-'}${formatRupiah(t.amount)}`,
    t.recordedByName,
  ]);

  autoTable(doc, {
    startY: y + 2.5,
    margin: { left: 14, right: 14 },
    head: [['No', 'Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Nominal', 'Petugas']],
    body: txRows.length
      ? txRows
      : [['-', '-', '-', '-', `Belum ada mutasi kas tercatat pada ${monthLabel}`, '-', '-']],
    styles: { fontSize: 7.8, cellPadding: 2.1 },
    headStyles: { fillColor: [6, 78, 59], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      2: { halign: 'center', cellWidth: 16 },
      5: { halign: 'right', cellWidth: 28 },
    },
  });
  y = getAutoTableY(doc, y + 28) + 9;

  // --- BAGIAN II: RINGKASAN KEPENDUDUKAN REAL-TIME ---
  y = ensureSpace(y, 62);
  y = drawSectionHeading(doc, 'BAGIAN II. RINGKASAN KEPENDUDUKAN REAL-TIME RT 32', y);

  const pop = input.populationStats;
  drawMetricBox(
    doc,
    14,
    y,
    boxW,
    boxH,
    'Total Penduduk Aktif',
    `${pop.totalActiveResidents} jiwa`,
    `Sinkron real-time · ${pop.updatedByName || 'Pengurus RT 32'}`,
    [6, 78, 59],
  );
  drawMetricBox(
    doc,
    107,
    y,
    boxW,
    boxH,
    'Kepala Keluarga (KK) Aktif',
    `${pop.totalHouseholds} KK`,
    'Seluruh blok hunian lingkungan RT 32',
    [15, 23, 42],
  );
  y += boxH + 3.5;

  drawMetricBox(
    doc,
    14,
    y,
    boxW,
    boxH,
    'Akumulasi Penambahan Penduduk',
    `+${pop.totalAdded} jiwa`,
    'Warga baru & tambahan anggota keluarga',
    [16, 185, 129],
  );
  drawMetricBox(
    doc,
    107,
    y,
    boxW,
    boxH,
    'Akumulasi Pengurangan / Pindah',
    `-${pop.totalRemoved} jiwa`,
    'Mutasi pindah keluar / meninggal dunia',
    [217, 119, 6],
  );
  y += boxH + 4;

  if (pop.lastActionNote) {
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(14, y, 182, 8, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    const noteText = `Catatan Mutasi Terakhir: ${pop.lastActionNote}`;
    doc.text(noteText.length > 105 ? `${noteText.slice(0, 102)}...` : noteText, 17, y + 5.2);
    y += 12;
  } else {
    y += 2;
  }

  // Admin-only detailed resident composition & directory (respecting PII isolation)
  const residents = input.residents || [];
  if (includeDetails && residents.length > 0) {
    const activeTetap = residents.filter((r) => r.status === 'aktif' && r.residentType === 'tetap');
    const activeKontrak = residents.filter((r) => r.status === 'aktif' && r.residentType === 'kontrak');
    const movedList = residents.filter((r) => r.status === 'pindah');
    const deceasedList = residents.filter((r) => r.status === 'meninggal');
    const sumMembers = (list: ResidentRecord[]) => list.reduce((s, r) => s + r.familyMembersCount, 0);

    y = ensureSpace(y, 38);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text('Komposisi & Status Kependudukan (Buku Induk Pengurus)', 14, y);

    autoTable(doc, {
      startY: y + 2.5,
      margin: { left: 14, right: 14 },
      head: [['Kategori Warga', 'Jumlah KK / Catatan', 'Total Jiwa']],
      body: [
        ['Warga Tetap (Aktif Tinggal)', `${activeTetap.length} KK`, `${sumMembers(activeTetap)} jiwa`],
        ['Warga Kontrak (Aktif Tinggal)', `${activeKontrak.length} KK`, `${sumMembers(activeKontrak)} jiwa`],
        ['Status Pindah Keluar', `${movedList.length} KK`, `${sumMembers(movedList)} jiwa`],
        ['Status Meninggal Dunia', `${deceasedList.length} catatan`, `${sumMembers(deceasedList)} jiwa`],
      ],
      styles: { fontSize: 8.2, cellPadding: 2.2 },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
      columnStyles: {
        1: { halign: 'center', cellWidth: 42 },
        2: { halign: 'right', cellWidth: 36 },
      },
    });
    y = getAutoTableY(doc, y + 32) + 6;

    y = ensureSpace(y, 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`Daftar Kepala Keluarga & Warga Tercatat (${residents.length} Catatan)`, 14, y);

    const resRows = residents.map((r, idx) => [
      String(idx + 1),
      r.fullName,
      r.houseBlock,
      String(r.familyMembersCount),
      r.residentType === 'tetap' ? 'Tetap' : 'Kontrak',
      r.status.toUpperCase(),
      r.notes || '-',
    ]);

    autoTable(doc, {
      startY: y + 2.5,
      margin: { left: 14, right: 14 },
      head: [['No', 'Nama Kepala / Warga', 'Blok', 'Jiwa', 'Jenis', 'Status', 'Catatan']],
      body: resRows,
      styles: { fontSize: 7.8, cellPadding: 2.1 },
      headStyles: { fillColor: [6, 78, 59], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 9 },
        2: { cellWidth: 20 },
        3: { halign: 'center', cellWidth: 12 },
        4: { halign: 'center', cellWidth: 18 },
        5: { halign: 'center', cellWidth: 22 },
      },
    });
    y = getAutoTableY(doc, y + 28) + 9;
  } else {
    y = ensureSpace(y, 18);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, y, 182, 12, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      includeDetails
        ? 'Belum ada catatan KK/warga di buku induk pengurus; statistik di atas bersumber dari ringkasan real-time.'
        : 'Catatan Privasi: Daftar nama & data rinci KK bersifat terbatas bagi pengurus RT 32. Laporan publik menampilkan statistik agregat.',
      17,
      y + 7.2,
    );
    y += 18;
  }

  // --- BAGIAN III: PENGESAHAN PENGURUS RT 32 ---
  y = ensureSpace(y, 46);
  y = drawSectionHeading(doc, 'BAGIAN III. PENGESAHAN PENGURUS RT 32', y);

  const dateFormatted = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(now);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Lingkungan RT 32 · Kricak, ${dateFormatted}`, 14, y + 1);

  const sigTop = y + 8;
  const cols = [
    {
      role: 'Ketua RT 32',
      name: input.leadershipNames?.ketuaRt?.trim() || '.................................',
      x: 42,
    },
    {
      role: 'Sekretaris RT 32',
      name: input.leadershipNames?.sekretaris?.trim() || '.................................',
      x: 105,
    },
    {
      role: 'Bendahara RT 32',
      name: input.leadershipNames?.bendahara?.trim() || '.................................',
      x: 168,
    },
  ];

  cols.forEach((col) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Mengetahui / Pengurus,', col.x, sigTop, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(col.role, col.x, sigTop + 4.5, { align: 'center' });

    doc.setDrawColor(148, 163, 184);
    doc.line(col.x - 24, sigTop + 22, col.x + 24, sigTop + 22);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(col.name, col.x, sigTop + 26.5, { align: 'center' });
  });

  // --- Page Numbers & Footers across every page ---
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 13, 196, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`${brand} · Laporan Ringkasan Keuangan & Kependudukan (${monthLabel})`, 14, pageHeight - 8);
    doc.text(`Halaman ${i} dari ${totalPages}`, 196, pageHeight - 8, { align: 'right' });
  }

  doc.save(`Laporan_Ringkasan_RT32_${monthKey}.pdf`);
}


