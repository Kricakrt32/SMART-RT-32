import React, { useEffect, useMemo, useState } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import type {
  ActivityEvent,
  ActivityLog,
  Announcement,
  CashTransaction,
  Complaint,
  EmergencyContact,
  ForumPost,
  GuestbookEntry,
  NavTab,
  Poll,
  ResidentRecord,
} from '../types';
import { formatRupiah } from '../utils/format';

interface QuickSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  isAdmin: boolean;
  announcements: Announcement[];
  activities: ActivityEvent[];
  contacts: EmergencyContact[];
  transactions: CashTransaction[];
  complaints: Complaint[];
  forumPosts: ForumPost[];
  polls: Poll[];
  guestbookEntries: GuestbookEntry[];
  activityLogs: ActivityLog[];
  residents: ResidentRecord[];
}

interface SearchHit {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  tab: NavTab;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  isAdmin,
  announcements,
  activities,
  contacts,
  transactions,
  complaints,
  forumPosts,
  polls,
  guestbookEntries,
  activityLogs,
  residents,
}) => {
  const [queryText, setQueryText] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const results = useMemo<SearchHit[]>(() => {
    const q = queryText.trim().toLowerCase();
    const hits: SearchHit[] = [];

    announcements.forEach((a) => {
      if (!q || a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q)) {
        hits.push({
          id: `ann_${a.id}`,
          category: 'Pengumuman',
          title: a.title,
          subtitle: a.content.slice(0, 90),
          tab: 'beranda',
        });
      }
    });

    activities.forEach((act) => {
      if (!q || act.title.toLowerCase().includes(q) || act.location.toLowerCase().includes(q)) {
        hits.push({
          id: `act_${act.id}`,
          category: 'Kegiatan Warga',
          title: act.title,
          subtitle: `${act.eventDate} · ${act.location}`,
          tab: 'beranda',
        });
      }
    });

    contacts.forEach((c) => {
      if (!q || c.name.toLowerCase().includes(q) || c.role.toLowerCase().includes(q) || c.phone.includes(q)) {
        hits.push({
          id: `cnt_${c.id}`,
          category: 'Kontak Darurat',
          title: `${c.name} — ${c.role}`,
          subtitle: `Telp: ${c.phone}`,
          tab: 'beranda',
        });
      }
    });

    transactions.forEach((t) => {
      if (!q || t.title.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)) {
        hits.push({
          id: `tx_${t.id}`,
          category: 'Kas RT',
          title: t.title,
          subtitle: `${t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · ${formatRupiah(t.amount)}`,
          tab: 'keuangan',
        });
      }
    });

    if (isAdmin) {
      residents.forEach((r) => {
        if (!q || r.fullName.toLowerCase().includes(q) || r.houseBlock.toLowerCase().includes(q)) {
          hits.push({
            id: `res_${r.id}`,
            category: 'Kependudukan',
            title: `${r.fullName} · ${r.houseBlock}`,
            subtitle: `${r.familyMembersCount} jiwa · Status: ${r.status.toUpperCase()}`,
            tab: 'kependudukan',
          });
        }
      });
    }

    complaints.forEach((comp) => {
      if (!q || comp.title.toLowerCase().includes(q) || comp.location.toLowerCase().includes(q)) {
        hits.push({
          id: `cmp_${comp.id}`,
          category: 'Pengaduan',
          title: comp.title,
          subtitle: `${comp.location} · Status: ${comp.status}`,
          tab: 'layanan',
        });
      }
    });

    forumPosts.forEach((p) => {
      if (!q || p.title.toLowerCase().includes(q) || p.content.toLowerCase().includes(q)) {
        hits.push({
          id: `frm_${p.id}`,
          category: 'Forum Warga',
          title: p.title,
          subtitle: `${p.authorName} · ${p.replyCount} balasan`,
          tab: 'forum',
        });
      }
    });

    polls.forEach((poll) => {
      if (!q || poll.question.toLowerCase().includes(q)) {
        hits.push({
          id: `pol_${poll.id}`,
          category: 'Voting',
          title: poll.question,
          subtitle: `${poll.totalVotes} suara tercatat`,
          tab: 'forum',
        });
      }
    });

    guestbookEntries.forEach((g) => {
      if (!q || g.visitorName.toLowerCase().includes(q) || g.hostBlock.toLowerCase().includes(q)) {
        hits.push({
          id: `gst_${g.id}`,
          category: 'Buku Tamu',
          title: `${g.visitorName} → ${g.hostName} (${g.hostBlock})`,
          subtitle: `${g.purpose} · ${g.status}`,
          tab: 'buku_tamu',
        });
      }
    });

    activityLogs.forEach((l) => {
      if (!q || l.action.toLowerCase().includes(q) || l.actorName.toLowerCase().includes(q)) {
        hits.push({
          id: `log_${l.id}`,
          category: 'Riwayat Aktivitas',
          title: l.action,
          subtitle: `${l.module} · ${l.actorName}`,
          tab: 'riwayat',
        });
      }
    });

    return hits.slice(0, 16);
  }, [
    queryText,
    isAdmin,
    announcements,
    activities,
    contacts,
    transactions,
    residents,
    complaints,
    forumPosts,
    polls,
    guestbookEntries,
    activityLogs,
  ]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 bg-slate-950/65 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Cari pengumuman, kas RT, penduduk, kontak darurat, pengaduan, forum..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian cepat"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {results.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Tidak ditemukan informasi yang cocok dengan kata kunci &ldquo;{queryText}&rdquo;.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.tab);
                  onClose();
                }}
                className="w-full text-left px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    {item.category}
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {item.subtitle}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
