import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import { toast } from 'sonner';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  testConnection,
} from '@/src/lib/firebase';
import {
  APP_LOGO_SRC,
  DEFAULT_DEMO_PLANS,
  DEFAULT_PAYMENT_METHODS,
  DEFAULT_SETTINGS,
} from '@/src/data/defaults';
import {
  DAY_MS,
  checkCooldown,
  formatCountdown,
  isSafeProofDataUrl,
  maskAccountNumber,
  safeId,
  safeUrl,
  sanitizeFilename,
  sanitizeText,
  getNextClaimTimestamp,
} from '@/src/lib/utils';
import { isAdminPath, pathToRoute, routeToPath } from '@/src/lib/routes';
import type {
  AdminAuditLogRecord,
  AdminRoute,
  AnnouncementRecord,
  BackupSnapshotRecord,
  DepositProofRecord,
  DepositRecord,
  EarningRecord,
  NotificationRecord,
  PaymentMethodRecord,
  PlanRecord,
  ReferralRecord,
  SupportSessionRecord,
  SupportTicketRecord,
  TransactionRecord,
  UserPlanRecord,
  UserProfile,
  UserRoute,
  WalletLedgerEntry,
  WalletRecord,
  WebsiteSettings,
  WithdrawalPayoutDetail,
  WithdrawalRecord,
} from '@/src/types';

export interface AppContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  wallet: WalletRecord | null;
  isAdmin: boolean;
  admin2FAVerified: boolean;
  setAdmin2FAVerified: (v: boolean) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  route: UserRoute | AdminRoute;
  setRoute: (r: UserRoute | AdminRoute) => void;
  panelMode: 'user' | 'admin';
  setPanelMode: (m: 'user' | 'admin') => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (c: boolean) => void;

  // User-scoped live collections
  settings: WebsiteSettings;
  plans: PlanRecord[];
  userPlans: UserPlanRecord[];
  deposits: DepositRecord[];
  withdrawals: WithdrawalRecord[];
  earnings: EarningRecord[];
  transactions: TransactionRecord[];
  ledger: WalletLedgerEntry[];
  referrals: ReferralRecord[];
  tickets: SupportTicketRecord[];
  notifications: NotificationRecord[];
  announcements: AnnouncementRecord[];
  paymentMethods: PaymentMethodRecord[];

  // Admin collections (only fetched when isAdmin && panelMode === 'admin')
  adminUsers: UserProfile[];
  adminWallets: WalletRecord[];
  adminDeposits: DepositRecord[];
  adminWithdrawals: WithdrawalRecord[];
  adminWithdrawalPayouts: WithdrawalPayoutDetail[];
  adminTransactions: TransactionRecord[];
  adminReferrals: ReferralRecord[];
  adminEarnings: EarningRecord[];
  adminTickets: SupportTicketRecord[];
  adminAuditLogs: AdminAuditLogRecord[];
  adminBackups: BackupSnapshotRecord[];
  adminSupportSessions: SupportSessionRecord[];
  loadAdminData: () => Promise<void>;
  adminLoading: boolean;

  // Auth actions
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (input: {
    username: string;
    email: string;
    mobileNumber: string;
    password: string;
    referralCode?: string;
  }) => Promise<void>;
  sendRecoveryEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: (silent?: boolean) => Promise<boolean>;
  logout: () => Promise<void>;

  // User actions
  submitDeposit: (input: {
    method: PaymentMethodRecord;
    amount: number;
    transactionId: string;
    screenshotName: string;
    screenshotDataUrl: string;
    screenshotContentType: 'image/jpeg' | 'image/webp' | 'image/png';
  }) => Promise<boolean>;
  getDepositProof: (depositId: string) => Promise<DepositProofRecord | null>;
  submitWithdrawal: (input: {
    method: PaymentMethodRecord;
    accountHolderName: string;
    accountNumber: string;
    amount: number;
  }) => Promise<boolean>;
  purchaseDemoPlan: (plan: PlanRecord) => Promise<boolean>;
  claimPlanEarnings: (userPlan: UserPlanRecord) => Promise<boolean>;
  createSupportTicket: (input: {
    subject: string;
    category: SupportTicketRecord['category'];
    message: string;
  }) => Promise<boolean>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  updateUserProfile: (input: { username: string; mobileNumber: string; avatarUrl: string }) => Promise<boolean>;
  changeUserPassword: (newPassword: string) => Promise<boolean>;

  // Admin actions
  seedDefaultCatalog: () => Promise<void>;
  reviewDeposit: (dep: DepositRecord, status: 'approved' | 'completed' | 'rejected', note: string) => Promise<void>;
  reviewWithdrawal: (wd: WithdrawalRecord, status: 'approved' | 'completed' | 'rejected', note: string) => Promise<void>;
  toggleUserStatus: (user: UserProfile, status: 'active' | 'blocked', reason: string) => Promise<void>;
  adjustUserBalance: (input: {
    user: UserProfile;
    direction: 'credit' | 'debit';
    amount: number;
    reason: string;
    evidenceRef: string;
  }) => Promise<void>;
  createSupportSession: (targetUser: UserProfile, reason: string) => Promise<void>;
  replySupportTicket: (ticket: SupportTicketRecord, reply: string, status: SupportTicketRecord['status']) => Promise<void>;
  savePlan: (plan: Omit<PlanRecord, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  archivePlan: (plan: PlanRecord) => Promise<void>;
  saveAnnouncement: (input: { title: string; message: string; severity: AnnouncementRecord['severity']; active: boolean }) => Promise<void>;
  deleteAnnouncement: (id: string) => Promise<void>;
  sendUserNotification: (userId: string, title: string, body: string, category: NotificationRecord['category']) => Promise<void>;
  savePaymentMethod: (method: Omit<PaymentMethodRecord, 'id' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deletePaymentMethod: (id: string) => Promise<void>;
  saveSettings: (next: Partial<WebsiteSettings>) => Promise<void>;
  flagReferral: (ref: ReferralRecord, status: ReferralRecord['status']) => Promise<void>;
  createBackupSnapshot: () => Promise<void>;
  exportUserRecordsJson: (user: UserProfile) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};

function generateMemberId(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) % 90000;
  }
  return `FEM-${10000 + Math.abs(hash)}`;
}

function generateReferralCode(username: string, uid: string): string {
  const clean = username.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'USER';
  const suffix = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
  return `FEM-${clean}-${suffix}`;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const provisioningRef = useRef<Map<string, Promise<void>>>(new Map());
  const isRegisteringRef = useRef(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<WalletRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [admin2FAVerified, setAdmin2FAVerified] = useState(false);
  const [panelMode, setPanelMode] = useState<'user' | 'admin'>('user');
  const [route, setRouteState] = useState<UserRoute | AdminRoute>(() => {
    try {
      const fromUrl = pathToRoute(window.location.pathname);
      if (fromUrl) return fromUrl;
      const isAdm = isAdminPath(window.location.pathname);
      const saved = localStorage.getItem(isAdm ? 'fem_admin_route' : 'fem_user_route');
      if (saved && (isAdm ? saved.startsWith('admin-') : !saved.startsWith('admin-'))) {
        return saved as UserRoute | AdminRoute;
      }
      return isAdm ? 'admin-dashboard' : 'dashboard';
    } catch {
      return 'dashboard';
    }
  });

  const setRoute = useCallback((nextRoute: UserRoute | AdminRoute) => {
    setRouteState(nextRoute);
    try {
      const nextPath = routeToPath(nextRoute);
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ route: nextRoute }, document.title, nextPath);
      }
    } catch {
      // ignore history errors
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const fromUrl = pathToRoute(window.location.pathname);
      if (fromUrl) {
        setRouteState(fromUrl);
      } else {
        setRouteState(isAdminPath(window.location.pathname) ? 'admin-dashboard' : 'dashboard');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fem_sidebar') === 'collapsed';
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return (localStorage.getItem('fem_theme') as 'light' | 'dark') || 'light';
    } catch {
      return 'light';
    }
  });

  // Shared & user collections
  const [settings, setSettings] = useState<WebsiteSettings>(DEFAULT_SETTINGS);
  const [plans, setPlans] = useState<PlanRecord[]>(DEFAULT_DEMO_PLANS);
  const [userPlans, setUserPlans] = useState<UserPlanRecord[]>([]);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [earnings, setEarnings] = useState<EarningRecord[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodRecord[]>(DEFAULT_PAYMENT_METHODS);

  // Admin collections
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminWallets, setAdminWallets] = useState<WalletRecord[]>([]);
  const [adminDeposits, setAdminDeposits] = useState<DepositRecord[]>([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [adminWithdrawalPayouts, setAdminWithdrawalPayouts] = useState<WithdrawalPayoutDetail[]>([]);
  const [adminTransactions, setAdminTransactions] = useState<TransactionRecord[]>([]);
  const [adminReferrals, setAdminReferrals] = useState<ReferralRecord[]>([]);
  const [adminEarnings, setAdminEarnings] = useState<EarningRecord[]>([]);
  const [adminTickets, setAdminTickets] = useState<SupportTicketRecord[]>([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [adminBackups, setAdminBackups] = useState<BackupSnapshotRecord[]>([]);
  const [adminSupportSessions, setAdminSupportSessions] = useState<SupportSessionRecord[]>([]);

  // Apply dark mode class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('fem_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('fem_sidebar', sidebarCollapsed ? 'collapsed' : 'expanded');
    } catch {
      // ignore
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    try {
      if (route.startsWith('admin-')) {
        localStorage.setItem('fem_admin_route', route);
      } else {
        localStorage.setItem('fem_user_route', route);
      }
    } catch {
      // ignore
    }
  }, [route]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Test Firestore connectivity once on boot & subscribe to global branding/settings in real time
  useEffect(() => {
    void testConnection();
    const unsub = onSnapshot(
      doc(db, 'settings', 'global'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as WebsiteSettings;
          const legacyName = !data.siteName || /free\s*earn\s*money/i.test(data.siteName);
          const upgradedSiteName = legacyName ? 'Money Mizaaj' : data.siteName;
          const upgradedLogo =
            !data.logoUrl ||
            data.logoUrl.includes('free_earn_logo_') ||
            data.logoUrl === '/logo.png'
              ? APP_LOGO_SRC
              : data.logoUrl;
          const upgradedFavicon =
            !data.faviconUrl ||
            data.faviconUrl === '/icon.svg' ||
            data.faviconUrl.includes('free_earn_logo_')
              ? '/favicon.png'
              : data.faviconUrl;
          const upgradedSupportEmail =
            !data.supportEmail || data.supportEmail === 'support@freeearnmoney.app'
              ? 'support@moneymizaaj.app'
              : data.supportEmail;
          const upgradedTelegram =
            !data.telegramLink || data.telegramLink.includes('freeearnmoney')
              ? 'https://t.me/moneymizaaj_support'
              : data.telegramLink;
          const upgradedTerms = data.termsText
            ? data.termsText.replace(/Free Earn Money/gi, 'Money Mizaaj')
            : data.termsText;
          setSettings((prev) => ({
            ...prev,
            ...data,
            siteName: upgradedSiteName,
            logoUrl: upgradedLogo,
            faviconUrl: upgradedFavicon,
            supportEmail: upgradedSupportEmail,
            telegramLink: upgradedTelegram,
            termsText: upgradedTerms,
          }));
        }
      },
      () => {
        // Fallback to defaults silently if unavailable before sign-in
      },
    );
    return unsub;
  }, []);

  // Dynamically sync browser title and custom favicon with admin-configured settings
  useEffect(() => {
    if (settings.siteName) {
      document.title = `${settings.siteName} — Account & Rewards Platform`;
    }
    const safeFavicon = safeUrl(settings.faviconUrl);
    const isDefaultFavicon =
      !safeFavicon ||
      safeFavicon === '/favicon.png' ||
      safeFavicon === '/favicon.ico' ||
      safeFavicon.startsWith('/favicon.png?') ||
      safeFavicon.startsWith('/favicon.ico?');

    const existingOverride = document.querySelector<HTMLLinkElement>("link[data-custom-favicon='true']");
    if (isDefaultFavicon) {
      // Preserve the multi-size favicon.ico / PNG links from index.html
      if (existingOverride) existingOverride.remove();
      return;
    }

    let link = existingOverride;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      link.dataset.customFavicon = 'true';
      document.head.appendChild(link);
    }
    link.href = safeFavicon;
  }, [settings.siteName, settings.faviconUrl]);

  // Bootstrap user profile & Rs. 50 signup bonus wallet on first login (race-safe & atomic)
  const ensureUserProvisioned = useCallback(
    async (user: FirebaseUser, extra?: { username?: string; mobileNumber?: string; referralCode?: string }) => {
      const existingPromise = provisioningRef.current.get(user.uid);
      if (existingPromise) {
        await existingPromise;
        return;
      }

      const work = (async () => {
        const userRef = doc(db, 'users', user.uid);
        const walletRef = doc(db, 'wallets', user.uid);
        const rawDisplay =
          extra?.username?.trim() ||
          user.displayName?.trim() ||
          (user.email ? user.email.split('@')[0] : 'Member');
        const cleanUsername = rawDisplay.trim().slice(0, 40).padEnd(3, 'x');
        const cleanMobile = (extra?.mobileNumber?.trim() || '').slice(0, 24);
        const cleanEmail = (user.email || '').trim().toLowerCase().slice(0, 160);
        const cleanReferredBy = (extra?.referralCode?.trim() || '').toUpperCase().slice(0, 32);
        const memberId = generateMemberId(user.uid);
        const referralCode = generateReferralCode(cleanUsername, user.uid);
        const bonusAmount = 50;

        try {
          await runTransaction(db, async (tx) => {
            const [userSnap, walletSnap] = await Promise.all([
              tx.get(userRef),
              tx.get(walletRef),
            ]);

            if (!userSnap.exists()) {
              tx.set(userRef, {
                uid: user.uid,
                username: cleanUsername,
                memberId,
                email: cleanEmail,
                mobileNumber: cleanMobile,
                role: 'user',
                status: 'active',
                referralCode,
                ...(cleanReferredBy ? { referredBy: cleanReferredBy } : {}),
                emailVerified: Boolean(user.emailVerified),
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else {
              const existingData = userSnap.data() as Partial<UserProfile>;
              if (Boolean(user.emailVerified) && !existingData.emailVerified) {
                tx.update(userRef, {
                  emailVerified: true,
                  updatedAt: serverTimestamp(),
                });
              }
            }

            if (!walletSnap.exists()) {
              tx.set(walletRef, {
                userId: user.uid,
                totalBalance: bonusAmount,
                availableBalance: bonusAmount,
                totalDeposit: 0,
                totalWithdrawal: 0,
                totalEarnings: 0,
                todaysEarnings: 0,
                referralEarnings: 0,
                bonusBalance: bonusAmount,
                reservedBalance: 0,
                realBalance: 0,
                currency: 'PKR',
                updatedAt: serverTimestamp(),
              });

              const bonusLedgerId = safeId('ldg');
              tx.set(doc(db, 'walletLedger', bonusLedgerId), {
                userId: user.uid,
                entryType: 'signup_bonus',
                bucket: 'bonus',
                amount: bonusAmount,
                balanceAfter: bonusAmount,
                reason: 'Rs. 50.00 promotional signup bonus',
                evidenceRef: `SIGNUP-${memberId}`,
                createdBy: user.uid,
                createdAt: serverTimestamp(),
              });

              const bonusTxId = safeId('tx');
              tx.set(doc(db, 'transactions', bonusTxId), {
                userId: user.uid,
                type: 'bonus',
                title: 'Signup Bonus Credited',
                amount: bonusAmount,
                direction: 'credit',
                status: 'completed',
                reference: `SIGNUP-${memberId}`,
                note: 'Promotional signup bonus bucket',
                isDemo: true,
                createdAt: serverTimestamp(),
              });

              const welcomeNotifId = safeId('ntf');
              tx.set(doc(db, 'notifications', welcomeNotifId), {
                userId: user.uid,
                title: 'Welcome to Money Mizaaj',
                body: 'Your account received Rs. 50.00 as a promotional signup bonus. Explore plans and track every entry in your wallet ledger.',
                category: 'system',
                read: false,
                createdAt: serverTimestamp(),
              });

              const securityNotifId = safeId('ntf');
              tx.set(doc(db, 'notifications', securityNotifId), {
                userId: user.uid,
                title: 'Security Notice: Account Protected',
                body: 'Withdrawal account numbers are masked immediately on submit and never permanently stored in plain text.',
                category: 'security',
                read: false,
                createdAt: serverTimestamp(),
              });
            }
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
        }

        // Check admin role: bootstrapped email (verified) OR admins/{uid} doc
        let adminFlag =
          Boolean(user.emailVerified) &&
          (user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
        if (!adminFlag) {
          try {
            const adminDoc = await getDoc(doc(db, 'admins', user.uid));
            if (adminDoc.exists()) adminFlag = true;
          } catch {
            // non-admin
          }
        }
        setIsAdmin(adminFlag);
      })();

      provisioningRef.current.set(user.uid, work);
      try {
        await work;
      } finally {
        provisioningRef.current.delete(user.uid);
      }
    },
    [],
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        if (!isRegisteringRef.current) {
          try {
            await ensureUserProvisioned(user);
          } catch {
            toast.error('Account sync encountered a permissions error. Please retry.');
          }
        }
      } else {
        setProfile(null);
        setWallet(null);
        setIsAdmin(false);
        setAdmin2FAVerified(false);
        setPanelMode('user');
        setUserPlans([]);
        setDeposits([]);
        setWithdrawals([]);
        setEarnings([]);
        setTransactions([]);
        setLedger([]);
        setReferrals([]);
        setTickets([]);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [ensureUserProvisioned]);

  // Live Firestore subscriptions gated on auth
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) setProfile(snap.data() as UserProfile);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`),
      ),
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'wallets', uid),
        (snap) => {
          if (snap.exists()) setWallet(snap.data() as WalletRecord);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `wallets/${uid}`),
      ),
    );

    const scopedList = <T,>(
      colName: string,
      field: string,
      setter: (items: T[]) => void,
      max = 50,
    ) => {
      const q = query(collection(db, colName), where(field, '==', uid), limit(max));
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
            setter(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, colName),
        ),
      );
    };

    scopedList<UserPlanRecord>('userPlans', 'userId', setUserPlans, 25);
    scopedList<DepositRecord>('deposits', 'userId', setDeposits, 50);
    scopedList<WithdrawalRecord>('withdrawals', 'userId', setWithdrawals, 50);
    scopedList<EarningRecord>('earnings', 'userId', setEarnings, 50);
    scopedList<TransactionRecord>('transactions', 'userId', setTransactions, 50);
    scopedList<WalletLedgerEntry>('walletLedger', 'userId', setLedger, 50);
    scopedList<ReferralRecord>('referrals', 'referrerUid', setReferrals, 50);
    scopedList<SupportTicketRecord>('supportTickets', 'userId', setTickets, 50);
    scopedList<NotificationRecord>('notifications', 'userId', setNotifications, 50);

    // Live bounded catalog listeners so admin updates reflect immediately across all users/devices
    unsubs.push(
      onSnapshot(
        query(collection(db, 'plans'), limit(25)),
        (snap) => {
          if (!snap.empty) {
            setPlans(snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as PlanRecord));
          } else {
            setPlans(DEFAULT_DEMO_PLANS);
          }
        },
        () => {
          setPlans(DEFAULT_DEMO_PLANS);
        },
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'announcements'), limit(10)),
        (snap) => {
          setAnnouncements(snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as AnnouncementRecord));
        },
        () => undefined,
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'paymentMethods'), limit(20)),
        (snap) => {
          if (!snap.empty) {
            setPaymentMethods(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as PaymentMethodRecord),
            );
          } else {
            setPaymentMethods(DEFAULT_PAYMENT_METHODS);
          }
        },
        () => {
          setPaymentMethods(DEFAULT_PAYMENT_METHODS);
        },
      ),
    );

    return () => unsubs.forEach((fn) => fn());
  }, [authReady, uid]);

  // Write admin audit log helper
  const writeAuditLog = useCallback(
    async (action: string, targetType: string, targetId: string, reason: string, evidenceRef?: string) => {
      if (!firebaseUser) return;
      const id = safeId('aud');
      await setDoc(doc(db, 'adminAuditLogs', id), {
        adminUid: firebaseUser.uid,
        adminEmail: firebaseUser.email || 'admin',
        action,
        targetType,
        targetId,
        reason: reason.slice(0, 320),
        evidenceRef: (evidenceRef || '').slice(0, 160),
        createdAt: serverTimestamp(),
      });
    },
    [firebaseUser],
  );

  // Load admin data on demand (manual refresh fallback)
  const loadAdminData = useCallback(async () => {
    if (!isAdmin || !firebaseUser) return;
    setAdminLoading(true);
    try {
      const fetchCol = async <T,>(colName: string, max = 200): Promise<T[]> => {
        const snap = await getDocs(query(collection(db, colName), limit(max)));
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
      };
      const [u, w, d, wd, wdp, tx, ref, earn, tkt, logs, bkp, sess] = await Promise.all([
        fetchCol<UserProfile>('users', 200),
        fetchCol<WalletRecord>('wallets', 200),
        fetchCol<DepositRecord>('deposits', 200),
        fetchCol<WithdrawalRecord>('withdrawals', 200),
        fetchCol<WithdrawalPayoutDetail>('withdrawalPayoutDetails', 200),
        fetchCol<TransactionRecord>('transactions', 200),
        fetchCol<ReferralRecord>('referrals', 200),
        fetchCol<EarningRecord>('earnings', 200),
        fetchCol<SupportTicketRecord>('supportTickets', 200),
        fetchCol<AdminAuditLogRecord>('adminAuditLogs', 200),
        fetchCol<BackupSnapshotRecord>('backupSnapshots', 50),
        fetchCol<SupportSessionRecord>('supportSessions', 50),
      ]);
      setAdminUsers(u);
      setAdminWallets(w);
      setAdminDeposits(d);
      setAdminWithdrawals(wd);
      setAdminWithdrawalPayouts(wdp);
      setAdminTransactions(tx);
      setAdminReferrals(ref);
      setAdminEarnings(earn);
      setAdminTickets(tkt);
      setAdminAuditLogs(logs);
      setAdminBackups(bkp);
      setAdminSupportSessions(sess);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin-collections');
    } finally {
      setAdminLoading(false);
    }
  }, [isAdmin, firebaseUser]);

  // Real-time listeners active only while the single authorized Admin is inside /admin
  useEffect(() => {
    if (!isAdmin || !firebaseUser || panelMode !== 'admin') return;
    const unsubs: (() => void)[] = [];
    const subCol = <T,>(colName: string, setter: (items: T[]) => void, max = 200) => {
      unsubs.push(
        onSnapshot(
          query(collection(db, colName), limit(max)),
          (snap) => {
            setter(snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, colName),
        ),
      );
    };
    subCol<UserProfile>('users', setAdminUsers, 200);
    subCol<WalletRecord>('wallets', setAdminWallets, 200);
    subCol<DepositRecord>('deposits', setAdminDeposits, 200);
    subCol<WithdrawalRecord>('withdrawals', setAdminWithdrawals, 200);
    subCol<WithdrawalPayoutDetail>('withdrawalPayoutDetails', setAdminWithdrawalPayouts, 200);
    subCol<TransactionRecord>('transactions', setAdminTransactions, 200);
    subCol<ReferralRecord>('referrals', setAdminReferrals, 200);
    subCol<EarningRecord>('earnings', setAdminEarnings, 200);
    subCol<SupportTicketRecord>('supportTickets', setAdminTickets, 200);
    subCol<AdminAuditLogRecord>('adminAuditLogs', setAdminAuditLogs, 200);
    subCol<BackupSnapshotRecord>('backupSnapshots', setAdminBackups, 50);
    subCol<SupportSessionRecord>('supportSessions', setAdminSupportSessions, 50);
    return () => unsubs.forEach((fn) => fn());
  }, [isAdmin, firebaseUser, panelMode]);

  // ─── Auth Actions ──────────────────────────────────────────────────────────
  const formatAuthError = (err: unknown, fallback: string) => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return 'An account with this email already exists. Please sign in or use Forgot Password.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid email address or password. Please check your credentials and try again.';
    }
    if (code === 'auth/weak-password') {
      return 'Password is too weak. Please use at least 6 characters.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid email address.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in requires enabling Email/Password in Firebase Console → Authentication → Sign-in method.';
    }
    return err instanceof Error ? err.message : fallback;
  };

  const loginWithEmail = async (email: string, password: string) => {
    const waitSec = checkCooldown('auth_login', 1500);
    if (waitSec > 0) {
      const msg = `Please wait ${waitSec}s before trying to sign in again.`;
      toast.error(msg);
      throw new Error(msg);
    }
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      const urlRoute = pathToRoute(window.location.pathname);
      if (urlRoute && !urlRoute.startsWith('admin-')) {
        setRouteState(urlRoute);
      } else {
        setRoute('dashboard');
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
      toast.success('Welcome back to Money Mizaaj.');
    } catch (err) {
      const msg = formatAuthError(err, 'Sign-in failed.');
      toast.error(msg);
      throw new Error(msg);
    }
  };

  const sendVerificationSafe = async (user: FirebaseUser) => {
    try {
      await sendEmailVerification(user, {
        url: window.location.origin,
      });
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/unauthorized-continue-uri' ||
        code === 'auth/invalid-continue-uri' ||
        code === 'auth/missing-continue-uri'
      ) {
        await sendEmailVerification(user);
      } else {
        throw err;
      }
    }
  };

  const registerWithEmail = async (input: {
    username: string;
    email: string;
    mobileNumber: string;
    password: string;
    referralCode?: string;
  }) => {
    const waitSec = checkCooldown('auth_register', 3000);
    if (waitSec > 0) {
      const msg = `Please wait ${waitSec}s before submitting again.`;
      toast.error(msg);
      throw new Error(msg);
    }
    const cleanName = sanitizeText(input.username, 40);
    const cleanMobile = sanitizeText(input.mobileNumber, 24);
    isRegisteringRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
      await updateProfile(cred.user, { displayName: cleanName });
      await ensureUserProvisioned(cred.user, {
        username: cleanName,
        mobileNumber: cleanMobile,
        referralCode: input.referralCode ? sanitizeText(input.referralCode, 32) : undefined,
      });
      const urlRoute = pathToRoute(window.location.pathname);
      if (urlRoute && !urlRoute.startsWith('admin-')) {
        setRouteState(urlRoute);
      } else {
        setRoute('dashboard');
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
      toast.success('Account created! Rs. 50.00 signup bonus credited.');
    } catch (err) {
      const msg = formatAuthError(err, 'Registration failed.');
      toast.error(msg);
      throw new Error(msg);
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const sendRecoveryEmail = async (email: string) => {
    const clean = email.trim();
    if (!clean || !clean.includes('@')) {
      toast.error('Please enter a valid registered email address.');
      return;
    }
    const waitSec = checkCooldown('auth_recovery', 30000);
    if (waitSec > 0) {
      toast.error(`Please wait ${waitSec}s before requesting another reset email.`);
      return;
    }
    try {
      try {
        await sendPasswordResetEmail(auth, clean, { url: window.location.origin });
      } catch (innerErr) {
        const code = (innerErr as { code?: string })?.code || '';
        if (
          code === 'auth/unauthorized-continue-uri' ||
          code === 'auth/invalid-continue-uri' ||
          code === 'auth/missing-continue-uri'
        ) {
          await sendPasswordResetEmail(auth, clean);
        } else {
          throw innerErr;
        }
      }
      toast.success('Password recovery email sent if the account exists.');
    } catch (err) {
      toast.error(formatAuthError(err, 'Could not send recovery email.'));
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    const waitSec = checkCooldown('auth_verify_resend', 30000);
    if (waitSec > 0) {
      toast.error(`Please wait ${waitSec}s before resending the verification email.`);
      return;
    }
    try {
      await sendVerificationSafe(auth.currentUser);
      toast.success('Verification email sent. Check your inbox and spam folder.');
    } catch (err) {
      toast.error(formatAuthError(err, 'Failed to send verification email.'));
    }
  };

  const refreshVerificationStatus = useCallback(async (silent = false) => {
    const current = auth.currentUser;
    if (!current) return false;
    try {
      await current.reload();
      await current.getIdToken(true);
      const refreshed = auth.currentUser;
      if (!refreshed) return false;
      setFirebaseUser(refreshed);
      if (refreshed.emailVerified) {
        try {
          await updateDoc(doc(db, 'users', refreshed.uid), {
            emailVerified: true,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore if profile doc is syncing
        }
        let adminFlag =
          (refreshed.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          Boolean(refreshed.emailVerified);
        if (!adminFlag) {
          try {
            const adminDoc = await getDoc(doc(db, 'admins', refreshed.uid));
            if (adminDoc.exists()) adminFlag = true;
          } catch {
            // non-admin
          }
        }
        setIsAdmin(adminFlag);
        if (!silent) toast.success('Account status refreshed.');
        return true;
      }
      if (!silent) toast.info('Email verification is not yet active on this account.');
      return false;
    } catch {
      if (!silent) toast.error('Could not check verification status. Please try again.');
      return false;
    }
  }, []);

  const logout = async () => {
    await signOut(auth);
    try {
      localStorage.removeItem('fem_admin_session_uid');
      sessionStorage.removeItem('fem_admin_session_uid');
      localStorage.removeItem('fem_user_route');
      localStorage.removeItem('fem_admin_route');
    } catch {
      // ignore
    }
    setAdmin2FAVerified(false);
    setPanelMode('user');
    setRoute('dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
    toast.success('Signed out safely.');
  };

  // ─── User Financial Actions (Demo-First Atomic Batches) ───────────────────
  const submitDeposit: AppContextValue['submitDeposit'] = async ({
    method,
    amount,
    transactionId,
    screenshotName,
    screenshotDataUrl,
    screenshotContentType,
  }) => {
    if (!firebaseUser || !profile) return false;
    if (profile.status === 'blocked') {
      toast.error('Your account is currently blocked.');
      return false;
    }
    const waitSec = checkCooldown('submit_deposit', 5000);
    if (waitSec > 0) {
      toast.error(`Please wait ${waitSec}s before submitting another deposit request.`);
      return false;
    }
    const cleanTx = transactionId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleanTx.length < 4) {
      toast.error('Enter a valid Transaction ID (at least 4 alphanumeric characters).');
      return false;
    }
    const cleanScreenshot = sanitizeText(screenshotName || '', 120);
    if (cleanScreenshot.length < 3) {
      toast.error('Please upload your payment screenshot before submitting.');
      return false;
    }
    if (!isSafeProofDataUrl(screenshotDataUrl)) {
      toast.error('Invalid or oversized screenshot image. Please upload a PNG, JPG, or WebP screenshot.');
      return false;
    }
    const minDep = Math.max(
      1,
      method.minAmount > 0 ? method.minAmount : settings.minDeposit || 1,
    );
    if (!Number.isFinite(amount) || amount < minDep) {
      toast.error(`Minimum deposit for ${method.label} is Rs. ${minDep.toFixed(2)}.`);
      return false;
    }
    if (method.maxAmount > 0 && amount > method.maxAmount) {
      toast.error(`Maximum deposit for ${method.label} is Rs. ${method.maxAmount.toFixed(2)}.`);
      return false;
    }
    // Duplicate check against both loaded state and live Firestore query
    const dupLocal = deposits.some((d) => d.transactionId.toLowerCase() === cleanTx.toLowerCase());
    if (dupLocal) {
      toast.error('Duplicate Transaction ID detected. Each request must use a unique reference.');
      return false;
    }
    try {
      const dupSnap = await getDocs(
        query(
          collection(db, 'deposits'),
          where('userId', '==', firebaseUser.uid),
          where('transactionId', '==', cleanTx),
          limit(1),
        ),
      );
      if (!dupSnap.empty) {
        toast.error('Duplicate Transaction ID detected in your account history.');
        return false;
      }
    } catch {
      // proceed with atomic batch check fallback
    }

    const depId = safeId('dep');
    const txId = safeId('tx');
    const batch = writeBatch(db);
    batch.set(doc(db, 'deposits', depId), {
      userId: firebaseUser.uid,
      username: profile.username,
      methodId: method.id,
      methodLabel: method.label,
      amount: Number(amount.toFixed(2)),
      transactionId: cleanTx,
      screenshotName: cleanScreenshot,
      receivingAccount: `${method.accountTitle} (${method.accountNumber})`.slice(0, 120),
      status: 'pending',
      adminNote: '',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'depositProofs', depId), {
      userId: firebaseUser.uid,
      screenshotName: cleanScreenshot,
      contentType: screenshotContentType,
      dataUrl: screenshotDataUrl,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'transactions', txId), {
      userId: firebaseUser.uid,
      type: 'deposit',
      title: `Deposit Request (${method.label})`,
      amount: Number(amount.toFixed(2)),
      direction: 'credit',
      status: 'pending',
      reference: cleanTx,
      note: 'Pending manual verification',
      isDemo: true,
      createdAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      toast.success('Deposit request & screenshot submitted for admin review.');
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'deposits');
      return false;
    }
  };

  const getDepositProof: AppContextValue['getDepositProof'] = async (depositId) => {
    if (!firebaseUser || !depositId) return null;
    try {
      const snap = await getDoc(doc(db, 'depositProofs', depositId));
      if (!snap.exists()) return null;
      const data = snap.data() as Omit<DepositProofRecord, 'id'>;
      if (!isSafeProofDataUrl(data.dataUrl)) return null;
      return { id: snap.id, ...data };
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (code === 'not-found') return null;
      handleFirestoreError(error, OperationType.GET, `depositProofs/${depositId}`);
      return null;
    }
  };

  const submitWithdrawal: AppContextValue['submitWithdrawal'] = async ({
    method,
    accountHolderName,
    accountNumber,
    amount,
  }) => {
    if (!firebaseUser || !profile || !wallet) return false;
    if (profile.status === 'blocked') {
      toast.error('Your account is currently blocked.');
      return false;
    }
    const waitSec = checkCooldown('submit_withdrawal', 5000);
    if (waitSec > 0) {
      toast.error(`Please wait ${waitSec}s before submitting another withdrawal request.`);
      return false;
    }
    const minWd = Math.max(
      1,
      method.minAmount > 0 ? method.minAmount : settings.minWithdrawal || 1,
    );
    if (!Number.isFinite(amount) || amount < minWd) {
      toast.error(`Minimum withdrawal for ${method.label} is Rs. ${minWd.toFixed(2)}.`);
      return false;
    }
    if (method.maxAmount > 0 && amount > method.maxAmount) {
      toast.error(`Maximum withdrawal for ${method.label} is Rs. ${method.maxAmount.toFixed(2)}.`);
      return false;
    }
    if (amount > wallet.availableBalance) {
      toast.error('Insufficient available balance for this withdrawal request.');
      return false;
    }
    const cleanHolder = sanitizeText(accountHolderName, 80);
    const cleanAccount = sanitizeText(accountNumber, 32);
    if (cleanHolder.length < 2) {
      toast.error('Enter a valid account holder name.');
      return false;
    }
    if (cleanAccount.length < 4) {
      toast.error('Enter a valid account number.');
      return false;
    }
    const feeAmount = Number(((amount * settings.withdrawalFeePercent) / 100).toFixed(2));
    const netAmount = Number((amount - feeAmount).toFixed(2));
    // Keep masked number in user-facing records; store full payout details strictly in admin-only collection
    const accountNumberMasked = maskAccountNumber(cleanAccount);

    const wdId = safeId('wd');
    const txId = safeId('tx');
    const ldgId = safeId('ldg');
    const walletRef = doc(db, 'wallets', firebaseUser.uid);

    try {
      await runTransaction(db, async (tx) => {
        const wSnap = await tx.get(walletRef);
        if (!wSnap.exists()) throw new Error('Wallet record not found.');
        const liveWallet = wSnap.data() as WalletRecord;
        if (amount > liveWallet.availableBalance) {
          throw new Error('Insufficient available balance for this withdrawal request.');
        }
        const newAvailable = Number((liveWallet.availableBalance - amount).toFixed(2));
        const newTotal = Math.max(0, Number((liveWallet.totalBalance - amount).toFixed(2)));
        const newReserved = Number((liveWallet.reservedBalance + amount).toFixed(2));

        tx.set(doc(db, 'withdrawals', wdId), {
          userId: firebaseUser.uid,
          username: profile.username,
          methodId: method.id,
          methodLabel: method.label,
          accountHolderName: cleanHolder,
          accountNumberMasked,
          amount: Number(amount.toFixed(2)),
          feeAmount,
          netAmount,
          status: 'pending',
          adminNote: '',
          isDemo: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'withdrawalPayoutDetails', wdId), {
          userId: firebaseUser.uid,
          accountHolderName: cleanHolder,
          accountNumber: cleanAccount,
          methodLabel: method.label.slice(0, 60),
          createdAt: serverTimestamp(),
        });
        tx.update(walletRef, {
          availableBalance: newAvailable,
          totalBalance: newTotal,
          reservedBalance: newReserved,
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'walletLedger', ldgId), {
          userId: firebaseUser.uid,
          entryType: 'withdrawal_reserve',
          bucket: 'simulated',
          amount: -amount,
          balanceAfter: newAvailable,
          reason: `Deducted for withdrawal request (${method.label}, ${accountNumberMasked})`,
          evidenceRef: wdId,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'transactions', txId), {
          userId: firebaseUser.uid,
          type: 'withdrawal',
          title: `Withdrawal Request (${method.label})`,
          amount: Number(amount.toFixed(2)),
          direction: 'debit',
          status: 'pending',
          reference: wdId,
          note: `Deducted · Fee Rs. ${feeAmount.toFixed(2)} · Net Rs. ${netAmount.toFixed(2)} · Masked ${accountNumberMasked}`,
          isDemo: true,
          createdAt: serverTimestamp(),
        });
      });
      toast.success(`Withdrawal submitted & Rs. ${amount.toFixed(2)} deducted from your balance.`);
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.includes('Insufficient')) {
        toast.error(error.message);
        return false;
      }
      handleFirestoreError(error, OperationType.WRITE, 'withdrawals');
      return false;
    }
  };

  const purchaseDemoPlan: AppContextValue['purchaseDemoPlan'] = async (plan) => {
    if (!firebaseUser || !profile || !wallet) return false;
    if (profile.status === 'blocked') {
      toast.error('Your account is currently blocked.');
      return false;
    }
    const activePlan = userPlans.find((up) => up.status === 'active');
    if (activePlan) {
      toast.error('One active plan rule: wait until your current plan expires.');
      return false;
    }
    const alreadyOwned = userPlans.some((up) => up.planId === plan.id);
    if (alreadyOwned) {
      toast.error('Repeat purchase of the same plan is disabled.');
      return false;
    }

    // Re-check live userPlans from Firestore to guard against stale client state
    try {
      const livePlansSnap = await getDocs(
        query(collection(db, 'userPlans'), where('userId', '==', firebaseUser.uid), limit(25)),
      );
      const livePlans = livePlansSnap.docs.map((d) => d.data() as UserPlanRecord);
      if (livePlans.some((up) => up.status === 'active')) {
        toast.error('One active plan rule: wait until your current plan expires.');
        return false;
      }
      if (livePlans.some((up) => up.planId === plan.id)) {
        toast.error('Repeat purchase of the same plan is disabled.');
        return false;
      }
    } catch {
      // proceed with atomic transaction check on wallet balance
    }

    const now = new Date();
    const end = new Date(now.getTime() + plan.durationDays * 86400000);
    const nextClaim = new Date(now.getTime() + 86400000);
    const upId = safeId('up');
    const txId = safeId('tx');
    const ldgId = safeId('ldg');
    const walletRef = doc(db, 'wallets', firebaseUser.uid);
    const userRef = doc(db, 'users', firebaseUser.uid);

    try {
      await runTransaction(db, async (tx) => {
        const wSnap = await tx.get(walletRef);
        if (!wSnap.exists()) throw new Error('Wallet record not found.');
        const liveWallet = wSnap.data() as WalletRecord;
        if (liveWallet.availableBalance < plan.price) {
          throw new Error(
            `Insufficient balance. Available: Rs. ${liveWallet.availableBalance.toFixed(2)}. Submit a deposit to continue.`,
          );
        }
        const newAvail = Number((liveWallet.availableBalance - plan.price).toFixed(2));
        const newTotal = Number((liveWallet.totalBalance - plan.price).toFixed(2));

        tx.set(doc(db, 'userPlans', upId), {
          userId: firebaseUser.uid,
          planId: plan.id,
          planName: plan.name,
          planVersion: plan.version,
          price: plan.price,
          dailyEarning: plan.dailyEarning,
          durationDays: plan.durationDays,
          totalPayout: plan.totalPayout,
          status: 'active',
          startDate: now.toISOString(),
          endDate: end.toISOString(),
          nextClaimDate: nextClaim.toISOString(),
          claimedDays: 0,
          totalClaimedAmount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.update(walletRef, {
          availableBalance: newAvail,
          totalBalance: newTotal,
          updatedAt: serverTimestamp(),
        });
        tx.update(userRef, {
          activePlanId: upId,
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'walletLedger', ldgId), {
          userId: firebaseUser.uid,
          entryType: 'plan_purchase',
          bucket: 'simulated',
          amount: -plan.price,
          balanceAfter: newAvail,
          reason: `Plan activation: ${plan.name} (v${plan.version})`,
          evidenceRef: upId,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'transactions', txId), {
          userId: firebaseUser.uid,
          type: 'plan_purchase',
          title: `Plan Activated: ${plan.name}`,
          amount: plan.price,
          direction: 'debit',
          status: 'completed',
          reference: upId,
          note: 'Terms snapshot preserved for plan cycle',
          isDemo: true,
          createdAt: serverTimestamp(),
        });
      });
      toast.success(`${plan.name} activated successfully.`);
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.includes('Insufficient')) {
        toast.error(error.message);
        return false;
      }
      handleFirestoreError(error, OperationType.WRITE, 'userPlans');
      return false;
    }
  };

  const claimPlanEarnings: AppContextValue['claimPlanEarnings'] = async (userPlan) => {
    if (!firebaseUser || !wallet) return false;
    if (userPlan.status !== 'active') {
      toast.error('This plan has already expired.');
      return false;
    }
    const waitSec = checkCooldown('claim_plan_earning', 3000);
    if (waitSec > 0) {
      toast.info(`Please wait ${waitSec}s before trying again.`);
      return false;
    }
    const preNextAllowed = getNextClaimTimestamp(userPlan);
    if (Date.now() < preNextAllowed) {
      toast.info(`Next earning claim available in ${formatCountdown(preNextAllowed - Date.now())} (24-hour timer active).`);
      return false;
    }

    const earnId = safeId('ern');
    const ldgId = safeId('ldg');
    const txId = safeId('tx');
    const upRef = doc(db, 'userPlans', userPlan.id);
    const walletRef = doc(db, 'wallets', firebaseUser.uid);

    try {
      let claimedAmount = 0;
      let claimedDaysCount = 0;
      await runTransaction(db, async (tx) => {
        const [upSnap, wSnap] = await Promise.all([tx.get(upRef), tx.get(walletRef)]);
        if (!upSnap.exists() || !wSnap.exists()) throw new Error('Plan or wallet not found.');
        const livePlan = upSnap.data() as UserPlanRecord;
        const liveWallet = wSnap.data() as WalletRecord;
        if (livePlan.status !== 'active') throw new Error('This plan has already expired.');
        const remaining = Math.max(0, livePlan.durationDays - livePlan.claimedDays);
        if (remaining <= 0) throw new Error('All daily claims have been completed.');

        const nowTx = new Date();
        const nextAllowedMs = getNextClaimTimestamp(livePlan);
        if (nowTx.getTime() < nextAllowedMs) {
          throw new Error(`COOLDOWN:Next earning claim available in ${formatCountdown(nextAllowedMs - nowTx.getTime())} (24-hour timer active).`);
        }

        // Strict rule: 1 claim per 24-hour cycle
        const days = 1;
        const amount = Number(livePlan.dailyEarning.toFixed(2));
        const nextDays = livePlan.claimedDays + days;
        const nextClaimedTotal = Number((livePlan.totalClaimedAmount + amount).toFixed(2));
        const isExpired = nextDays >= livePlan.durationDays;
        const newAvail = Number((liveWallet.availableBalance + amount).toFixed(2));
        const newTotal = Number((liveWallet.totalBalance + amount).toFixed(2));
        const newEarnings = Number((liveWallet.totalEarnings + amount).toFixed(2));
        const newToday = Number((liveWallet.todaysEarnings + amount).toFixed(2));
        claimedAmount = amount;
        claimedDaysCount = days;

        tx.update(upRef, {
          lastClaimDate: nowTx.toISOString(),
          nextClaimDate: new Date(nowTx.getTime() + DAY_MS).toISOString(),
          claimedDays: nextDays,
          totalClaimedAmount: nextClaimedTotal,
          status: isExpired ? 'expired' : 'active',
          updatedAt: serverTimestamp(),
        });
        tx.update(walletRef, {
          availableBalance: newAvail,
          totalBalance: newTotal,
          totalEarnings: newEarnings,
          todaysEarnings: newToday,
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'earnings', earnId), {
          userId: firebaseUser.uid,
          userPlanId: userPlan.id,
          planName: livePlan.planName,
          amount,
          daysCount: days,
          claimDate: nowTx.toISOString(),
          isDemo: true,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'walletLedger', ldgId), {
          userId: firebaseUser.uid,
          entryType: 'earning',
          bucket: 'simulated',
          amount,
          balanceAfter: newAvail,
          reason: `Daily claim (1 day) — ${livePlan.planName}`,
          evidenceRef: earnId,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'transactions', txId), {
          userId: firebaseUser.uid,
          type: 'earning',
          title: 'Daily Plan Claim (1d)',
          amount,
          direction: 'credit',
          status: 'completed',
          reference: earnId,
          note: `${livePlan.planName} · Daily earnings credit`,
          isDemo: true,
          createdAt: serverTimestamp(),
        });
      });
      toast.success(`Claimed Rs. ${claimedAmount.toFixed(2)} earnings (${claimedDaysCount} day). Next claim in 24 hours.`);
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('COOLDOWN:')) {
        toast.info(error.message.replace('COOLDOWN:', ''));
        return false;
      }
      if (error instanceof Error && (error.message.includes('expired') || error.message.includes('claimed'))) {
        toast.info(error.message);
        return false;
      }
      const code = (error as { code?: string } | null)?.code;
      if (code === 'permission-denied') {
        toast.info('You can only claim once every 24 hours. Please wait for the timer to finish.');
        return false;
      }
      handleFirestoreError(error, OperationType.WRITE, 'earnings');
      return false;
    }
  };

  const createSupportTicket: AppContextValue['createSupportTicket'] = async (input) => {
    if (!firebaseUser || !profile) return false;
    const waitSec = checkCooldown('submit_ticket', 10000);
    if (waitSec > 0) {
      toast.error(`Please wait ${waitSec}s before opening another support ticket.`);
      return false;
    }
    const cleanSubject = sanitizeText(input.subject, 120);
    const cleanMessage = sanitizeText(input.message, 1000);
    if (cleanSubject.length < 3) {
      toast.error('Subject must be at least 3 characters.');
      return false;
    }
    if (cleanMessage.length < 5) {
      toast.error('Message must be at least 5 characters.');
      return false;
    }
    const id = safeId('tkt');
    try {
      await setDoc(doc(db, 'supportTickets', id), {
        userId: firebaseUser.uid,
        username: profile.username,
        subject: cleanSubject,
        category: input.category,
        message: cleanMessage,
        adminReply: '',
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      toast.success('Support ticket submitted.');
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'supportTickets');
      return false;
    }
  };

  const markNotificationRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const markAllNotificationsRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true }));
    try {
      await batch.commit();
      toast.success('All notifications marked read.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  };

  const updateUserProfile: AppContextValue['updateUserProfile'] = async (input) => {
    if (!firebaseUser) return false;
    const cleanName = sanitizeText(input.username, 40);
    if (cleanName.length < 3) {
      toast.error('Username must be at least 3 characters.');
      return false;
    }
    const rawAvatar = input.avatarUrl.trim();
    const validAvatar = rawAvatar ? safeUrl(rawAvatar) : '';
    if (rawAvatar && !validAvatar) {
      toast.error('Profile picture URL must start with https:// or http://.');
      return false;
    }
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        username: cleanName,
        mobileNumber: sanitizeText(input.mobileNumber, 24),
        avatarUrl: validAvatar.slice(0, 400),
        updatedAt: serverTimestamp(),
      });
      toast.success('Profile updated.');
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      return false;
    }
  };

  const changeUserPassword = async (newPassword: string) => {
    if (!auth.currentUser) return false;
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return false;
    }
    try {
      await updatePassword(auth.currentUser, newPassword);
      toast.success('Password updated successfully.');
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        toast.error('For security, please sign out and sign back in before updating your password.');
      } else {
        toast.error(formatAuthError(err, 'Could not update password. Please try again.'));
      }
      return false;
    }
  };

  // ─── Admin Actions (All Audited) ───────────────────────────────────────────
  const seedDefaultCatalog = async () => {
    if (!isAdmin) return;
    const batch = writeBatch(db);
    DEFAULT_DEMO_PLANS.forEach((p) => {
      batch.set(doc(db, 'plans', p.id), {
        name: p.name,
        description: p.description || '',
        price: p.price,
        dailyEarning: p.dailyEarning,
        durationDays: p.durationDays,
        totalPayout: p.totalPayout,
        imageUrl: p.imageUrl || '',
        status: p.status,
        version: p.version,
        isDemo: true,
        disclosedTerms: p.disclosedTerms,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'planVersions', `${p.id}-v${p.version}`), {
        planId: p.id,
        version: p.version,
        name: p.name,
        price: p.price,
        dailyEarning: p.dailyEarning,
        durationDays: p.durationDays,
        totalPayout: p.totalPayout,
        disclosedTerms: p.disclosedTerms,
        createdAt: serverTimestamp(),
      });
    });
    DEFAULT_PAYMENT_METHODS.forEach((pm) => {
      batch.set(doc(db, 'paymentMethods', pm.id), {
        kind: pm.kind,
        label: pm.label,
        accountTitle: pm.accountTitle,
        accountNumber: pm.accountNumber,
        instructions: pm.instructions || '',
        minAmount: pm.minAmount,
        maxAmount: pm.maxAmount,
        enabled: pm.enabled,
        updatedAt: serverTimestamp(),
      });
    });
    batch.set(doc(db, 'settings', 'global'), {
      ...DEFAULT_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      await writeAuditLog('SEED_DEFAULTS', 'catalog', 'global', 'Initialized default plan, payment methods, and settings');
      toast.success('Default plan, payment methods, and settings saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'seed-catalog');
    }
  };

  const reviewDeposit: AppContextValue['reviewDeposit'] = async (dep, status, note) => {
    if (!isAdmin || !firebaseUser) return;
    const depRef = doc(db, 'deposits', dep.id);
    const walletRef = doc(db, 'wallets', dep.userId);

    try {
      // Find matching transaction doc to keep user Transaction History synchronized
      const txSnap = await getDocs(
        query(
          collection(db, 'transactions'),
          where('userId', '==', dep.userId),
          where('reference', '==', dep.transactionId),
          limit(1),
        ),
      );
      const txDocRef = !txSnap.empty ? doc(db, 'transactions', txSnap.docs[0].id) : null;

      await runTransaction(db, async (tx) => {
        const liveDepSnap = await tx.get(depRef);
        if (!liveDepSnap.exists()) throw new Error('Deposit record not found.');
        const liveDep = liveDepSnap.data() as DepositRecord;
        if (liveDep.status === 'approved' || liveDep.status === 'completed' || liveDep.status === 'rejected') {
          throw new Error(`Deposit already finalized as ${liveDep.status}.`);
        }

        const shouldCredit = status === 'approved' || status === 'completed';

        tx.update(depRef, {
          status,
          adminNote: note.slice(0, 240),
          updatedAt: serverTimestamp(),
        });
        if (txDocRef) {
          tx.update(txDocRef, { status, note: (note || `Marked ${status}`).slice(0, 240) });
        }

        if (shouldCredit) {
          const wSnap = await tx.get(walletRef);
          if (wSnap.exists()) {
            const w = wSnap.data() as WalletRecord;
            const nextAvail = Number((w.availableBalance + liveDep.amount).toFixed(2));
            const nextTotal = Number((w.totalBalance + liveDep.amount).toFixed(2));
            const nextDep = Number((w.totalDeposit + liveDep.amount).toFixed(2));
            tx.update(walletRef, {
              availableBalance: nextAvail,
              totalBalance: nextTotal,
              totalDeposit: nextDep,
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, 'walletLedger', safeId('ldg')), {
              userId: liveDep.userId,
              entryType: 'deposit',
              bucket: 'simulated',
              amount: liveDep.amount,
              balanceAfter: nextAvail,
              reason: `Deposit ${status} (${liveDep.transactionId})`,
              evidenceRef: dep.id,
              createdBy: firebaseUser.uid,
              createdAt: serverTimestamp(),
            });
          }
        }

        tx.set(doc(db, 'notifications', safeId('ntf')), {
          userId: liveDep.userId,
          title:
            shouldCredit
              ? 'Deposit Approved'
              : status === 'rejected'
              ? 'Deposit Rejected'
              : `Deposit ${status}`,
          body: shouldCredit
            ? `Your deposit of Rs. ${liveDep.amount.toFixed(2)} (${liveDep.transactionId}) has been approved and added to your account balance.`
            : `Your deposit request of Rs. ${liveDep.amount.toFixed(2)} (${liveDep.transactionId}) has been ${status}.`,
          category: 'deposit',
          read: false,
          createdAt: serverTimestamp(),
        });
      });

      await writeAuditLog(`DEPOSIT_${status.toUpperCase()}`, 'deposit', dep.id, note || `Marked ${status}`, dep.transactionId);
      toast.success(
        status === 'approved' || status === 'completed'
          ? `Deposit approved! Rs. ${dep.amount.toFixed(2)} added to ${dep.username}'s account.`
          : `Deposit marked ${status}.`,
      );
      await loadAdminData();
    } catch (error) {
      if (error instanceof Error && error.message.includes('already finalized')) {
        toast.info(error.message);
        return;
      }
      handleFirestoreError(error, OperationType.UPDATE, `deposits/${dep.id}`);
    }
  };

  const reviewWithdrawal: AppContextValue['reviewWithdrawal'] = async (wd, status, note) => {
    if (!isAdmin || !firebaseUser) return;
    const wdRef = doc(db, 'withdrawals', wd.id);
    const walletRef = doc(db, 'wallets', wd.userId);

    try {
      const txSnap = await getDocs(
        query(
          collection(db, 'transactions'),
          where('userId', '==', wd.userId),
          where('reference', '==', wd.id),
          limit(1),
        ),
      );
      const txDocSnap = !txSnap.empty ? txSnap.docs[0] : null;
      const txDocRef = txDocSnap ? doc(db, 'transactions', txDocSnap.id) : null;
      const txDocData = txDocSnap ? (txDocSnap.data() as { note?: string }) : null;
      const alreadyDeductedTotal =
        typeof txDocData?.note === 'string' && txDocData.note.startsWith('Deducted · ');

      let finalUsername = wd.username;
      let finalAmount = wd.amount;

      await runTransaction(db, async (tx) => {
        const liveWdSnap = await tx.get(wdRef);
        if (!liveWdSnap.exists()) throw new Error('Withdrawal record not found.');
        const liveWd = liveWdSnap.data() as WithdrawalRecord;
        if (liveWd.status === 'approved' || liveWd.status === 'completed' || liveWd.status === 'rejected') {
          throw new Error(`Withdrawal already finalized as ${liveWd.status}.`);
        }
        finalUsername = liveWd.username;
        finalAmount = liveWd.amount;

        const wSnap = await tx.get(walletRef);
        tx.update(wdRef, {
          status,
          adminNote: note.slice(0, 240),
          updatedAt: serverTimestamp(),
        });
        if (txDocRef) {
          tx.update(txDocRef, { status, note: (note || `Marked ${status}`).slice(0, 240) });
        }

        if (wSnap.exists()) {
          const w = wSnap.data() as WalletRecord;
          if (status === 'rejected') {
            const nextAvail = Number((w.availableBalance + liveWd.amount).toFixed(2));
            const nextRes = Math.max(0, Number((w.reservedBalance - liveWd.amount).toFixed(2)));
            const nextTotal = alreadyDeductedTotal
              ? Number((w.totalBalance + liveWd.amount).toFixed(2))
              : Math.max(nextAvail, w.totalBalance);
            tx.update(walletRef, {
              availableBalance: nextAvail,
              totalBalance: nextTotal,
              reservedBalance: nextRes,
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, 'walletLedger', safeId('ldg')), {
              userId: liveWd.userId,
              entryType: 'withdrawal_release',
              bucket: 'simulated',
              amount: liveWd.amount,
              balanceAfter: nextAvail,
              reason: `Refunded after withdrawal rejection: ${note || 'No reason provided'}`,
              evidenceRef: wd.id,
              createdBy: firebaseUser.uid,
              createdAt: serverTimestamp(),
            });
          } else if (status === 'approved' || status === 'completed') {
            const nextRes = Math.max(0, Number((w.reservedBalance - liveWd.amount).toFixed(2)));
            const nextTotal = alreadyDeductedTotal
              ? w.totalBalance
              : Math.max(0, Number((w.totalBalance - liveWd.amount).toFixed(2)));
            const nextWd = Number((w.totalWithdrawal + liveWd.amount).toFixed(2));
            tx.update(walletRef, {
              reservedBalance: nextRes,
              totalBalance: nextTotal,
              totalWithdrawal: nextWd,
              updatedAt: serverTimestamp(),
            });
            tx.set(doc(db, 'walletLedger', safeId('ldg')), {
              userId: liveWd.userId,
              entryType: 'withdrawal_complete',
              bucket: 'simulated',
              amount: -liveWd.amount,
              balanceAfter: w.availableBalance,
              reason: `Withdrawal approved & finalized (${liveWd.methodLabel})`,
              evidenceRef: wd.id,
              createdBy: firebaseUser.uid,
              createdAt: serverTimestamp(),
            });
          }
        }

        tx.set(doc(db, 'notifications', safeId('ntf')), {
          userId: liveWd.userId,
          title: status === 'rejected' ? 'Withdrawal Rejected' : 'Withdrawal Approved',
          body:
            status === 'rejected'
              ? `Your withdrawal of Rs. ${liveWd.amount.toFixed(2)} was rejected. Rs. ${liveWd.amount.toFixed(2)} has been returned to your account balance.`
              : `Your withdrawal of Rs. ${liveWd.amount.toFixed(2)} has been approved.`,
          category: 'withdrawal',
          read: false,
          createdAt: serverTimestamp(),
        });
      });

      await writeAuditLog(`WITHDRAWAL_${status.toUpperCase()}`, 'withdrawal', wd.id, note || `Marked ${status}`);
      if (status === 'rejected') {
        toast.success(`Withdrawal rejected! Rs. ${finalAmount.toFixed(2)} returned to ${finalUsername}'s account.`);
      } else {
        toast.success(`Withdrawal approved for ${finalUsername}!`);
      }
      await loadAdminData();
    } catch (error) {
      if (error instanceof Error && error.message.includes('already finalized')) {
        toast.info(error.message);
        return;
      }
      handleFirestoreError(error, OperationType.UPDATE, `withdrawals/${wd.id}`);
    }
  };

  const toggleUserStatus: AppContextValue['toggleUserStatus'] = async (user, status, reason) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), { status, updatedAt: serverTimestamp() });
      await writeAuditLog(`USER_${status.toUpperCase()}`, 'user', user.uid, reason);
      toast.success(`User ${user.username} marked ${status}.`);
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const adjustUserBalance: AppContextValue['adjustUserBalance'] = async ({
    user,
    direction,
    amount,
    reason,
    evidenceRef,
  }) => {
    if (!isAdmin || !firebaseUser) return;
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error('Adjustment amount must be greater than zero.');
      return;
    }
    if (!reason.trim() || reason.trim().length < 3 || !evidenceRef.trim()) {
      toast.error('Enter a reason (at least 3 characters) and an evidence reference.');
      return;
    }
    const walletRef = doc(db, 'wallets', user.uid);
    const delta = direction === 'credit' ? Number(amount.toFixed(2)) : -Number(amount.toFixed(2));
    try {
      await runTransaction(db, async (tx) => {
        const wSnap = await tx.get(walletRef);
        if (!wSnap.exists()) throw new Error('User wallet record not found.');
        const w = wSnap.data() as WalletRecord;
        const nextAvail = Number((w.availableBalance + delta).toFixed(2));
        const nextTotal = Number((w.totalBalance + delta).toFixed(2));
        if (nextAvail < 0 || nextTotal < 0) {
          throw new Error('Debit exceeds available balance.');
        }
        tx.update(walletRef, {
          availableBalance: nextAvail,
          totalBalance: nextTotal,
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'walletLedger', safeId('ldg')), {
          userId: user.uid,
          entryType: direction === 'credit' ? 'admin_credit' : 'admin_debit',
          bucket: 'simulated',
          amount: delta,
          balanceAfter: nextAvail,
          reason: reason.trim().slice(0, 240),
          evidenceRef: evidenceRef.trim().slice(0, 160),
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'transactions', safeId('tx')), {
          userId: user.uid,
          type: 'adjustment',
          title: `Audited Admin ${direction === 'credit' ? 'Credit' : 'Debit'}`,
          amount: Number(amount.toFixed(2)),
          direction,
          status: 'completed',
          reference: evidenceRef.trim().slice(0, 80),
          note: reason.trim().slice(0, 240),
          isDemo: true,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'notifications', safeId('ntf')), {
          userId: user.uid,
          title: `Balance ${direction === 'credit' ? 'Credit' : 'Debit'} Notice`,
          body: `An audited ${direction} of Rs. ${amount.toFixed(2)} was applied. Reason: ${reason.trim()}. Ref: ${evidenceRef.trim()}`,
          category: 'security',
          read: false,
          createdAt: serverTimestamp(),
        });
      });
      await writeAuditLog(`BALANCE_${direction.toUpperCase()}`, 'wallet', user.uid, reason, evidenceRef);
      toast.success(`Audited ${direction} of Rs. ${amount.toFixed(2)} recorded.`);
      await loadAdminData();
    } catch (error) {
      if (error instanceof Error && (error.message.includes('exceeds') || error.message.includes('not found'))) {
        toast.error(error.message);
        return;
      }
      handleFirestoreError(error, OperationType.WRITE, `wallets/${user.uid}`);
    }
  };

  const createSupportSession: AppContextValue['createSupportSession'] = async (targetUser, reason) => {
    if (!isAdmin || !firebaseUser) return;
    if (reason.trim().length < 3) {
      toast.error('Please enter a support reason (at least 3 characters).');
      return;
    }
    const id = safeId('sup');
    const expires = new Date(Date.now() + 30 * 60000).toISOString();
    try {
      await setDoc(doc(db, 'supportSessions', id), {
        adminUid: firebaseUser.uid,
        targetUserId: targetUser.uid,
        reason: reason.trim().slice(0, 240),
        readOnly: true,
        status: 'active',
        expiresAt: expires,
        createdAt: serverTimestamp(),
      });
      await writeAuditLog('SUPPORT_SESSION_START', 'user', targetUser.uid, reason, id);
      toast.success(`Read-only 30-minute support session logged for ${targetUser.username}.`);
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'supportSessions');
    }
  };

  const replySupportTicket: AppContextValue['replySupportTicket'] = async (ticket, reply, status) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'supportTickets', ticket.id), {
        adminReply: reply.slice(0, 1000),
        status,
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('TICKET_REPLY', 'ticket', ticket.id, `Status set to ${status}`);
      toast.success('Ticket updated.');
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${ticket.id}`);
    }
  };

  const savePlan: AppContextValue['savePlan'] = async (planData, existingId) => {
    if (!isAdmin) return;
    if (planData.name.trim().length < 2) {
      toast.error('Plan name must be at least 2 characters.');
      return;
    }
    if (planData.disclosedTerms.trim().length < 5) {
      toast.error('Plan terms must be at least 5 characters.');
      return;
    }
    if (!(planData.price > 0) || !(planData.dailyEarning > 0) || !(planData.durationDays >= 1)) {
      toast.error('Plan price, daily earning, and duration must be positive numbers.');
      return;
    }
    const id = existingId || safeId('plan');
    const safeImageUrl = planData.imageUrl ? safeUrl(planData.imageUrl) : '';
    if (planData.imageUrl && !safeImageUrl) {
      toast.error('Plan image URL must use https://, http://, or a relative / path.');
      return;
    }
    const cleanPlanData = { ...planData, imageUrl: safeImageUrl };
    const batch = writeBatch(db);
    if (existingId) {
      batch.update(doc(db, 'plans', id), {
        ...cleanPlanData,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'plans', id), {
        ...cleanPlanData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'planVersions', `${id}-v${planData.version}-${Date.now()}`), {
      planId: id,
      version: planData.version,
      name: planData.name,
      price: planData.price,
      dailyEarning: planData.dailyEarning,
      durationDays: planData.durationDays,
      totalPayout: planData.totalPayout,
      disclosedTerms: planData.disclosedTerms,
      createdAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      await writeAuditLog(existingId ? 'PLAN_UPDATE' : 'PLAN_CREATE', 'plan', id, `${planData.name} v${planData.version}`);
      toast.success('Plan saved with version snapshot.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `plans/${id}`);
    }
  };

  const archivePlan = async (plan: PlanRecord) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'plans', plan.id), {
        status: plan.status === 'active' ? 'archived' : 'active',
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('PLAN_STATUS_TOGGLE', 'plan', plan.id, `Set ${plan.status === 'active' ? 'archived' : 'active'}`);
      toast.success(`Plan ${plan.status === 'active' ? 'archived' : 'restored'}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `plans/${plan.id}`);
    }
  };

  const saveAnnouncement: AppContextValue['saveAnnouncement'] = async (input) => {
    if (!isAdmin) return;
    const title = input.title.trim().slice(0, 120);
    const message = input.message.trim().slice(0, 400);
    if (title.length < 2 || message.length < 2) {
      toast.error('Announcement title and message must be at least 2 characters.');
      return;
    }
    const id = safeId('ann');
    try {
      await setDoc(doc(db, 'announcements', id), { ...input, title, message, createdAt: serverTimestamp() });
      await writeAuditLog('ANNOUNCEMENT_CREATE', 'announcement', id, title.padEnd(3, '.'));
      toast.success('Announcement published.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'announcements');
    }
  };

  const deleteAnnouncement = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'announcements', id));
      await writeAuditLog('ANNOUNCEMENT_DELETE', 'announcement', id, 'Removed banner');
      toast.success('Announcement removed.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
    }
  };

  const sendUserNotification: AppContextValue['sendUserNotification'] = async (userId, title, body, category) => {
    if (!isAdmin) return;
    const id = safeId('ntf');
    try {
      await setDoc(doc(db, 'notifications', id), {
        userId,
        title: title.slice(0, 120),
        body: body.slice(0, 400),
        category,
        read: false,
        createdAt: serverTimestamp(),
      });
      await writeAuditLog('NOTIFICATION_SEND', 'user', userId, title);
      toast.success('Notification delivered.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'notifications');
    }
  };

  const savePaymentMethod: AppContextValue['savePaymentMethod'] = async (method, existingId) => {
    if (!isAdmin) return;
    const isDeposit = method.kind === 'deposit';
    const cleanLabel = method.label.trim().slice(0, 60);
    const cleanTitle = isDeposit
      ? method.accountTitle.trim().slice(0, 80)
      : 'User Payout Account';
    const cleanNumber = isDeposit
      ? method.accountNumber.trim().slice(0, 64)
      : 'User Entry';

    if (cleanLabel.length < 2) {
      toast.error('Method name must be at least 2 characters (e.g. JazzCash or Easypaisa).');
      return;
    }
    if (isDeposit && (cleanTitle.length < 2 || cleanNumber.length < 2)) {
      toast.error('For deposit methods, enter both Account Holder Name and Account Number.');
      return;
    }
    if (!Number.isFinite(method.minAmount) || method.minAmount < 0 || !Number.isFinite(method.maxAmount) || method.maxAmount < method.minAmount) {
      toast.error('Maximum amount must be greater than or equal to minimum amount.');
      return;
    }
    const id = existingId || safeId('pm');
    try {
      await setDoc(doc(db, 'paymentMethods', id), {
        kind: method.kind,
        label: cleanLabel,
        accountTitle: cleanTitle,
        accountNumber: cleanNumber,
        minAmount: Number(method.minAmount),
        maxAmount: Number(method.maxAmount),
        enabled: Boolean(method.enabled),
        instructions: (method.instructions || '').trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      await writeAuditLog('PAYMENT_METHOD_SAVE', 'paymentMethod', id, `${method.kind}: ${cleanLabel}`.slice(0, 320));
      toast.success(`${isDeposit ? 'Deposit' : 'Withdrawal'} method saved.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `paymentMethods/${id}`);
    }
  };

  const deletePaymentMethod = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'paymentMethods', id));
      await writeAuditLog('PAYMENT_METHOD_DELETE', 'paymentMethod', id, 'Deleted payment method');
      toast.success('Payment method deleted.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `paymentMethods/${id}`);
    }
  };

  const saveSettings: AppContextValue['saveSettings'] = async (next) => {
    if (!isAdmin) return;
    const merged = { ...settings, ...next };
    if (merged.siteName.trim().length < 2) {
      toast.error('Website name must be at least 2 characters.');
      return;
    }
    if (merged.supportEmail.trim().length < 3 || !merged.supportEmail.includes('@')) {
      toast.error('Enter a valid support email address.');
      return;
    }
    if (merged.withdrawalFeePercent < 0 || merged.withdrawalFeePercent > 50) {
      toast.error('Withdrawal fee must be between 0% and 50%.');
      return;
    }
    if (merged.signupBonus < 0 || merged.signupBonus > 10000) {
      toast.error('Signup bonus must be between 0 and 10,000 PKR.');
      return;
    }
    const cleanLogo = merged.logoUrl ? safeUrl(merged.logoUrl) : '';
    const cleanFavicon = merged.faviconUrl ? safeUrl(merged.faviconUrl) : '/favicon.png';
    const cleanTelegram = merged.telegramLink ? safeUrl(merged.telegramLink) : '';
    if (
      (merged.logoUrl && !cleanLogo) ||
      (merged.faviconUrl && !cleanFavicon) ||
      (merged.telegramLink && !cleanTelegram)
    ) {
      toast.error('Logo, Favicon, and Telegram URLs must use https://, http://, or a relative / path.');
      return;
    }
    const safeMerged = {
      ...merged,
      siteName: sanitizeText(merged.siteName, 80),
      supportEmail: sanitizeText(merged.supportEmail, 120),
      logoUrl: cleanLogo,
      faviconUrl: cleanFavicon,
      telegramLink: cleanTelegram,
    };
    try {
      await setDoc(doc(db, 'settings', 'global'), {
        siteName: safeMerged.siteName,
        logoUrl: safeMerged.logoUrl,
        faviconUrl: safeMerged.faviconUrl,
        minDeposit: safeMerged.minDeposit,
        minWithdrawal: safeMerged.minWithdrawal,
        withdrawalFeePercent: safeMerged.withdrawalFeePercent,
        signupBonus: safeMerged.signupBonus,
        supportEmail: safeMerged.supportEmail,
        telegramLink: safeMerged.telegramLink,
        demoMode: safeMerged.demoMode,
        realMoneyEnabled: safeMerged.realMoneyEnabled,
        termsText: safeMerged.termsText,
        privacyText: safeMerged.privacyText,
        updatedAt: serverTimestamp(),
      });
      setSettings(safeMerged);
      await writeAuditLog('SETTINGS_UPDATE', 'settings', 'global', 'Updated global website configuration');
      toast.success('Website settings saved.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/global');
    }
  };

  const flagReferral: AppContextValue['flagReferral'] = async (ref, status) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'referrals', ref.id), { status });
      await writeAuditLog('REFERRAL_STATUS', 'referral', ref.id, `Set ${status}`);
      toast.success(`Referral marked ${status}.`);
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `referrals/${ref.id}`);
    }
  };

  const createBackupSnapshot = async () => {
    if (!isAdmin || !firebaseUser) return;
    const totalRecords =
      adminUsers.length +
      adminDeposits.length +
      adminWithdrawals.length +
      adminTransactions.length +
      adminTickets.length +
      adminAuditLogs.length;
    const payload = {
      exportedAt: new Date().toISOString(),
      users: adminUsers,
      wallets: adminWallets,
      deposits: adminDeposits,
      withdrawals: adminWithdrawals,
      transactions: adminTransactions,
      referrals: adminReferrals,
      earnings: adminEarnings,
      tickets: adminTickets,
      auditLogs: adminAuditLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `money-mizaaj-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    const id = safeId('bkp');
    try {
      await setDoc(doc(db, 'backupSnapshots', id), {
        createdBy: firebaseUser.uid,
        label: `JSON Snapshot (${new Date().toISOString().slice(0, 10)})`,
        recordCount: totalRecords,
        createdAt: serverTimestamp(),
      });
      await writeAuditLog('BACKUP_EXPORT', 'backup', id, `Exported ${totalRecords} records`);
      toast.success('Database backup exported & logged.');
      await loadAdminData();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'backupSnapshots');
    }
  };

  const exportUserRecordsJson = (user: UserProfile) => {
    if (!isAdmin) return;
    const payload = {
      profile: user,
      wallet: adminWallets.find((w) => w.userId === user.uid) || null,
      deposits: adminDeposits.filter((d) => d.userId === user.uid),
      withdrawals: adminWithdrawals.filter((w) => w.userId === user.uid),
      transactions: adminTransactions.filter((t) => t.userId === user.uid),
      referrals: adminReferrals.filter((r) => r.referrerUid === user.uid),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(user.memberId, 'user')}-records.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported JSON records for ${user.username}.`);
  };

  return (
    <AppContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        wallet,
        isAdmin,
        admin2FAVerified,
        setAdmin2FAVerified,
        theme,
        toggleTheme,
        route,
        setRoute,
        panelMode,
        setPanelMode,
        sidebarCollapsed,
        setSidebarCollapsed,
        settings,
        plans,
        userPlans,
        deposits,
        withdrawals,
        earnings,
        transactions,
        ledger,
        referrals,
        tickets,
        notifications,
        announcements,
        paymentMethods,
        adminUsers,
        adminWallets,
        adminDeposits,
        adminWithdrawals,
        adminWithdrawalPayouts,
        adminTransactions,
        adminReferrals,
        adminEarnings,
        adminTickets,
        adminAuditLogs,
        adminBackups,
        adminSupportSessions,
        loadAdminData,
        adminLoading,
        loginWithEmail,
        registerWithEmail,
        sendRecoveryEmail,
        resendVerificationEmail,
        refreshVerificationStatus,
        logout,
        submitDeposit,
        getDepositProof,
        submitWithdrawal,
        purchaseDemoPlan,
        claimPlanEarnings,
        createSupportTicket,
        markNotificationRead,
        markAllNotificationsRead,
        updateUserProfile,
        changeUserPassword,
        seedDefaultCatalog,
        reviewDeposit,
        reviewWithdrawal,
        toggleUserStatus,
        adjustUserBalance,
        createSupportSession,
        replySupportTicket,
        savePlan,
        archivePlan,
        saveAnnouncement,
        deleteAnnouncement,
        sendUserNotification,
        savePaymentMethod,
        deletePaymentMethod,
        saveSettings,
        flagReferral,
        createBackupSnapshot,
        exportUserRecordsJson,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};
