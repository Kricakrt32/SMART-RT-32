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
  portalName?: string;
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
  kependudukan: 'Kependudukan',
  pengaturan: 'Pengaturan Portal',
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
  portalName = 'WEB SMART RT 32',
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
        <div className="min-w-0">
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 leading-tight">
            Riwayat Aktivitas &amp; Pencadangan Cloud Otomatis
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Ekspor jejak aktivitas warga ke format PDF atau Excel serta kelola pencadangan data cloud berkala.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => exportActivityHistoryPDF(filteredLogs, portalName)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 leading-none"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Ekspor PDF</span>
          </button>
          <button
            type="button"
            onClick={() => exportActivityHistoryExcel(filteredLogs)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0 leading-none"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </section>

      {/* Cloud Backup Management */}
      <section className="bg-white dark:bg-[#0D131F] border border-slate-200/90 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
              Sistem Backup Data Otomatis ke Cloud
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Snapshot terverifikasi checksum tersimpan aman di Firestore Cloud secara berkala.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <label className="inline-flex items-center gap-2 h-9 px-3 text-xs rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 leading-none">
              <input
                type="checkbox"
                checked={autoBackupEnabled}
                onChange={(e) => onToggleAutoBackup(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700"
              />
              <span>Auto-Backup Berkala ({nextBackupMinutes} mnt)</span>
            </label>
            <button
              type="button"
              onClick={onDownloadJsonArchive}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 leading-none"
            >
              <HardDriveDownload className="w-3.5 h-3.5 shrink-0" />
              <span>Unduh Arsip JSON</span>
            </button>
            <button
              type="button"
              disabled={backingUp}
              onClick={handleManualBackup}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#064E3B] text-white hover:bg-[#065F46] disabled:opacity-60 whitespace-nowrap shrink-0 leading-none"
            >
              <CloudUpload className="w-3.5 h-3.5 shrink-0" />
              <span>{backingUp ? 'Mencadangkan...' : 'Backup Cloud Sekarang'}</span>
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
            <table className="w-full min-w-[560px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium whitespace-nowrap">Waktu Backup</th>
                  <th className="py-2 px-3 font-medium whitespace-nowrap">Mode</th>
                  <th className="py-2 px-3 font-medium whitespace-nowrap">Checksum</th>
                  <th className="py-2 pl-3 font-medium text-right whitespace-nowrap">Cakupan Data</th>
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
                      <td className="py-2.5 pr-4 font-mono-num text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatDateTimeID(b.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 capitalize text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {b.triggerMode} · {b.createdByName}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {b.checksum}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono-num text-slate-700 dark:text-slate-300 whitespace-nowrap">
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
          <h2 className="font-editorial text-xl font-semibold text-slate-900 dark:text-slate-50 min-w-0">
            Log Riwayat Aktivitas RT 32
          </h2>
          <select
            aria-label="Filter modul aktivitas"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value as 'all' | ActivityModule)}
            className="h-9 px-3 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 shrink-0"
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
          <table className="w-full min-w-[600px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-medium whitespace-nowrap">Waktu</th>
                <th className="py-2.5 px-3 font-medium whitespace-nowrap">Modul</th>
                <th className="py-2.5 px-3 font-medium whitespace-nowrap">Pelaku</th>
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
                    <td className="py-3 pr-4 align-top text-xs font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTimeID(log.createdAt)}
                    </td>
                    <td className="py-3 px-3 align-top text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {MODULE_LABELS[log.module] || log.module}
                    </td>
                    <td className="py-3 px-3 align-top text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {log.actorName}
                    </td>
                    <td className="py-3 pl-3 align-top min-w-[240px]">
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
