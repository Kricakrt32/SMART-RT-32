import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { ActivityLog, CashTransaction } from '../types';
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

export function exportMonthlyFinancePDF(
  monthKey: string,
  transactions: CashTransaction[],
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const monthLabel = formatMonthLabel(monthKey);

  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);
  const netBalance = totalIncome - totalExpense;

  doc.setFontSize(16);
  doc.text('LAPORAN KEUANGAN BULANAN — WEB SMART RT 32', 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(`Periode: ${monthLabel} | Dicetak: ${formatDateTimeID(new Date())}`, 14, 25);

  doc.setTextColor(20);
  doc.setFontSize(11);
  doc.text(`Total Pemasukan : ${formatRupiah(totalIncome)}`, 14, 34);
  doc.text(`Total Pengeluaran : ${formatRupiah(totalExpense)}`, 14, 40);
  doc.text(`Saldo Bersih Periode : ${formatRupiah(netBalance)}`, 14, 46);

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
    startY: 53,
    head: [['No', 'Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Nominal', 'Petugas']],
    body: rows.length ? rows : [['-', '-', '-', '-', 'Belum ada transaksi pada periode ini', '-', '-']],
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [4, 120, 87] },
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

export function exportActivityHistoryPDF(logs: ActivityLog[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFontSize(16);
  doc.text('RIWAYAT AKTIVITAS WARGA — WEB SMART RT 32', 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(`Dicetak: ${formatDateTimeID(new Date())} | Total Catatan: ${logs.length}`, 14, 25);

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
