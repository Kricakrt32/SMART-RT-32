import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpenCheck,
  History,
  Home,
  LogIn,
  Menu,
  MessageSquareWarning,
  MessagesSquare,
  Moon,
  Search,
  ShieldAlert,
  Sun,
  SunMoon,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';
import type {
  ActivityCategory,
  ActivityEvent,
  ActivityLog,
  ActivityModule,
  Announcement,
  AnnouncementPriority,
  CashCategory,
  CashTransaction,
  CashType,
  CloudBackup,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  ContactCategory,
  DuesCategory,
  DuesPayment,
  EmergencyContact,
  EmergencyType,
  ForumCategory,
  ForumPost,
  ForumReply,
  ForumStatus,
  GuestbookEntry,
  NavTab,
  PanicAlert,
  PaymentMethod,
  PaymentStatus,
  Poll,
  PopulationStats,
  ResidentChangeType,
  ResidentRecord,
  ResidentStatus,
  ResidentType,
  SiteSettings,
  StaffInvite,
  StaffMarker,
  StaffPosition,
  ThemePreference,
  ToastNotice,
  UserPrivate,
  UserPublic,
} from './types';
import {
  DEFAULT_POPULATION_STATS,
  DEFAULT_SITE_SETTINGS,
  INITIAL_ACTIVITIES,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CASH,
  INITIAL_CONTACTS,
  INITIAL_FORUM,
  INITIAL_LOGS,
  INITIAL_POLLS,
} from './data/seedData';
import {
  clampText,
  computeSimpleChecksum,
  formatDateTimeID,
  generateSafeId,
  getCurrentMonthKey,
  toDateObj,
} from './utils/format';
import { exportExecutiveSummaryPDF } from './utils/exportReports';
import { AuthModal, type LoginMode } from './components/AuthModal';
import { QuickSearchModal } from './components/QuickSearchModal';
import { PanicModal } from './components/PanicModal';
import { HomeView } from './components/HomeView';
import { FinanceView } from './components/FinanceView';
import { ComplaintsView } from './components/ComplaintsView';
import { ForumVotingView } from './components/ForumVotingView';
import { GuestbookView } from './components/GuestbookView';
import { HistoryBackupView } from './components/HistoryBackupView';
import { ResidentsStaffView } from './components/ResidentsStaffView';

const CLEARED_COLS_STORAGE_KEY = 'rt32_cleared_collections';

function readLocalClearedCollections(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(CLEARED_COLS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === true) out[k] = true;
    }
    return out;
  } catch {
    return {};
  }
}

function writeLocalClearedCollections(map: Record<string, boolean>) {
  try {
    localStorage.setItem(CLEARED_COLS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

const SIDEBAR_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'beranda', label: 'Beranda & Info', icon: Home },
  { id: 'keuangan', label: 'Iuran & Kas RT', icon: Wallet },
  { id: 'kependudukan', label: 'Penduduk & Pengurus', icon: Users },
  { id: 'layanan', label: 'Pengaduan & Panik', icon: MessageSquareWarning },
  { id: 'forum', label: 'Forum & Voting', icon: MessagesSquare },
  { id: 'buku_tamu', label: 'Buku Tamu Digital', icon: BookOpenCheck },
  { id: 'riwayat', label: 'Riwayat & Backup', icon: History },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('beranda');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [themePref, setThemePref] = useState<ThemePreference>(() => {
    const saved = localStorage.getItem('rt32_theme');
    return saved === 'light' || saved === 'dark' || saved === 'auto' ? saved : 'auto';
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [panicOpen, setPanicOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublic | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivate | null>(null);
  const [staffMarker, setStaffMarker] = useState<StaffMarker | null>(null);
  const [pendingInvite, setPendingInvite] = useState<StaffInvite | null>(null);

  const isSuperAdmin = Boolean(
    user && user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && user.emailVerified,
  );
  const isAdmin = isSuperAdmin || Boolean(staffMarker?.active);
  const isCoreLeadership =
    isSuperAdmin ||
    Boolean(
      staffMarker?.active &&
        (staffMarker.position === 'ketua_rt' ||
          staffMarker.position === 'sekretaris' ||
          staffMarker.position === 'bendahara'),
    );
  const isPopulationManager =
    isCoreLeadership ||
    Boolean(staffMarker?.active && staffMarker.position === 'divisi_sosial');

  const [pushPermission, setPushPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  );
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [populationStats, setPopulationStats] = useState<PopulationStats>(DEFAULT_POPULATION_STATS);
  const [residents, setResidents] = useState<ResidentRecord[]>([]);
  const [staffInvites, setStaffInvites] = useState<StaffInvite[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMarker[]>([]);

  const [rawAnnouncements, setRawAnnouncements] = useState<Announcement[]>([]);
  const [rawAnnouncementsLoaded, setRawAnnouncementsLoaded] = useState(false);
  const [rawActivities, setRawActivities] = useState<ActivityEvent[]>([]);
  const [rawActivitiesLoaded, setRawActivitiesLoaded] = useState(false);
  const [rawContacts, setRawContacts] = useState<EmergencyContact[]>([]);
  const [rawContactsLoaded, setRawContactsLoaded] = useState(false);
  const [rawTransactions, setRawTransactions] = useState<CashTransaction[]>([]);
  const [rawTransactionsLoaded, setRawTransactionsLoaded] = useState(false);
  const [duesPayments, setDuesPayments] = useState<DuesPayment[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [panicAlerts, setPanicAlerts] = useState<PanicAlert[]>([]);
  const [rawForumPosts, setRawForumPosts] = useState<ForumPost[]>([]);
  const [rawForumLoaded, setRawForumLoaded] = useState(false);
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [repliesByPost, setRepliesByPost] = useState<Record<string, ForumReply[]>>({});
  const [rawPolls, setRawPolls] = useState<Poll[]>([]);
  const [rawPollsLoaded, setRawPollsLoaded] = useState(false);
  const [userVotes, setUserVotes] = useState<Record<string, string>>({});
  const [guestbookEntries, setGuestbookEntries] = useState<GuestbookEntry[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [cloudBackups, setCloudBackups] = useState<CloudBackup[]>([]);
  const [hasFirestorePublicData, setHasFirestorePublicData] = useState(false);
  const [clearedCollections, setClearedCollections] = useState<Record<string, boolean>>(() =>
    readLocalClearedCollections(),
  );
  const [residentsLoaded, setResidentsLoaded] = useState(false);
  const [popStatsLoaded, setPopStatsLoaded] = useState(false);

  const [autoBackupEnabled, setAutoBackupEnabled] = useState(true);
  const [nextBackupMinutes, setNextBackupMinutes] = useState(15);

  const initialAnnouncementSnapRef = useRef(true);
  const initialPanicSnapRef = useRef(true);
  const hasReconciledPopStatsRef = useRef(false);
  const autoActivatedKeyRef = useRef('');
  const promptedInviteKeyRef = useRef('');
  const clearedCollectionsRef = useRef(clearedCollections);
  clearedCollectionsRef.current = clearedCollections;

  const announcements = useMemo(() => {
    if (rawAnnouncements.length > 0) return rawAnnouncements;
    if (!rawAnnouncementsLoaded || !popStatsLoaded || clearedCollections.announcements) return [];
    return INITIAL_ANNOUNCEMENTS as Announcement[];
  }, [rawAnnouncements, rawAnnouncementsLoaded, popStatsLoaded, clearedCollections.announcements]);

  const activities = useMemo(() => {
    if (rawActivities.length > 0) return rawActivities;
    if (!rawActivitiesLoaded || !popStatsLoaded || clearedCollections.activities) return [];
    return INITIAL_ACTIVITIES as ActivityEvent[];
  }, [rawActivities, rawActivitiesLoaded, popStatsLoaded, clearedCollections.activities]);

  const contacts = useMemo(() => {
    if (rawContacts.length > 0) return rawContacts;
    if (!rawContactsLoaded || !popStatsLoaded || clearedCollections.emergency_contacts) return [];
    return INITIAL_CONTACTS as EmergencyContact[];
  }, [rawContacts, rawContactsLoaded, popStatsLoaded, clearedCollections.emergency_contacts]);

  const transactions = useMemo(() => {
    if (rawTransactions.length > 0) return rawTransactions;
    if (!rawTransactionsLoaded || !popStatsLoaded || clearedCollections.cash_transactions) return [];
    return INITIAL_CASH as CashTransaction[];
  }, [rawTransactions, rawTransactionsLoaded, popStatsLoaded, clearedCollections.cash_transactions]);

  const forumPosts = useMemo(() => {
    if (rawForumPosts.length > 0) return rawForumPosts;
    if (!rawForumLoaded || !popStatsLoaded || clearedCollections.forum_posts) return [];
    return INITIAL_FORUM as ForumPost[];
  }, [rawForumPosts, rawForumLoaded, popStatsLoaded, clearedCollections.forum_posts]);

  const polls = useMemo(() => {
    if (rawPolls.length > 0) return rawPolls;
    if (!rawPollsLoaded || !popStatsLoaded || clearedCollections.polls) return [];
    return INITIAL_POLLS as Poll[];
  }, [rawPolls, rawPollsLoaded, popStatsLoaded, clearedCollections.polls]);

  const pushToast = useCallback(
    (title: string, message: string, variant: ToastNotice['variant'] = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, title, message, variant }, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    [],
  );

  const handleListenerError = useCallback(
    (err: unknown, op: OperationType, path: string | null) => {
      try {
        handleFirestoreError(err, op, path);
      } catch {
        // Structured JSON error already logged by handleFirestoreError without crashing async listeners
      }
    },
    [],
  );

  const reportFirestoreFailure = useCallback(
    (err: unknown, op: OperationType, path: string | null, title: string) => {
      try {
        handleFirestoreError(err, op, path);
      } catch {
        // Structured JSON error already logged by handleFirestoreError
      }
      const rawMsg = err instanceof Error ? err.message : '';
      const friendlyDetail = rawMsg.toLowerCase().includes('permission')
        ? 'Izin server ditolak. Pastikan Anda login dengan email Google terverifikasi dan aturan database terbaru aktif.'
        : rawMsg
          ? `Detail: ${rawMsg.slice(0, 120)}`
          : 'Gagal menyimpan ke server. Pastikan koneksi stabil dan hak akses Anda aktif.';
      pushToast(title, friendlyDetail, 'danger');
    },
    [pushToast],
  );

  const triggerBrowserPush = useCallback((title: string, body: string) => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore browser notification errors in restricted frames
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('rt32_theme', themePref);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldDark = themePref === 'dark' || (themePref === 'auto' && mq.matches);
      document.documentElement.classList.toggle('dark', shouldDark);
    };

    applyTheme();
    if (themePref === 'auto') {
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [themePref]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Auth listener & user profile bootstrap
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setProfile(null);
        setPrivateInfo(null);
        setStaffMarker(null);
        setPendingInvite(null);
        setAuthReady(true);
        return;
      }

      const bootstrap =
        currentUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
        currentUser.emailVerified;
      try {
        const userDocRef = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userDocRef);
        if (userSnap.exists()) {
          setProfile(userSnap.data() as UserPublic);
        } else if (currentUser.emailVerified) {
          const defaultProfile: UserPublic = {
            uid: currentUser.uid,
            displayName: clampText(currentUser.displayName || 'Warga RT 32', 80),
            houseBlock: 'Blok A-01',
            role: bootstrap ? 'pengurus' : 'warga',
          };
          await setDoc(userDocRef, {
            ...defaultProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', currentUser.uid, 'private', 'info'), {
            uid: currentUser.uid,
            email: clampText(currentUser.email || '', 160),
            whatsappNumber: '',
            fullAddress: '',
            familyCount: 1,
            updatedAt: serverTimestamp(),
          });
          setProfile(defaultProfile);
        }

        const privSnap = await getDoc(doc(db, 'users', currentUser.uid, 'private', 'info'));
        if (privSnap.exists()) {
          setPrivateInfo(privSnap.data() as UserPrivate);
        }
      } catch (err) {
        console.error('Gagal memuat profil warga:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Real-time listeners for own admin marker & own staff invite
  useEffect(() => {
    if (!authReady || !user) {
      setStaffMarker(null);
      setPendingInvite(null);
      return;
    }

    const unsubAdminSelf = onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        if (snap.exists()) {
          setStaffMarker(snap.data() as StaffMarker);
        } else {
          setStaffMarker(null);
        }
      },
      () => {
        setStaffMarker(null);
      },
    );

    const emailLower = user.email?.toLowerCase();
    let unsubInviteSelf = () => {};
    if (emailLower && emailLower !== BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && user.emailVerified) {
      unsubInviteSelf = onSnapshot(
        doc(db, 'staff_invites', emailLower),
        (snap) => {
          if (snap.exists()) {
            setPendingInvite({ id: snap.id, ...snap.data() } as StaffInvite);
          } else {
            setPendingInvite(null);
          }
        },
        () => {
          setPendingInvite(null);
        },
      );
    }

    return () => {
      unsubAdminSelf();
      unsubInviteSelf();
    };
  }, [authReady, user]);

  // 100% Real-Time PUBLIC listeners
  useEffect(() => {
    if (!authReady) return;

    initialAnnouncementSnapRef.current = true;
    const unsubAnn = onSnapshot(
      query(collection(db, 'announcements'), where('visibility', '==', 'rt32_public'), limit(30)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Announcement))
          .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());

        if (!initialAnnouncementSnapRef.current) {
          snap.docChanges().forEach((change) => {
            if (change.type === 'added') {
              const ann = change.doc.data() as Announcement;
              if (ann.priority === 'penting' || ann.pushDispatched) {
                pushToast('Pengumuman Baru RT 32', ann.title, 'info');
                triggerBrowserPush('Pengumuman Penting RT 32', ann.title);
              }
            }
          });
        }
        initialAnnouncementSnapRef.current = false;
        if (list.length > 0) setHasFirestorePublicData(true);
        setRawAnnouncements(list);
        setRawAnnouncementsLoaded(true);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'announcements');
        setRawAnnouncementsLoaded(true);
      },
    );

    const unsubAct = onSnapshot(
      query(collection(db, 'activities'), where('visibility', '==', 'rt32_public'), limit(30)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as ActivityEvent))
          .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());
        if (list.length > 0) setHasFirestorePublicData(true);
        setRawActivities(list);
        setRawActivitiesLoaded(true);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'activities');
        setRawActivitiesLoaded(true);
      },
    );

    const unsubCnt = onSnapshot(
      query(collection(db, 'emergency_contacts'), where('visibility', '==', 'rt32_public'), limit(30)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as EmergencyContact));
        if (list.length > 0) setHasFirestorePublicData(true);
        setRawContacts(list);
        setRawContactsLoaded(true);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'emergency_contacts');
        setRawContactsLoaded(true);
      },
    );

    const unsubCash = onSnapshot(
      query(collection(db, 'cash_transactions'), where('visibility', '==', 'rt32_public'), limit(120)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as CashTransaction))
          .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());
        if (list.length > 0) setHasFirestorePublicData(true);
        setRawTransactions(list);
        setRawTransactionsLoaded(true);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'cash_transactions');
        setRawTransactionsLoaded(true);
      },
    );

    const unsubForum = onSnapshot(
      query(collection(db, 'forum_posts'), where('visibility', '==', 'rt32_public'), limit(40)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as ForumPost))
          .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());
        if (list.length > 0) setHasFirestorePublicData(true);
        setRawForumPosts(list);
        setRawForumLoaded(true);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'forum_posts');
        setRawForumLoaded(true);
      },
    );

    const unsubPolls = onSnapshot(
      query(collection(db, 'polls'), where('visibility', '==', 'rt32_public'), limit(20)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Poll))
          .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());
        if (list.length > 0) setHasFirestorePublicData(true);
        setRawPolls(list);
        setRawPollsLoaded(true);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'polls');
        setRawPollsLoaded(true);
      },
    );

    const unsubPopStats = onSnapshot(
      query(collection(db, 'population_stats'), where('visibility', '==', 'rt32_public'), limit(1)),
      (snap) => {
        const summaryDoc = snap.docs.find((d) => d.id === 'rt32_summary') || snap.docs[0];
        if (summaryDoc) {
          const summaryData = summaryDoc.data() as PopulationStats;
          setPopulationStats(summaryData);
          if (summaryData.clearedCollections && typeof summaryData.clearedCollections === 'object') {
            setClearedCollections((prev) => {
              const merged: Record<string, boolean> = { ...prev };
              let changed = false;
              for (const [k, v] of Object.entries(summaryData.clearedCollections || {})) {
                if (v === true && !merged[k]) {
                  merged[k] = true;
                  changed = true;
                }
              }
              if (changed) writeLocalClearedCollections(merged);
              return changed ? merged : prev;
            });
          }
        } else {
          setPopulationStats(DEFAULT_POPULATION_STATS);
        }
        setPopStatsLoaded(true);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'population_stats');
        setPopStatsLoaded(true);
      },
    );

    const unsubSiteSettings = onSnapshot(
      query(collection(db, 'site_settings'), where('visibility', '==', 'rt32_public'), limit(1)),
      (snap) => {
        const cfgDoc = snap.docs.find((d) => d.id === 'rt32_config') || snap.docs[0];
        if (cfgDoc) {
          setSiteSettings(cfgDoc.data() as SiteSettings);
        } else {
          setSiteSettings(DEFAULT_SITE_SETTINGS);
        }
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'site_settings');
      },
    );

    return () => {
      unsubAnn();
      unsubAct();
      unsubCnt();
      unsubCash();
      unsubForum();
      unsubPolls();
      unsubPopStats();
      unsubSiteSettings();
    };
  }, [authReady, pushToast, triggerBrowserPush, handleListenerError]);

  // Real-time listener for expanded forum post replies
  useEffect(() => {
    if (!authReady || !expandedPostId) return;
    const unsubReplies = onSnapshot(
      query(collection(db, 'forum_posts', expandedPostId, 'replies'), limit(80)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as ForumReply))
          .sort((a, b) => toDateObj(a.createdAt).getTime() - toDateObj(b.createdAt).getTime());
        setRepliesByPost((prev) => ({ ...prev, [expandedPostId]: list }));
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, `forum_posts/${expandedPostId}/replies`);
      },
    );
    return unsubReplies;
  }, [authReady, expandedPostId, handleListenerError]);

  // 100% Real-Time AUTHENTICATED listeners
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setDuesPayments([]);
      setComplaints([]);
      setPanicAlerts([]);
      setGuestbookEntries([]);
      setActivityLogs(INITIAL_LOGS as ActivityLog[]);
      setCloudBackups([]);
      return;
    }

    const duesQ = isAdmin
      ? query(collection(db, 'dues_payments'), limit(80))
      : query(collection(db, 'dues_payments'), where('uid', '==', user.uid), limit(80));
    const unsubDues = onSnapshot(
      duesQ,
      (snap) => {
        setDuesPayments(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as DuesPayment))
            .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime()),
        );
      },
      (error) => handleListenerError(error, OperationType.LIST, 'dues_payments'),
    );

    // Complaints live merge (admin sees all; citizen merges public + own)
    let publicComplaintsMap = new Map<string, Complaint>();
    let mineComplaintsMap = new Map<string, Complaint>();
    const flushComplaints = () => {
      const merged = new Map<string, Complaint>([...publicComplaintsMap, ...mineComplaintsMap]);
      setComplaints(
        Array.from(merged.values()).sort(
          (a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime(),
        ),
      );
    };

    const unsubCompPublic = onSnapshot(
      isAdmin
        ? query(collection(db, 'complaints'), limit(80))
        : query(collection(db, 'complaints'), where('isPublic', '==', true), limit(60)),
      (snap) => {
        publicComplaintsMap = new Map(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() } as Complaint]));
        flushComplaints();
      },
      (error) => handleListenerError(error, OperationType.LIST, 'complaints'),
    );

    let unsubCompMine = () => {};
    if (!isAdmin) {
      unsubCompMine = onSnapshot(
        query(collection(db, 'complaints'), where('reporterUid', '==', user.uid), limit(50)),
        (snap) => {
          mineComplaintsMap = new Map(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() } as Complaint]));
          flushComplaints();
        },
        (error) => handleListenerError(error, OperationType.LIST, 'complaints'),
      );
    }

    const guestQ = isAdmin
      ? query(collection(db, 'guestbook_entries'), limit(60))
      : query(collection(db, 'guestbook_entries'), where('recordedByUid', '==', user.uid), limit(60));
    const unsubGuest = onSnapshot(
      guestQ,
      (snap) => {
        setGuestbookEntries(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as GuestbookEntry))
            .sort((a, b) => toDateObj(b.checkInAt).getTime() - toDateObj(a.checkInAt).getTime()),
        );
      },
      (error) => handleListenerError(error, OperationType.LIST, 'guestbook_entries'),
    );

    const logQ = isAdmin
      ? query(collection(db, 'activity_logs'), limit(80))
      : query(collection(db, 'activity_logs'), where('visibility', '==', 'rt32_public'), limit(80));
    const unsubLogs = onSnapshot(
      logQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as ActivityLog))
          .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());
        setActivityLogs(list.length ? list : (INITIAL_LOGS as ActivityLog[]));
      },
      (error) => handleListenerError(error, OperationType.LIST, 'activity_logs'),
    );

    const bkpQ = isAdmin
      ? query(collection(db, 'cloud_backups'), limit(20))
      : query(collection(db, 'cloud_backups'), where('createdByUid', '==', user.uid), limit(20));
    const unsubBackups = onSnapshot(
      bkpQ,
      (snap) => {
        setCloudBackups(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as CloudBackup))
            .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime()),
        );
      },
      (error) => handleListenerError(error, OperationType.LIST, 'cloud_backups'),
    );

    initialPanicSnapRef.current = true;
    const panicQ = isAdmin
      ? query(collection(db, 'panic_alerts'), limit(30))
      : query(collection(db, 'panic_alerts'), where('reporterUid', '==', user.uid), limit(30));
    const unsubPanic = onSnapshot(
      panicQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as PanicAlert))
          .sort((a, b) => toDateObj(b.createdAt).getTime() - toDateObj(a.createdAt).getTime());

        if (!initialPanicSnapRef.current && isAdmin) {
          snap.docChanges().forEach((change) => {
            if (change.type === 'added') {
              const p = change.doc.data() as PanicAlert;
              if (p.status === 'aktif') {
                pushToast(
                  'SINYAL PANIK DARURAT!',
                  `${p.reporterName} (${p.houseBlock}) — ${p.emergencyType.toUpperCase()}`,
                  'danger',
                );
                triggerBrowserPush(
                  'DARURAT PANIK RT 32',
                  `${p.reporterName} (${p.houseBlock}) membutuhkan bantuan segera!`,
                );
              }
            }
          });
        }
        initialPanicSnapRef.current = false;
        setPanicAlerts(list);
      },
      (error) => handleListenerError(error, OperationType.LIST, 'panic_alerts'),
    );

    return () => {
      unsubDues();
      unsubCompPublic();
      unsubCompMine();
      unsubGuest();
      unsubLogs();
      unsubBackups();
      unsubPanic();
    };
  }, [authReady, user, isAdmin, pushToast, triggerBrowserPush, handleListenerError]);

  // 100% Real-Time STAFF / ADMIN listeners (Residents, Staff Invites, Staff Members)
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setResidents([]);
      setResidentsLoaded(false);
      setStaffInvites([]);
      setStaffMembers([]);
      hasReconciledPopStatsRef.current = false;
      return;
    }

    const unsubRes = onSnapshot(
      query(collection(db, 'residents'), limit(250)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as ResidentRecord))
          .sort((a, b) => a.houseBlock.localeCompare(b.houseBlock));
        setResidents(list);
        setResidentsLoaded(true);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'residents');
        setResidentsLoaded(true);
      },
    );

    const unsubInvites = onSnapshot(
      query(collection(db, 'staff_invites'), limit(50)),
      (snap) => {
        setStaffInvites(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StaffInvite)));
      },
      (error) => handleListenerError(error, OperationType.LIST, 'staff_invites'),
    );

    const unsubAdmins = onSnapshot(
      query(collection(db, 'admins'), limit(50)),
      (snap) => {
        setStaffMembers(snap.docs.map((d) => d.data() as StaffMarker));
      },
      (error) => handleListenerError(error, OperationType.LIST, 'admins'),
    );

    return () => {
      unsubRes();
      unsubInvites();
      unsubAdmins();
    };
  }, [authReady, user, isAdmin, handleListenerError]);

  useEffect(() => {
    if (!authReady || !user || polls.length === 0) {
      setUserVotes({});
      return;
    }
    let cancelled = false;
    Promise.all(
      polls
        .filter((p) => rawPolls.some((rp) => rp.id === p.id))
        .map(async (poll) => {
          try {
            const vSnap = await getDoc(doc(db, 'polls', poll.id, 'votes', user.uid));
            return vSnap.exists() ? ([poll.id, (vSnap.data() as { optionId: string }).optionId] as const) : null;
          } catch {
            return null;
          }
        }),
    ).then((entries) => {
      if (cancelled) return;
      const map: Record<string, string> = {};
      entries.forEach((entry) => {
        if (entry) map[entry[0]] = entry[1];
      });
      setUserVotes(map);
    });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, polls, rawPolls]);

  const recordActivityLog = useCallback(
    async (module: ActivityModule, action: string, detail?: string) => {
      if (!user) return;
      const actorName = clampText(profile?.displayName || user.displayName || 'Warga RT 32', 80);
      const id = generateSafeId('log');
      try {
        await setDoc(doc(db, 'activity_logs', id), {
          visibility: 'rt32_public',
          actorUid: user.uid,
          actorName,
          module,
          action: clampText(action, 160),
          detail: clampText(detail || '', 300),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, `activity_logs/${id}`);
        } catch {
          // Non-blocking audit log error
        }
      }
    },
    [user, profile],
  );

  const handleRunBackupNow = useCallback(
    async (mode: 'manual' | 'otomatis') => {
      if (!user) return;
      const counts: Record<string, number> = {
        pengumuman: announcements.length,
        kegiatan: activities.length,
        kas_rt: transactions.length,
        penduduk_kk: residents.length,
        iuran: duesPayments.length,
        pengaduan: complaints.length,
        forum: forumPosts.length,
        voting: polls.length,
        buku_tamu: guestbookEntries.length,
      };
      const payloadString = JSON.stringify({
        counts,
        ts: new Date().toISOString(),
        txCount: transactions.length,
      });
      const checksum = computeSimpleChecksum(payloadString);
      const backupId = generateSafeId('bkp');
      const actorName = clampText(profile?.displayName || user.displayName || 'Warga RT 32', 80);

      try {
        await setDoc(doc(db, 'cloud_backups', backupId), {
          createdByUid: user.uid,
          createdByName: actorName,
          triggerMode: mode,
          recordCounts: counts,
          checksum,
          status: 'terverifikasi',
          createdAt: serverTimestamp(),
        });
        await recordActivityLog('backup', `Backup cloud (${mode}) berhasil`, `Checksum: ${checksum}`);
        pushToast('Backup Cloud Berhasil', `Snapshot ${checksum} tersimpan aman.`, 'success');
      } catch (err) {
        reportFirestoreFailure(err, OperationType.CREATE, `cloud_backups/${backupId}`, 'Gagal Backup Cloud');
      }
    },
    [
      user,
      profile,
      announcements.length,
      activities.length,
      transactions.length,
      residents.length,
      duesPayments.length,
      complaints.length,
      forumPosts.length,
      polls.length,
      guestbookEntries.length,
      recordActivityLog,
      pushToast,
      reportFirestoreFailure,
    ],
  );

  const backupFnRef = useRef(handleRunBackupNow);
  useEffect(() => {
    backupFnRef.current = handleRunBackupNow;
  }, [handleRunBackupNow]);

  useEffect(() => {
    if (!autoBackupEnabled || !user) return;
    const timer = setInterval(() => {
      setNextBackupMinutes((prev) => {
        if (prev <= 1) {
          void backupFnRef.current('otomatis');
          return 15;
        }
        return prev - 1;
      });
    }, 60_000);
    return () => clearInterval(timer);
  }, [autoBackupEnabled, user]);

  const netCashBalance = useMemo(
    () =>
      transactions.reduce(
        (acc, t) => (t.type === 'income' ? acc + t.amount : acc - t.amount),
        0,
      ),
    [transactions],
  );

  const rtWhatsapp = useMemo(() => {
    if (siteSettings.rtWhatsapp) return siteSettings.rtWhatsapp;
    const ketua = contacts.find((c) => c.category === 'pengurus_rt' && c.whatsapp);
    return ketua?.whatsapp || ketua?.phone || '081234567832';
  }, [siteSettings.rtWhatsapp, contacts]);

  const activePanicAlerts = useMemo(
    () => panicAlerts.filter((p) => p.status !== 'selesai'),
    [panicAlerts],
  );

  const openComplaintsCount = useMemo(
    () => complaints.filter((c) => c.status !== 'selesai').length,
    [complaints],
  );

  const activePollsCount = useMemo(
    () => polls.filter((p) => p.status === 'aktif').length,
    [polls],
  );

  const activeGuestsCount = useMemo(
    () => guestbookEntries.filter((g) => g.status === 'berkunjung').length,
    [guestbookEntries],
  );

  const lastBackupLabel = useMemo(() => {
    if (cloudBackups.length === 0) return 'Backup otomatis aktif';
    return `Terakhir: ${formatDateTimeID(cloudBackups[0].createdAt)}`;
  }, [cloudBackups]);

  const activateStaffWithInvite = useCallback(
    async (currentUser: User, code: string, silentIfAlreadyActive = false): Promise<boolean> => {
      const emailLower = currentUser.email?.toLowerCase();
      if (!emailLower || !currentUser.emailVerified) return false;
      if (emailLower === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) return true;

      const invSnap = await getDoc(doc(db, 'staff_invites', emailLower));
      if (!invSnap.exists()) {
        throw new Error(
          `Email ${emailLower} belum terdaftar sebagai Ketua RT, Sekretaris, atau Pengurus Divisi. Hubungi Super Admin (kricakrt32@gmail.com).`,
        );
      }
      const invite = invSnap.data() as StaffInvite;
      if (!invite.active) {
        throw new Error('Otorisasi jabatan pengurus untuk email ini sedang dinonaktifkan oleh Super Admin.');
      }
      const trimmedCode = code.trim();
      if (invite.accessCode && invite.accessCode !== trimmedCode) {
        throw new Error('Kode aktivasi jabatan tidak cocok. Minta kode yang benar dari Super Admin.');
      }

      const adminRef = doc(db, 'admins', currentUser.uid);
      const existingAdminSnap = await getDoc(adminRef);
      const resolvedDisplayName = clampText(invite.displayName || currentUser.displayName || 'Pengurus RT 32', 80);
      const resolvedRoleLabel = clampText(invite.roleLabel, 60);
      const resolvedDivision = clampText(invite.division, 60);

      if (existingAdminSnap.exists()) {
        const existingData = existingAdminSnap.data() as StaffMarker;
        const alreadySynced =
          existingData.active === true &&
          existingData.email === emailLower &&
          existingData.position === invite.position &&
          existingData.roleLabel === resolvedRoleLabel &&
          existingData.division === resolvedDivision &&
          (!invite.accessCode || existingData.activationCode === trimmedCode);

        if (!alreadySynced) {
          const updatePayload: Record<string, unknown> = {
            email: emailLower,
            displayName: resolvedDisplayName,
            position: invite.position,
            roleLabel: resolvedRoleLabel,
            division: resolvedDivision,
            active: true,
            updatedAt: serverTimestamp(),
          };
          if (invite.accessCode) {
            updatePayload.activationCode = trimmedCode;
          }
          await updateDoc(adminRef, updatePayload);
        } else if (silentIfAlreadyActive) {
          return true;
        }
      } else {
        const adminPayload: Record<string, unknown> = {
          uid: currentUser.uid,
          email: emailLower,
          displayName: resolvedDisplayName,
          position: invite.position,
          roleLabel: resolvedRoleLabel,
          division: resolvedDivision,
          active: true,
          assignedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (invite.accessCode) {
          adminPayload.activationCode = trimmedCode;
        }
        await setDoc(adminRef, adminPayload);
      }

      // Ensure public profile role reflects pengurus after /admins/{uid} exists
      const userRef = doc(db, 'users', currentUser.uid);
      const uSnap = await getDoc(userRef);
      if (uSnap.exists() && (uSnap.data() as UserPublic).role !== 'pengurus') {
        await updateDoc(userRef, { role: 'pengurus', updatedAt: serverTimestamp() });
      }
      pushToast('Akses Pengurus Aktif', `Selamat bertugas sebagai ${invite.roleLabel}.`, 'success');
      return true;
    },
    [pushToast],
  );

  // Auto-activate registered Ketua RT / Pengurus RT invite when no access code is required
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || isSuperAdmin) return;
    if (!pendingInvite || !pendingInvite.active) return;

    const inviteKey = `${user.uid}:${pendingInvite.email}:${pendingInvite.position}:${pendingInvite.roleLabel}:${pendingInvite.division}:${pendingInvite.accessCode || ''}`;

    if (!pendingInvite.accessCode) {
      const needsActivation =
        !staffMarker ||
        !staffMarker.active ||
        staffMarker.position !== pendingInvite.position ||
        staffMarker.roleLabel !== pendingInvite.roleLabel ||
        staffMarker.division !== pendingInvite.division;

      if (needsActivation && autoActivatedKeyRef.current !== inviteKey) {
        autoActivatedKeyRef.current = inviteKey;
        void activateStaffWithInvite(user, '', true).catch((err) => {
          console.error('Gagal aktivasi otomatis pengurus:', err);
        });
      }
    } else if (!isAdmin && promptedInviteKeyRef.current !== inviteKey) {
      promptedInviteKeyRef.current = inviteKey;
      pushToast(
        'Undangan Jabatan Pengurus Tersedia',
        `Email Anda terdaftar sebagai ${pendingInvite.roleLabel}. Masukkan kode aktivasi di menu Penduduk atau Akun untuk mengaktifkan akses.`,
        'info',
      );
    }
  }, [authReady, user, isSuperAdmin, isAdmin, pendingInvite, staffMarker, activateStaffWithInvite, pushToast]);

  const handleGoogleLogin = async (mode: LoginMode, activationCode = '') => {
    const cred = await signInWithPopup(auth, googleProvider);
    const signedUser = cred.user;
    const emailLower = signedUser.email?.toLowerCase();
    if (emailLower === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && signedUser.emailVerified) {
      pushToast(
        'Super Admin & Bendahara Masuk',
        'Akses penuh kendali seluruh portal RT 32 aktif.',
        'success',
      );
      return;
    }

    if (mode === 'pengurus') {
      await activateStaffWithInvite(signedUser, activationCode);
      return;
    }

    // Even when logging in from the default Warga tab, auto-activate if email is an active invite without accessCode
    if (emailLower && signedUser.emailVerified) {
      try {
        const invSnap = await getDoc(doc(db, 'staff_invites', emailLower));
        if (invSnap.exists()) {
          const invite = invSnap.data() as StaffInvite;
          if (invite.active && !invite.accessCode) {
            await activateStaffWithInvite(signedUser, '');
            return;
          }
          if (invite.active && invite.accessCode) {
            pushToast(
              `Akun ${invite.roleLabel} Terdeteksi`,
              'Masukkan kode aktivasi jabatan di menu Akun atau Penduduk untuk membuka akses penuh pengurus.',
              'info',
            );
            return;
          }
        }
      } catch {
        // Fallback to standard citizen login toast
      }
    }

    pushToast('Berhasil Masuk', `Selamat datang di ${siteSettings.portalName}.`, 'success');
  };

  const handleActivateStaffRole = async (activationCode: string): Promise<boolean> => {
    if (!user) return false;
    return activateStaffWithInvite(user, activationCode);
  };

  const handleLogout = async () => {
    await signOut(auth);
    pushToast('Keluar Akun', 'Anda telah keluar dari sesi warga RT 32.', 'info');
  };

  const handleSaveProfile = async (data: {
    displayName: string;
    houseBlock: string;
    whatsappNumber: string;
    fullAddress: string;
    familyCount: number;
  }) => {
    if (!user) return;
    const pubRef = doc(db, 'users', user.uid);
    const privRef = doc(db, 'users', user.uid, 'private', 'info');

    try {
      const [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);
      const batch = writeBatch(db);
      const nextRole = profile?.role || (isAdmin ? 'pengurus' : 'warga');

      if (pubSnap.exists()) {
        batch.update(pubRef, {
          displayName: clampText(data.displayName, 80),
          houseBlock: clampText(data.houseBlock, 32),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(pubRef, {
          uid: user.uid,
          displayName: clampText(data.displayName, 80),
          houseBlock: clampText(data.houseBlock, 32),
          role: nextRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const privPayload = {
        uid: user.uid,
        email: clampText(user.email || '', 160),
        whatsappNumber: clampText(data.whatsappNumber, 24),
        fullAddress: clampText(data.fullAddress, 200),
        familyCount: data.familyCount,
        updatedAt: serverTimestamp(),
      };
      if (privSnap.exists()) {
        batch.update(privRef, {
          email: privPayload.email,
          whatsappNumber: privPayload.whatsappNumber,
          fullAddress: privPayload.fullAddress,
          familyCount: privPayload.familyCount,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(privRef, privPayload);
      }

      await batch.commit();
      setProfile((prev) => ({
        uid: user.uid,
        displayName: data.displayName,
        houseBlock: data.houseBlock,
        role: prev?.role || nextRole,
      }));
      setPrivateInfo({
        uid: user.uid,
        email: user.email || '',
        whatsappNumber: data.whatsappNumber,
        fullAddress: data.fullAddress,
        familyCount: data.familyCount,
      });
      pushToast('Profil Disimpan', 'Data warga RT 32 Anda telah diperbarui.', 'success');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.WRITE, `users/${user.uid}`, 'Gagal Menyimpan Profil');
      throw new Error('Gagal menyimpan profil ke server. Periksa koneksi atau login ulang.');
    }
  };

  const markCollectionCleared = useCallback(
    async (colKey: string) => {
      const nextMap: Record<string, boolean> = {
        ...clearedCollectionsRef.current,
        [colKey]: true,
      };
      clearedCollectionsRef.current = nextMap;
      setClearedCollections(nextMap);
      writeLocalClearedCollections(nextMap);

      if (!user || !isAdmin) return;
      try {
        const statsRef = doc(db, 'population_stats', 'rt32_summary');
        const statsSnap = await getDoc(statsRef);
        const actor = clampText(profile?.displayName || user.displayName || 'Pengurus RT 32', 80);
        if (statsSnap.exists()) {
          const existingStats = statsSnap.data() as PopulationStats;
          const mergedCleared = {
            ...(existingStats.clearedCollections || {}),
            ...nextMap,
          };
          await updateDoc(statsRef, {
            clearedCollections: mergedCleared,
            updatedByName: actor,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(statsRef, {
            ...DEFAULT_POPULATION_STATS,
            clearedCollections: nextMap,
            updatedByName: actor,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn('Gagal menyinkronkan flag hapus permanen ke Firestore:', err);
      }
    },
    [user, isAdmin, profile?.displayName],
  );

  const handleSeedInitialData = async () => {
    if (!user || !isAdmin) return;
    try {
      const batch = writeBatch(db);
      let pendingWrites = 0;

      const checkAndQueue = async (
        col: string,
        id: string,
        payload: Record<string, unknown>,
      ) => {
        const ref = doc(db, col, id);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          batch.set(ref, payload);
          pendingWrites += 1;
        }
      };

      await Promise.all([
        ...INITIAL_ANNOUNCEMENTS.map(({ id, ...rest }) =>
          checkAndQueue('announcements', id, {
            ...rest,
            authorUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        ),
        ...INITIAL_ACTIVITIES.map(({ id, ...rest }) =>
          checkAndQueue('activities', id, {
            ...rest,
            imageUrl: rest.imageUrl || '',
            organizerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        ),
        ...INITIAL_CONTACTS.map(({ id, ...rest }) =>
          checkAndQueue('emergency_contacts', id, {
            ...rest,
            createdAt: serverTimestamp(),
          }),
        ),
        ...INITIAL_CASH.map(({ id, ...rest }) =>
          checkAndQueue('cash_transactions', id, {
            ...rest,
            recordedByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        ),
        ...INITIAL_POLLS.map(({ id, ...rest }) =>
          checkAndQueue('polls', id, {
            ...rest,
            totalVotes: 0,
            optionCounts: { opt_1: 0, opt_2: 0, opt_3: 0 },
            createdByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        ),
        ...INITIAL_FORUM.map(({ id, ...rest }) =>
          checkAndQueue('forum_posts', id, {
            ...rest,
            replyCount: 0,
            status: 'terbuka',
            authorUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        ),
        (async () => {
          const statsRef = doc(db, 'population_stats', 'rt32_summary');
          const snap = await getDoc(statsRef);
          const derivedActive = residents.filter((r) => r.status === 'aktif').reduce((s, r) => s + (Number(r.familyMembersCount) || 0), 0);
          const derivedRemoved = residents.reduce(
            (s, r) => s + (r.status !== 'aktif' ? Number(r.familyMembersCount) || 0 : 0) + (Number(r.removedMembers) || 0),
            0,
          );
          if (!snap.exists()) {
            batch.set(statsRef, {
              visibility: 'rt32_public',
              totalActiveResidents: derivedActive,
              totalHouseholds: residents.filter((r) => r.status === 'aktif').length,
              totalAdded: derivedActive + derivedRemoved,
              totalRemoved: derivedRemoved,
              lastActionNote: residents.length ? 'Tersinkron dengan Buku Induk' : 'Belum ada data kependudukan tercatat',
              clearedCollections: {},
              updatedByName: clampText(profile?.displayName || 'Pengurus RT 32', 80),
              updatedAt: serverTimestamp(),
            });
            pendingWrites += 1;
          } else {
            const existingCleared = (snap.data() as PopulationStats).clearedCollections || {};
            if (Object.keys(existingCleared).length > 0) {
              batch.update(statsRef, {
                clearedCollections: {},
                updatedByName: clampText(profile?.displayName || 'Pengurus RT 32', 80),
                updatedAt: serverTimestamp(),
              });
              pendingWrites += 1;
            }
          }
        })(),
        ...(isSuperAdmin
          ? [
              checkAndQueue('site_settings', 'rt32_config', {
                ...DEFAULT_SITE_SETTINGS,
                updatedByName: clampText(profile?.displayName || 'Super Admin RT 32', 80),
                updatedAt: serverTimestamp(),
              }),
            ]
          : []),
      ]);

      if (pendingWrites > 0) {
        await batch.commit();
        await recordActivityLog('pengumuman', 'Inisialisasi data awal portal RT 32', 'Data komunitas siap digunakan.');
      }
      clearedCollectionsRef.current = {};
      setClearedCollections({});
      writeLocalClearedCollections({});
      pushToast('Data RT 32 Siap', 'Data awal lingkungan telah tersinkron dengan Firestore.', 'success');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.WRITE, 'seed_initial_data', 'Gagal Inisialisasi Data');
    }
  };

  // Helper: materialize missing starter items for ONE collection cleanly (supports editing or deleting any starter doc)
  const materializeCollectionStarters = async <T extends { id: string }>(
    colName: string,
    starters: T[],
    buildPayload: (item: T) => Record<string, unknown>,
    overrideId?: string,
    overridePayload?: Record<string, unknown>,
    skipId?: string,
  ) => {
    const batch = writeBatch(db);
    let count = 0;
    await Promise.all(
      starters.map(async (item) => {
        if (skipId && item.id === skipId) return;
        const ref = doc(db, colName, item.id);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          batch.set(ref, item.id === overrideId && overridePayload ? overridePayload : buildPayload(item));
          count += 1;
        }
      }),
    );
    if (overrideId && overridePayload && !starters.some((s) => s.id === overrideId)) {
      const ref = doc(db, colName, overrideId);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        batch.set(ref, overridePayload);
        count += 1;
      }
    }
    if (count > 0) {
      await batch.commit();
    }
  };

  // --- ANNOUNCEMENTS CRUD ---
  const handleCreateAnnouncement = async (data: {
    title: string;
    content: string;
    priority: AnnouncementPriority;
    dispatchWhatsApp: boolean;
  }): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const id = generateSafeId('ann');
    const authorName = clampText(profile?.displayName || 'Pengurus RT 32', 80);
    try {
      await setDoc(doc(db, 'announcements', id), {
        visibility: 'rt32_public',
        title: clampText(data.title, 140),
        content: clampText(data.content, 2000),
        priority: data.priority,
        whatsappDispatched: data.dispatchWhatsApp,
        pushDispatched: true,
        authorUid: user.uid,
        authorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('pengumuman', `Menerbitkan pengumuman: ${data.title}`);
      pushToast(
        'Pengumuman Terbit',
        data.dispatchWhatsApp
          ? 'Notifikasi push aktif & pesan WhatsApp siap dikirim.'
          : 'Notifikasi push instan dikirim ke warga.',
        'success',
      );
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `announcements/${id}`, 'Gagal Menerbitkan Pengumuman');
      return false;
    }
  };

  const handleUpdateAnnouncement = async (
    id: string,
    data: {
      title: string;
      content: string;
      priority: AnnouncementPriority;
      dispatchWhatsApp: boolean;
    },
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const authorName = clampText(profile?.displayName || 'Pengurus RT 32', 80);
    try {
      const ref = doc(db, 'announcements', id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          title: clampText(data.title, 140),
          content: clampText(data.content, 2000),
          priority: data.priority,
          whatsappDispatched: data.dispatchWhatsApp,
          pushDispatched: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await materializeCollectionStarters(
          'announcements',
          INITIAL_ANNOUNCEMENTS,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            authorUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          id,
          {
            visibility: 'rt32_public',
            title: clampText(data.title, 140),
            content: clampText(data.content, 2000),
            priority: data.priority,
            whatsappDispatched: data.dispatchWhatsApp,
            pushDispatched: true,
            authorUid: user.uid,
            authorName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        );
      }
      await recordActivityLog('pengumuman', `Memperbarui pengumuman: ${data.title}`);
      pushToast('Pengumuman Diperbarui', data.title, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `announcements/${id}`, 'Gagal Memperbarui Pengumuman');
      return false;
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      const ref = doc(db, 'announcements', id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        if (announcements.length <= 1) {
          void markCollectionCleared('announcements');
        }
        await deleteDoc(ref);
      } else {
        await materializeCollectionStarters(
          'announcements',
          INITIAL_ANNOUNCEMENTS,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            authorUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          undefined,
          undefined,
          id,
        );
        if (announcements.length <= 1) {
          void markCollectionCleared('announcements');
        }
      }
      await recordActivityLog('pengumuman', 'Menghapus pengumuman RT 32');
      pushToast('Pengumuman Dihapus', 'Data pengumuman dihapus secara real-time.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `announcements/${id}`, 'Gagal Menghapus Pengumuman');
    }
  };

  // --- ACTIVITIES CRUD ---
  const handleCreateActivity = async (data: {
    title: string;
    description: string;
    location: string;
    eventDate: string;
    eventTime: string;
    category: ActivityCategory;
    imageUrl?: string;
  }): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const id = generateSafeId('act');
    const organizerName = clampText(profile?.displayName || 'Pengurus RT 32', 80);
    try {
      await setDoc(doc(db, 'activities', id), {
        visibility: 'rt32_public',
        title: clampText(data.title, 120),
        description: clampText(data.description, 1000),
        location: clampText(data.location, 120),
        eventDate: clampText(data.eventDate, 40),
        eventTime: clampText(data.eventTime, 40),
        category: data.category,
        imageUrl: clampText(data.imageUrl || '', 350000),
        organizerUid: user.uid,
        organizerName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('pengumuman', `Menjadwalkan kegiatan: ${data.title}`, `${data.eventDate} · ${data.location}`);
      pushToast('Kegiatan Ditambahkan', data.title, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `activities/${id}`, 'Gagal Menambah Kegiatan');
      return false;
    }
  };

  const handleUpdateActivity = async (
    id: string,
    data: {
      title: string;
      description: string;
      location: string;
      eventDate: string;
      eventTime: string;
      category: ActivityCategory;
      imageUrl?: string;
    },
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const organizerName = clampText(profile?.displayName || 'Pengurus RT 32', 80);
    try {
      const ref = doc(db, 'activities', id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          title: clampText(data.title, 120),
          description: clampText(data.description, 1000),
          location: clampText(data.location, 120),
          eventDate: clampText(data.eventDate, 40),
          eventTime: clampText(data.eventTime, 40),
          category: data.category,
          imageUrl: clampText(data.imageUrl || '', 350000),
          updatedAt: serverTimestamp(),
        });
      } else {
        await materializeCollectionStarters(
          'activities',
          INITIAL_ACTIVITIES,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            imageUrl: rest.imageUrl || '',
            organizerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          id,
          {
            visibility: 'rt32_public',
            title: clampText(data.title, 120),
            description: clampText(data.description, 1000),
            location: clampText(data.location, 120),
            eventDate: clampText(data.eventDate, 40),
            eventTime: clampText(data.eventTime, 40),
            category: data.category,
            imageUrl: clampText(data.imageUrl || '', 350000),
            organizerUid: user.uid,
            organizerName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        );
      }
      await recordActivityLog('pengumuman', `Memperbarui agenda: ${data.title}`);
      pushToast('Agenda Diperbarui', data.title, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `activities/${id}`, 'Gagal Memperbarui Agenda');
      return false;
    }
  };

  const handleDeleteActivity = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      const ref = doc(db, 'activities', id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        if (activities.length <= 1) {
          void markCollectionCleared('activities');
        }
        await deleteDoc(ref);
      } else {
        await materializeCollectionStarters(
          'activities',
          INITIAL_ACTIVITIES,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            imageUrl: rest.imageUrl || '',
            organizerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          undefined,
          undefined,
          id,
        );
        if (activities.length <= 1) {
          void markCollectionCleared('activities');
        }
      }
      await recordActivityLog('pengumuman', 'Menghapus agenda kegiatan warga');
      pushToast('Agenda Dihapus', 'Agenda kegiatan telah dihapus.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `activities/${id}`, 'Gagal Menghapus Agenda');
    }
  };

  // --- EMERGENCY CONTACTS CRUD ---
  const handleCreateContact = async (data: {
    name: string;
    role: string;
    category: ContactCategory;
    phone: string;
    whatsapp: string;
    availableHours: string;
  }): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const id = generateSafeId('cnt');
    try {
      await setDoc(doc(db, 'emergency_contacts', id), {
        visibility: 'rt32_public',
        name: clampText(data.name, 80),
        role: clampText(data.role, 80),
        category: data.category,
        phone: clampText(data.phone, 24),
        whatsapp: clampText(data.whatsapp, 24),
        availableHours: clampText(data.availableHours, 60),
        createdAt: serverTimestamp(),
      });
      pushToast('Kontak Darurat Ditambahkan', data.name, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `emergency_contacts/${id}`, 'Gagal Menambah Kontak');
      return false;
    }
  };

  const handleUpdateContact = async (
    id: string,
    data: {
      name: string;
      role: string;
      category: ContactCategory;
      phone: string;
      whatsapp: string;
      availableHours: string;
    },
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    try {
      const ref = doc(db, 'emergency_contacts', id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          name: clampText(data.name, 80),
          role: clampText(data.role, 80),
          category: data.category,
          phone: clampText(data.phone, 24),
          whatsapp: clampText(data.whatsapp, 24),
          availableHours: clampText(data.availableHours, 60),
        });
      } else {
        await materializeCollectionStarters(
          'emergency_contacts',
          INITIAL_CONTACTS,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            createdAt: serverTimestamp(),
          }),
          id,
          {
            visibility: 'rt32_public',
            name: clampText(data.name, 80),
            role: clampText(data.role, 80),
            category: data.category,
            phone: clampText(data.phone, 24),
            whatsapp: clampText(data.whatsapp, 24),
            availableHours: clampText(data.availableHours, 60),
            createdAt: serverTimestamp(),
          },
        );
      }
      await recordActivityLog('pengaturan', `Memperbarui kontak: ${data.name}`, data.role);
      pushToast('Kontak Diperbarui', data.name, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `emergency_contacts/${id}`, 'Gagal Memperbarui Kontak');
      return false;
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      const ref = doc(db, 'emergency_contacts', id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        if (contacts.length <= 1) {
          void markCollectionCleared('emergency_contacts');
        }
        await deleteDoc(ref);
      } else {
        await materializeCollectionStarters(
          'emergency_contacts',
          INITIAL_CONTACTS,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            createdAt: serverTimestamp(),
          }),
          undefined,
          undefined,
          id,
        );
        if (contacts.length <= 1) {
          void markCollectionCleared('emergency_contacts');
        }
      }
      pushToast('Kontak Dihapus', 'Kontak darurat telah dihapus.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `emergency_contacts/${id}`, 'Gagal Menghapus Kontak');
    }
  };

  // --- DUES & CASH TRANSACTIONS CRUD ---
  const handleSubmitDuesPayment = async (data: {
    month: string;
    category: DuesCategory;
    amount: number;
    method: PaymentMethod;
    note: string;
    proofImageUrl?: string;
  }): Promise<string> => {
    if (!user) return '';
    const id = generateSafeId('pay');
    const referenceCode = `RT32-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const residentName = clampText(profile?.displayName || user.displayName || 'Warga RT 32', 80);
    const houseBlock = clampText(profile?.houseBlock || 'Blok A-01', 32);

    try {
      await setDoc(doc(db, 'dues_payments', id), {
        uid: user.uid,
        residentName,
        houseBlock,
        month: data.month,
        category: data.category,
        amount: data.amount,
        method: data.method,
        status: 'pending',
        referenceCode,
        note: clampText(data.note, 240),
        proofImageUrl: clampText(data.proofImageUrl || '', 280000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('iuran', `Pembayaran iuran ${data.month} (${data.method})`, `Ref: ${referenceCode}`);
      pushToast('Pembayaran Terkirim', `Kode referensi ${referenceCode} menunggu verifikasi.`, 'success');
      return referenceCode;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `dues_payments/${id}`, 'Gagal Mengirim Pembayaran');
      return '';
    }
  };

  const handleVerifyDuesPayment = async (
    payment: DuesPayment,
    decision: 'verified' | 'rejected',
  ) => {
    if (!user || !isAdmin) return;
    try {
      const payRef = doc(db, 'dues_payments', payment.id);
      const paySnap = await getDoc(payRef);
      if (!paySnap.exists()) {
        pushToast('Data Tidak Ditemukan', 'Catatan iuran ini sudah tidak tersedia.', 'warning');
        return;
      }
      const currentStatus = (paySnap.data() as DuesPayment).status;
      if (currentStatus !== 'pending') {
        pushToast('Sudah Diproses', `Iuran ${payment.referenceCode} sudah berstatus ${currentStatus}.`, 'info');
        return;
      }

      const batch = writeBatch(db);
      batch.update(payRef, {
        status: decision,
        updatedAt: serverTimestamp(),
      });

      if (decision === 'verified') {
        const txId = generateSafeId('tx');
        batch.set(doc(db, 'cash_transactions', txId), {
          visibility: 'rt32_public',
          type: 'income',
          category: 'iuran_warga',
          title: clampText(`Iuran ${payment.month} — ${payment.residentName} (${payment.houseBlock})`, 120),
          description: clampText(`Pembayaran digital ${payment.method} · Ref ${payment.referenceCode}`, 400),
          amount: payment.amount,
          month: payment.month,
          recordedByUid: user.uid,
          recordedByName: clampText(profile?.displayName || 'Bendahara RT 32', 80),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      await recordActivityLog(
        'kas',
        decision === 'verified' ? `Verifikasi iuran ${payment.referenceCode}` : `Menolak iuran ${payment.referenceCode}`,
      );
      pushToast(
        decision === 'verified' ? 'Iuran Diverifikasi' : 'Iuran Ditolak',
        `${payment.residentName} (${payment.referenceCode})`,
        decision === 'verified' ? 'success' : 'warning',
      );
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `dues_payments/${payment.id}`, 'Gagal Verifikasi Iuran');
    }
  };

  const handleUpdateDuesPayment = async (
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
  ): Promise<boolean> => {
    if (!user) return false;
    const isOwnerPending = !isAdmin && payment.uid === user.uid && payment.status === 'pending';
    if (!isAdmin && !isOwnerPending) {
      pushToast('Akses Ditolak', 'Pembayaran yang sudah diproses hanya dapat diubah oleh pengurus.', 'warning');
      return false;
    }

    try {
      const payRef = doc(db, 'dues_payments', payment.id);
      if (!isAdmin) {
        await updateDoc(payRef, {
          month: data.month,
          category: data.category,
          amount: data.amount,
          method: data.method,
          note: clampText(data.note, 240),
          proofImageUrl: clampText(data.proofImageUrl ?? payment.proofImageUrl ?? '', 280000),
          updatedAt: serverTimestamp(),
        });
        await recordActivityLog('iuran', `Memperbarui pembayaran iuran ${payment.referenceCode}`, `${data.month} · ${data.method}`);
        pushToast('Pembayaran Diperbarui', `Iuran ${payment.referenceCode} berhasil disimpan.`, 'success');
        return true;
      }

      const paySnap = await getDoc(payRef);
      if (!paySnap.exists()) {
        pushToast('Data Tidak Ditemukan', 'Catatan iuran ini sudah tidak tersedia.', 'warning');
        return false;
      }
      const existing = paySnap.data() as DuesPayment;
      const cleanName = clampText(data.residentName, 80) || existing.residentName;
      const cleanBlock = clampText(data.houseBlock, 32) || existing.houseBlock;
      const linkedCash = transactions.filter((t) =>
        Boolean(t.description && existing.referenceCode && t.description.includes(existing.referenceCode)),
      );

      const batch = writeBatch(db);
      batch.update(payRef, {
        residentName: cleanName,
        houseBlock: cleanBlock,
        month: data.month,
        category: data.category,
        amount: data.amount,
        method: data.method,
        status: data.status,
        note: clampText(data.note, 240),
        proofImageUrl: clampText(data.proofImageUrl ?? existing.proofImageUrl ?? '', 280000),
        updatedAt: serverTimestamp(),
      });

      if (data.status === 'verified') {
        if (linkedCash.length > 0) {
          linkedCash.forEach((tx) => {
            batch.update(doc(db, 'cash_transactions', tx.id), {
              title: clampText(`Iuran ${data.month} — ${cleanName} (${cleanBlock})`, 120),
              description: clampText(`Pembayaran digital ${data.method} · Ref ${existing.referenceCode}`, 400),
              amount: data.amount,
              month: data.month,
              updatedAt: serverTimestamp(),
            });
          });
        } else {
          const txId = generateSafeId('tx');
          batch.set(doc(db, 'cash_transactions', txId), {
            visibility: 'rt32_public',
            type: 'income',
            category: 'iuran_warga',
            title: clampText(`Iuran ${data.month} — ${cleanName} (${cleanBlock})`, 120),
            description: clampText(`Pembayaran digital ${data.method} · Ref ${existing.referenceCode}`, 400),
            amount: data.amount,
            month: data.month,
            recordedByUid: user.uid,
            recordedByName: clampText(profile?.displayName || 'Bendahara RT 32', 80),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else if (linkedCash.length > 0) {
        linkedCash.forEach((tx) => {
          batch.delete(doc(db, 'cash_transactions', tx.id));
        });
      }

      await batch.commit();
      await recordActivityLog('iuran', `Memperbarui pembayaran iuran ${existing.referenceCode}`, `${cleanName} · ${data.status.toUpperCase()}`);
      pushToast('Pembayaran Iuran Diperbarui', `${cleanName} (${existing.referenceCode}) tersimpan real-time.`, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `dues_payments/${payment.id}`, 'Gagal Mengubah Pembayaran Iuran');
      return false;
    }
  };

  const handleDeleteDuesPayment = async (payment: DuesPayment, deleteLinkedCash = true) => {
    if (!user) return;
    const isOwnerPending = !isAdmin && payment.uid === user.uid && payment.status === 'pending';
    if (!isAdmin && !isOwnerPending) {
      pushToast('Akses Ditolak', 'Hanya iuran menunggu verifikasi milik Anda atau pengurus yang dapat menghapus.', 'warning');
      return;
    }
    try {
      const linkedCash =
        isAdmin && deleteLinkedCash
          ? transactions.filter((t) =>
              Boolean(t.description && payment.referenceCode && t.description.includes(payment.referenceCode)),
            )
          : [];

      if (linkedCash.length > 0) {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'dues_payments', payment.id));
        linkedCash.forEach((tx) => {
          batch.delete(doc(db, 'cash_transactions', tx.id));
        });
        await batch.commit();
      } else {
        await deleteDoc(doc(db, 'dues_payments', payment.id));
      }

      await recordActivityLog(
        'iuran',
        `Menghapus pembayaran iuran ${payment.referenceCode}`,
        linkedCash.length > 0 ? 'Termasuk entri kas terkait' : undefined,
      );
      pushToast(
        'Catatan Iuran Dihapus',
        linkedCash.length > 0
          ? `Pembayaran ${payment.referenceCode} & entri kas terkait telah dihapus.`
          : `Data pembayaran ${payment.referenceCode} telah dihapus.`,
        'info',
      );
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `dues_payments/${payment.id}`, 'Gagal Menghapus Iuran');
    }
  };

  const handleAddCashTransaction = async (data: {
    type: CashType;
    category: CashCategory;
    title: string;
    description: string;
    amount: number;
    month: string;
  }): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const id = generateSafeId('tx');
    const recordedByName = clampText(profile?.displayName || 'Bendahara RT 32', 80);
    try {
      await setDoc(doc(db, 'cash_transactions', id), {
        visibility: 'rt32_public',
        type: data.type,
        category: data.category,
        title: clampText(data.title, 120),
        description: clampText(data.description, 400),
        amount: data.amount,
        month: data.month,
        recordedByUid: user.uid,
        recordedByName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('kas', `Mencatat ${data.type === 'income' ? 'pemasukan' : 'pengeluaran'}: ${data.title}`);
      pushToast('Kas Diperbarui', 'Transaksi tercatat di laporan real-time.', 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `cash_transactions/${id}`, 'Gagal Mencatat Kas');
      return false;
    }
  };

  const handleUpdateCashTransaction = async (
    id: string,
    data: {
      type: CashType;
      category: CashCategory;
      title: string;
      description: string;
      amount: number;
      month: string;
    },
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const recordedByName = clampText(profile?.displayName || 'Bendahara RT 32', 80);
    try {
      const ref = doc(db, 'cash_transactions', id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          type: data.type,
          category: data.category,
          title: clampText(data.title, 120),
          description: clampText(data.description, 400),
          amount: data.amount,
          month: data.month,
          updatedAt: serverTimestamp(),
        });
      } else {
        await materializeCollectionStarters(
          'cash_transactions',
          INITIAL_CASH,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            recordedByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          id,
          {
            visibility: 'rt32_public',
            type: data.type,
            category: data.category,
            title: clampText(data.title, 120),
            description: clampText(data.description, 400),
            amount: data.amount,
            month: data.month,
            recordedByUid: user.uid,
            recordedByName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        );
      }
      await recordActivityLog('kas', `Memperbarui transaksi kas: ${data.title}`);
      pushToast('Kas Diperbarui Real-Time', data.title, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `cash_transactions/${id}`, 'Gagal Mengubah Kas');
      return false;
    }
  };

  const handleDeleteCashTransaction = async (id: string) => {
    if (!user || !isAdmin) return;
    try {
      const ref = doc(db, 'cash_transactions', id);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        if (transactions.length <= 1) {
          void markCollectionCleared('cash_transactions');
        }
        await deleteDoc(ref);
      } else {
        await materializeCollectionStarters(
          'cash_transactions',
          INITIAL_CASH,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            recordedByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          undefined,
          undefined,
          id,
        );
        if (transactions.length <= 1) {
          void markCollectionCleared('cash_transactions');
        }
      }
      await recordActivityLog('kas', 'Menghapus transaksi kas RT');
      pushToast('Transaksi Dihapus', 'Saldo kas RT langsung diperbarui real-time.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `cash_transactions/${id}`, 'Gagal Menghapus Kas');
    }
  };

  // --- COMPLAINTS & PANIC CRUD ---
  const handleSubmitComplaint = async (data: {
    title: string;
    description: string;
    category: ComplaintCategory;
    location: string;
    isPublic: boolean;
    notifyWhatsApp: boolean;
  }): Promise<boolean> => {
    if (!user) return false;
    const id = generateSafeId('cmp');
    const reporterName = clampText(profile?.displayName || user.displayName || 'Warga RT 32', 80);
    const houseBlock = clampText(profile?.houseBlock || 'Blok A-01', 32);

    try {
      await setDoc(doc(db, 'complaints', id), {
        reporterUid: user.uid,
        reporterName,
        houseBlock,
        title: clampText(data.title, 140),
        description: clampText(data.description, 1500),
        category: data.category,
        location: clampText(data.location, 120),
        status: 'baru',
        isPublic: data.isPublic,
        whatsappSent: data.notifyWhatsApp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('pengaduan', `Mengirim pengaduan: ${data.title}`, data.location);
      pushToast('Pengaduan Diterima', 'Laporan lingkungan Anda telah masuk ke sistem RT 32.', 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `complaints/${id}`, 'Gagal Mengirim Pengaduan');
      return false;
    }
  };

  const handleUpdateComplaint = async (
    complaintId: string,
    status: ComplaintStatus,
    adminResponse: string,
  ) => {
    if (!user || !isAdmin) return;
    try {
      await updateDoc(doc(db, 'complaints', complaintId), {
        status,
        adminResponse: clampText(adminResponse, 600),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('pengaduan', `Memperbarui status pengaduan menjadi ${status}`);
      pushToast('Status Diperbarui', `Pengaduan kini berstatus ${status}.`, 'success');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `complaints/${complaintId}`, 'Gagal Memperbarui Pengaduan');
    }
  };

  const handleEditComplaint = async (
    complaintId: string,
    data: {
      title: string;
      description: string;
      category: ComplaintCategory;
      location: string;
      status: ComplaintStatus;
      isPublic: boolean;
      adminResponse: string;
    },
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    try {
      await updateDoc(doc(db, 'complaints', complaintId), {
        title: clampText(data.title, 140),
        description: clampText(data.description, 1500),
        category: data.category,
        location: clampText(data.location, 120),
        status: data.status,
        isPublic: data.isPublic,
        adminResponse: clampText(data.adminResponse, 600),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('pengaduan', `Mengedit pengaduan: ${data.title}`);
      pushToast('Pengaduan Diperbarui', data.title, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `complaints/${complaintId}`, 'Gagal Mengedit Pengaduan');
      return false;
    }
  };

  const handleDeleteComplaint = async (complaintId: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'complaints', complaintId));
      await recordActivityLog('pengaduan', 'Menghapus laporan pengaduan');
      pushToast('Pengaduan Dihapus', 'Laporan pengaduan telah dihapus.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `complaints/${complaintId}`, 'Gagal Menghapus Pengaduan');
    }
  };

  const handleEscalateComplaintToPoll = async (complaint: Complaint) => {
    if (!user || !isAdmin) return;
    const ok = await handleCreatePoll({
      question: `Tindak Lanjut Pengaduan: ${complaint.title}`,
      description: `Lokasi: ${complaint.location}. ${complaint.description.slice(0, 220)}`,
      options: ['Segera Perbaiki dengan Dana Kas RT', 'Jadwalkan Kerja Bakti Warga', 'Tunda ke Periode Berikutnya'],
      deadline: 'Akhir Bulan Ini',
    });
    if (ok) setActiveTab('forum');
  };

  const handleRecordRepairExpense = async (complaint: Complaint, amount: number) => {
    if (!user || !isAdmin) return;
    const ok = await handleAddCashTransaction({
      type: 'expense',
      category: 'fasilitas',
      title: `Perbaikan: ${complaint.title}`,
      description: `Tindak lanjut pengaduan di ${complaint.location} oleh ${complaint.reporterName}`,
      amount,
      month: getCurrentMonthKey(),
    });
    if (ok) {
      await handleUpdateComplaint(
        complaint.id,
        'selesai',
        `Biaya penanganan sebesar Rp ${amount.toLocaleString('id-ID')} telah dicatat di Buku Kas RT.`,
      );
    }
  };

  const handleTriggerPanic = async (type: EmergencyType, message: string): Promise<boolean> => {
    if (!user) return false;
    const id = generateSafeId('sos');
    const reporterName = clampText(profile?.displayName || user.displayName || 'Warga RT 32', 80);
    const houseBlock = clampText(profile?.houseBlock || 'Blok A-01', 32);

    try {
      await setDoc(doc(db, 'panic_alerts', id), {
        reporterUid: user.uid,
        reporterName,
        houseBlock,
        emergencyType: type,
        message: clampText(message, 400),
        status: 'aktif',
        whatsappDispatched: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('panik', `Sinyal Panik Darurat (${type.toUpperCase()})`, `${reporterName} · ${houseBlock}`);
      triggerBrowserPush('DARURAT PANIK RT 32', `${reporterName} (${houseBlock}) — ${type.toUpperCase()}`);
      pushToast('Sinyal Panik Terkirim!', 'Pengurus RT & Pos Kamling menerima peringatan darurat.', 'danger');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `panic_alerts/${id}`, 'Gagal Mengirim Sinyal Panik');
      return false;
    }
  };

  const handleResolvePanic = async (alertId: string, nextStatus: 'ditangani' | 'selesai') => {
    if (!user || !isAdmin) return;
    try {
      await updateDoc(doc(db, 'panic_alerts', alertId), {
        status: nextStatus,
        handledByName: clampText(profile?.displayName || 'Pengurus RT 32', 80),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('panik', `Sinyal darurat ditandai ${nextStatus}`);
      pushToast('Penanganan Darurat', `Status sinyal darurat: ${nextStatus}.`, 'success');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `panic_alerts/${alertId}`, 'Gagal Memperbarui Darurat');
    }
  };

  const handleDeletePanic = async (alertId: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'panic_alerts', alertId));
      pushToast('Riwayat Darurat Dihapus', 'Catatan sinyal panik telah dihapus.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `panic_alerts/${alertId}`, 'Gagal Menghapus Sinyal Panik');
    }
  };

  // --- FORUM & POLLS CRUD ---
  const handleCreatePost = async (data: {
    category: ForumCategory;
    title: string;
    content: string;
  }): Promise<boolean> => {
    if (!user) return false;
    const id = generateSafeId('frm');
    const authorName = `${clampText(profile?.displayName || user.displayName || 'Warga', 50)} · ${clampText(profile?.houseBlock || 'RT 32', 20)}`;
    const authorRole = isAdmin ? 'pengurus' : 'warga';
    try {
      await setDoc(doc(db, 'forum_posts', id), {
        visibility: 'rt32_public',
        authorUid: user.uid,
        authorName,
        authorRole,
        category: data.category,
        title: clampText(data.title, 160),
        content: clampText(data.content, 2000),
        replyCount: 0,
        status: 'terbuka',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('forum', `Membuka topik forum: ${data.title}`);
      pushToast('Topik Terbit', 'Diskusi Anda telah dibuka untuk warga RT 32.', 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `forum_posts/${id}`, 'Gagal Membuat Topik');
      return false;
    }
  };

  const handleEditPost = async (
    postId: string,
    data: {
      category: ForumCategory;
      title: string;
      content: string;
      status: ForumStatus;
    },
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    try {
      const ref = doc(db, 'forum_posts', postId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          category: data.category,
          title: clampText(data.title, 160),
          content: clampText(data.content, 2000),
          status: data.status,
          updatedAt: serverTimestamp(),
        });
      } else {
        await materializeCollectionStarters(
          'forum_posts',
          INITIAL_FORUM,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            replyCount: 0,
            status: 'terbuka',
            authorUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          postId,
          {
            visibility: 'rt32_public',
            authorUid: user.uid,
            authorName: `${clampText(profile?.displayName || user.displayName || 'Pengurus', 50)} · ${clampText(profile?.houseBlock || 'RT 32', 20)}`,
            authorRole: 'pengurus',
            category: data.category,
            title: clampText(data.title, 160),
            content: clampText(data.content, 2000),
            replyCount: 0,
            status: data.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        );
      }
      await recordActivityLog('forum', `Mengedit topik forum: ${data.title}`);
      pushToast('Topik Diperbarui', data.title, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `forum_posts/${postId}`, 'Gagal Mengedit Topik');
      return false;
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!user || !isAdmin) return;
    try {
      const ref = doc(db, 'forum_posts', postId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        if (forumPosts.length <= 1) {
          await markCollectionCleared('forum_posts');
        }
        await deleteDoc(ref);
      } else {
        await materializeCollectionStarters(
          'forum_posts',
          INITIAL_FORUM,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            replyCount: 0,
            status: 'terbuka',
            authorUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          undefined,
          undefined,
          postId,
        );
        if (forumPosts.length <= 1) {
          await markCollectionCleared('forum_posts');
        }
      }
      if (expandedPostId === postId) setExpandedPostId(null);
      await recordActivityLog('forum', 'Menghapus topik forum warga');
      pushToast('Topik Dihapus', 'Diskusi forum telah dihapus.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `forum_posts/${postId}`, 'Gagal Menghapus Topik');
    }
  };

  const handleCreateReply = async (postId: string, content: string): Promise<boolean> => {
    if (!user) return false;
    try {
      const postSnap = await getDoc(doc(db, 'forum_posts', postId));
      if (!postSnap.exists()) {
        if (!isAdmin) {
          pushToast(
            'Menunggu Inisialisasi Data',
            'Pengurus RT perlu mengklik "Inisialisasi Data RT 32" di Beranda agar diskusi contoh aktif di database.',
            'warning',
          );
          return false;
        }
        await materializeCollectionStarters(
          'forum_posts',
          INITIAL_FORUM,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            replyCount: 0,
            status: 'terbuka',
            authorUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );
      }

      const replyId = generateSafeId('rep');
      const authorName = clampText(profile?.displayName || user.displayName || 'Warga RT 32', 80);
      const authorRole = isAdmin ? 'pengurus' : 'warga';

      const batch = writeBatch(db);
      batch.set(doc(db, 'forum_posts', postId, 'replies', replyId), {
        visibility: 'rt32_public',
        postId,
        authorUid: user.uid,
        authorName,
        authorRole,
        content: clampText(content, 1200),
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'forum_posts', postId), {
        replyCount: increment(1),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      await recordActivityLog('forum', 'Membalas topik diskusi warga');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.WRITE, `forum_posts/${postId}/replies`, 'Gagal Mengirim Balasan');
      return false;
    }
  };

  const handleEditReply = async (postId: string, replyId: string, content: string): Promise<boolean> => {
    if (!user || !isSuperAdmin) return false;
    try {
      await updateDoc(doc(db, 'forum_posts', postId, 'replies', replyId), {
        content: clampText(content, 1200),
      });
      pushToast('Balasan Diperbarui', 'Komentar forum telah diperbarui.', 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `forum_posts/${postId}/replies/${replyId}`, 'Gagal Mengedit Balasan');
      return false;
    }
  };

  const handleDeleteReply = async (postId: string, replyId: string) => {
    if (!user || !isAdmin) return;
    try {
      const postRef = doc(db, 'forum_posts', postId);
      const replyRef = doc(db, 'forum_posts', postId, 'replies', replyId);
      const postSnap = await getDoc(postRef);
      const batch = writeBatch(db);
      batch.delete(replyRef);
      if (postSnap.exists()) {
        const currentCount = Number((postSnap.data() as ForumPost).replyCount) || 0;
        if (currentCount > 0) {
          batch.update(postRef, {
            replyCount: increment(-1),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      pushToast('Balasan Dihapus', 'Komentar & jumlah balasan diperbarui.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `forum_posts/${postId}/replies/${replyId}`, 'Gagal Menghapus Balasan');
    }
  };

  const handleUpdatePostStatus = async (postId: string, status: ForumStatus) => {
    if (!user || !isAdmin) return;
    try {
      const ref = doc(db, 'forum_posts', postId);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await materializeCollectionStarters(
          'forum_posts',
          INITIAL_FORUM,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            replyCount: 0,
            status: 'terbuka',
            authorUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );
      }
      await updateDoc(ref, {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `forum_posts/${postId}`, 'Gagal Mengubah Status Topik');
    }
  };

  const handleCreatePoll = async (data: {
    question: string;
    description: string;
    options: string[];
    deadline: string;
  }): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const id = generateSafeId('poll');
    const opts = data.options.map((lbl, idx) => ({ id: `opt_${idx + 1}`, label: clampText(lbl, 100) }));
    const optionCounts: Record<string, number> = {};
    opts.forEach((o) => {
      optionCounts[o.id] = 0;
    });

    try {
      await setDoc(doc(db, 'polls', id), {
        visibility: 'rt32_public',
        question: clampText(data.question, 200),
        description: clampText(data.description, 600),
        options: opts,
        optionCounts,
        totalVotes: 0,
        status: 'aktif',
        deadline: clampText(data.deadline, 40),
        createdByUid: user.uid,
        createdByName: clampText(profile?.displayName || 'Pengurus RT 32', 80),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('voting', `Membuka voting baru: ${data.question}`);
      pushToast('Voting Dibuka', data.question, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `polls/${id}`, 'Gagal Membuat Voting');
      return false;
    }
  };

  const handleEditPoll = async (
    pollId: string,
    data: {
      question: string;
      description: string;
      deadline: string;
      status: 'aktif' | 'ditutup';
    },
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    try {
      const ref = doc(db, 'polls', pollId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          question: clampText(data.question, 200),
          description: clampText(data.description, 600),
          deadline: clampText(data.deadline, 40),
          status: data.status,
          updatedAt: serverTimestamp(),
        });
      } else {
        const starterPoll = INITIAL_POLLS.find((p) => p.id === pollId) || INITIAL_POLLS[0];
        const zeroCounts: Record<string, number> = {};
        starterPoll.options.forEach((o) => {
          zeroCounts[o.id] = 0;
        });
        await materializeCollectionStarters(
          'polls',
          INITIAL_POLLS,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            totalVotes: 0,
            optionCounts: { opt_1: 0, opt_2: 0, opt_3: 0 },
            createdByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          pollId,
          {
            visibility: 'rt32_public',
            question: clampText(data.question, 200),
            description: clampText(data.description, 600),
            options: starterPoll.options,
            optionCounts: zeroCounts,
            totalVotes: 0,
            status: data.status,
            deadline: clampText(data.deadline, 40),
            createdByUid: user.uid,
            createdByName: clampText(profile?.displayName || 'Pengurus RT 32', 80),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        );
      }
      await recordActivityLog('voting', `Mengedit voting: ${data.question}`);
      pushToast('Voting Diperbarui', data.question, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `polls/${pollId}`, 'Gagal Mengedit Voting');
      return false;
    }
  };

  const handleDeletePoll = async (pollId: string) => {
    if (!user || !isAdmin) return;
    try {
      const ref = doc(db, 'polls', pollId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        if (polls.length <= 1) {
          await markCollectionCleared('polls');
        }
        await deleteDoc(ref);
      } else {
        await materializeCollectionStarters(
          'polls',
          INITIAL_POLLS,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            totalVotes: 0,
            optionCounts: { opt_1: 0, opt_2: 0, opt_3: 0 },
            createdByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          undefined,
          undefined,
          pollId,
        );
        if (polls.length <= 1) {
          await markCollectionCleared('polls');
        }
      }
      await recordActivityLog('voting', 'Menghapus voting warga');
      pushToast('Voting Dihapus', 'Jajak pendapat telah dihapus.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `polls/${pollId}`, 'Gagal Menghapus Voting');
    }
  };

  const handlePromotePostToPoll = async (post: ForumPost) => {
    if (!user || !isAdmin) return;
    const cleanTitle = post.title.trim();
    const question = cleanTitle.length >= 5 ? cleanTitle : `Usulan Warga: ${cleanTitle}`;
    await handleCreatePoll({
      question,
      description: `Diangkat dari usulan ${post.authorName}: ${post.content.slice(0, 200)}`,
      options: ['Setuju Dilaksanakan', 'Perlu Penyempurnaan', 'Tidak Setuju'],
      deadline: 'Akhir Bulan Ini',
    });
  };

  const handleCastVote = async (poll: Poll, optionId: string) => {
    if (!user || userVotes[poll.id] || poll.status !== 'aktif') return;
    try {
      const pollSnap = await getDoc(doc(db, 'polls', poll.id));
      if (!pollSnap.exists()) {
        if (!isAdmin) {
          pushToast(
            'Menunggu Inisialisasi Data',
            'Pengurus RT perlu mengklik "Inisialisasi Data RT 32" di Beranda agar jajak pendapat aktif di database.',
            'warning',
          );
          return;
        }
        await materializeCollectionStarters(
          'polls',
          INITIAL_POLLS,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            totalVotes: 0,
            optionCounts: { opt_1: 0, opt_2: 0, opt_3: 0 },
            createdByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );
      }

      const batch = writeBatch(db);
      batch.set(doc(db, 'polls', poll.id, 'votes', user.uid), {
        voterUid: user.uid,
        optionId,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'polls', poll.id), {
        [`optionCounts.${optionId}`]: increment(1),
        totalVotes: increment(1),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setUserVotes((prev) => ({ ...prev, [poll.id]: optionId }));
      await recordActivityLog('voting', `Memberikan suara pada: ${poll.question}`);
      pushToast('Suara Tercatat', 'Terima kasih telah berpartisipasi dalam keputusan warga.', 'success');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.WRITE, `polls/${poll.id}/votes/${user.uid}`, 'Gagal Mencatat Suara');
    }
  };

  const handleTogglePollStatus = async (pollId: string, nextStatus: 'aktif' | 'ditutup') => {
    if (!user || !isAdmin) return;
    try {
      const ref = doc(db, 'polls', pollId);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await materializeCollectionStarters(
          'polls',
          INITIAL_POLLS,
          ({ id: _sid, ...rest }) => ({
            ...rest,
            totalVotes: 0,
            optionCounts: { opt_1: 0, opt_2: 0, opt_3: 0 },
            createdByUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );
      }
      await updateDoc(ref, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `polls/${pollId}`, 'Gagal Mengubah Status Voting');
    }
  };

  // --- GUESTBOOK CRUD ---
  const handleGuestCheckIn = async (data: {
    visitorName: string;
    originOrIdentity: string;
    hostName: string;
    hostBlock: string;
    purpose: string;
    vehiclePlate: string;
  }): Promise<boolean> => {
    if (!user) return false;
    const id = generateSafeId('gst');
    try {
      await setDoc(doc(db, 'guestbook_entries', id), {
        recordedByUid: user.uid,
        visitorName: clampText(data.visitorName, 100),
        originOrIdentity: clampText(data.originOrIdentity, 120),
        hostName: clampText(data.hostName, 80),
        hostBlock: clampText(data.hostBlock, 32),
        purpose: clampText(data.purpose, 200),
        vehiclePlate: clampText(data.vehiclePlate, 20),
        status: 'berkunjung',
        checkInAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('buku_tamu', `Tamu masuk: ${data.visitorName}`, `Tujuan: ${data.hostBlock}`);
      pushToast('Tamu Tercatat', `${data.visitorName} tercatat berkunjung ke ${data.hostBlock}.`, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.CREATE, `guestbook_entries/${id}`, 'Gagal Mencatat Tamu');
      return false;
    }
  };

  const handleGuestCheckOut = async (entryId: string) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'guestbook_entries', entryId), {
        status: 'selesai',
        checkOutAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('buku_tamu', 'Tamu dicatat keluar (check-out)');
      pushToast('Kunjungan Selesai', 'Status tamu telah diperbarui.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `guestbook_entries/${entryId}`, 'Gagal Memperbarui Tamu');
    }
  };

  const handleUpdateGuestEntry = async (
    entryId: string,
    data: {
      visitorName: string;
      originOrIdentity: string;
      hostName: string;
      hostBlock: string;
      purpose: string;
      vehiclePlate: string;
      status: 'berkunjung' | 'selesai';
    },
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    try {
      await updateDoc(doc(db, 'guestbook_entries', entryId), {
        visitorName: clampText(data.visitorName, 100),
        originOrIdentity: clampText(data.originOrIdentity, 120),
        hostName: clampText(data.hostName, 80),
        hostBlock: clampText(data.hostBlock, 32),
        purpose: clampText(data.purpose, 200),
        vehiclePlate: clampText(data.vehiclePlate, 20),
        status: data.status,
        ...(data.status === 'selesai' ? { checkOutAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('buku_tamu', `Mengedit catatan tamu: ${data.visitorName}`);
      pushToast('Catatan Tamu Diperbarui', data.visitorName, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `guestbook_entries/${entryId}`, 'Gagal Mengedit Tamu');
      return false;
    }
  };

  const handleDeleteGuestEntry = async (entryId: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'guestbook_entries', entryId));
      await recordActivityLog('buku_tamu', 'Menghapus catatan buku tamu');
      pushToast('Catatan Tamu Dihapus', 'Entri buku tamu telah dihapus.', 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `guestbook_entries/${entryId}`, 'Gagal Menghapus Tamu');
    }
  };

  // --- REAL-TIME KEPENDUDUKAN (SINKRON DETERMINISTIK DARI BUKU INDUK) ---
  const derivePopulationTotals = useCallback((list: ResidentRecord[]) => {
    const active = list.filter((r) => r.status === 'aktif');
    const inactive = list.filter((r) => r.status !== 'aktif');
    const totalActiveResidents = active.reduce((s, r) => s + (Number(r.familyMembersCount) || 0), 0);
    const totalHouseholds = active.length;
    const totalRemoved =
      inactive.reduce((s, r) => s + (Number(r.familyMembersCount) || 0) + (Number(r.removedMembers) || 0), 0) +
      active.reduce((s, r) => s + (Number(r.removedMembers) || 0), 0);
    const totalAdded = totalActiveResidents + totalRemoved;
    return { totalActiveResidents, totalHouseholds, totalAdded, totalRemoved };
  }, []);

  const effectivePopulationStats = useMemo<PopulationStats>(() => {
    if (isAdmin && residentsLoaded) {
      const derived = derivePopulationTotals(residents);
      return {
        ...populationStats,
        ...derived,
        lastActionNote:
          residents.length === 0
            ? 'Belum ada data kependudukan tercatat'
            : populationStats.lastActionNote || 'Tersinkron otomatis dengan Buku Induk',
      };
    }
    return populationStats;
  }, [isAdmin, residentsLoaded, residents, populationStats, derivePopulationTotals]);

  // 1-time guarded Firestore reconciliation if stale population_stats diverges from Buku Induk
  useEffect(() => {
    if (!authReady || !user || !isAdmin || !residentsLoaded || !popStatsLoaded) return;
    if (hasReconciledPopStatsRef.current) return;

    const derived = derivePopulationTotals(residents);
    const isDiverged =
      populationStats.totalActiveResidents !== derived.totalActiveResidents ||
      populationStats.totalHouseholds !== derived.totalHouseholds ||
      populationStats.totalAdded !== derived.totalAdded ||
      populationStats.totalRemoved !== derived.totalRemoved;

    hasReconciledPopStatsRef.current = true;
    if (!isDiverged) return;

    const note =
      residents.length === 0
        ? 'Sinkronisasi otomatis: Buku Induk kosong (0 jiwa)'
        : `Sinkronisasi otomatis dengan ${residents.length} catatan Buku Induk`;
    const persistedCleared = {
      ...(populationStats.clearedCollections || {}),
      ...clearedCollectionsRef.current,
    };
    void setDoc(doc(db, 'population_stats', 'rt32_summary'), {
      visibility: 'rt32_public',
      ...derived,
      lastActionNote: clampText(note, 200),
      ...(Object.keys(persistedCleared).length > 0 ? { clearedCollections: persistedCleared } : {}),
      updatedByName: clampText(profile?.displayName || user.displayName || 'Pengurus RT 32', 80),
      updatedAt: serverTimestamp(),
    }).catch(() => {
      // Non-blocking sync; effectivePopulationStats still guarantees accurate UI
    });
  }, [
    authReady,
    user,
    isAdmin,
    residentsLoaded,
    popStatsLoaded,
    residents,
    populationStats,
    profile?.displayName,
    derivePopulationTotals,
  ]);

  const handleReconcilePopulationStats = async () => {
    if (!user || !isAdmin) return;
    const derived = derivePopulationTotals(residents);
    const note =
      residents.length === 0
        ? 'Sinkronisasi manual: Buku Induk kosong'
        : `Sinkronisasi manual: ${derived.totalActiveResidents} jiwa aktif (${derived.totalHouseholds} KK)`;
    const persistedCleared = {
      ...(populationStats.clearedCollections || {}),
      ...clearedCollectionsRef.current,
    };
    try {
      await setDoc(doc(db, 'population_stats', 'rt32_summary'), {
        visibility: 'rt32_public',
        ...derived,
        lastActionNote: clampText(note, 200),
        ...(Object.keys(persistedCleared).length > 0 ? { clearedCollections: persistedCleared } : {}),
        updatedByName: clampText(profile?.displayName || user.displayName || 'Pengurus RT 32', 80),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('kependudukan', 'Sinkronisasi ulang statistik kependudukan RT 32', note);
      pushToast('Statistik Tersinkron', 'Semua angka kependudukan kini cocok dengan Buku Induk.', 'success');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.WRITE, 'population_stats/rt32_summary', 'Gagal Sinkronisasi Statistik');
    }
  };

  const computeAndAttachStats = (
    batch: ReturnType<typeof writeBatch>,
    nextResidents: ResidentRecord[],
    note: string,
  ) => {
    const derived = derivePopulationTotals(nextResidents);
    const persistedCleared = {
      ...(populationStats.clearedCollections || {}),
      ...clearedCollectionsRef.current,
    };
    batch.set(doc(db, 'population_stats', 'rt32_summary'), {
      visibility: 'rt32_public',
      ...derived,
      lastActionNote: clampText(note, 200),
      ...(Object.keys(persistedCleared).length > 0 ? { clearedCollections: persistedCleared } : {}),
      updatedByName: clampText(profile?.displayName || user?.displayName || 'Pengurus RT 32', 80),
      updatedAt: serverTimestamp(),
    });
  };

  const handleAddOrUpdateResident = async (
    data: {
      fullName: string;
      houseBlock: string;
      kkNumber: string;
      residentType: ResidentType;
      status: ResidentStatus;
      familyMembersCount: number;
      phone: string;
      notes: string;
      changeType: ResidentChangeType;
      cancelReduction?: boolean;
    },
    editingId?: string | null,
  ): Promise<boolean> => {
    if (!user || !isAdmin) return false;
    const recordedByName = clampText(profile?.displayName || user.displayName || 'Pengurus RT 32', 80);
    const batch = writeBatch(db);

    if (editingId) {
      const prev = residents.find((r) => r.id === editingId);
      const prevRemoved = Number(prev?.removedMembers) || 0;
      let nextRemovedMembers = prevRemoved;
      if (data.cancelReduction) {
        nextRemovedMembers = 0;
      } else if (prev && prev.status === 'aktif' && data.status === 'aktif') {
        if (data.familyMembersCount < prev.familyMembersCount) {
          nextRemovedMembers = Math.min(200, prevRemoved + (prev.familyMembersCount - data.familyMembersCount));
        } else if (data.familyMembersCount > prev.familyMembersCount && prevRemoved > 0) {
          nextRemovedMembers = Math.max(0, prevRemoved - (data.familyMembersCount - prev.familyMembersCount));
        }
      }

      batch.update(doc(db, 'residents', editingId), {
        fullName: clampText(data.fullName, 100),
        houseBlock: clampText(data.houseBlock, 32),
        kkNumber: clampText(data.kkNumber, 32),
        residentType: data.residentType,
        status: data.status,
        familyMembersCount: data.familyMembersCount,
        removedMembers: nextRemovedMembers,
        phone: clampText(data.phone, 24),
        notes: clampText(data.notes, 300),
        changeType: data.status !== 'aktif' ? 'pengurangan' : data.changeType,
        recordedByUid: user.uid,
        recordedByName,
        updatedAt: serverTimestamp(),
      });

      const updatedRecord: ResidentRecord = {
        id: editingId,
        fullName: data.fullName,
        houseBlock: data.houseBlock,
        kkNumber: data.kkNumber,
        residentType: data.residentType,
        status: data.status,
        familyMembersCount: data.familyMembersCount,
        removedMembers: nextRemovedMembers,
        phone: data.phone,
        notes: data.notes,
        changeType: data.status !== 'aktif' ? 'pengurangan' : data.changeType,
        recordedByUid: user.uid,
        recordedByName,
      };
      const nextList = residents.map((r) => (r.id === editingId ? updatedRecord : r));
      computeAndAttachStats(
        batch,
        nextList,
        data.status !== 'aktif'
          ? `Mutasi ${data.status}: ${data.fullName} (-${data.familyMembersCount} jiwa)`
          : data.cancelReduction
            ? `Pengurangan dibatalkan: ${data.fullName} (${data.houseBlock})`
            : `Pembaruan: ${data.fullName} (${data.houseBlock})`,
      );

      try {
        await batch.commit();
        await recordActivityLog('kependudukan', `Memperbarui penduduk: ${data.fullName} (${data.houseBlock})`, `${data.familyMembersCount} jiwa · ${data.status}`);
        pushToast('Data Penduduk Diperbarui', 'Statistik penduduk RT 32 langsung tersinkron.', 'success');
        return true;
      } catch (err) {
        reportFirestoreFailure(err, OperationType.UPDATE, `residents/${editingId}`, 'Gagal Memperbarui Penduduk');
        return false;
      }
    } else {
      const id = generateSafeId('res');
      const newRecord: ResidentRecord = {
        id,
        fullName: clampText(data.fullName, 100),
        houseBlock: clampText(data.houseBlock, 32),
        kkNumber: clampText(data.kkNumber, 32),
        residentType: data.residentType,
        status: data.status,
        familyMembersCount: data.familyMembersCount,
        removedMembers: 0,
        phone: clampText(data.phone, 24),
        notes: clampText(data.notes, 300),
        changeType: data.status === 'aktif' ? 'penambahan' : 'pengurangan',
        recordedByUid: user.uid,
        recordedByName,
      };
      batch.set(doc(db, 'residents', id), {
        fullName: newRecord.fullName,
        houseBlock: newRecord.houseBlock,
        kkNumber: newRecord.kkNumber,
        residentType: newRecord.residentType,
        status: newRecord.status,
        familyMembersCount: newRecord.familyMembersCount,
        removedMembers: 0,
        phone: newRecord.phone,
        notes: newRecord.notes,
        changeType: newRecord.changeType,
        recordedByUid: user.uid,
        recordedByName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const nextList = [...residents, newRecord];
      computeAndAttachStats(
        batch,
        nextList,
        data.status === 'aktif'
          ? `Penambahan: ${data.fullName} (+${data.familyMembersCount} jiwa)`
          : `Mutasi ${data.status}: ${data.fullName} (-${data.familyMembersCount} jiwa)`,
      );

      try {
        await batch.commit();
        await recordActivityLog(
          'kependudukan',
          data.status === 'aktif'
            ? `Penambahan penduduk: ${data.fullName} (${data.houseBlock})`
            : `Mutasi ${data.status}: ${data.fullName} (${data.houseBlock})`,
          `${data.familyMembersCount} jiwa · ${data.status}`,
        );
        pushToast('Penduduk Ditambahkan', `${data.fullName} (${data.familyMembersCount} jiwa) tercatat real-time.`, 'success');
        return true;
      } catch (err) {
        reportFirestoreFailure(err, OperationType.CREATE, `residents/${id}`, 'Gagal Menambah Penduduk');
        return false;
      }
    }
  };

  const handleQuickMutateResident = async (
    resident: ResidentRecord,
    action: 'add_member' | 'remove_member' | 'mark_moved' | 'reactivate' | 'cancel_reduction',
  ) => {
    if (!user || !isAdmin) return;
    const batch = writeBatch(db);
    let nextCount = resident.familyMembersCount;
    let nextRemovedMembers = Number(resident.removedMembers) || 0;
    let nextStatus = resident.status;
    let nextChange: ResidentChangeType = resident.changeType;
    let note = '';

    if (action === 'add_member') {
      if (resident.familyMembersCount >= 30) return;
      nextCount = Math.min(30, resident.familyMembersCount + 1);
      if (nextRemovedMembers > 0) {
        nextRemovedMembers = Math.max(0, nextRemovedMembers - 1);
        nextChange = 'pembaruan';
        note = `Batal pengurangan / +1 jiwa di ${resident.houseBlock} (${resident.fullName})`;
      } else {
        nextChange = 'penambahan';
        note = `Penambahan +1 jiwa di ${resident.houseBlock} (${resident.fullName})`;
      }
    } else if (action === 'remove_member') {
      if (resident.familyMembersCount <= 1) return;
      nextCount = Math.max(1, resident.familyMembersCount - 1);
      nextRemovedMembers = Math.min(200, nextRemovedMembers + 1);
      nextChange = 'pengurangan';
      note = `Pengurangan -1 jiwa di ${resident.houseBlock} (${resident.fullName})`;
    } else if (action === 'mark_moved') {
      nextStatus = 'pindah';
      nextChange = 'pengurangan';
      note = `Pindah keluar: ${resident.fullName} (-${resident.familyMembersCount} jiwa)`;
    } else if (action === 'reactivate') {
      nextStatus = 'aktif';
      nextChange = 'pembaruan';
      note = `Batal pindah / aktif kembali: ${resident.fullName} (${resident.familyMembersCount} jiwa)`;
    } else if (action === 'cancel_reduction') {
      nextRemovedMembers = 0;
      nextStatus = 'aktif';
      nextChange = 'pembaruan';
      note = `Pengurangan dibatalkan: ${resident.fullName} (${resident.houseBlock})`;
    }

    const recordedByName = clampText(profile?.displayName || user.displayName || 'Pengurus RT 32', 80);

    batch.update(doc(db, 'residents', resident.id), {
      familyMembersCount: nextCount,
      removedMembers: nextRemovedMembers,
      status: nextStatus,
      changeType: nextChange,
      recordedByUid: user.uid,
      recordedByName,
      updatedAt: serverTimestamp(),
    });

    const nextList = residents.map((r) =>
      r.id === resident.id
        ? {
            ...r,
            familyMembersCount: nextCount,
            removedMembers: nextRemovedMembers,
            status: nextStatus,
            changeType: nextChange,
            recordedByUid: user.uid,
            recordedByName,
          }
        : r,
    );
    computeAndAttachStats(batch, nextList, note);

    try {
      await batch.commit();
      await recordActivityLog('kependudukan', note);
      pushToast('Mutasi Penduduk Real-Time', note, 'success');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `residents/${resident.id}`, 'Gagal Mutasi Penduduk');
    }
  };

  const handleDeleteResident = async (resident: ResidentRecord) => {
    if (!user || !isPopulationManager) return;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'residents', resident.id));
    const nextList = residents.filter((r) => r.id !== resident.id);
    const note =
      nextList.length === 0
        ? 'Buku Induk kosong setelah penghapusan data'
        : `Penghapusan data: ${resident.fullName} (${resident.houseBlock})`;
    computeAndAttachStats(batch, nextList, note);

    try {
      await batch.commit();
      await recordActivityLog('kependudukan', `Menghapus data penduduk: ${resident.fullName} (${resident.houseBlock})`);
      pushToast('Data Penduduk Dihapus', `${resident.fullName} dihapus & statistik disinkronkan.`, 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `residents/${resident.id}`, 'Gagal Menghapus Penduduk');
    }
  };

  // --- STAFF INVITES & ADMIN MANAGEMENT (SUPER ADMIN) ---
  const handleSaveStaffInvite = async (data: {
    email: string;
    displayName: string;
    houseBlock: string;
    position: Exclude<StaffPosition, 'super_admin'>;
    roleLabel: string;
    division: string;
    accessCode: string;
    active: boolean;
  }): Promise<boolean> => {
    if (!user || !isSuperAdmin) return false;
    const emailId = data.email.trim().toLowerCase();
    try {
      const ref = doc(db, 'staff_invites', emailId);
      const snap = await getDoc(ref);
      const batch = writeBatch(db);

      if (snap.exists()) {
        batch.update(ref, {
          displayName: clampText(data.displayName, 80),
          houseBlock: clampText(data.houseBlock, 32),
          position: data.position,
          roleLabel: clampText(data.roleLabel, 60),
          division: clampText(data.division, 60),
          accessCode: clampText(data.accessCode, 32),
          active: data.active,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          email: emailId,
          displayName: clampText(data.displayName, 80),
          houseBlock: clampText(data.houseBlock, 32),
          position: data.position,
          roleLabel: clampText(data.roleLabel, 60),
          division: clampText(data.division, 60),
          accessCode: clampText(data.accessCode, 32),
          active: data.active,
          assignedByUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Sync existing activated /admins/{uid} & /users/{uid} if matching email exists
      const activeMember = staffMembers.find((m) => m.email.toLowerCase() === emailId && m.position !== 'super_admin');
      if (activeMember) {
        batch.update(doc(db, 'admins', activeMember.uid), {
          displayName: clampText(data.displayName, 80),
          position: data.position,
          roleLabel: clampText(data.roleLabel, 60),
          division: clampText(data.division, 60),
          activationCode: clampText(data.accessCode, 32),
          active: data.active,
          updatedAt: serverTimestamp(),
        });
        const userSnap = await getDoc(doc(db, 'users', activeMember.uid));
        if (userSnap.exists()) {
          batch.update(doc(db, 'users', activeMember.uid), {
            role: data.active ? 'pengurus' : 'warga',
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      await recordActivityLog('pengaturan', `Menetapkan login khusus ${data.roleLabel}`, emailId);
      pushToast('Akun Pengurus Disimpan', `${data.displayName} (${data.roleLabel}) siap login.`, 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.WRITE, `staff_invites/${emailId}`, 'Gagal Menyimpan Otorisasi');
      return false;
    }
  };

  const handleToggleStaffInvite = async (invite: StaffInvite) => {
    if (!user || !isSuperAdmin) return;
    const nextActive = !invite.active;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'staff_invites', invite.id), {
        active: nextActive,
        updatedAt: serverTimestamp(),
      });
      const member = staffMembers.find((m) => m.email.toLowerCase() === invite.email.toLowerCase() && m.position !== 'super_admin');
      if (member) {
        batch.update(doc(db, 'admins', member.uid), {
          active: nextActive,
          updatedAt: serverTimestamp(),
        });
        const userSnap = await getDoc(doc(db, 'users', member.uid));
        if (userSnap.exists()) {
          batch.update(doc(db, 'users', member.uid), {
            role: nextActive ? 'pengurus' : 'warga',
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      pushToast('Status Diperbarui', `${invite.email} kini ${nextActive ? 'Aktif' : 'Nonaktif'}.`, 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `staff_invites/${invite.id}`, 'Gagal Mengubah Status');
    }
  };

  const handleDeleteStaffInvite = async (invite: StaffInvite) => {
    if (!user || !isSuperAdmin) return;
    try {
      await deleteDoc(doc(db, 'staff_invites', invite.id));
      pushToast('Otorisasi Dihapus', `${invite.email} dihapus dari daftar pengurus.`, 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `staff_invites/${invite.id}`, 'Gagal Menghapus Otorisasi');
    }
  };

  const handleToggleStaffMember = async (member: StaffMarker) => {
    if (!user || !isSuperAdmin) return;
    const nextActive = !member.active;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'admins', member.uid), {
        active: nextActive,
        updatedAt: serverTimestamp(),
      });
      const invEmail = member.email.toLowerCase();
      if (invEmail && staffInvites.some((i) => i.id === invEmail)) {
        batch.update(doc(db, 'staff_invites', invEmail), {
          active: nextActive,
          updatedAt: serverTimestamp(),
        });
      }
      const userSnap = await getDoc(doc(db, 'users', member.uid));
      if (userSnap.exists()) {
        batch.update(doc(db, 'users', member.uid), {
          role: nextActive ? 'pengurus' : 'warga',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      pushToast('Hak Akses Diperbarui', `${member.displayName} kini ${nextActive ? 'Aktif' : 'Dibekukan'}.`, 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.UPDATE, `admins/${member.uid}`, 'Gagal Mengubah Akses Pengurus');
    }
  };

  const handleRevokeStaffMember = async (member: StaffMarker) => {
    if (!user || !isSuperAdmin) return;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'admins', member.uid));
      const invEmail = member.email.toLowerCase();
      if (invEmail && staffInvites.some((i) => i.id === invEmail)) {
        batch.update(doc(db, 'staff_invites', invEmail), {
          active: false,
          updatedAt: serverTimestamp(),
        });
      }
      const userSnap = await getDoc(doc(db, 'users', member.uid));
      if (userSnap.exists()) {
        batch.update(doc(db, 'users', member.uid), {
          role: 'warga',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      pushToast('Akses Dicabut', `${member.displayName} dikembalikan menjadi Warga biasa.`, 'info');
    } catch (err) {
      reportFirestoreFailure(err, OperationType.DELETE, `admins/${member.uid}`, 'Gagal Mencabut Akses');
    }
  };

  // --- SITE SETTINGS (SUPER ADMIN ONLY) ---
  const handleSaveSiteSettings = async (
    data: Omit<SiteSettings, 'visibility' | 'updatedByName' | 'updatedAt'>,
  ): Promise<boolean> => {
    if (!user || !isSuperAdmin) return false;
    try {
      await setDoc(doc(db, 'site_settings', 'rt32_config'), {
        visibility: 'rt32_public',
        portalName: clampText(data.portalName, 60),
        portalTagline: clampText(data.portalTagline, 120),
        heroTitle: clampText(data.heroTitle, 160),
        heroSubtitle: clampText(data.heroSubtitle, 400),
        heroImageUrl: clampText(data.heroImageUrl || '', 350000),
        heroImageCaption: clampText(data.heroImageCaption || '', 220),
        logoUrl: clampText(data.logoUrl || '', 200000),
        rtWhatsapp: clampText(data.rtWhatsapp || '', 24),
        qrisNmid: clampText(data.qrisNmid || '', 60),
        qrisImageUrl: clampText(data.qrisImageUrl || '', 280000),
        vaBri: clampText(data.vaBri || '', 40),
        vaBca: clampText(data.vaBca || '', 40),
        bankAccountName: clampText(data.bankAccountName, 80),
        duesRates: data.duesRates,
        duesPackageMeta: data.duesPackageMeta ?? siteSettings.duesPackageMeta ?? {},
        paymentChannelConfigs: data.paymentChannelConfigs ?? siteSettings.paymentChannelConfigs ?? {},
        updatedByName: clampText(profile?.displayName || 'Super Admin RT 32', 80),
        updatedAt: serverTimestamp(),
      });
      await recordActivityLog('pengaturan', 'Super Admin memperbarui tampilan & konfigurasi portal web secara real-time');
      pushToast('Pengaturan & Tampilan Diterapkan', 'Semua halaman langsung diperbarui real-time.', 'success');
      return true;
    } catch (err) {
      reportFirestoreFailure(err, OperationType.WRITE, 'site_settings/rt32_config', 'Gagal Menyimpan Pengaturan');
      return false;
    }
  };

  const handleDownloadJsonArchive = () => {
    const archive = {
      exportedAt: new Date().toISOString(),
      neighborhood: siteSettings.portalName,
      populationStats: effectivePopulationStats,
      residents: isAdmin ? residents : [],
      announcements,
      activities,
      contacts,
      cashTransactions: transactions,
      duesPayments,
      complaints,
      forumPosts,
      polls,
      guestbookEntries,
      activityLogs,
    };
    const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Arsip_Backup_RT32_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRequestPush = async () => {
    if (typeof Notification === 'undefined') {
      pushToast('Tidak Didukung', 'Peramban ini tidak mendukung notifikasi desktop.', 'warning');
      return;
    }
    const res = await Notification.requestPermission();
    setPushPermission(res);
    if (res === 'granted') {
      triggerBrowserPush('Notifikasi RT 32 Aktif', 'Anda akan menerima pengumuman penting secara instan.');
      pushToast('Notifikasi Push Aktif', 'Pengumuman penting akan muncul secara instan.', 'success');
    }
  };

  const residentName = profile?.displayName || user?.displayName || 'Warga RT 32';
  const houseBlock = profile?.houseBlock || 'Blok A-01';
  const floatingBadgeText = isSuperAdmin
    ? `Super Admin · ${residentName}`
    : staffMarker?.active
      ? `${staffMarker.roleLabel} · ${residentName}`
      : residentName;

  const handleExportExecutiveSummaryPDF = (monthKey = getCurrentMonthKey()) => {
    const ketuaRt =
      staffMembers.find((m) => m.active && m.position === 'ketua_rt')?.displayName ||
      contacts.find((c) => c.category === 'pengurus_rt' && /ketua/i.test(c.role))?.name;
    const sekretaris =
      staffMembers.find((m) => m.active && m.position === 'sekretaris')?.displayName ||
      contacts.find((c) => c.category === 'pengurus_rt' && /sekretaris/i.test(c.role))?.name;
    const bendahara =
      staffMembers.find((m) => m.active && m.position === 'bendahara')?.displayName ||
      contacts.find((c) => c.category === 'pengurus_rt' && /bendahara/i.test(c.role))?.name ||
      (isSuperAdmin ? residentName : undefined);

    exportExecutiveSummaryPDF({
      portalName: siteSettings.portalName,
      portalTagline: siteSettings.portalTagline,
      monthKey,
      netCashBalance,
      transactions,
      duesPayments,
      populationStats: effectivePopulationStats,
      residents: isAdmin ? residents : [],
      includeResidentDetails: isAdmin,
      printedByName: user ? residentName : 'Warga / Pengunjung Publik',
      leadershipNames: { ketuaRt, sekretaris, bendahara },
    });
    pushToast(
      'Laporan Ringkasan PDF Siap',
      'Ringkasan keuangan dan kependudukan RT 32 berhasil dicetak ke format PDF.',
      'success',
    );
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#070B12] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0D131F]/95 backdrop-blur-sm border-b border-slate-200/90 dark:border-slate-800/80 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-6 lg:gap-8">
        {/* Zone 1: Brand Title */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Buka menu navigasi"
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="#beranda"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('beranda');
            }}
            className="inline-flex items-center gap-2.5 min-w-0 shrink-0"
          >
            {siteSettings.logoUrl && (
              <img
                src={siteSettings.logoUrl}
                alt={`Logo ${siteSettings.portalName}`}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            )}
            <span className="font-editorial text-base sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 leading-none">
              {siteSettings.portalName}
            </span>
          </a>
        </div>

        {/* Zone 2: Concise Single-Line Nav Links */}
        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
          {(
            [
              ['beranda', 'Beranda'],
              ['keuangan', 'Keuangan'],
              ['kependudukan', 'Penduduk'],
              ['layanan', 'Pengaduan'],
              ['forum', 'Forum'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 leading-none ${
                activeTab === id
                  ? 'border-[#064E3B] text-[#064E3B] dark:border-emerald-400 dark:text-emerald-400 font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setPanicOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 sm:px-4 text-xs font-bold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 leading-none"
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Darurat SOS</span>
          </button>
        </div>
      </header>

      {/* Workspace Body */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex relative">
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 top-16 z-30 bg-slate-950/50 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed top-16 bottom-0 left-0 z-40 block shadow-2xl' : 'hidden'
          } lg:block w-64 shrink-0 bg-white dark:bg-[#0D131F] border-r border-slate-200/90 dark:border-slate-800/80 p-4 space-y-6 overflow-y-auto`}
        >
          <button
            type="button"
            onClick={() => {
              setSearchOpen(true);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg hover:border-emerald-700/60 transition-colors"
          >
            <span className="inline-flex items-center gap-2 min-w-0 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Cari info &amp; pengumuman...</span>
            </span>
            <span className="font-mono-num text-[10px] text-slate-400 shrink-0">⌘K</span>
          </button>

          <div className="space-y-1">
            <div className="px-2 pb-1 text-xs font-medium text-slate-400 dark:text-slate-500">
              Navigasi Terintegrasi
            </div>
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#064E3B]/10 dark:bg-emerald-950/50 text-[#064E3B] dark:text-emerald-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <button
              type="button"
              onClick={handleRequestPush}
              className="w-full flex items-center justify-between gap-2 h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors leading-none"
            >
              <span className="inline-flex items-center gap-2 min-w-0 truncate">
                <Bell className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="truncate">Notifikasi Push</span>
              </span>
              <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                {pushPermission === 'granted' ? 'Aktif' : 'Aktifkan'}
              </span>
            </button>

            <div className="space-y-1.5">
              <div className="px-1 text-xs font-medium text-slate-400 dark:text-slate-500">
                Mode Tampilan
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    ['auto', 'Auto', SunMoon],
                    ['light', 'Terang', Sun],
                    ['dark', 'Gelap', Moon],
                  ] as const
                ).map(([mode, label, Icon]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setThemePref(mode)}
                    className={`flex items-center justify-center gap-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      themePref === mode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24">
          {activeTab === 'beranda' && (
            <HomeView
              isAdmin={isAdmin}
              isSuperAdmin={isSuperAdmin}
              isSignedIn={Boolean(user)}
              siteSettings={siteSettings}
              rtWhatsapp={rtWhatsapp}
              populationStats={effectivePopulationStats}
              netCashBalance={netCashBalance}
              announcements={announcements}
              activities={activities}
              contacts={contacts}
              residents={isAdmin ? residents : []}
              activePanicAlerts={activePanicAlerts}
              openComplaintsCount={openComplaintsCount}
              activePollsCount={activePollsCount}
              activeGuestsCount={activeGuestsCount}
              recentLogs={activityLogs}
              lastBackupLabel={lastBackupLabel}
              onNavigate={setActiveTab}
              onOpenPanic={() => setPanicOpen(true)}
              onCreateAnnouncement={handleCreateAnnouncement}
              onUpdateAnnouncement={handleUpdateAnnouncement}
              onDeleteAnnouncement={handleDeleteAnnouncement}
              onCreateActivity={handleCreateActivity}
              onUpdateActivity={handleUpdateActivity}
              onDeleteActivity={handleDeleteActivity}
              onCreateContact={handleCreateContact}
              onUpdateContact={handleUpdateContact}
              onDeleteContact={handleDeleteContact}
              onResolvePanic={handleResolvePanic}
              onDeletePanic={handleDeletePanic}
              onSaveSiteSettings={handleSaveSiteSettings}
              onExportSummaryPDF={() => handleExportExecutiveSummaryPDF()}
              onSeedInitialData={handleSeedInitialData}
              needsSeeding={!hasFirestorePublicData}
            />
          )}

          {activeTab === 'keuangan' && (
            <FinanceView
              isAdmin={isAdmin}
              isSuperAdmin={isSuperAdmin}
              isSignedIn={Boolean(user)}
              currentUserUid={user?.uid || ''}
              siteSettings={siteSettings}
              onRequireLogin={() => setAuthModalOpen(true)}
              rtWhatsapp={rtWhatsapp}
              residentName={residentName}
              houseBlock={houseBlock}
              duesPayments={duesPayments}
              transactions={transactions}
              onSubmitDuesPayment={handleSubmitDuesPayment}
              onUpdateDuesPayment={handleUpdateDuesPayment}
              onVerifyDuesPayment={handleVerifyDuesPayment}
              onDeleteDuesPayment={handleDeleteDuesPayment}
              onAddCashTransaction={handleAddCashTransaction}
              onUpdateCashTransaction={handleUpdateCashTransaction}
              onDeleteCashTransaction={handleDeleteCashTransaction}
              onSaveSiteSettings={handleSaveSiteSettings}
              onExportSummaryPDF={(m) => handleExportExecutiveSummaryPDF(m)}
            />
          )}

          {activeTab === 'kependudukan' && (
            <ResidentsStaffView
              isSignedIn={Boolean(user)}
              isAdmin={isAdmin}
              isSuperAdmin={isSuperAdmin}
              isCoreLeadership={isCoreLeadership}
              canManageResidentsFull={isPopulationManager}
              staffMarker={staffMarker}
              pendingInvite={pendingInvite}
              onRequireLogin={() => setAuthModalOpen(true)}
              onActivateStaffRole={handleActivateStaffRole}
              populationStats={effectivePopulationStats}
              residents={residents}
              staffInvites={staffInvites}
              staffMembers={staffMembers}
              siteSettings={siteSettings}
              onAddOrUpdateResident={handleAddOrUpdateResident}
              onQuickMutateResident={handleQuickMutateResident}
              onDeleteResident={handleDeleteResident}
              onReconcilePopulationStats={handleReconcilePopulationStats}
              onSaveStaffInvite={handleSaveStaffInvite}
              onToggleStaffInvite={handleToggleStaffInvite}
              onDeleteStaffInvite={handleDeleteStaffInvite}
              onToggleStaffMember={handleToggleStaffMember}
              onRevokeStaffMember={handleRevokeStaffMember}
              onSaveSiteSettings={handleSaveSiteSettings}
              onExportSummaryPDF={() => handleExportExecutiveSummaryPDF()}
            />
          )}

          {activeTab === 'layanan' && (
            <ComplaintsView
              isAdmin={isAdmin}
              isSignedIn={Boolean(user)}
              onRequireLogin={() => setAuthModalOpen(true)}
              rtWhatsapp={rtWhatsapp}
              complaints={complaints}
              panicAlerts={panicAlerts}
              onSubmitComplaint={handleSubmitComplaint}
              onUpdateComplaint={handleUpdateComplaint}
              onEditComplaint={handleEditComplaint}
              onDeleteComplaint={handleDeleteComplaint}
              onResolvePanic={handleResolvePanic}
              onDeletePanicAlert={handleDeletePanic}
              onEscalateToPoll={handleEscalateComplaintToPoll}
              onRecordRepairExpense={handleRecordRepairExpense}
              onOpenPanic={() => setPanicOpen(true)}
            />
          )}

          {activeTab === 'forum' && (
            <ForumVotingView
              isAdmin={isAdmin}
              isSuperAdmin={isSuperAdmin}
              isSignedIn={Boolean(user)}
              onRequireLogin={() => setAuthModalOpen(true)}
              forumPosts={forumPosts}
              repliesByPost={repliesByPost}
              polls={polls}
              userVotes={userVotes}
              onExpandedPostChange={setExpandedPostId}
              onCreatePost={handleCreatePost}
              onEditPost={handleEditPost}
              onDeletePost={handleDeletePost}
              onCreateReply={handleCreateReply}
              onEditReply={handleEditReply}
              onDeleteReply={handleDeleteReply}
              onUpdatePostStatus={handleUpdatePostStatus}
              onPromotePostToPoll={handlePromotePostToPoll}
              onCreatePoll={handleCreatePoll}
              onEditPoll={handleEditPoll}
              onDeletePoll={handleDeletePoll}
              onCastVote={handleCastVote}
              onTogglePollStatus={handleTogglePollStatus}
            />
          )}

          {activeTab === 'buku_tamu' && (
            <GuestbookView
              isAdmin={isAdmin}
              isSignedIn={Boolean(user)}
              onRequireLogin={() => setAuthModalOpen(true)}
              rtWhatsapp={rtWhatsapp}
              entries={guestbookEntries}
              onCheckIn={handleGuestCheckIn}
              onCheckOut={handleGuestCheckOut}
              onUpdateEntry={handleUpdateGuestEntry}
              onDeleteEntry={handleDeleteGuestEntry}
            />
          )}

          {activeTab === 'riwayat' && (
            <HistoryBackupView
              isSignedIn={Boolean(user)}
              onRequireLogin={() => setAuthModalOpen(true)}
              portalName={siteSettings.portalName}
              logs={activityLogs}
              backups={cloudBackups}
              autoBackupEnabled={autoBackupEnabled}
              onToggleAutoBackup={setAutoBackupEnabled}
              nextBackupMinutes={nextBackupMinutes}
              onRunBackupNow={handleRunBackupNow}
              onDownloadJsonArchive={handleDownloadJsonArchive}
            />
          )}
        </main>
      </div>

      <footer className="border-t border-slate-200/90 dark:border-slate-800/80 bg-white dark:bg-[#0D131F] px-4 sm:px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left leading-relaxed">
          <span>
            <strong className="font-semibold text-slate-700 dark:text-slate-200">{siteSettings.portalName}</strong> · Portal Terpadu Layanan Warga, Kependudukan &amp; Kas Real-Time
          </span>
          <span>Laporan PDF &amp; Excel · Pencadangan Cloud Otomatis</span>
        </div>
      </footer>

      {/* Floating Login Button (Tombol Log In Melayang) */}
      <button
        type="button"
        onClick={() => setAuthModalOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center justify-center gap-2 h-11 px-4 rounded-full bg-slate-900 dark:bg-[#064E3B] text-white border border-amber-500/40 shadow-lg hover:bg-slate-800 dark:hover:bg-[#065F46] transition-all text-xs font-semibold whitespace-nowrap leading-none"
      >
        {user ? (
          <>
            <UserCheck className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="max-w-[200px] truncate">{floatingBadgeText}</span>
          </>
        ) : (
          <>
            <LogIn className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Log In Warga / Pengurus</span>
          </>
        )}
      </button>

      {/* Real-Time Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 right-5 z-40 w-80 max-w-[calc(100vw-2.5rem)] space-y-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`p-3.5 rounded-xl border shadow-lg text-xs ${
                t.variant === 'danger'
                  ? 'bg-red-600 border-red-700 text-white'
                  : t.variant === 'success'
                    ? 'bg-[#064E3B] border-emerald-800 text-white'
                    : 'bg-white dark:bg-[#0D131F] border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
              }`}
            >
              <div className="font-semibold">{t.title}</div>
              <div className="opacity-90 mt-0.5">{t.message}</div>
            </div>
          ))}
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        profile={profile}
        privateInfo={privateInfo}
        isAdmin={isAdmin}
        isSuperAdmin={isSuperAdmin}
        staffMarker={staffMarker}
        pendingInvite={pendingInvite}
        portalName={siteSettings.portalName}
        onGoogleLogin={handleGoogleLogin}
        onActivateStaffRole={handleActivateStaffRole}
        onLogout={handleLogout}
        onSaveProfile={handleSaveProfile}
      />

      <QuickSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={setActiveTab}
        isAdmin={isAdmin}
        announcements={announcements}
        activities={activities}
        contacts={contacts}
        transactions={transactions}
        residents={residents}
        complaints={complaints}
        forumPosts={forumPosts}
        polls={polls}
        guestbookEntries={guestbookEntries}
        activityLogs={activityLogs}
      />

      <PanicModal
        isOpen={panicOpen}
        onClose={() => setPanicOpen(false)}
        isSignedIn={Boolean(user)}
        onRequireLogin={() => setAuthModalOpen(true)}
        rtWhatsapp={rtWhatsapp}
        residentName={residentName}
        houseBlock={houseBlock}
        onTriggerPanic={handleTriggerPanic}
      />
    </div>
  );
}
