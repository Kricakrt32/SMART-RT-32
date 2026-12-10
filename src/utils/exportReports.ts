import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { ActivityLog, CashTransaction, DuesPayment, ResidentRecord } from '../types';
import { formatDateTimeID, formatMonthLabel, formatRupiah } from './format';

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

