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
  formatKarachiDate,
  formatKarachiDayKey,
  getNextClaimTimestamp,
  isSafeProofDataUrl,
  maskAccountNumber,
  safeId,
  safeUrl,
  sanitizeFilename,
  sanitizeText,
} from '@/src/lib/utils';
import { isAdminPath, parseAdminUserDetailId, pathToRoute, routeToPath, adminUserDetailPath } from '@/src/lib/routes';
import { estimateDataUrlBytes, formatCnic, hashCnic, isValidCnic, maskCnic, parseClientDeviceInfo } from '@/src/lib/kyc';
import type {
  AdminAuditLogRecord,
  AdminRoute,
  AnimationMode,
  AnnouncementRecord,
  BackupSnapshotRecord,
  ClaimAttemptRecord,
  DepositProofRecord,
  DepositRecord,
  EarningRecord,
  KycDocumentRecord,
  KycRegistryRecord,
  KycRequestRecord,
  KycReviewEventRecord,
  KycStatus,
  NotificationRecord,
  PaymentMethodRecord,
  PlanRecord,
  ReferralRecord,
  SecurityEventRecord,
  SecurityEventType,
  SupportSessionRecord,
  SupportTicketRecord,
  TransactionRecord,
  UserPlanRecord,
  UserProfile,
  UserRoute,
  UserSessionRecord,
  WalletLedgerEntry,
  WalletRecord,
  WebsiteSettings,
  WithdrawalPayoutDetail,
  WithdrawalReceiptRecord,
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
  animationMode: AnimationMode;
  setAnimationMode: (mode: AnimationMode) => void;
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
  kycRequests: KycRequestRecord[];
  kycStatus: KycStatus;
  kycReviewEvents: KycReviewEventRecord[];
  showUnverifiedPopup: boolean;
  dismissUnverifiedPopup: () => void;
  focusProfileVerification: boolean;
  clearFocusProfileVerification: () => void;
  openProfileVerification: () => void;

  // Admin navigation helper for /admin/users/:userId
  selectedAdminUserId: string | null;
  selectedAdminUserTab: string | null;
  openAdminUserDetail: (userId: string, initialTab?: string) => void;

  // Admin collections (only fetched when isAdmin && panelMode === 'admin')
  adminUsers: UserProfile[];
  adminWallets: WalletRecord[];
  adminUserPlans: UserPlanRecord[];
  adminDeposits: DepositRecord[];
  adminWithdrawals: WithdrawalRecord[];
  adminWithdrawalPayouts: WithdrawalPayoutDetail[];
  adminTransactions: TransactionRecord[];
  adminReferrals: ReferralRecord[];
  adminEarnings: EarningRecord[];
  adminClaimAttempts: ClaimAttemptRecord[];
  adminTickets: SupportTicketRecord[];
  adminAuditLogs: AdminAuditLogRecord[];
  adminBackups: BackupSnapshotRecord[];
  adminSupportSessions: SupportSessionRecord[];
  adminKycRequests: KycRequestRecord[];
  adminKycReviewEvents: KycReviewEventRecord[];
  adminKycRegistry: KycRegistryRecord[];
  adminUserSessions: UserSessionRecord[];
  adminSecurityEvents: SecurityEventRecord[];
  loadAdminData: () => Promise<void>;
  adminLoading: boolean;
  serverClockOffsetMs: number;
  earningsLoading: boolean;

  // Auth actions
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (input: {
    username: string;
    email: string;
    mobileNumber: string;
    password: string;
    referralCode?: string;
  }) => Promise<void>;
  sendRecoveryEmail: (email: string, targetUser?: UserProfile) => Promise<void>;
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
  getWithdrawalReceipt: (withdrawalId: string) => Promise<WithdrawalReceiptRecord | null>;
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
  reviewWithdrawal: (
    wd: WithdrawalRecord,
    status: 'approved' | 'completed' | 'rejected',
    note: string,
    extra?: {
      paymentReference?: string;
      receipt?: {
        name: string;
        dataUrl: string;
        contentType: 'image/jpeg' | 'image/webp' | 'image/png';
      };
    },
  ) => Promise<void>;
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

  // KYC actions
  submitKycRequest: (input: {
    fullLegalName: string;
    fatherOrHusbandName: string;
    mobileNumber: string;
    cnic: string;
    province: string;
    city: string;
    district: string;
    address: string;
    frontImageName: string;
    frontDataUrl: string;
    frontContentType: 'image/jpeg' | 'image/webp' | 'image/png';
    frontQualityNote?: string;
    backImageName: string;
    backDataUrl: string;
    backContentType: 'image/jpeg' | 'image/webp' | 'image/png';
    backQualityNote?: string;
    frontFileSize?: number;
    backFileSize?: number;
    consentAccepted: boolean;
  }) => Promise<boolean>;
  getKycDocument: (requestId: string, logAdminView?: boolean) => Promise<KycDocumentRecord | null>;
  logKycDocumentDownload: (input: {
    requestId: string;
    targetUserId: string;
    side: 'front' | 'back';
    accessReason: string;
  }) => Promise<void>;
  markKycUnderReview: (req: KycRequestRecord, note?: string) => Promise<boolean>;
  requestKycCorrections: (req: KycRequestRecord, reason: string) => Promise<boolean>;
  addKycReviewNote: (req: KycRequestRecord, note: string) => Promise<boolean>;
  searchKycByFullCnic: (cnic: string) => Promise<KycRequestRecord[]>;
  reviewKycRequest: (
    req: KycRequestRecord,
    decision: 'approved' | 'rejected',
    reason: string,
    overrideDuplicate?: boolean,
  ) => Promise<boolean>;
  revokeUserKyc: (user: UserProfile, reason: string) => Promise<boolean>;
  revokeUserSession: (session: UserSessionRecord, reason: string) => Promise<boolean>;
  requestVerifiedIdentityUpdate: (message: string) => Promise<boolean>;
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

  const [selectedAdminUserId, setSelectedAdminUserId] = useState<string | null>(() => {
    try {
      return parseAdminUserDetailId(window.location.pathname);
    } catch {
      return null;
    }
  });
  const [selectedAdminUserTab, setSelectedAdminUserTab] = useState<string | null>(null);

  const setRoute = useCallback((nextRoute: UserRoute | AdminRoute) => {
    setRouteState(nextRoute);
    try {
      const nextPath = routeToPath(nextRoute);
      if (nextRoute !== 'admin-user-detail' && window.location.pathname !== nextPath) {
        window.history.pushState({ route: nextRoute }, document.title, nextPath);
      }
    } catch {
      // ignore history errors
    }
  }, []);

  const openAdminUserDetail = useCallback((userId: string, initialTab?: string) => {
    setSelectedAdminUserId(userId);
    setSelectedAdminUserTab(initialTab || 'overview');
    setRouteState('admin-user-detail');
    try {
      const nextPath = adminUserDetailPath(userId);
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ route: 'admin-user-detail', userId }, document.title, nextPath);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const detailUid = parseAdminUserDetailId(window.location.pathname);
      if (detailUid) {
        setSelectedAdminUserId(detailUid);
        setRouteState('admin-user-detail');
        return;
      }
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
  const [animationMode, setAnimationModeState] = useState<AnimationMode>(() => {
    try {
      const saved = localStorage.getItem('mm_animation_mode');
      if (saved === 'full' || saved === 'balanced' || saved === 'reduced') {
        return saved;
      }
      if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return 'reduced';
      }
      return 'balanced';
    } catch {
      return 'balanced';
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
  const [kycRequests, setKycRequests] = useState<KycRequestRecord[]>([]);
  const [kycReviewEvents, setKycReviewEvents] = useState<KycReviewEventRecord[]>([]);
  const [showUnverifiedPopup, setShowUnverifiedPopup] = useState(false);
  const [focusProfileVerification, setFocusProfileVerification] = useState(false);

  // Admin collections
  const [adminLoading, setAdminLoading] = useState(false);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);
  const [earningsLoading, setEarningsLoading] = useState(true);
  const inFlightClaimRef = useRef(false);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminWallets, setAdminWallets] = useState<WalletRecord[]>([]);
  const [adminUserPlans, setAdminUserPlans] = useState<UserPlanRecord[]>([]);
  const [adminDeposits, setAdminDeposits] = useState<DepositRecord[]>([]);
  const [adminWithdrawals, setAdminWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [adminWithdrawalPayouts, setAdminWithdrawalPayouts] = useState<WithdrawalPayoutDetail[]>([]);
  const [adminTransactions, setAdminTransactions] = useState<TransactionRecord[]>([]);
  const [adminReferrals, setAdminReferrals] = useState<ReferralRecord[]>([]);
  const [adminEarnings, setAdminEarnings] = useState<EarningRecord[]>([]);
  const [adminClaimAttempts, setAdminClaimAttempts] = useState<ClaimAttemptRecord[]>([]);
  const [adminTickets, setAdminTickets] = useState<SupportTicketRecord[]>([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLogRecord[]>([]);
  const [adminBackups, setAdminBackups] = useState<BackupSnapshotRecord[]>([]);
  const [adminSupportSessions, setAdminSupportSessions] = useState<SupportSessionRecord[]>([]);
  const [adminKycRequests, setAdminKycRequests] = useState<KycRequestRecord[]>([]);
  const [adminKycReviewEvents, setAdminKycReviewEvents] = useState<KycReviewEventRecord[]>([]);
  const [adminKycRegistry, setAdminKycRegistry] = useState<KycRegistryRecord[]>([]);
  const [adminUserSessions, setAdminUserSessions] = useState<UserSessionRecord[]>([]);
  const [adminSecurityEvents, setAdminSecurityEvents] = useState<SecurityEventRecord[]>([]);

  // Sync authoritative clock offset from HTTP server Date header (zero Firestore reads)
  useEffect(() => {
    let active = true;
    const syncClock = async () => {
      try {
        const res = await fetch(window.location.origin + '/?clock=' + Date.now(), {
          method: 'HEAD',
          cache: 'no-store',
        });
        const dateHeader = res.headers.get('date');
        if (dateHeader && active) {
          const serverMs = Date.parse(dateHeader);
          if (Number.isFinite(serverMs)) {
            setServerClockOffsetMs(serverMs - Date.now());
          }
        }
      } catch {
        // Keep offset 0; Firestore server rules enforce authoritative request.time anyway
      }
    };
    void syncClock();
    const id = window.setInterval(syncClock, 5 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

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

  // Apply animation effects mode to <html>
  useEffect(() => {
    document.documentElement.dataset.animationMode = animationMode;
    try {
      localStorage.setItem('mm_animation_mode', animationMode);
    } catch {
      // ignore storage errors
    }
  }, [animationMode]);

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

  const setAnimationMode = useCallback((mode: AnimationMode) => {
    setAnimationModeState(mode);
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
                kycStatus: 'unverified',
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
        setKycRequests([]);
        setShowUnverifiedPopup(false);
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

    setEarningsLoading(true);
    let userPlansLoaded = false;
    let earningsLoaded = false;
    const markEarningsReady = () => {
      if (userPlansLoaded && earningsLoaded) setEarningsLoading(false);
    };

    const scopedList = <T,>(
      colName: string,
      field: string,
      setter: (items: T[]) => void,
      max = 50,
      onDone?: () => void,
    ) => {
      const q = query(collection(db, colName), where(field, '==', uid), limit(max));
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }) as T);
            setter(list);
            onDone?.();
          },
          (err) => {
            onDone?.();
            handleFirestoreError(err, OperationType.LIST, colName);
          },
        ),
      );
    };

    scopedList<UserPlanRecord>('userPlans', 'userId', setUserPlans, 25, () => {
      userPlansLoaded = true;
      markEarningsReady();
    });
    scopedList<DepositRecord>('deposits', 'userId', setDeposits, 50);
    scopedList<WithdrawalRecord>('withdrawals', 'userId', setWithdrawals, 50);
    scopedList<EarningRecord>('earnings', 'userId', setEarnings, 100, () => {
      earningsLoaded = true;
      markEarningsReady();
    });
    scopedList<TransactionRecord>('transactions', 'userId', setTransactions, 100);
    scopedList<WalletLedgerEntry>('walletLedger', 'userId', setLedger, 50);
    scopedList<ReferralRecord>('referrals', 'referrerUid', setReferrals, 50);
    scopedList<SupportTicketRecord>('supportTickets', 'userId', setTickets, 50);
    scopedList<NotificationRecord>('notifications', 'userId', setNotifications, 50);
    scopedList<KycRequestRecord>('kycRequests', 'userId', setKycRequests, 25);
    scopedList<KycReviewEventRecord>('kycReviewEvents', 'userId', setKycReviewEvents, 50);

    // Watch the active browser session so admin revocation signs this user out immediately
    let activeSessionId = '';
    try {
      activeSessionId = sessionStorage.getItem(`mm_active_session_${uid}`) || '';
    } catch {
      activeSessionId = '';
    }
    if (activeSessionId) {
      unsubs.push(
        onSnapshot(
          doc(db, 'userSessions', activeSessionId),
          (snap) => {
            if (snap.exists() && snap.data()?.status === 'revoked') {
              try {
                sessionStorage.removeItem(`mm_active_session_${uid}`);
              } catch {
                // ignore
              }
              void signOut(auth).then(() => {
                toast.error('Your session was revoked by an administrator. Please sign in again.');
              });
            }
          },
          () => undefined,
        ),
      );
    }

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

  // Append-only security & activity event logger (never blocks user actions on transient errors)
  const logSecurityEvent = useCallback(
    async (input: {
      userId: string;
      username: string;
      email: string;
      eventType: SecurityEventType;
      status: SecurityEventRecord['status'];
      title: string;
      reference?: string;
      actor?: string;
      actorRole: SecurityEventRecord['actorRole'];
      sessionRef?: string;
      note?: string;
      authOverride?: FirebaseUser;
    }) => {
      const actorUser = input.authOverride || auth.currentUser || firebaseUser;
      if (!actorUser) return;
      try {
        const device = parseClientDeviceInfo();
        const id = safeId('sec');
        const payload: Record<string, unknown> = {
          userId: input.userId,
          username: (input.username || 'User').slice(0, 60),
          email: (input.email || actorUser.email || 'user@moneymizaaj.app').slice(0, 160),
          eventType: input.eventType.slice(0, 64),
          status: input.status,
          title: input.title.slice(0, 140),
          actor: (input.actor || actorUser.email || actorUser.uid).slice(0, 160),
          actorRole: input.actorRole,
          deviceType: device.deviceType,
          browserName: device.browserName,
          osName: device.osName,
          createdAt: serverTimestamp(),
        };
        if (input.reference) payload.reference = input.reference.slice(0, 128);
        if (input.sessionRef) payload.sessionRef = input.sessionRef.slice(0, 64);
        if (input.note) payload.note = sanitizeText(input.note, 320);
        await setDoc(doc(db, 'securityEvents', id), payload);
      } catch {
        // Non-blocking audit telemetry
      }
    },
    [firebaseUser],
  );

  const createLoginSession = useCallback(
    async (user: FirebaseUser, fallbackUsername: string, isRegistration = false) => {
      try {
        const device = parseClientDeviceInfo();
        const nowIso = new Date().toISOString();
        const sessionId = safeId('ses');
        const sessionRef = `SES-${sessionId.slice(-8).toUpperCase()}`;
        let displayName = fallbackUsername || user.displayName || (user.email || 'User').split('@')[0] || 'User';
        try {
          const uSnap = await getDoc(doc(db, 'users', user.uid));
          if (uSnap.exists()) {
            const uData = uSnap.data() as UserProfile;
            if (uData.username) displayName = uData.username;
          }
        } catch {
          // ignore
        }

        await setDoc(doc(db, 'userSessions', sessionId), {
          userId: user.uid,
          username: displayName.slice(0, 60),
          email: (user.email || 'user@moneymizaaj.app').slice(0, 160),
          sessionRef,
          status: 'active',
          deviceType: device.deviceType,
          browserName: device.browserName,
          osName: device.osName,
          ipNote: 'Client browser session (IP not collected)',
          lastActiveAt: nowIso,
          createdAt: serverTimestamp(),
        });

        try {
          sessionStorage.setItem(`mm_active_session_${user.uid}`, sessionId);
        } catch {
          // ignore
        }

        try {
          await updateDoc(doc(db, 'users', user.uid), {
            lastLoginAt: nowIso,
            lastLoginDevice: device.summary.slice(0, 120),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore if user doc is still initializing
        }

        await logSecurityEvent({
          userId: user.uid,
          username: displayName,
          email: user.email || 'user@moneymizaaj.app',
          eventType: isRegistration ? 'ACCOUNT_REGISTERED' : 'LOGIN_SUCCESS',
          status: 'success',
          title: isRegistration ? 'New Account Registered' : 'Successful Sign In',
          reference: sessionRef,
          actor: user.email || user.uid,
          actorRole: 'user',
          sessionRef,
          note: `${device.summary}`,
          authOverride: user,
        });
      } catch {
        // Non-blocking session tracking
      }
    },
    [logSecurityEvent],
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
      const [u, w, up, d, wd, wdp, tx, ref, earn, attempts, tkt, logs, bkp, sess, kycr, kycrev, kycreg, usess, secevt] = await Promise.all([
        fetchCol<UserProfile>('users', 200),
        fetchCol<WalletRecord>('wallets', 200),
        fetchCol<UserPlanRecord>('userPlans', 200),
        fetchCol<DepositRecord>('deposits', 200),
        fetchCol<WithdrawalRecord>('withdrawals', 200),
        fetchCol<WithdrawalPayoutDetail>('withdrawalPayoutDetails', 200),
        fetchCol<TransactionRecord>('transactions', 200),
        fetchCol<ReferralRecord>('referrals', 200),
        fetchCol<EarningRecord>('earnings', 200),
        fetchCol<ClaimAttemptRecord>('claimAttempts', 200),
        fetchCol<SupportTicketRecord>('supportTickets', 200),
        fetchCol<AdminAuditLogRecord>('adminAuditLogs', 200),
        fetchCol<BackupSnapshotRecord>('backupSnapshots', 50),
        fetchCol<SupportSessionRecord>('supportSessions', 50),
        fetchCol<KycRequestRecord>('kycRequests', 200),
        fetchCol<KycReviewEventRecord>('kycReviewEvents', 200),
        fetchCol<KycRegistryRecord>('kycRegistry', 200),
        fetchCol<UserSessionRecord>('userSessions', 200),
        fetchCol<SecurityEventRecord>('securityEvents', 300),
      ]);
      setAdminUsers(u);
      setAdminWallets(w);
      setAdminUserPlans(up);
      setAdminDeposits(d);
      setAdminWithdrawals(wd);
      setAdminWithdrawalPayouts(wdp);
      setAdminTransactions(tx);
      setAdminReferrals(ref);
      setAdminEarnings(earn);
      setAdminClaimAttempts(attempts);
      setAdminTickets(tkt);
      setAdminAuditLogs(logs);
      setAdminBackups(bkp);
      setAdminSupportSessions(sess);
      setAdminKycRequests(kycr);
      setAdminKycReviewEvents(kycrev);
      setAdminKycRegistry(kycreg);
      setAdminUserSessions(usess);
      setAdminSecurityEvents(secevt);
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
    subCol<UserPlanRecord>('userPlans', setAdminUserPlans, 200);
    subCol<DepositRecord>('deposits', setAdminDeposits, 200);
    subCol<WithdrawalRecord>('withdrawals', setAdminWithdrawals, 200);
    subCol<WithdrawalPayoutDetail>('withdrawalPayoutDetails', setAdminWithdrawalPayouts, 200);
    subCol<TransactionRecord>('transactions', setAdminTransactions, 200);
    subCol<ReferralRecord>('referrals', setAdminReferrals, 200);
    subCol<EarningRecord>('earnings', setAdminEarnings, 200);
    subCol<ClaimAttemptRecord>('claimAttempts', setAdminClaimAttempts, 200);
    subCol<SupportTicketRecord>('supportTickets', setAdminTickets, 200);
    subCol<AdminAuditLogRecord>('adminAuditLogs', setAdminAuditLogs, 200);
    subCol<BackupSnapshotRecord>('backupSnapshots', setAdminBackups, 50);
    subCol<SupportSessionRecord>('supportSessions', setAdminSupportSessions, 50);
    subCol<KycRequestRecord>('kycRequests', setAdminKycRequests, 200);
    subCol<KycReviewEventRecord>('kycReviewEvents', setAdminKycReviewEvents, 200);
    subCol<KycRegistryRecord>('kycRegistry', setAdminKycRegistry, 200);
    subCol<UserSessionRecord>('userSessions', setAdminUserSessions, 200);
    subCol<SecurityEventRecord>('securityEvents', setAdminSecurityEvents, 300);
    return () => unsubs.forEach((fn) => fn());
  }, [isAdmin, firebaseUser, panelMode]);

  // Derived normalized KYC status (backward compatible: missing field => 'unverified')
  const kycStatus: KycStatus =
    profile?.kycStatus === 'verified' ||
    profile?.kycStatus === 'pending' ||
    profile?.kycStatus === 'under_review' ||
    profile?.kycStatus === 'rejected' ||
    profile?.kycStatus === 'revoked'
      ? profile.kycStatus
      : 'unverified';

  // Show Unverified popup once per login session (never to pending/under_review/verified/admin-path users)
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) {
      setShowUnverifiedPopup(false);
      return;
    }
    if (isAdminPath(window.location.pathname)) {
      setShowUnverifiedPopup(false);
      return;
    }
    if (kycStatus !== 'unverified') {
      setShowUnverifiedPopup(false);
      return;
    }
    const dismissKey = `mm_kyc_popup_dismissed_${firebaseUser.uid}`;
    try {
      if (sessionStorage.getItem(dismissKey) === '1') return;
    } catch {
      // ignore storage errors
    }
    const timer = window.setTimeout(() => setShowUnverifiedPopup(true), 450);
    return () => window.clearTimeout(timer);
  }, [authReady, firebaseUser, profile, kycStatus]);

  const dismissUnverifiedPopup = useCallback(() => {
    setShowUnverifiedPopup(false);
    if (firebaseUser) {
      try {
        sessionStorage.setItem(`mm_kyc_popup_dismissed_${firebaseUser.uid}`, '1');
      } catch {
        // ignore
      }
    }
  }, [firebaseUser]);

  const clearFocusProfileVerification = useCallback(() => {
    setFocusProfileVerification(false);
  }, []);

  const openProfileVerification = useCallback(() => {
    setFocusProfileVerification(true);
    setRoute('verification');
  }, [setRoute]);

  // Deduplicated lifecycle notifications for active plan (ready to claim & upcoming expiration)
  useEffect(() => {
    if (!firebaseUser || !profile || profile.status === 'blocked') return;
    const activePlan = userPlans.find((up) => up.status === 'active');
    if (!activePlan) return;
    const remainingDays = Math.max(0, activePlan.durationDays - activePlan.claimedDays);
    const nextMs = getNextClaimTimestamp(activePlan);
    const authNow = Date.now() + serverClockOffsetMs;

    const pushOnce = (flagKey: string, title: string, body: string) => {
      try {
        if (localStorage.getItem(flagKey)) return;
        localStorage.setItem(flagKey, '1');
      } catch {
        return;
      }
      void setDoc(doc(db, 'notifications', safeId('ntf')), {
        userId: firebaseUser.uid,
        title: title.slice(0, 120),
        body: body.slice(0, 400),
        category: 'plan',
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => undefined);
    };

    if (remainingDays > 0 && authNow >= nextMs) {
      pushOnce(
        `mm_ntf_ready_${firebaseUser.uid}_${activePlan.id}_${activePlan.claimedDays}`,
        'Earnings Available to Claim',
        `Your daily earning of Rs. ${activePlan.dailyEarning.toFixed(2)} for ${activePlan.planName} is ready to claim now.`,
      );
    }
    if (remainingDays > 0 && remainingDays <= 2) {
      pushOnce(
        `mm_ntf_exp_${firebaseUser.uid}_${activePlan.id}_${remainingDays}`,
        'Upcoming Plan Expiration',
        `Your plan ${activePlan.planName} has ${remainingDays} claim${remainingDays === 1 ? '' : 's'} remaining before expiration.`,
      );
    }
  }, [firebaseUser, profile, userPlans, serverClockOffsetMs]);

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
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      try {
        sessionStorage.removeItem(`mm_kyc_popup_dismissed_${cred.user.uid}`);
      } catch {
        // ignore
      }
      void createLoginSession(cred.user, cred.user.displayName || email.trim().split('@')[0] || 'User', false);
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
      void createLoginSession(cred.user, cleanName, true);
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

  const sendRecoveryEmail = async (email: string, targetUser?: UserProfile) => {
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
      if (targetUser && isAdmin && firebaseUser) {
        void logSecurityEvent({
          userId: targetUser.uid,
          username: targetUser.username,
          email: targetUser.email || clean,
          eventType: 'PASSWORD_RESET_REQUESTED',
          status: 'info',
          title: 'Admin Initiated Password Reset Email',
          actor: firebaseUser.email || firebaseUser.uid,
          actorRole: 'admin',
          note: 'Password reset link dispatched via Firebase Authentication',
        });
        void writeAuditLog(
          'PASSWORD_RESET_INITIATED',
          'user',
          targetUser.uid,
          'Administrator sent password recovery email',
          targetUser.uid,
        ).catch(() => undefined);
      } else if (firebaseUser && profile && clean.toLowerCase() === (firebaseUser.email || '').toLowerCase()) {
        void logSecurityEvent({
          userId: firebaseUser.uid,
          username: profile.username,
          email: firebaseUser.email || clean,
          eventType: 'PASSWORD_RESET_REQUESTED',
          status: 'info',
          title: 'Password Reset Email Requested',
          actor: firebaseUser.email || firebaseUser.uid,
          actorRole: 'user',
        });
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
    const currentUid = firebaseUser?.uid;
    if (currentUid && firebaseUser) {
      const nowIso = new Date().toISOString();
      let activeSessionId: string | null = null;
      try {
        activeSessionId = sessionStorage.getItem(`mm_active_session_${currentUid}`);
      } catch {
        // ignore
      }
      if (activeSessionId) {
        try {
          await updateDoc(doc(db, 'userSessions', activeSessionId), {
            status: 'ended',
            lastActiveAt: nowIso,
            logoutAt: nowIso,
          });
        } catch {
          // ignore if session was already revoked or ended
        }
      }
      await logSecurityEvent({
        userId: currentUid,
        username: profile?.username || firebaseUser.displayName || 'User',
        email: firebaseUser.email || 'user@moneymizaaj.app',
        eventType: 'LOGOUT',
        status: 'info',
        title: 'User Signed Out',
        sessionRef: activeSessionId ? `SES-${activeSessionId.slice(-8).toUpperCase()}` : undefined,
        actor: firebaseUser.email || currentUid,
        actorRole: 'user',
      });
    }
    await signOut(auth);
    try {
      localStorage.removeItem('fem_admin_session_uid');
      sessionStorage.removeItem('fem_admin_session_uid');
      localStorage.removeItem('fem_user_route');
      localStorage.removeItem('fem_admin_route');
      if (currentUid) {
        sessionStorage.removeItem(`mm_kyc_popup_dismissed_${currentUid}`);
        sessionStorage.removeItem(`mm_active_session_${currentUid}`);
      }
    } catch {
      // ignore
    }
    setAdmin2FAVerified(false);
    setPanelMode('user');
    setRoute('dashboard');
    setShowUnverifiedPopup(false);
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
      previousBalance: Number((wallet?.availableBalance ?? 0).toFixed(2)),
      updatedBalance: Number((wallet?.availableBalance ?? 0).toFixed(2)),
      paymentMethod: method.label.slice(0, 60),
      direction: 'credit',
      status: 'pending',
      reference: cleanTx,
      note: 'Pending manual verification — balance not yet credited',
      isDemo: true,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', safeId('ntf')), {
      userId: firebaseUser.uid,
      title: 'Deposit Request Submitted',
      body: `Your deposit request of Rs. ${Number(amount).toFixed(2)} via ${method.label} (Tx ID: ${cleanTx}) is pending admin verification.`,
      category: 'deposit',
      read: false,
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

  const getWithdrawalReceipt: AppContextValue['getWithdrawalReceipt'] = async (withdrawalId) => {
    if (!firebaseUser || !withdrawalId) return null;
    try {
      const snap = await getDoc(doc(db, 'withdrawalReceipts', withdrawalId));
      if (!snap.exists()) return null;
      const data = snap.data() as Omit<WithdrawalReceiptRecord, 'id'>;
      if (!isSafeProofDataUrl(data.dataUrl)) return null;
      return { id: snap.id, ...data };
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (code === 'not-found') return null;
      handleFirestoreError(error, OperationType.GET, `withdrawalReceipts/${withdrawalId}`);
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
          title: 'Withdrawal Request',
          amount: Number(amount.toFixed(2)),
          previousBalance: Number(liveWallet.availableBalance.toFixed(2)),
          updatedBalance: newAvailable,
          paymentMethod: method.label.slice(0, 60),
          direction: 'debit',
          status: 'pending',
          reference: wdId,
          note: `Deducted · Fee Rs. ${feeAmount.toFixed(2)} · Net Rs. ${netAmount.toFixed(2)} · Masked ${accountNumberMasked}`,
          isDemo: true,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'notifications', safeId('ntf')), {
          userId: firebaseUser.uid,
          title: 'Withdrawal Request Submitted',
          body: `Your withdrawal of Rs. ${Number(amount).toFixed(2)} via ${method.label} (Net Rs. ${netAmount.toFixed(2)}) has been submitted and reserved from your balance.`,
          category: 'withdrawal',
          read: false,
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
    const currentKyc = profile.kycStatus || 'unverified';
    if (currentKyc !== 'verified') {
      toast.error(
        currentKyc === 'pending'
          ? 'Your account verification is currently under review.'
          : 'You must verify your account before purchasing or activating an earning plan.',
      );
      return false;
    }

    // Re-check live userPlans from Firestore to identify any current active plan & prevent duplicate purchase
    let liveActivePlanIds: string[] = [];
    try {
      const livePlansSnap = await getDocs(
        query(collection(db, 'userPlans'), where('userId', '==', firebaseUser.uid), limit(25)),
      );
      const livePlans = livePlansSnap.docs.map(
        (d) => ({ id: d.id, ...(d.data() as object) }) as UserPlanRecord,
      );
      if (livePlans.some((up) => up.planId === plan.id && up.status === 'active')) {
        toast.info('This plan is already your active earning plan.');
        return false;
      }
      liveActivePlanIds = livePlans.filter((up) => up.status === 'active').map((up) => up.id);
    } catch {
      liveActivePlanIds = userPlans.filter((up) => up.status === 'active').map((up) => up.id);
    }

    const now = new Date(Date.now() + serverClockOffsetMs);
    const end = new Date(now.getTime() + plan.durationDays * DAY_MS);
    const nextClaim = new Date(now.getTime() + DAY_MS);
    const upId = safeId('up');
    const txId = safeId('tx');
    const ldgId = safeId('ldg');
    const walletRef = doc(db, 'wallets', firebaseUser.uid);
    const userRef = doc(db, 'users', firebaseUser.uid);
    let replacedPlanName = '';

    try {
      await runTransaction(db, async (tx) => {
        const activePlanRefs = liveActivePlanIds.map((id) => doc(db, 'userPlans', id));
        const [wSnap, ...oldPlanSnaps] = await Promise.all([
          tx.get(walletRef),
          ...activePlanRefs.map((ref) => tx.get(ref)),
        ]);
        if (!wSnap.exists()) throw new Error('Wallet record not found.');
        const liveWallet = wSnap.data() as WalletRecord;
        if (liveWallet.availableBalance < plan.price) {
          throw new Error(
            `Insufficient balance. Available: Rs. ${liveWallet.availableBalance.toFixed(2)}. Submit a deposit to continue.`,
          );
        }

        const prevAvail = Number(liveWallet.availableBalance.toFixed(2));
        const newAvail = Number((liveWallet.availableBalance - plan.price).toFixed(2));
        const newTotal = Number((liveWallet.totalBalance - plan.price).toFixed(2));

        // 1. Create the new active plan FIRST so getAfter() in rules verifies atomic replacement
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

        // 2. Replace any previous active plan atomically (history & claimed earnings preserved)
        for (const oldSnap of oldPlanSnaps) {
          if (!oldSnap.exists()) continue;
          const oldPlan = oldSnap.data() as UserPlanRecord;
          if (oldPlan.status !== 'active') continue;
          replacedPlanName = oldPlan.planName;
          tx.update(oldSnap.ref, {
            status: 'replaced',
            replacedByPlanId: upId,
            replacedByPlanName: plan.name.slice(0, 80),
            replacedAt: now.toISOString(),
            updatedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'transactions', safeId('tx')), {
            userId: firebaseUser.uid,
            type: 'plan_replacement',
            title: 'Plan Replacement',
            amount: 0,
            previousBalance: prevAvail,
            updatedBalance: newAvail,
            direction: 'debit',
            status: 'replaced',
            reference: oldSnap.id,
            note: `${oldPlan.planName} replaced by ${plan.name}. Future earnings on ${oldPlan.planName} deactivated.`,
            isDemo: true,
            createdAt: serverTimestamp(),
          });
          tx.set(doc(db, 'notifications', safeId('ntf')), {
            userId: firebaseUser.uid,
            title: 'Previous Plan Replaced',
            body: `Your previous plan (${oldPlan.planName}) has been marked Replaced. Future earnings will only generate under ${plan.name}.`,
            category: 'plan',
            read: false,
            createdAt: serverTimestamp(),
          });
        }

        // 3. Deduct wallet balance & point activePlanId to new plan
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
          reason: replacedPlanName
            ? `Plan purchase & replacement: ${replacedPlanName} -> ${plan.name} (v${plan.version})`
            : `Plan activation: ${plan.name} (v${plan.version})`,
          evidenceRef: upId,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'transactions', txId), {
          userId: firebaseUser.uid,
          type: 'plan_purchase',
          title: 'Plan Purchase',
          amount: Number(plan.price.toFixed(2)),
          previousBalance: prevAvail,
          updatedBalance: newAvail,
          direction: 'debit',
          status: 'completed',
          reference: upId,
          note: replacedPlanName
            ? `${plan.name} activated (replaced ${replacedPlanName}) · 24h countdown started`
            : `${plan.name} activated · 24h countdown started`,
          isDemo: true,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'notifications', safeId('ntf')), {
          userId: firebaseUser.uid,
          title: 'Plan Purchased',
          body: `You purchased ${plan.name} for Rs. ${plan.price.toFixed(2)}.`,
          category: 'plan',
          read: false,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'notifications', safeId('ntf')), {
          userId: firebaseUser.uid,
          title: 'New Plan Activated',
          body: `${plan.name} is now your single active plan. Your first 24-hour claim countdown has started.`,
          category: 'plan',
          read: false,
          createdAt: serverTimestamp(),
        });
      });
      toast.success(
        replacedPlanName
          ? `${plan.name} activated! Previous plan (${replacedPlanName}) marked Replaced.`
          : `${plan.name} activated successfully! 24-hour timer started.`,
      );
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

  const logClaimAttempt = useCallback(
    async (
      attemptType: ClaimAttemptRecord['attemptType'],
      reason: string,
      plan: UserPlanRecord,
    ) => {
      if (!firebaseUser || !profile) return;
      if (checkCooldown(`claim_attempt_${attemptType}`, 10000) > 0) return;
      try {
        await setDoc(doc(db, 'claimAttempts', safeId('att')), {
          userId: firebaseUser.uid,
          username: (profile.username || 'User').slice(0, 60),
          userPlanId: (plan.id || 'none').slice(0, 128),
          planName: (plan.planName || 'Plan').slice(0, 80),
          attemptType,
          reason: sanitizeText(reason, 240) || 'Claim blocked',
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking audit log
      }
    },
    [firebaseUser, profile],
  );

  const claimPlanEarnings: AppContextValue['claimPlanEarnings'] = async (userPlan) => {
    if (!firebaseUser || !wallet || !profile) return false;
    if (profile.status === 'blocked') {
      void logClaimAttempt('blocked_account', 'Blocked/suspended account attempted claim', userPlan);
      toast.error('Your account is currently suspended. Claims are disabled.');
      return false;
    }
    if (userPlan.status !== 'active') {
      const reason =
        userPlan.status === 'replaced'
          ? 'Attempted claim on replaced/inactive plan'
          : 'Attempted claim on expired plan';
      void logClaimAttempt('expired_plan', reason, userPlan);
      toast.error(
        userPlan.status === 'replaced'
          ? 'This plan was replaced and can no longer generate new earnings.'
          : 'This plan has already expired.',
      );
      return false;
    }
    if (inFlightClaimRef.current) {
      void logClaimAttempt('duplicate_claim', 'Concurrent duplicate click prevented', userPlan);
      toast.info('Your claim is already being processed. Please wait.');
      return false;
    }
    const waitSec = checkCooldown('claim_plan_earning', 3000);
    if (waitSec > 0) {
      void logClaimAttempt('duplicate_claim', 'Rapid repeated claim click blocked by rate limit', userPlan);
      toast.info(`Please wait ${waitSec}s before trying again.`);
      return false;
    }
    const authNowMs = Date.now() + serverClockOffsetMs;
    const preNextAllowed = getNextClaimTimestamp(userPlan);
    if (authNowMs < preNextAllowed) {
      void logClaimAttempt(
        'early_claim',
        `Attempted early claim with ${formatCountdown(preNextAllowed - authNowMs)} left`,
        userPlan,
      );
      toast.info(`Next earning claim available in ${formatCountdown(preNextAllowed - authNowMs)} (24-hour timer active).`);
      return false;
    }

    inFlightClaimRef.current = true;
    const earnId = safeId('ern');
    const ldgId = safeId('ldg');
    const txId = safeId('tx');
    const ntfId = safeId('ntf');
    const upRef = doc(db, 'userPlans', userPlan.id);
    const walletRef = doc(db, 'wallets', firebaseUser.uid);

    try {
      let claimedAmount = 0;
      let nextClaimIso = '';
      let planJustExpired = false;

      await runTransaction(db, async (tx) => {
        const [upSnap, wSnap] = await Promise.all([tx.get(upRef), tx.get(walletRef)]);
        if (!upSnap.exists() || !wSnap.exists()) throw new Error('Plan or wallet not found.');
        const livePlan = upSnap.data() as UserPlanRecord;
        const liveWallet = wSnap.data() as WalletRecord;
        if (livePlan.status !== 'active') throw new Error('This plan has already expired.');
        const remaining = Math.max(0, livePlan.durationDays - livePlan.claimedDays);
        if (remaining <= 0) throw new Error('All daily claims have been completed.');

        const nowTx = new Date(Date.now() + serverClockOffsetMs);
        const nextAllowedMs = getNextClaimTimestamp(livePlan);
        if (nowTx.getTime() < nextAllowedMs) {
          throw new Error(
            `COOLDOWN:Next earning claim available in ${formatCountdown(nextAllowedMs - nowTx.getTime())} (24-hour timer active).`,
          );
        }

        // Strict rule: 1 verified claim per 24-hour cycle using original saved plan terms
        const days = 1;
        const amount = Number(livePlan.dailyEarning.toFixed(2));
        const nextDays = livePlan.claimedDays + days;
        const nextClaimedTotal = Number((livePlan.totalClaimedAmount + amount).toFixed(2));
        const isExpired = nextDays >= livePlan.durationDays;
        const newAvail = Number((liveWallet.availableBalance + amount).toFixed(2));
        const newTotal = Number((liveWallet.totalBalance + amount).toFixed(2));
        const newEarnings = Number((liveWallet.totalEarnings + amount).toFixed(2));
        const samePktDay =
          Boolean(livePlan.lastClaimDate) &&
          formatKarachiDayKey(livePlan.lastClaimDate) === formatKarachiDayKey(nowTx);
        const newToday = samePktDay
          ? Number((liveWallet.todaysEarnings + amount).toFixed(2))
          : amount;
        nextClaimIso = new Date(nowTx.getTime() + DAY_MS).toISOString();
        claimedAmount = amount;
        planJustExpired = isExpired;

        tx.update(upRef, {
          lastClaimDate: nowTx.toISOString(),
          nextClaimDate: nextClaimIso,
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
          reason: `Plan Earnings (1 day) — ${livePlan.planName}`,
          evidenceRef: earnId,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'transactions', txId), {
          userId: firebaseUser.uid,
          type: 'earning',
          title: 'Plan Earnings',
          amount,
          previousBalance: Number(liveWallet.availableBalance.toFixed(2)),
          updatedBalance: newAvail,
          direction: 'credit',
          status: 'completed',
          reference: earnId,
          note: `${livePlan.planName} · Verified 24h claim`,
          isDemo: true,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'notifications', ntfId), {
          userId: firebaseUser.uid,
          title: 'Earnings Successfully Claimed',
          body: `Rs. ${amount.toFixed(2)} credited from ${livePlan.planName}. Next claim available on ${formatKarachiDate(nextClaimIso)} (PKT).`,
          category: 'plan',
          read: false,
          createdAt: serverTimestamp(),
        });
        if (isExpired) {
          tx.set(doc(db, 'notifications', safeId('ntf')), {
            userId: firebaseUser.uid,
            title: 'Plan Expired',
            body: `Your plan ${livePlan.planName} has completed all ${livePlan.durationDays} claims and is now expired.`,
            category: 'plan',
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      });

      toast.success(
        planJustExpired
          ? `Claimed Rs. ${claimedAmount.toFixed(2)}! Your plan cycle is now complete.`
          : `Claimed Rs. ${claimedAmount.toFixed(2)} successfully! Next claim available in 24 hours.`,
      );
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('COOLDOWN:')) {
        const msg = error.message.replace('COOLDOWN:', '');
        void logClaimAttempt('early_claim', msg, userPlan);
        toast.info(msg);
        return false;
      }
      if (error instanceof Error && (error.message.includes('expired') || error.message.includes('claimed'))) {
        void logClaimAttempt('expired_plan', error.message, userPlan);
        toast.info(error.message);
        return false;
      }
      const code = (error as { code?: string } | null)?.code;
      if (code === 'permission-denied') {
        void logClaimAttempt(
          'early_claim',
          'Server rejected claim (24h cooldown or inactive account)',
          userPlan,
        );
        toast.info('Claim unavailable: please wait for the full 24-hour timer or check your account status.');
        return false;
      }
      void logClaimAttempt(
        'failed_tx',
        error instanceof Error ? error.message : 'Claim transaction failed',
        userPlan,
      );
      void setDoc(doc(db, 'notifications', safeId('ntf')), {
        userId: firebaseUser.uid,
        title: 'Claim Processing Failure',
        body: `Your earning claim for ${userPlan.planName} could not be processed. No balance was changed or timer reset.`,
        category: 'plan',
        read: false,
        createdAt: serverTimestamp(),
      }).catch(() => undefined);
      toast.error('Claim could not be processed. No balances were changed and your timer was not reset.');
      return false;
    } finally {
      inFlightClaimRef.current = false;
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
      void logSecurityEvent({
        userId: auth.currentUser.uid,
        username: profile?.username || auth.currentUser.displayName || 'User',
        email: auth.currentUser.email || 'user@moneymizaaj.app',
        eventType: 'PASSWORD_CHANGED',
        status: 'success',
        title: 'Account Password Changed',
        actor: auth.currentUser.email || auth.currentUser.uid,
        actorRole: 'user',
        note: 'Password updated directly by account owner (value never logged)',
      });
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
    const reviewedAtIso = new Date().toISOString();
    const reviewerEmail = (firebaseUser.email || 'admin').slice(0, 160);
    const cleanNote = note.trim().slice(0, 240);
    const approvalRef = safeId('DREF');

    try {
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
        if (liveDep.status !== 'pending') {
          throw new Error(`Deposit already finalized as ${liveDep.status}.`);
        }

        const shouldCredit = status === 'approved' || status === 'completed';
        const wSnap = await tx.get(walletRef);
        const w = wSnap.exists() ? (wSnap.data() as WalletRecord) : null;
        const prevAvail = w ? Number(w.availableBalance.toFixed(2)) : 0;
        const nextAvail = w && shouldCredit ? Number((w.availableBalance + liveDep.amount).toFixed(2)) : prevAvail;

        tx.update(depRef, {
          status,
          adminNote: cleanNote,
          ...(status === 'rejected' ? { rejectionReason: cleanNote || 'Rejected by admin' } : { referenceId: approvalRef }),
          reviewedBy: reviewerEmail,
          reviewedAt: reviewedAtIso,
          updatedAt: serverTimestamp(),
        });
        if (txDocRef) {
          tx.update(txDocRef, {
            status,
            note: (cleanNote || `Marked ${status}`).slice(0, 240),
            updatedBalance: nextAvail,
            ...(status === 'rejected' ? { rejectionReason: cleanNote || 'Rejected by admin' } : {}),
          });
        }

        if (shouldCredit && w) {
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
            reason: `Approved Deposit (${liveDep.transactionId}) · Ref ${approvalRef}`,
            evidenceRef: dep.id,
            createdBy: firebaseUser.uid,
            createdAt: serverTimestamp(),
          });
          tx.set(doc(db, 'transactions', safeId('tx')), {
            userId: liveDep.userId,
            type: 'deposit',
            title: 'Approved Deposit',
            amount: liveDep.amount,
            previousBalance: prevAvail,
            updatedBalance: nextAvail,
            paymentMethod: liveDep.methodLabel.slice(0, 60),
            direction: 'credit',
            status: 'approved',
            reference: approvalRef,
            note: `Credited for deposit Tx ID ${liveDep.transactionId}`,
            isDemo: true,
            createdAt: serverTimestamp(),
          });
        } else if (status === 'rejected') {
          tx.set(doc(db, 'transactions', safeId('tx')), {
            userId: liveDep.userId,
            type: 'deposit',
            title: 'Rejected Deposit',
            amount: liveDep.amount,
            previousBalance: prevAvail,
            updatedBalance: prevAvail,
            paymentMethod: liveDep.methodLabel.slice(0, 60),
            direction: 'credit',
            status: 'rejected',
            reference: liveDep.transactionId,
            note: 'No balance credited',
            rejectionReason: cleanNote || 'Rejected by admin',
            isDemo: true,
            createdAt: serverTimestamp(),
          });
        }

        tx.set(doc(db, 'notifications', safeId('ntf')), {
          userId: liveDep.userId,
          title: shouldCredit ? 'Deposit Approved' : 'Deposit Rejected',
          body: shouldCredit
            ? `Your deposit of Rs. ${liveDep.amount.toFixed(2)} (${liveDep.transactionId}) has been approved and added to your wallet. Ref: ${approvalRef}`
            : `Your deposit of Rs. ${liveDep.amount.toFixed(2)} (${liveDep.transactionId}) was rejected. Reason: ${cleanNote || 'Verification failed'}. No amount was credited.`,
          category: 'deposit',
          read: false,
          createdAt: serverTimestamp(),
        });
      });

      await writeAuditLog(`DEPOSIT_${status.toUpperCase()}`, 'deposit', dep.id, cleanNote || `Marked ${status}`, dep.transactionId);
      void logSecurityEvent({
        userId: dep.userId,
        username: dep.username,
        email: adminUsers.find((u) => u.uid === dep.userId)?.email || 'user@moneymizaaj.app',
        eventType: status === 'rejected' ? 'DEPOSIT_REJECTED' : 'DEPOSIT_APPROVED',
        status: status === 'rejected' ? 'warning' : 'success',
        title: status === 'rejected' ? `Deposit Rejected (Rs. ${dep.amount.toFixed(2)})` : `Deposit Approved (Rs. ${dep.amount.toFixed(2)})`,
        reference: dep.id,
        actor: firebaseUser.email || firebaseUser.uid,
        actorRole: 'admin',
        note: cleanNote || `Tx ID ${dep.transactionId}`,
      });
      toast.success(
        status === 'approved' || status === 'completed'
          ? `Deposit approved! Rs. ${dep.amount.toFixed(2)} added to ${dep.username}'s account.`
          : `Deposit rejected for ${dep.username}.`,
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

  const reviewWithdrawal: AppContextValue['reviewWithdrawal'] = async (wd, status, note, extra) => {
    if (!isAdmin || !firebaseUser) return;
    const wdRef = doc(db, 'withdrawals', wd.id);
    const walletRef = doc(db, 'wallets', wd.userId);
    const reviewedAtIso = new Date().toISOString();
    const reviewerEmail = (firebaseUser.email || 'admin').slice(0, 160);
    const cleanNote = note.trim().slice(0, 240);
    const cleanPayRef = sanitizeText(extra?.paymentReference || '', 80);
    const receipt = extra?.receipt;

    if (receipt && !isSafeProofDataUrl(receipt.dataUrl)) {
      toast.error('Invalid or oversized receipt image.');
      return;
    }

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
        if (liveWd.status !== 'pending') {
          throw new Error(`Withdrawal already finalized as ${liveWd.status}.`);
        }
        finalUsername = liveWd.username;
        finalAmount = liveWd.amount;

        const wSnap = await tx.get(walletRef);
        const w = wSnap.exists() ? (wSnap.data() as WalletRecord) : null;
        const prevAvail = w ? Number(w.availableBalance.toFixed(2)) : 0;

        tx.update(wdRef, {
          status,
          adminNote: cleanNote,
          reviewedBy: reviewerEmail,
          reviewedAt: reviewedAtIso,
          ...(status === 'rejected' ? { rejectionReason: cleanNote || 'Rejected by admin' } : {}),
          ...(cleanPayRef ? { paymentReference: cleanPayRef } : {}),
          ...(receipt ? { receiptName: receipt.name.slice(0, 120) } : {}),
          updatedAt: serverTimestamp(),
        });

        if (receipt && (status === 'approved' || status === 'completed')) {
          tx.set(doc(db, 'withdrawalReceipts', wd.id), {
            userId: liveWd.userId,
            receiptName: receipt.name.slice(0, 120),
            contentType: receipt.contentType,
            dataUrl: receipt.dataUrl,
            createdAt: serverTimestamp(),
          });
        }

        if (w) {
          if (status === 'rejected') {
            const nextAvail = Number((w.availableBalance + liveWd.amount).toFixed(2));
            const nextRes = Math.max(0, Number((w.reservedBalance - liveWd.amount).toFixed(2)));
            const nextTotal = alreadyDeductedTotal
              ? Number((w.totalBalance + liveWd.amount).toFixed(2))
              : Math.max(nextAvail, w.totalBalance);

            if (txDocRef) {
              tx.update(txDocRef, {
                status: 'rejected',
                note: (cleanNote || 'Rejected — refunded to wallet').slice(0, 240),
                rejectionReason: cleanNote || 'Rejected by admin',
                updatedBalance: nextAvail,
              });
            }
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
              reason: `Withdrawal Refund: ${cleanNote || 'No reason provided'}`,
              evidenceRef: wd.id,
              createdBy: firebaseUser.uid,
              createdAt: serverTimestamp(),
            });
            tx.set(doc(db, 'transactions', safeId('tx')), {
              userId: liveWd.userId,
              type: 'withdrawal_refund',
              title: 'Withdrawal Refund',
              amount: liveWd.amount,
              previousBalance: prevAvail,
              updatedBalance: nextAvail,
              paymentMethod: liveWd.methodLabel.slice(0, 60),
              direction: 'credit',
              status: 'refunded',
              reference: `${wd.id}-REFUND`.slice(0, 80),
              note: `Full reserved amount returned (${liveWd.methodLabel})`,
              rejectionReason: cleanNote || 'Rejected by admin',
              isDemo: true,
              createdAt: serverTimestamp(),
            });
          } else if (status === 'approved' || status === 'completed') {
            const nextRes = Math.max(0, Number((w.reservedBalance - liveWd.amount).toFixed(2)));
            const nextTotal = alreadyDeductedTotal
              ? w.totalBalance
              : Math.max(0, Number((w.totalBalance - liveWd.amount).toFixed(2)));
            const nextWd = Number((w.totalWithdrawal + liveWd.amount).toFixed(2));

            if (txDocRef) {
              tx.update(txDocRef, {
                status: 'approved',
                note: (cleanPayRef ? `Approved · Ref ${cleanPayRef}` : cleanNote || 'Approved & finalized').slice(0, 240),
                updatedBalance: prevAvail,
              });
            }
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
              reason: `Withdrawal approved & finalized (${liveWd.methodLabel})${cleanPayRef ? ` · Ref ${cleanPayRef}` : ''}`,
              evidenceRef: wd.id,
              createdBy: firebaseUser.uid,
              createdAt: serverTimestamp(),
            });
            tx.set(doc(db, 'transactions', safeId('tx')), {
              userId: liveWd.userId,
              type: 'withdrawal',
              title: 'Approved Withdrawal',
              amount: liveWd.amount,
              previousBalance: prevAvail,
              updatedBalance: prevAvail,
              paymentMethod: liveWd.methodLabel.slice(0, 60),
              direction: 'debit',
              status: 'approved',
              reference: (cleanPayRef || wd.id).slice(0, 80),
              note: `Net payable Rs. ${liveWd.netAmount.toFixed(2)} · Fee Rs. ${liveWd.feeAmount.toFixed(2)}${receipt ? ' · Receipt attached' : ''}`,
              isDemo: true,
              createdAt: serverTimestamp(),
            });
          }
        }

        if (status === 'rejected') {
          tx.set(doc(db, 'notifications', safeId('ntf')), {
            userId: liveWd.userId,
            title: 'Withdrawal Rejected',
            body: `Your withdrawal of Rs. ${liveWd.amount.toFixed(2)} (${liveWd.methodLabel}) was rejected. Reason: ${cleanNote || 'Rejected by admin'}.`,
            category: 'withdrawal',
            read: false,
            createdAt: serverTimestamp(),
          });
          tx.set(doc(db, 'notifications', safeId('ntf')), {
            userId: liveWd.userId,
            title: 'Withdrawal Amount Refunded',
            body: `Rs. ${liveWd.amount.toFixed(2)} has been automatically refunded back to your available wallet balance.`,
            category: 'withdrawal',
            read: false,
            createdAt: serverTimestamp(),
          });
        } else {
          tx.set(doc(db, 'notifications', safeId('ntf')), {
            userId: liveWd.userId,
            title: 'Withdrawal Approved',
            body: `Your withdrawal of Rs. ${liveWd.amount.toFixed(2)} (Net Rs. ${liveWd.netAmount.toFixed(2)}) has been approved${cleanPayRef ? `. Ref: ${cleanPayRef}` : ''}.`,
            category: 'withdrawal',
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      });

      await writeAuditLog(
        `WITHDRAWAL_${status.toUpperCase()}`,
        'withdrawal',
        wd.id,
        cleanNote || `Marked ${status}`,
        cleanPayRef || wd.id,
      );
      void logSecurityEvent({
        userId: wd.userId,
        username: finalUsername,
        email: adminUsers.find((u) => u.uid === wd.userId)?.email || 'user@moneymizaaj.app',
        eventType: status === 'rejected' ? 'WITHDRAWAL_REJECTED' : 'WITHDRAWAL_APPROVED',
        status: status === 'rejected' ? 'warning' : 'success',
        title: status === 'rejected' ? `Withdrawal Rejected (Rs. ${finalAmount.toFixed(2)})` : `Withdrawal Approved (Rs. ${finalAmount.toFixed(2)})`,
        reference: wd.id,
        actor: firebaseUser.email || firebaseUser.uid,
        actorRole: 'admin',
        note: cleanNote || cleanPayRef || wd.methodLabel,
      });
      if (status === 'rejected') {
        toast.success(`Withdrawal rejected! Rs. ${finalAmount.toFixed(2)} refunded to ${finalUsername}'s account.`);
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
      void logSecurityEvent({
        userId: user.uid,
        username: user.username,
        email: user.email || 'user@moneymizaaj.app',
        eventType: status === 'blocked' ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_RESTORED',
        status: status === 'blocked' ? 'warning' : 'success',
        title: status === 'blocked' ? 'Account Suspended by Admin' : 'Account Restored by Admin',
        reference: user.uid,
        actor: firebaseUser?.email || 'admin',
        actorRole: 'admin',
        note: reason,
      });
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
          title: direction === 'credit' ? 'Admin Balance Credit' : 'Admin Balance Deduction',
          amount: Number(amount.toFixed(2)),
          previousBalance: Number(w.availableBalance.toFixed(2)),
          updatedBalance: nextAvail,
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
      void logSecurityEvent({
        userId: user.uid,
        username: user.username,
        email: user.email || 'user@moneymizaaj.app',
        eventType: 'BALANCE_ADJUSTED',
        status: 'info',
        title: `Wallet ${direction === 'credit' ? 'Credit' : 'Debit'} (Rs. ${amount.toFixed(2)})`,
        reference: evidenceRef,
        actor: firebaseUser.email || firebaseUser.uid,
        actorRole: 'admin',
        note: reason,
      });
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
        processingTime: (method.processingTime || '').trim().slice(0, 60),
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

  // ─── Account Verification (KYC) Actions ─────────────────────────────────────
  const submitKycRequest: AppContextValue['submitKycRequest'] = async (input) => {
    if (!firebaseUser || !profile) return false;
    const currentStatus = profile.kycStatus || 'unverified';
    if (currentStatus === 'pending' || currentStatus === 'under_review') {
      toast.info('Your verification request has already been submitted and is currently under review.');
      return false;
    }
    if (currentStatus === 'verified') {
      toast.info('Your account is already verified. Use a secure identity update request for changes.');
      return false;
    }
    const waitSec = checkCooldown('submit_kyc', 6000);
    if (waitSec > 0) {
      toast.error(`Please wait ${waitSec}s before submitting again.`);
      return false;
    }

    const cleanFullName = sanitizeText(input.fullLegalName, 100);
    const cleanFather = sanitizeText(input.fatherOrHusbandName, 100);
    const cleanMobile = sanitizeText(input.mobileNumber, 24);
    const formattedCnic = formatCnic(input.cnic);
    const cleanProvince = sanitizeText(input.province, 60);
    const cleanCity = sanitizeText(input.city, 80);
    const cleanDistrict = sanitizeText(input.district, 80);
    const cleanAddress = sanitizeText(input.address, 400);
    const cleanFrontName = sanitizeText(input.frontImageName, 120) || 'cnic-front.jpg';
    const cleanBackName = sanitizeText(input.backImageName, 120) || 'cnic-back.jpg';

    if (cleanFullName.length < 3) {
      toast.error('Please enter your full legal name exactly as printed on your CNIC.');
      return false;
    }
    if (cleanFather.length < 3) {
      toast.error('Please enter your father or husband name.');
      return false;
    }
    if (cleanMobile.replace(/\D/g, '').length < 10) {
      toast.error('Please enter a valid mobile number.');
      return false;
    }
    if (!isValidCnic(formattedCnic)) {
      toast.error('Please enter a valid 13-digit Pakistani CNIC (XXXXX-XXXXXXX-X).');
      return false;
    }
    if (!cleanProvince || cleanCity.length < 2 || cleanDistrict.length < 2 || cleanAddress.length < 8) {
      toast.error('Please complete your full residential address details.');
      return false;
    }
    if (!isSafeProofDataUrl(input.frontDataUrl) || !isSafeProofDataUrl(input.backDataUrl)) {
      toast.error('Both CNIC front and back images are required and must be valid image files.');
      return false;
    }
    if (!input.consentAccepted) {
      toast.error('Please confirm your consent for identity document processing and storage.');
      return false;
    }

    let cnicHashValue = '';
    try {
      cnicHashValue = await hashCnic(formattedCnic);
    } catch {
      toast.error('Could not validate CNIC number.');
      return false;
    }

    const latestPrev = [...kycRequests]
      .sort((a, b) => Date.parse(b.submittedAt || '') - Date.parse(a.submittedAt || ''))[0];
    const isResubmission = currentStatus === 'rejected' || currentStatus === 'revoked' || Boolean(latestPrev);
    const requestId = safeId('kyc');
    const nowIso = new Date(Date.now() + serverClockOffsetMs).toISOString();
    const masked = maskCnic(formattedCnic);
    const frontBytes = input.frontFileSize ?? estimateDataUrlBytes(input.frontDataUrl);
    const backBytes = input.backFileSize ?? estimateDataUrlBytes(input.backDataUrl);

    try {
      await runTransaction(db, async (tx) => {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await tx.get(userRef);
        if (!userSnap.exists()) throw new Error('Account profile not found.');
        const liveUser = userSnap.data() as UserProfile;
        const liveKyc = liveUser.kycStatus || 'unverified';
        if (liveKyc === 'pending' || liveKyc === 'under_review') throw new Error('PENDING_DUPLICATE');
        if (liveKyc === 'verified') throw new Error('ALREADY_VERIFIED');

        tx.set(doc(db, 'kycRequests', requestId), {
          userId: firebaseUser.uid,
          username: (liveUser.username || 'User').slice(0, 60),
          memberId: (liveUser.memberId || 'FEM-00000').slice(0, 24),
          registeredEmail: (liveUser.email || firebaseUser.email || 'user@moneymizaaj.app').slice(0, 160),
          registeredMobile: (liveUser.mobileNumber || '').slice(0, 24),
          fullLegalName: cleanFullName,
          fatherOrHusbandName: cleanFather,
          mobileNumber: cleanMobile,
          cnicMasked: masked,
          cnicHash: cnicHashValue,
          country: 'Pakistan',
          province: cleanProvince,
          city: cleanCity,
          district: cleanDistrict,
          address: cleanAddress,
          frontImageName: cleanFrontName,
          backImageName: cleanBackName,
          frontQualityNote: sanitizeText(input.frontQualityNote || '', 120),
          backQualityNote: sanitizeText(input.backQualityNote || '', 120),
          frontFileSize: frontBytes,
          backFileSize: backBytes,
          frontMimeType: input.frontContentType,
          backMimeType: input.backContentType,
          status: 'pending',
          consentAccepted: true,
          consentTimestamp: nowIso,
          isResubmission,
          lastReviewAction: isResubmission ? 'resubmitted' : 'submitted',
          ...(latestPrev ? { previousRequestId: latestPrev.id } : {}),
          submittedAt: nowIso,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'kycDocuments', requestId), {
          userId: firebaseUser.uid,
          cnicFull: formattedCnic,
          frontImageName: cleanFrontName,
          frontContentType: input.frontContentType,
          frontDataUrl: input.frontDataUrl,
          frontFileSize: frontBytes,
          backImageName: cleanBackName,
          backContentType: input.backContentType,
          backDataUrl: input.backDataUrl,
          backFileSize: backBytes,
          createdAt: serverTimestamp(),
        });

        tx.set(doc(db, 'kycReviewEvents', safeId('kev')), {
          requestId,
          userId: firebaseUser.uid,
          action: isResubmission ? 'resubmitted' : 'submitted',
          statusAfter: 'pending',
          note: isResubmission
            ? 'User resubmitted updated verification details and documents for admin review.'
            : 'User submitted identity verification request and CNIC documents.',
          actorUid: firebaseUser.uid,
          actorEmail: (firebaseUser.email || 'user@moneymizaaj.app').slice(0, 160),
          createdAt: serverTimestamp(),
        });

        tx.update(userRef, {
          kycStatus: 'pending',
          kycRequestId: requestId,
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'notifications', safeId('ntf')), {
          userId: firebaseUser.uid,
          title: isResubmission ? 'Verification Request Resubmitted' : 'Verification Request Submitted',
          body: 'Your verification request has been submitted successfully. You will receive a notification once your request has been reviewed.',
          category: 'kyc',
          read: false,
          createdAt: serverTimestamp(),
        });
      });

      void logSecurityEvent({
        userId: firebaseUser.uid,
        username: profile.username || 'User',
        email: firebaseUser.email || 'user@moneymizaaj.app',
        eventType: isResubmission ? 'KYC_RESUBMITTED' : 'KYC_SUBMITTED',
        status: 'info',
        title: isResubmission ? 'Verification Request Resubmitted' : 'Verification Request Submitted',
        reference: requestId,
        actor: firebaseUser.email || firebaseUser.uid,
        actorRole: 'user',
        note: `Masked CNIC: ${masked}`,
      });

      setShowUnverifiedPopup(false);
      toast.success('Your verification request has been submitted successfully. You will receive a notification once your request has been reviewed.');
      return true;
    } catch (error) {
      if (error instanceof Error && error.message === 'PENDING_DUPLICATE') {
        toast.info('A verification request is already under review.');
        return false;
      }
      if (error instanceof Error && error.message === 'ALREADY_VERIFIED') {
        toast.info('Your account is already verified.');
        return false;
      }
      handleFirestoreError(error, OperationType.WRITE, 'kycRequests');
      return false;
    }
  };

  const getKycDocument: AppContextValue['getKycDocument'] = async (requestId, logAdminView = false) => {
    if (!firebaseUser || !requestId) return null;
    try {
      const snap = await getDoc(doc(db, 'kycDocuments', requestId));
      if (!snap.exists()) return null;
      const docData = { id: snap.id, ...(snap.data() as object) } as KycDocumentRecord;
      if (logAdminView && isAdmin) {
        void writeAuditLog(
          'KYC_DOC_VIEWED',
          'kyc',
          requestId,
          'Authorized admin opened private identity document preview',
          docData.userId,
        ).catch(() => undefined);
        const owner = adminUsers.find((u) => u.uid === docData.userId);
        void logSecurityEvent({
          userId: docData.userId,
          username: owner?.username || 'User',
          email: owner?.email || 'user@moneymizaaj.app',
          eventType: 'KYC_DOC_VIEWED',
          status: 'info',
          title: 'Identity Document Viewed by Admin',
          reference: requestId,
          actor: firebaseUser.email || firebaseUser.uid,
          actorRole: 'admin',
          note: 'Private CNIC preview opened in protected admin viewer',
        });
      }
      return docData;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `kycDocuments/${requestId}`);
      return null;
    }
  };

  const logKycDocumentDownload: AppContextValue['logKycDocumentDownload'] = async ({
    requestId,
    targetUserId,
    side,
    accessReason,
  }) => {
    if (!isAdmin || !firebaseUser) return;
    const cleanReason = sanitizeText(accessReason, 280);
    await writeAuditLog(
      'KYC_DOC_DOWNLOADED',
      'kyc',
      requestId,
      `Downloaded CNIC ${side.toUpperCase()} — Reason: ${cleanReason}`,
      targetUserId,
    );
    const owner = adminUsers.find((u) => u.uid === targetUserId);
    await logSecurityEvent({
      userId: targetUserId,
      username: owner?.username || 'User',
      email: owner?.email || 'user@moneymizaaj.app',
      eventType: 'KYC_DOC_DOWNLOADED',
      status: 'warning',
      title: `CNIC ${side === 'front' ? 'Front' : 'Back'} Downloaded by Admin`,
      reference: requestId,
      actor: firebaseUser.email || firebaseUser.uid,
      actorRole: 'admin',
      note: cleanReason,
    });
  };

  const markKycUnderReview: AppContextValue['markKycUnderReview'] = async (req, note = '') => {
    if (!isAdmin || !firebaseUser) return false;
    const reviewerEmail = (firebaseUser.email || 'admin').slice(0, 160);
    const cleanNote = sanitizeText(note, 320) || 'Marked under active manual review by administrator.';
    const nowIso = new Date(Date.now() + serverClockOffsetMs).toISOString();
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'kycRequests', req.id), {
        status: 'under_review',
        adminNote: cleanNote,
        lastReviewAction: 'under_review',
        reviewedBy: reviewerEmail,
        reviewedByUid: firebaseUser.uid,
        reviewedAt: nowIso,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'users', req.userId), {
        kycStatus: 'under_review',
        kycRequestId: req.id,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'kycReviewEvents', safeId('kev')), {
        requestId: req.id,
        userId: req.userId,
        action: 'under_review',
        statusAfter: 'under_review',
        note: cleanNote,
        actorUid: firebaseUser.uid,
        actorEmail: reviewerEmail,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', safeId('ntf')), {
        userId: req.userId,
        title: 'Verification Under Review',
        body: 'An administrator is currently reviewing your identity verification request and CNIC documents.',
        category: 'kyc',
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await writeAuditLog('KYC_UNDER_REVIEW', 'kyc', req.id, cleanNote, req.userId);
      void logSecurityEvent({
        userId: req.userId,
        username: req.username,
        email: req.registeredEmail,
        eventType: 'KYC_UNDER_REVIEW',
        status: 'info',
        title: 'Verification Marked Under Review',
        reference: req.id,
        actor: reviewerEmail,
        actorRole: 'admin',
        note: cleanNote,
      });
      toast.success(`Marked ${req.username}'s request as Under Review.`);
      await loadAdminData();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `kycRequests/${req.id}`);
      return false;
    }
  };

  const requestKycCorrections: AppContextValue['requestKycCorrections'] = async (req, reason) => {
    if (!isAdmin || !firebaseUser) return false;
    const cleanReason = sanitizeText(reason, 320);
    if (cleanReason.length < 5) {
      toast.error('Please specify what corrections are needed (at least 5 characters).');
      return false;
    }
    const reviewerEmail = (firebaseUser.email || 'admin').slice(0, 160);
    const nowIso = new Date(Date.now() + serverClockOffsetMs).toISOString();
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'kycRequests', req.id), {
        status: 'correction_requested',
        correctionReason: cleanReason,
        rejectionReason: cleanReason,
        adminNote: cleanReason,
        lastReviewAction: 'correction_requested',
        reviewedBy: reviewerEmail,
        reviewedByUid: firebaseUser.uid,
        reviewedAt: nowIso,
        updatedAt: serverTimestamp(),
      });
      // Set users.kycStatus to 'rejected' so rules allow immediate resubmission while keeping plans gated
      batch.update(doc(db, 'users', req.userId), {
        kycStatus: 'rejected',
        kycRequestId: req.id,
        kycRejectionReason: cleanReason,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'kycReviewEvents', safeId('kev')), {
        requestId: req.id,
        userId: req.userId,
        action: 'correction_requested',
        statusAfter: 'correction_requested',
        note: cleanReason,
        actorUid: firebaseUser.uid,
        actorEmail: reviewerEmail,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', safeId('ntf')), {
        userId: req.userId,
        title: 'Verification Corrections Requested',
        body: `Please update your verification request: ${cleanReason}. You can resubmit directly from the Account Verification page.`,
        category: 'kyc',
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await writeAuditLog('KYC_CORRECTION_REQUESTED', 'kyc', req.id, cleanReason, req.userId);
      void logSecurityEvent({
        userId: req.userId,
        username: req.username,
        email: req.registeredEmail,
        eventType: 'KYC_CORRECTION_REQUESTED',
        status: 'warning',
        title: 'Verification Corrections Requested',
        reference: req.id,
        actor: reviewerEmail,
        actorRole: 'admin',
        note: cleanReason,
      });
      toast.success(`Corrections requested from ${req.username}.`);
      await loadAdminData();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `kycRequests/${req.id}`);
      return false;
    }
  };

  const addKycReviewNote: AppContextValue['addKycReviewNote'] = async (req, note) => {
    if (!isAdmin || !firebaseUser) return false;
    const cleanNote = sanitizeText(note, 320);
    if (cleanNote.length < 3) {
      toast.error('Please enter an internal note (at least 3 characters).');
      return false;
    }
    const reviewerEmail = (firebaseUser.email || 'admin').slice(0, 160);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'kycRequests', req.id), {
        adminNote: cleanNote,
        lastReviewAction: 'note_added',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'kycReviewEvents', safeId('kev')), {
        requestId: req.id,
        userId: req.userId,
        action: 'note_added',
        statusAfter: req.status,
        note: cleanNote,
        actorUid: firebaseUser.uid,
        actorEmail: reviewerEmail,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await writeAuditLog('KYC_NOTE_ADDED', 'kyc', req.id, cleanNote, req.userId);
      toast.success('Internal review note saved.');
      await loadAdminData();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `kycRequests/${req.id}`);
      return false;
    }
  };

  const searchKycByFullCnic: AppContextValue['searchKycByFullCnic'] = async (cnic) => {
    if (!isAdmin || !firebaseUser) return [];
    const formatted = formatCnic(cnic);
    if (!isValidCnic(formatted)) {
      toast.error('Enter a valid 13-digit CNIC (XXXXX-XXXXXXX-X) to search.');
      return [];
    }
    const targetHash = await hashCnic(formatted);
    await writeAuditLog(
      'KYC_CNIC_SEARCH',
      'kyc',
      targetHash.slice(0, 16),
      `Audited CNIC search executed for masked ${maskCnic(formatted)}`,
      maskCnic(formatted),
    );
    return adminKycRequests.filter((r) => r.cnicHash === targetHash);
  };

  const reviewKycRequest: AppContextValue['reviewKycRequest'] = async (
    req,
    decision,
    reason,
    overrideDuplicate = false,
  ) => {
    if (!isAdmin || !firebaseUser) return false;
    const cleanReason = sanitizeText(reason, 320);
    if (decision === 'rejected' && cleanReason.length < 3) {
      toast.error('Please select or enter a rejection reason.');
      return false;
    }
    const reviewerEmail = (firebaseUser.email || 'admin').slice(0, 160);
    const nowIso = new Date(Date.now() + serverClockOffsetMs).toISOString();
    const reqRef = doc(db, 'kycRequests', req.id);
    const userRef = doc(db, 'users', req.userId);
    const regRef = doc(db, 'kycRegistry', req.cnicHash);

    try {
      await runTransaction(db, async (tx) => {
        const [reqSnap, regSnap] = await Promise.all([
          tx.get(reqRef),
          decision === 'approved' ? tx.get(regRef) : Promise.resolve(null),
        ]);
        if (!reqSnap.exists()) throw new Error('Verification request not found.');
        const liveReq = reqSnap.data() as KycRequestRecord;
        if (!['pending', 'under_review', 'correction_requested'].includes(liveReq.status)) {
          throw new Error(`Request already reviewed as ${liveReq.status}.`);
        }

        if (decision === 'approved' && regSnap && regSnap.exists()) {
          const regData = regSnap.data() as KycRegistryRecord;
          if (regData.userId !== liveReq.userId && !overrideDuplicate) {
            throw new Error(
              'DUPLICATE_CNIC:This CNIC number is already approved on another account. Reject as Duplicate Identity or authorize a reviewed exception.',
            );
          }
        }

        if (decision === 'approved') {
          tx.update(reqRef, {
            status: 'approved',
            adminNote: cleanReason || 'Verified and approved by administrator.',
            lastReviewAction: 'approved',
            reviewedBy: reviewerEmail,
            reviewedByUid: firebaseUser.uid,
            reviewedAt: nowIso,
            updatedAt: serverTimestamp(),
          });
          tx.update(userRef, {
            kycStatus: 'verified',
            kycRequestId: req.id,
            kycVerifiedAt: nowIso,
            kycRejectionReason: '',
            updatedAt: serverTimestamp(),
          });
          tx.set(regRef, {
            cnicHash: liveReq.cnicHash,
            userId: liveReq.userId,
            kycRequestId: req.id,
            approvedAt: nowIso,
            approvedBy: reviewerEmail,
            ...(overrideDuplicate ? { overrideReason: cleanReason || 'Reviewed admin exception' } : {}),
            createdAt: serverTimestamp(),
          });
          tx.set(doc(db, 'kycReviewEvents', safeId('kev')), {
            requestId: req.id,
            userId: liveReq.userId,
            action: 'approved',
            statusAfter: 'approved',
            note: cleanReason || 'Identity documents manually checked and approved.',
            actorUid: firebaseUser.uid,
            actorEmail: reviewerEmail,
            createdAt: serverTimestamp(),
          });
          tx.set(doc(db, 'notifications', safeId('ntf')), {
            userId: liveReq.userId,
            title: 'Account Verified Successfully',
            body: 'Congratulations! Your account has been successfully verified. You can now purchase and activate earning plans.',
            category: 'kyc',
            read: false,
            createdAt: serverTimestamp(),
          });
        } else {
          tx.update(reqRef, {
            status: 'rejected',
            rejectionReason: cleanReason,
            adminNote: cleanReason,
            lastReviewAction: 'rejected',
            reviewedBy: reviewerEmail,
            reviewedByUid: firebaseUser.uid,
            reviewedAt: nowIso,
            updatedAt: serverTimestamp(),
          });
          tx.update(userRef, {
            kycStatus: 'rejected',
            kycRequestId: req.id,
            kycRejectionReason: cleanReason,
            updatedAt: serverTimestamp(),
          });
          tx.set(doc(db, 'kycReviewEvents', safeId('kev')), {
            requestId: req.id,
            userId: liveReq.userId,
            action: 'rejected',
            statusAfter: 'rejected',
            note: cleanReason,
            actorUid: firebaseUser.uid,
            actorEmail: reviewerEmail,
            createdAt: serverTimestamp(),
          });
          tx.set(doc(db, 'notifications', safeId('ntf')), {
            userId: liveReq.userId,
            title: 'Verification Rejected',
            body: `Your account verification request was rejected. Reason: ${cleanReason}. You may update your details and resubmit.`,
            category: 'kyc',
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      });

      await writeAuditLog(
        `KYC_${decision.toUpperCase()}`,
        'kyc',
        req.id,
        cleanReason || `Verification ${decision}`,
        req.userId,
      );
      void logSecurityEvent({
        userId: req.userId,
        username: req.username,
        email: req.registeredEmail,
        eventType: decision === 'approved' ? 'KYC_APPROVED' : 'KYC_REJECTED',
        status: decision === 'approved' ? 'success' : 'warning',
        title: decision === 'approved' ? 'Account Verification Approved' : 'Account Verification Rejected',
        reference: req.id,
        actor: reviewerEmail,
        actorRole: 'admin',
        note: cleanReason || `Decision: ${decision}`,
      });
      toast.success(
        decision === 'approved'
          ? `Account verified for ${req.username}!`
          : `Verification rejected for ${req.username}.`,
      );
      await loadAdminData();
      return true;
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('DUPLICATE_CNIC:')) {
        toast.error(error.message.replace('DUPLICATE_CNIC:', ''));
        return false;
      }
      if (error instanceof Error && error.message.includes('already reviewed')) {
        toast.info(error.message);
        return false;
      }
      handleFirestoreError(error, OperationType.UPDATE, `kycRequests/${req.id}`);
      return false;
    }
  };

  const revokeUserKyc: AppContextValue['revokeUserKyc'] = async (user, reason) => {
    if (!isAdmin || !firebaseUser) return false;
    const cleanReason = sanitizeText(reason, 320);
    if (cleanReason.length < 5) {
      toast.error('Please enter a documented reason (at least 5 characters) to revoke verification.');
      return false;
    }
    const reviewerEmail = (firebaseUser.email || 'admin').slice(0, 160);
    const nowIso = new Date(Date.now() + serverClockOffsetMs).toISOString();
    const linkedReq = adminKycRequests.find(
      (r) => r.userId === user.uid && r.status === 'approved',
    );
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', user.uid), {
        kycStatus: 'revoked',
        kycVerifiedAt: '',
        kycRejectionReason: cleanReason,
        updatedAt: serverTimestamp(),
      });
      if (linkedReq) {
        batch.update(doc(db, 'kycRequests', linkedReq.id), {
          status: 'revoked',
          rejectionReason: cleanReason,
          adminNote: cleanReason,
          lastReviewAction: 'revoked',
          reviewedBy: reviewerEmail,
          reviewedByUid: firebaseUser.uid,
          reviewedAt: nowIso,
          updatedAt: serverTimestamp(),
        });
        batch.delete(doc(db, 'kycRegistry', linkedReq.cnicHash));
        batch.set(doc(db, 'kycReviewEvents', safeId('kev')), {
          requestId: linkedReq.id,
          userId: user.uid,
          action: 'revoked',
          statusAfter: 'revoked',
          note: cleanReason,
          actorUid: firebaseUser.uid,
          actorEmail: reviewerEmail,
          createdAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'notifications', safeId('ntf')), {
        userId: user.uid,
        title: 'Verification Status Revoked',
        body: `Your account verification status was revoked by an administrator. Reason: ${cleanReason}. Your existing balance is preserved. You may resubmit updated verification documents.`,
        category: 'kyc',
        read: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      await writeAuditLog('KYC_REVOKED', 'kyc', user.uid, cleanReason, linkedReq?.id || user.uid);
      void logSecurityEvent({
        userId: user.uid,
        username: user.username,
        email: user.email || 'user@moneymizaaj.app',
        eventType: 'KYC_REVOKED',
        status: 'warning',
        title: 'Account Verification Revoked by Admin',
        reference: linkedReq?.id || user.uid,
        actor: reviewerEmail,
        actorRole: 'admin',
        note: cleanReason,
      });
      toast.success(`Verification revoked for ${user.username}.`);
      await loadAdminData();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      return false;
    }
  };

  const revokeUserSession: AppContextValue['revokeUserSession'] = async (session, reason) => {
    if (!isAdmin || !firebaseUser) return false;
    const cleanReason = sanitizeText(reason, 240);
    if (cleanReason.length < 4) {
      toast.error('Please enter a reason (at least 4 characters) to revoke this session.');
      return false;
    }
    const reviewerEmail = (firebaseUser.email || 'admin').slice(0, 160);
    const nowIso = new Date(Date.now() + serverClockOffsetMs).toISOString();
    try {
      await updateDoc(doc(db, 'userSessions', session.id), {
        status: 'revoked',
        revokedAt: nowIso,
        revokedBy: reviewerEmail,
        revokeReason: cleanReason,
      });
      await writeAuditLog('SESSION_REVOKED', 'session', session.id, cleanReason, session.userId);
      void logSecurityEvent({
        userId: session.userId,
        username: session.username,
        email: session.email,
        eventType: 'SESSION_REVOKED',
        status: 'warning',
        title: `Login Session Revoked (${session.sessionRef})`,
        reference: session.sessionRef,
        actor: reviewerEmail,
        actorRole: 'admin',
        sessionRef: session.sessionRef,
        note: cleanReason,
      });
      toast.success(`Session ${session.sessionRef} revoked.`);
      await loadAdminData();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `userSessions/${session.id}`);
      return false;
    }
  };

  const requestVerifiedIdentityUpdate: AppContextValue['requestVerifiedIdentityUpdate'] = async (message) => {
    const clean = sanitizeText(message, 1000);
    if (clean.length < 10) {
      toast.error('Please describe the identity detail you need updated (at least 10 characters).');
      return false;
    }
    return createSupportTicket({
      subject: 'Verified Identity Update Request',
      category: 'security',
      message: clean,
    });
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
        animationMode,
        setAnimationMode,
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
        kycRequests,
        kycStatus,
        kycReviewEvents,
        showUnverifiedPopup,
        dismissUnverifiedPopup,
        focusProfileVerification,
        clearFocusProfileVerification,
        openProfileVerification,
        selectedAdminUserId,
        selectedAdminUserTab,
        openAdminUserDetail,
        adminUsers,
        adminWallets,
        adminUserPlans,
        adminDeposits,
        adminWithdrawals,
        adminWithdrawalPayouts,
        adminTransactions,
        adminReferrals,
        adminEarnings,
        adminClaimAttempts,
        adminTickets,
        adminAuditLogs,
        adminBackups,
        adminSupportSessions,
        adminKycRequests,
        adminKycReviewEvents,
        adminKycRegistry,
        adminUserSessions,
        adminSecurityEvents,
        loadAdminData,
        adminLoading,
        serverClockOffsetMs,
        earningsLoading,
        loginWithEmail,
        registerWithEmail,
        sendRecoveryEmail,
        resendVerificationEmail,
        refreshVerificationStatus,
        logout,
        submitDeposit,
        getDepositProof,
        getWithdrawalReceipt,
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
        submitKycRequest,
        getKycDocument,
        logKycDocumentDownload,
        markKycUnderReview,
        requestKycCorrections,
        addKycReviewNote,
        searchKycByFullCnic,
        reviewKycRequest,
        revokeUserKyc,
        revokeUserSession,
        requestVerifiedIdentityUpdate,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};
