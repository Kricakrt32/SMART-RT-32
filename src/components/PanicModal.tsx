import React, { useEffect, useState } from 'react';
import { AlertOctagon, MessageCircle, ShieldAlert, X } from 'lucide-react';
import type { EmergencyType } from '../types';
import { buildWhatsAppLink } from '../utils/format';

interface PanicModalProps {
  isOpen: boolean;
  onClose: () => void;
  isSignedIn: boolean;
  onRequireLogin: () => void;
  rtWhatsapp: string;
  residentName: string;
  houseBlock: string;
  onTriggerPanic: (type: EmergencyType, message: string) => Promise<boolean>;
}

const EMERGENCY_OPTIONS: { value: EmergencyType; label: string }[] = [
  { value: 'keamanan', label: 'Keamanan / Kriminalitas' },
  { value: 'medis', label: 'Darurat Medis / Ambulans' },
  { value: 'kebakaran', label: 'Kebakaran' },
  { value: 'bencana', label: 'Bencana Alam / Banjir' },
  { value: 'darurat_umum', label: 'Darurat Lainnya' },
];

export const PanicModal: React.FC<PanicModalProps> = ({
  isOpen,
  onClose,
  isSignedIn,
  onRequireLogin,
  rtWhatsapp,
  residentName,
  houseBlock,
  onTriggerPanic,
}) => {
  const [emergencyType, setEmergencyType] = useState<EmergencyType>('keamanan');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sentAlertUrl, setSentAlertUrl] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSentAlertUrl('');
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onClose();
      onRequireLogin();
      return;
    }
    setSending(true);
    try {
      const ok = await onTriggerPanic(emergencyType, message.trim());
      if (ok) {
        const waText = `[DARURAT PANIK RT 32]\nPelapor: ${residentName} (${houseBlock})\nJenis: ${emergencyType.toUpperCase()}\nCatatan: ${message.trim() || 'Mohon bantuan segera ke lokasi.'}`;
        setSentAlertUrl(buildWhatsAppLink(rtWhatsapp, waText));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-red-300 dark:border-red-900 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-red-600 text-white">
          <div className="flex items-center gap-2.5">
            <AlertOctagon className="w-5 h-5 shrink-0" />
            <h2 className="text-base font-bold">Tombol Panik Darurat RT 32</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSentAlertUrl('');
              onClose();
            }}
            aria-label="Tutup dialog panik"
            className="p-1.5 rounded-lg hover:bg-red-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {sentAlertUrl ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200 space-y-1">
                <p className="font-semibold">Sinyal Darurat Terkirim ke Pengurus RT 32</p>
                <p className="text-xs">
                  Laporan darurat Anda sudah tercatat real-time di panel siaga Pengurus RT & Pos Kamling.
                </p>
              </div>
              <a
                href={sentAlertUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Kirim Peringatan Langsung via WhatsApp
              </a>
              <button
                type="button"
                onClick={() => {
                  setSentAlertUrl('');
                  setMessage('');
                  onClose();
                }}
                className="w-full px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Gunakan tombol ini hanya untuk situasi mendesak yang membutuhkan respon cepat Ketua RT, Pengurus, atau Petugas Keamanan.
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Jenis Kondisi Darurat
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {EMERGENCY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setEmergencyType(opt.value)}
                      className={`text-left px-3.5 py-2.5 text-sm rounded-lg border transition-colors ${
                        emergencyType === opt.value
                          ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 font-medium'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Detail Lokasi / Situasi Singkat
                </label>
                <textarea
                  rows={2}
                  maxLength={350}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={`Lokasi: ${houseBlock}. Jelaskan situasi singkat...`}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <button
                type="submit"
                disabled={sending}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 transition-colors"
              >
                <ShieldAlert className="w-4 h-4" />
                {sending
                  ? 'Mengirim Sinyal Darurat...'
                  : isSignedIn
                    ? 'KIRIM SINYAL DARURAT SEKARANG'
                    : 'Masuk untuk Mengirim Sinyal Darurat'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
