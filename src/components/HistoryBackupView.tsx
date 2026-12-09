import React, { useMemo, useState } from 'react';
import { CloudUpload, Download, FileSpreadsheet, HardDriveDownload } from 'lucide-react';
import type { ActivityLog, ActivityModule, CloudBackup } from '../types';
import { formatDateTimeID } from '../utils/format';
import {
  exportActivityHistoryExcel,
  exportActivityHistoryPDF,
} from '../utils/exportReports';

interface HistoryBackupViewProps {
  isSignedIn: boolean;
  onRequireLogin: () => void;
  logs: ActivityLog[];
  backups: CloudBackup[];
  autoBackupEnabled: boolean;
  onToggleAutoBackup: (enabled: boolean) => void;
  nextBackupMinutes: number;
  onRunBackupNow: (mode: 'manual' | 'otomatis') => Promise<void>;
  onDownloadJsonArchive: () => void;
}

const MODULE_LABELS: Record<ActivityModule, string> = {
  iuran: 'Iuran Warga',
  kas: 'Kas RT',
  pengumuman: 'Pengumuman',
  pengaduan: 'Pengaduan',
  panik: 'Tombol Panik',
  forum: 'Forum Warga',
  voting: 'Voting',
  buku_tamu: 'Buku Tamu',
  backup: 'Cloud Backup',
};

export const HistoryBackupView: React.FC<HistoryBackupViewProps> = ({
  isSignedIn,
  onRequireLogin,
  logs,
  backups,
  autoBackupEnabled,
  onToggleAutoBackup,
  nextBackupMinutes,
  onRunBackupNow,
  onDownloadJsonArchive,
}) => {
  const [moduleFilter, setModuleFilter] = useState<'all' | ActivityModule>('all');
  const [backingUp, setBackingUp] = useState(false);

  const filteredLogs = useMemo(
    () => logs.filter((l) => moduleFilter === 'all' || l.module === moduleFilter),
    [logs, moduleFilter],
  );

  const handleManualBackup = async () => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setBackingUp(true);
    try {
      await onRunBackupNow('manual');
    } finally {
      setBackingUp(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Export Buttons */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
            Riwayat Aktivitas &amp; Pencadangan Cloud Otomatis
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Ekspor jejak aktivitas warga ke format PDF atau Excel serta kelola pencadangan data cloud berkala.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => exportActivityHistoryPDF(filteredLogs)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={() => exportActivityHistoryExcel(filteredLogs)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor Excel
          </button>
        </div>
      </section>

      {/* Cloud Backup Management */}
      <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Sistem Backup Data Otomatis ke Cloud
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Snapshot terverifikasi checksum tersimpan aman di Firestore Cloud secara berkala.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={autoBackupEnabled}
                onChange={(e) => onToggleAutoBackup(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700"
              />
              Auto-Backup Berkala ({nextBackupMinutes} mnt)
            </label>
            <button
              type="button"
              onClick={onDownloadJsonArchive}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <HardDriveDownload className="w-3.5 h-3.5" />
              Unduh Arsip JSON
            </button>
            <button
              type="button"
              disabled={backingUp}
              onClick={handleManualBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              {backingUp ? 'Mencadangkan...' : 'Backup Cloud Sekarang'}
            </button>
          </div>
        </div>

        {backups.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
            {isSignedIn
              ? 'Belum ada snapshot backup cloud. Klik "Backup Cloud Sekarang" atau tunggu jadwal otomatis.'
              : 'Masuk untuk melihat dan menjalankan pencadangan data cloud.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium">Waktu Backup</th>
                  <th className="py-2 px-3 font-medium">Mode</th>
                  <th className="py-2 px-3 font-medium">Checksum</th>
                  <th className="py-2 pl-3 font-medium text-right">Cakupan Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {backups.map((b) => {
                  const totalRecs = Object.values(b.recordCounts || {}).reduce(
                    (acc, n) => acc + Number(n || 0),
                    0,
                  );
                  return (
                    <tr key={b.id}>
                      <td className="py-2.5 pr-4 font-mono-num text-slate-900 dark:text-slate-100">
                        {formatDateTimeID(b.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 capitalize text-slate-600 dark:text-slate-300">
                        {b.triggerMode} · {b.createdByName}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-emerald-700 dark:text-emerald-400">
                        {b.checksum}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono-num text-slate-700 dark:text-slate-300">
                        {totalRecs} entri
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Activity History Table */}
      <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
            Log Riwayat Aktivitas RT 32
          </h2>
          <select
            aria-label="Filter modul aktivitas"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value as 'all' | ActivityModule)}
            className="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
          >
            <option value="all">Semua Modul</option>
            {Object.entries(MODULE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium">Waktu</th>
                <th className="py-2.5 px-3 font-medium">Modul</th>
                <th className="py-2.5 px-3 font-medium">Pelaku</th>
                <th className="py-2.5 pl-3 font-medium">Aktivitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Belum ada catatan aktivitas pada modul ini.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 text-xs font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTimeID(log.createdAt)}
                    </td>
                    <td className="py-3 px-3 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {MODULE_LABELS[log.module] || log.module}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {log.actorName}
                    </td>
                    <td className="py-3 pl-3">
                      <div className="text-sm text-slate-900 dark:text-slate-100">{log.action}</div>
                      {log.detail && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {log.detail}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
