import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  Bell,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Database,
  Download,
  Eye,
  FileSearch,
  Gift,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { useApp } from '@/src/context/AppContext';
import { APP_LOGO_SRC, PLAN_STARTER_SRC } from '@/src/data/defaults';
import {
  compressScreenshotToDataUrl,
  copyTextSafe,
  formatKarachiDate,
  formatKarachiDayKey,
  formatPKR,
  getInitials,
  getNextClaimTimestamp,
  isSafeProofDataUrl,
  safeUrl,
  sanitizeFilename,
  toEpochMs,
} from '@/src/lib/utils';
import { AdminKycView } from '@/src/components/AdminKycView';
import { AdminUserDetailView } from '@/src/components/AdminUserDetailView';
import { AdminSecurityView } from '@/src/components/AdminSecurityView';
import {
  Button,
  Card,
  Dialog,
  Input,
  Label,
  Select,
  StatusText,
  Textarea,
} from '@/src/components/ui/primitives';
import type {
  AdminRoute,
  DepositProofRecord,
  DepositRecord,
  PaymentMethodRecord,
  PlanRecord,
  SupportTicketRecord,
  TransactionRecord,
  UserProfile,
  WithdrawalReceiptRecord,
  WithdrawalRecord,
} from '@/src/types';

const PAGE_SIZE = 10;

const ADMIN_NAV: { key: AdminRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'admin-dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'admin-users', label: 'User Management', icon: Users },
  { key: 'admin-verification', label: 'Account Verification', icon: ShieldCheck },
  { key: 'admin-deposits', label: 'Deposits', icon: CreditCard },
  { key: 'admin-withdrawals', label: 'Withdrawals', icon: Wallet },
  { key: 'admin-plans', label: 'Plans Management', icon: Layers },
  { key: 'admin-transactions', label: 'Transactions', icon: ReceiptText },
  { key: 'admin-referrals', label: 'Referrals', icon: Gift },
  { key: 'admin-earnings', label: 'Earnings Records', icon: Activity },
  { key: 'admin-security', label: 'Account Activity & Security', icon: ShieldAlert },
  { key: 'admin-tickets', label: 'Support Tickets', icon: HelpCircle },
  { key: 'admin-notifications', label: 'Notifications', icon: Bell },
  { key: 'admin-announcements', label: 'Announcements', icon: Megaphone },
  { key: 'admin-settings', label: 'Website Settings', icon: Settings },
  { key: 'admin-audit', label: 'Audit Logs', icon: FileSearch },
  { key: 'admin-backup', label: 'Database Backup', icon: Database },
];

const PaginationBar: React.FC<{
  page: number;
  totalItems: number;
  pageSize?: number;
  onChange: (next: number) => void;
}> = ({ page, totalItems, pageSize = PAGE_SIZE, onChange }) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
      <span>
        Showing {start}–{end} of {totalItems}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="outline"
          disabled={page <= 1}
          onClick={() => onChange(Math.max(1, page - 1))}
        >
          <ChevronLeft className="w-4 h-4" /> Prev
        </Button>
        <span className="px-2 font-mono">
          {page} / {totalPages}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={page >= totalPages}
          onClick={() => onChange(Math.min(totalPages, page + 1))}
        >
          Next <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
};

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  variant: 'primary' | 'danger';
  onConfirm: () => Promise<void> | void;
}

export const AdminPanel: React.FC<{ onExit?: () => void }> = ({ onExit }) => {
  const {
    isAdmin,
    firebaseUser,
    route,
    setRoute,
    setPanelMode,
    logout,
    loadAdminData,
    adminLoading,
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
    adminSecurityEvents,
    openAdminUserDetail,
    plans,
    announcements,
    paymentMethods,
    settings,
    seedDefaultCatalog,
    getDepositProof,
    getWithdrawalReceipt,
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
    sendRecoveryEmail,
  } = useApp();

  const exitAdmin = () => {
    setPanelMode('user');
    setRoute('dashboard');
    if (onExit) {
      onExit();
    } else {
      window.history.pushState({}, document.title, '/');
    }
  };

  // Layout & navigation
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Filters & pagination state
  const [kycInitTab, setKycInitTab] = useState<'all' | 'unverified' | 'pending' | 'under_review' | 'verified' | 'rejected' | 'revoked'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [userPage, setUserPage] = useState(1);

  const [depSearch, setDepSearch] = useState('');
  const [depStatusFilter, setDepStatusFilter] = useState<'all' | 'pending' | 'approved' | 'completed' | 'rejected'>('all');
  const [depPage, setDepPage] = useState(1);

  const [wdSearch, setWdSearch] = useState('');
  const [wdStatusFilter, setWdStatusFilter] = useState<'all' | 'pending' | 'approved' | 'completed' | 'rejected'>('all');
  const [wdPage, setWdPage] = useState(1);

  const [txSearch, setTxSearch] = useState('');
  const [txStatusFilter, setTxStatusFilter] = useState<
    'all' | 'pending' | 'approved' | 'completed' | 'rejected' | 'refunded' | 'replaced'
  >('all');
  const [txTypeFilter, setTxTypeFilter] = useState<string>('all');
  const [txDateFilter, setTxDateFilter] = useState<string>('');
  const [txPage, setTxPage] = useState(1);
  const [txDetailModal, setTxDetailModal] = useState<TransactionRecord | null>(null);

  const [auditSearch, setAuditSearch] = useState('');
  const [auditPage, setAuditPage] = useState(1);
  const [earnTab, setEarnTab] = useState<'users' | 'history' | 'attempts'>('users');
  const [earnSearch, setEarnSearch] = useState('');

  // Generic confirmation dialog
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Deposit details & rejection reason modals
  const [depDetailModal, setDepDetailModal] = useState<DepositRecord | null>(null);
  const [depRejectModal, setDepRejectModal] = useState<DepositRecord | null>(null);
  const [depRejectReason, setDepRejectReason] = useState('');
  const [depRejectBusy, setDepRejectBusy] = useState(false);

  // Withdrawal details, approval w/ receipt, rejection w/ reason, and receipt viewer modals
  const [wdDetailModal, setWdDetailModal] = useState<WithdrawalRecord | null>(null);
  const [wdApproveModal, setWdApproveModal] = useState<WithdrawalRecord | null>(null);
  const [wdPayRef, setWdPayRef] = useState('');
  const [wdApproveNote, setWdApproveNote] = useState('');
  const [wdReceiptName, setWdReceiptName] = useState('');
  const [wdReceiptDataUrl, setWdReceiptDataUrl] = useState('');
  const [wdReceiptBusy, setWdReceiptBusy] = useState(false);
  const [wdApproveBusy, setWdApproveBusy] = useState(false);

  const [wdRejectModal, setWdRejectModal] = useState<WithdrawalRecord | null>(null);
  const [wdRejectReason, setWdRejectReason] = useState('');
  const [wdRejectBusy, setWdRejectBusy] = useState(false);

  const [wdReceiptModal, setWdReceiptModal] = useState<{
    wd: WithdrawalRecord;
    loading: boolean;
    receipt: WithdrawalReceiptRecord | null;
    error: string;
  } | null>(null);

  const openWdReceiptModal = async (wd: WithdrawalRecord) => {
    setWdReceiptModal({ wd, loading: true, receipt: null, error: '' });
    try {
      const receipt = await getWithdrawalReceipt(wd.id);
      if (!receipt || !isSafeProofDataUrl(receipt.dataUrl)) {
        setWdReceiptModal({ wd, loading: false, receipt: null, error: 'No payment receipt image is stored for this withdrawal.' });
        return;
      }
      setWdReceiptModal({ wd, loading: false, receipt, error: '' });
    } catch {
      setWdReceiptModal({ wd, loading: false, receipt: null, error: 'Could not load payment receipt.' });
    }
  };

  // Deposit screenshot viewer dialog
  const [proofModal, setProofModal] = useState<{
    deposit: DepositRecord;
    loading: boolean;
    proof: DepositProofRecord | null;
    error: string;
  } | null>(null);

  const openProofModal = async (dep: DepositRecord) => {
    setProofModal({ deposit: dep, loading: true, proof: null, error: '' });
    try {
      const proof = await getDepositProof(dep.id);
      if (!proof || !isSafeProofDataUrl(proof.dataUrl)) {
        setProofModal({
          deposit: dep,
          loading: false,
          proof: null,
          error:
            'This older deposit only saved the file name — the actual screenshot was not stored before this update. All new deposits will show the full image here.',
        });
        return;
      }
      setProofModal({ deposit: dep, loading: false, proof, error: '' });
    } catch {
      setProofModal({
        deposit: dep,
        loading: false,
        proof: null,
        error: 'Could not load screenshot right now. Please try again.',
      });
    }
  };

  const downloadProofImage = (proof: DepositProofRecord, dep: DepositRecord) => {
    if (!isSafeProofDataUrl(proof.dataUrl)) return;
    const ext = proof.contentType === 'image/png' ? 'png' : proof.contentType === 'image/webp' ? 'webp' : 'jpg';
    const base = sanitizeFilename(dep.transactionId || dep.id, 'deposit-proof');
    const a = document.createElement('a');
    a.href = proof.dataUrl;
    a.download = `${base}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // User dialogs
  const [activeUserAction, setActiveUserAction] = useState<{
    kind: 'profile' | 'adjust' | 'support' | 'activity';
    user: UserProfile;
  } | null>(null);
  const [adjDir, setAdjDir] = useState<'credit' | 'debit'>('credit');
  const [adjAmount, setAdjAmount] = useState('50');
  const [adjReason, setAdjReason] = useState('');
  const [adjEvidence, setAdjEvidence] = useState('');
  const [supportReason, setSupportReason] = useState('');
  const [replyTicket, setReplyTicket] = useState<SupportTicketRecord | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState<SupportTicketRecord['status']>('resolved');

  // Plan editor
  const [planDialog, setPlanDialog] = useState(false);
  const [editPlan, setEditPlan] = useState<PlanRecord | null>(null);
  const [pName, setPName] = useState('');
  const [pPrice, setPPrice] = useState('100');
  const [pDaily, setPDaily] = useState('20');
  const [pDays, setPDays] = useState('30');
  const [pTerms, setPTerms] = useState('One active plan per account. Terms snapshot preserved for each cycle.');

  // Announcement & Notification
  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [annSev, setAnnSev] = useState<'info' | 'warning' | 'success'>('info');
  const [notifUser, setNotifUser] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');

  // Settings & Payment Method editor
  const [sName, setSName] = useState(settings.siteName);
  const [sLogo, setSLogo] = useState(settings.logoUrl);
  const [sFavicon, setSFavicon] = useState(settings.faviconUrl);
  const [sMinDep, setSMinDep] = useState(String(settings.minDeposit));
  const [sMinWd, setSMinWd] = useState(String(settings.minWithdrawal));
  const [sFee, setSFee] = useState(String(settings.withdrawalFeePercent));
  const [sBonus, setSBonus] = useState(String(settings.signupBonus));
  const [sEmail, setSEmail] = useState(settings.supportEmail);
  const [sTelegram, setSTelegram] = useState(settings.telegramLink);
  const [sTerms, setSTerms] = useState(settings.termsText);
  const [sPrivacy, setSPrivacy] = useState(settings.privacyText);

  const [pmDialog, setPmDialog] = useState(false);
  const [editPm, setEditPm] = useState<PaymentMethodRecord | null>(null);
  const [pmKind, setPmKind] = useState<'deposit' | 'withdrawal'>('deposit');
  const [pmLabel, setPmLabel] = useState('');
  const [pmTitle, setPmTitle] = useState('');
  const [pmNumber, setPmNumber] = useState('');
  const [pmMin, setPmMin] = useState('100');
  const [pmMax, setPmMax] = useState('100000');
  const [pmInstructions, setPmInstructions] = useState(
    'Send the exact amount and enter your Transaction ID for verification.',
  );
  const [pmProcessingTime, setPmProcessingTime] = useState('Within 15–30 minutes');
  const [pmEnabled, setPmEnabled] = useState(true);

  useEffect(() => {
    setSName(settings.siteName);
    setSLogo(settings.logoUrl);
    setSFavicon(settings.faviconUrl);
    setSMinDep(String(settings.minDeposit));
    setSMinWd(String(settings.minWithdrawal));
    setSFee(String(settings.withdrawalFeePercent));
    setSBonus(String(settings.signupBonus));
    setSEmail(settings.supportEmail);
    setSTelegram(settings.telegramLink);
    setSTerms(settings.termsText);
    setSPrivacy(settings.privacyText);
  }, [settings]);

  // Activate real-time admin listeners while /admin is mounted
  useEffect(() => {
    if (!isAdmin) return;
    setPanelMode('admin');
    void loadAdminData();
    return () => {
      setPanelMode('user');
    };
  }, [isAdmin, loadAdminData, setPanelMode]);

  // Reset pagination when search/filter changes
  useEffect(() => setUserPage(1), [userSearch, userStatusFilter]);
  useEffect(() => setDepPage(1), [depSearch, depStatusFilter]);
  useEffect(() => setWdPage(1), [wdSearch, wdStatusFilter]);
  useEffect(() => setTxPage(1), [txSearch, txStatusFilter, txTypeFilter, txDateFilter]);
  useEffect(() => setAuditPage(1), [auditSearch]);

  // Aggregations & memoized lists (strictly above early return)
  const userByUid = useMemo(() => {
    const map = new Map<string, (typeof adminUsers)[number]>();
    for (const u of adminUsers) map.set(u.uid, u);
    return map;
  }, [adminUsers]);

  const walletByUid = useMemo(() => {
    const map = new Map<string, (typeof adminWallets)[number]>();
    for (const w of adminWallets) map.set(w.userId, w);
    return map;
  }, [adminWallets]);

  const todayPktKey = useMemo(() => formatKarachiDayKey(new Date()), []);

  const totalEarningsClaimedAll = useMemo(
    () => adminEarnings.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [adminEarnings],
  );
  const todaysEarningsClaimedAll = useMemo(
    () =>
      adminEarnings
        .filter((e) => formatKarachiDayKey(e.createdAt || e.claimDate) === todayPktKey)
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [adminEarnings, todayPktKey],
  );
  const activeUserPlansCount = useMemo(
    () => adminUserPlans.filter((up) => up.status === 'active').length,
    [adminUserPlans],
  );
  const expiredUserPlansCount = useMemo(
    () => adminUserPlans.filter((up) => up.status === 'expired').length,
    [adminUserPlans],
  );
  const sortedAdminEarnings = useMemo(
    () =>
      [...adminEarnings].sort(
        (a, b) =>
          (toEpochMs(b.createdAt) || toEpochMs(b.claimDate)) -
          (toEpochMs(a.createdAt) || toEpochMs(a.claimDate)),
      ),
    [adminEarnings],
  );
  const sortedAdminAttempts = useMemo(
    () =>
      [...adminClaimAttempts].sort(
        (a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt),
      ),
    [adminClaimAttempts],
  );
  const sortedAdminUserPlans = useMemo(
    () =>
      [...adminUserPlans].sort(
        (a, b) => toEpochMs(b.updatedAt || b.createdAt) - toEpochMs(a.updatedAt || a.createdAt),
      ),
    [adminUserPlans],
  );

  const payoutByWdId = useMemo(() => {
    const map = new Map<string, (typeof adminWithdrawalPayouts)[number]>();
    for (const p of adminWithdrawalPayouts) map.set(p.id, p);
    return map;
  }, [adminWithdrawalPayouts]);

  const totalCombinedBalance = useMemo(
    () => adminWallets.reduce((sum, w) => sum + (Number(w.totalBalance) || 0), 0),
    [adminWallets],
  );
  const activeUsersCount = useMemo(
    () => adminUsers.filter((u) => u.status === 'active').length,
    [adminUsers],
  );
  const blockedUsersCount = useMemo(
    () => adminUsers.filter((u) => u.status === 'blocked').length,
    [adminUsers],
  );
  const pendingDepositsCount = useMemo(
    () => adminDeposits.filter((d) => d.status === 'pending').length,
    [adminDeposits],
  );
  const pendingWithdrawalsCount = useMemo(
    () => adminWithdrawals.filter((w) => w.status === 'pending').length,
    [adminWithdrawals],
  );
  const openTicketsCount = useMemo(
    () => adminTickets.filter((t) => t.status !== 'resolved').length,
    [adminTickets],
  );
  const totalDepositsCompleted = useMemo(
    () =>
      adminDeposits
        .filter((d) => d.status === 'completed' || d.status === 'approved')
        .reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
    [adminDeposits],
  );
  const totalDepositsPendingAmount = useMemo(
    () =>
      adminDeposits
        .filter((d) => d.status === 'pending')
        .reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
    [adminDeposits],
  );
  const totalWithdrawalsCompleted = useMemo(
    () =>
      adminWithdrawals
        .filter((w) => w.status === 'completed' || w.status === 'approved')
        .reduce((sum, w) => sum + (Number(w.amount) || 0), 0),
    [adminWithdrawals],
  );
  const totalWithdrawalsPendingAmount = useMemo(
    () =>
      adminWithdrawals
        .filter((w) => w.status === 'pending')
        .reduce((sum, w) => sum + (Number(w.amount) || 0), 0),
    [adminWithdrawals],
  );

  const flowChartData = useMemo(
    () => [
      { label: 'Deposits Approved', amount: totalDepositsCompleted, fill: '#2563eb' },
      { label: 'Deposits Pending', amount: totalDepositsPendingAmount, fill: '#f59e0b' },
      { label: 'Withdrawals Paid', amount: totalWithdrawalsCompleted, fill: '#10b981' },
      { label: 'Withdrawals Pending', amount: totalWithdrawalsPendingAmount, fill: '#ef4444' },
    ],
    [totalDepositsCompleted, totalDepositsPendingAmount, totalWithdrawalsCompleted, totalWithdrawalsPendingAmount],
  );

  const userStatusChartData = useMemo(
    () => [
      { name: 'Active', value: activeUsersCount, color: '#10b981' },
      { name: 'Blocked', value: blockedUsersCount, color: '#ef4444' },
    ],
    [activeUsersCount, blockedUsersCount],
  );

  const sortedUsers = useMemo(
    () => [...adminUsers].sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminUsers],
  );
  const sortedDeposits = useMemo(
    () => [...adminDeposits].sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminDeposits],
  );
  const sortedWithdrawals = useMemo(
    () => [...adminWithdrawals].sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminWithdrawals],
  );
  const sortedTransactions = useMemo(
    () => [...adminTransactions].sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminTransactions],
  );
  const sortedAuditLogs = useMemo(
    () => [...adminAuditLogs].sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminAuditLogs],
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return sortedUsers.filter((u) => {
      if (userStatusFilter !== 'all' && u.status !== userStatusFilter) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.memberId.toLowerCase().includes(q)
      );
    });
  }, [sortedUsers, userSearch, userStatusFilter]);

  const filteredDeposits = useMemo(() => {
    const q = depSearch.trim().toLowerCase();
    return sortedDeposits.filter((d) => {
      if (depStatusFilter !== 'all' && d.status !== depStatusFilter) return false;
      if (!q) return true;
      return (
        d.username.toLowerCase().includes(q) ||
        d.transactionId.toLowerCase().includes(q) ||
        d.methodLabel.toLowerCase().includes(q)
      );
    });
  }, [sortedDeposits, depSearch, depStatusFilter]);

  const filteredWithdrawals = useMemo(() => {
    const q = wdSearch.trim().toLowerCase();
    return sortedWithdrawals.filter((w) => {
      if (wdStatusFilter !== 'all' && w.status !== wdStatusFilter) return false;
      if (!q) return true;
      const payout = payoutByWdId.get(w.id);
      return (
        w.username.toLowerCase().includes(q) ||
        w.accountHolderName.toLowerCase().includes(q) ||
        w.accountNumberMasked.toLowerCase().includes(q) ||
        (payout?.accountNumber || '').toLowerCase().includes(q) ||
        (payout?.accountHolderName || '').toLowerCase().includes(q) ||
        w.methodLabel.toLowerCase().includes(q)
      );
    });
  }, [sortedWithdrawals, wdSearch, wdStatusFilter, payoutByWdId]);

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return sortedTransactions.filter((t) => {
      if (txStatusFilter !== 'all' && t.status !== txStatusFilter) return false;
      if (txTypeFilter !== 'all' && t.type !== txTypeFilter) return false;
      if (txDateFilter && formatKarachiDayKey(t.createdAt) !== txDateFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.reference.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.type.toLowerCase().includes(q)
      );
    });
  }, [sortedTransactions, txSearch, txStatusFilter, txTypeFilter, txDateFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return sortedAuditLogs;
    return sortedAuditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.adminEmail.toLowerCase().includes(q) ||
        l.targetId.toLowerCase().includes(q) ||
        l.reason.toLowerCase().includes(q),
    );
  }, [sortedAuditLogs, auditSearch]);

  const depositMethods = useMemo(
    () => paymentMethods.filter((m) => m.kind === 'deposit'),
    [paymentMethods],
  );
  const withdrawalMethods = useMemo(
    () => paymentMethods.filter((m) => m.kind === 'withdrawal'),
    [paymentMethods],
  );

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-admin-navy text-white">
        <Card className="max-w-md w-full p-8 text-center space-y-4 bg-slate-900 border-slate-800 text-white">
          <ShieldCheck className="w-10 h-10 text-red-400 mx-auto" />
          <h2 className="font-headline text-headline-sm">Access Restricted</h2>
          <p className="text-sm text-slate-300">
            Admin Panel routes require the single authorized Firebase administrator account.
          </p>
          <Button onClick={exitAdmin}>Return to Site</Button>
        </Card>
      </div>
    );
  }

  const activeRoute = (
    route === 'admin-user-detail' || ADMIN_NAV.some((n) => n.key === route)
      ? route
      : 'admin-dashboard'
  ) as AdminRoute;

  const pendingKycCount = adminKycRequests.filter(
    (r) => r.status === 'pending' || r.status === 'under_review',
  ).length;
  const verifiedUsersCount = adminUsers.filter((u) => u.kycStatus === 'verified').length;
  const unverifiedUsersCount = adminUsers.filter((u) => (u.kycStatus || 'unverified') === 'unverified').length;
  const rejectedKycCount = adminKycRequests.filter((r) => r.status === 'rejected' || r.status === 'correction_requested').length;
  const kycTodayCount = adminKycRequests.filter((r) => formatKarachiDayKey(r.submittedAt || r.createdAt) === todayPktKey).length;
  const regsTodayCount = adminUsers.filter((u) => formatKarachiDayKey(u.createdAt) === todayPktKey).length;
  const loginsTodayCount = adminSecurityEvents.filter(
    (e) => e.eventType === 'LOGIN_SUCCESS' && formatKarachiDayKey(e.createdAt) === todayPktKey,
  ).length;
  const failedLoginsCount = adminSecurityEvents.filter(
    (e) => e.status === 'failed' || e.eventType === 'LOGIN_FAILED',
  ).length;

  const getBadgeCount = (key: AdminRoute): number => {
    if (key === 'admin-verification') return pendingKycCount;
    if (key === 'admin-deposits') return pendingDepositsCount;
    if (key === 'admin-withdrawals') return pendingWithdrawalsCount;
    if (key === 'admin-tickets') return openTicketsCount;
    return 0;
  };

  const handleSelectNav = (key: AdminRoute) => {
    setRoute(key);
    setSidebarOpen(false);
  };

  const openNewMethod = (kind: 'deposit' | 'withdrawal') => {
    setEditPm(null);
    setPmKind(kind);
    setPmLabel('JazzCash');
    setPmTitle('');
    setPmNumber('');
    setPmMin('100');
    setPmMax(kind === 'deposit' ? '100000' : '50000');
    setPmInstructions(
      kind === 'deposit'
        ? 'Send the exact amount and enter your Transaction ID for verification.'
        : 'Enter your JazzCash or Easypaisa account name, number, and amount.',
    );
    setPmProcessingTime(kind === 'deposit' ? 'Within 15–30 minutes' : 'Within 24 hours');
    setPmEnabled(true);
    setPmDialog(true);
  };

  const openEditMethod = (m: PaymentMethodRecord) => {
    setEditPm(m);
    setPmKind(m.kind);
    setPmLabel(m.label);
    setPmTitle(m.kind === 'deposit' ? m.accountTitle : '');
    setPmNumber(m.kind === 'deposit' ? m.accountNumber : '');
    setPmMin(String(m.minAmount));
    setPmMax(String(m.maxAmount));
    setPmInstructions(m.instructions || '');
    setPmProcessingTime(m.processingTime || '');
    setPmEnabled(m.enabled);
    setPmDialog(true);
  };

  const pagedUsers = filteredUsers.slice((userPage - 1) * PAGE_SIZE, userPage * PAGE_SIZE);
  const pagedDeposits = filteredDeposits.slice((depPage - 1) * PAGE_SIZE, depPage * PAGE_SIZE);
  const pagedWithdrawals = filteredWithdrawals.slice((wdPage - 1) * PAGE_SIZE, wdPage * PAGE_SIZE);
  const pagedTransactions = filteredTransactions.slice((txPage - 1) * PAGE_SIZE, txPage * PAGE_SIZE);
  const pagedAuditLogs = filteredAuditLogs.slice((auditPage - 1) * PAGE_SIZE, auditPage * PAGE_SIZE);

  return (
    <div className="min-h-screen w-full overflow-x-clip flex bg-transparent text-light-on-background dark:text-dark-on-background">
      {/* Desktop Collapsible Slide Sidebar */}
      <aside
        className={`mm-glass-sidebar-dark hidden lg:flex shrink-0 text-slate-200 border-r border-sky-blue/15 flex-col justify-between p-3 sticky top-0 h-screen overflow-y-auto transition-all duration-200 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2 px-1.5 pt-1">
            {!sidebarCollapsed && (
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={safeUrl(settings.logoUrl) || APP_LOGO_SRC}
                  alt={settings.siteName}
                  className="w-9 h-9 rounded-full object-contain shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="min-w-0">
                  <p className="font-headline text-title-md text-white truncate">Master Admin</p>
                  <p className="text-xs text-slate-400 truncate">Central Live Console</p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="w-9 h-9 shrink-0 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer mx-auto"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>
          <nav className="flex flex-col gap-1">
            {ADMIN_NAV.map(({ key, label, icon: Icon }) => {
              const badge = getBadgeCount(key);
              const isActive = activeRoute === key;
              return (
                <button
                  key={key}
                  type="button"
                  title={sidebarCollapsed ? label : undefined}
                  onClick={() => handleSelectNav(key)}
                  className={`relative flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-label transition-colors cursor-pointer ${
                    sidebarCollapsed ? 'justify-center' : ''
                  } ${
                    isActive
                      ? 'bg-royal-blue text-white shadow-md shadow-royal-blue/30'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate flex-1 text-left">{label}</span>}
                  {badge > 0 && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        isActive ? 'bg-white text-royal-blue' : 'bg-amber-500 text-slate-950'
                      } ${sidebarCollapsed ? 'absolute top-1 right-1 px-1 py-0 text-[9px]' : ''}`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
        <div className="space-y-1 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={exitAdmin}
            title={sidebarCollapsed ? 'Exit to Site' : undefined}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-label text-sky-blue hover:bg-slate-800 cursor-pointer ${
              sidebarCollapsed ? 'justify-center' : ''
            }`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Exit to Site</span>}
          </button>
          <button
            type="button"
            title={sidebarCollapsed ? 'Sign Out' : undefined}
            onClick={async () => {
              await logout();
              exitAdmin();
            }}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-label text-red-400 hover:bg-slate-800 cursor-pointer ${
              sidebarCollapsed ? 'justify-center' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile & Tablet Animated Slide-Out Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 lg:hidden bg-slate-950/75 flex"
            onClick={() => setSidebarOpen(false)}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="mm-glass-sidebar-dark w-72 max-w-[85vw] h-full text-slate-200 border-r border-sky-blue/15 flex flex-col justify-between p-4 overflow-y-auto shadow-2xl"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={safeUrl(settings.logoUrl) || APP_LOGO_SRC}
                      alt={settings.siteName}
                      className="w-9 h-9 rounded-full object-contain shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <p className="font-headline text-title-md text-white truncate">Master Admin</p>
                      <p className="text-xs text-slate-400 truncate">{firebaseUser?.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Close sidebar"
                    className="w-9 h-9 shrink-0 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <nav className="flex flex-col gap-1">
                  {ADMIN_NAV.map(({ key, label, icon: Icon }) => {
                    const badge = getBadgeCount(key);
                    const isActive = activeRoute === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleSelectNav(key)}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-label transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-royal-blue text-white shadow-md shadow-royal-blue/30'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate flex-1 text-left">{label}</span>
                        {badge > 0 && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                              isActive ? 'bg-white text-royal-blue' : 'bg-amber-500 text-slate-950'
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>
              <div className="space-y-1 border-t border-slate-800 pt-3 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    exitAdmin();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-label text-sky-blue hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Exit to Site
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setSidebarOpen(false);
                    await logout();
                    exitAdmin();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-label text-red-400 hover:bg-slate-800 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 min-w-0 flex flex-col overflow-x-clip">
        <header className="mm-glass-chrome sticky top-0 z-20 px-3 sm:px-6 py-3 sm:py-4 border-b border-light-outline-variant/70 dark:border-sky-blue/15 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin sidebar menu"
              className="lg:hidden w-10 h-10 shrink-0 rounded-lg bg-admin-navy text-white hover:bg-slate-800 flex items-center justify-center shadow-sm cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-title-md sm:text-headline-md truncate">
                {activeRoute === 'admin-user-detail'
                  ? 'User Profile & Activity'
                  : ADMIN_NAV.find((n) => n.key === activeRoute)?.label}
              </h1>
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {firebaseUser?.email} · Real-Time Firestore Console
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={seedDefaultCatalog}>
              Initialize Defaults
            </Button>
            <Button variant="outline" size="sm" onClick={loadAdminData} disabled={adminLoading}>
              <RefreshCw className={`w-4 h-4 ${adminLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-6 max-w-7xl w-full mx-auto space-y-5 sm:space-y-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRoute}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5 sm:space-y-6"
            >
              {/* ─── DASHBOARD ────────────────────────────────────────────── */}
              {activeRoute === 'admin-dashboard' && (
                <div className="space-y-5">
                  <Card className="lg-hero-glass lg-glow-border p-4 sm:p-5 bg-gradient-to-r from-admin-navy to-royal-blue text-white border-0 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-white/75 font-label">Single Centralized Master Admin</p>
                      <p className="font-headline text-title-md sm:text-headline-sm">
                        Managing {adminUsers.length} registered accounts in real time
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-xs text-white/75 font-label">Combined User Wallets</p>
                      <p className="font-headline text-headline-sm tabular-nums">
                        {formatPKR(totalCombinedBalance)}
                      </p>
                    </div>
                  </Card>

                  {/* 10 Clickable Dashboard Statistics Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {([
                      { label: 'Total Registered Users', val: adminUsers.length, sub: `${activeUsersCount} active accounts`, onClick: () => { setUserStatusFilter('all'); setRoute('admin-users'); } },
                      { label: 'Verified Users', val: verifiedUsersCount, sub: 'KYC approved', onClick: () => { setKycInitTab('verified'); setRoute('admin-verification'); } },
                      { label: 'Unverified Users', val: unverifiedUsersCount, sub: 'Awaiting submission', onClick: () => { setKycInitTab('unverified'); setRoute('admin-verification'); } },
                      { label: 'Pending Verifications', val: pendingKycCount, sub: 'Needs admin review', onClick: () => { setKycInitTab('pending'); setRoute('admin-verification'); } },
                      { label: 'Rejected Verifications', val: rejectedKycCount, sub: 'Rejected / corrections', onClick: () => { setKycInitTab('rejected'); setRoute('admin-verification'); } },
                      { label: 'Verifications Today', val: kycTodayCount, sub: 'Submitted today (PKT)', onClick: () => { setKycInitTab('pending'); setRoute('admin-verification'); } },
                      { label: 'Registrations Today', val: regsTodayCount, sub: 'Joined today (PKT)', onClick: () => { setUserStatusFilter('all'); setRoute('admin-users'); } },
                      { label: 'Successful Logins Today', val: loginsTodayCount, sub: 'Verified sessions', onClick: () => setRoute('admin-security') },
                      { label: 'Failed / Alert Events', val: failedLoginsCount, sub: 'Security monitoring', onClick: () => setRoute('admin-security') },
                      { label: 'Suspended Accounts', val: blockedUsersCount, sub: 'Restricted access', onClick: () => { setUserStatusFilter('blocked'); setRoute('admin-users'); } },
                    ]).map((stat) => (
                      <button
                        key={stat.label}
                        type="button"
                        onClick={stat.onClick}
                        className="text-left cursor-pointer group"
                      >
                        <Card className="p-4 h-full border border-light-outline-variant/60 dark:border-dark-outline-variant hover:border-royal-blue transition-colors">
                          <p className="text-[11px] font-label text-light-on-surface-variant dark:text-dark-on-surface-variant group-hover:text-royal-blue dark:group-hover:text-sky-blue">
                            {stat.label}
                          </p>
                          <p className="font-headline text-headline-sm mt-1 tabular-nums">{stat.val}</p>
                          <p className="text-[11px] text-light-on-surface-variant mt-0.5">{stat.sub}</p>
                        </Card>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      ['Approved Deposits', formatPKR(totalDepositsCompleted), `${pendingDepositsCount} pending review`],
                      ['Paid Withdrawals', formatPKR(totalWithdrawalsCompleted), `${pendingWithdrawalsCount} pending review`],
                      ['Open Tickets', openTicketsCount, `${adminAuditLogs.length} audit logs`],
                    ].map(([label, val, sub], idx) => (
                      <motion.div
                        key={String(label)}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.2) }}
                      >
                        <Card className="p-5">
                          <p className="text-xs font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {label}
                          </p>
                          <p className="font-headline text-headline-sm mt-1 tabular-nums truncate">
                            {val}
                          </p>
                          <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                            {sub}
                          </p>
                        </Card>
                      </motion.div>
                    ))}
                  </div>

                  {/* Analytics Charts */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <Card className="lg:col-span-8 p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-headline text-title-md">Deposits vs. Withdrawals (PKR)</h3>
                        <span className="text-xs text-light-on-surface-variant">Live totals</span>
                      </div>
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={flowChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.25} />
                            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} />
                            <YAxis tick={{ fontSize: 11 }} width={58} />
                            <Tooltip formatter={(v) => formatPKR(Number(v) || 0)} />
                            <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                              {flowChartData.map((entry) => (
                                <Cell key={entry.label} fill={entry.fill} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </Card>

                    <Card className="lg:col-span-4 p-5 space-y-3">
                      <h3 className="font-headline text-title-md">Account Status Breakdown</h3>
                      <div className="h-64 w-full flex flex-col items-center justify-center">
                        {adminUsers.length === 0 ? (
                          <p className="text-sm text-light-on-surface-variant">No users registered yet.</p>
                        ) : (
                          <>
                            <ResponsiveContainer width="100%" height="80%">
                              <PieChart>
                                <Pie
                                  data={userStatusChartData}
                                  dataKey="value"
                                  nameKey="name"
                                  innerRadius={48}
                                  outerRadius={76}
                                  paddingAngle={3}
                                >
                                  {userStatusChartData.map((entry) => (
                                    <Cell key={entry.name} fill={entry.color} />
                                  ))}
                                </Pie>
                                <Tooltip />
                              </PieChart>
                            </ResponsiveContainer>
                            <div className="flex items-center gap-4 text-xs">
                              <span className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                                Active ({activeUsersCount})
                              </span>
                              <span className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                                Blocked ({blockedUsersCount})
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    </Card>
                  </div>

                  {/* Recent Registrations & Recent Transactions */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <Card className="p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-headline text-title-md">Recent Registrations</h3>
                        <Button size="sm" variant="ghost" onClick={() => setRoute('admin-users')}>
                          View all
                        </Button>
                      </div>
                      {sortedUsers.length === 0 ? (
                        <p className="text-sm text-light-on-surface-variant py-4">No registrations yet.</p>
                      ) : (
                        <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
                          {sortedUsers.slice(0, 5).map((u) => (
                            <div key={u.uid} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                              <div className="min-w-0">
                                <p className="font-label truncate">{u.username}</p>
                                <p className="text-xs text-light-on-surface-variant truncate">{u.email}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <StatusText status={u.status} />
                                <p className="text-[11px] text-light-on-surface-variant">{formatKarachiDate(u.createdAt)}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>

                    <Card className="p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-headline text-title-md">Recent Transactions</h3>
                        <Button size="sm" variant="ghost" onClick={() => setRoute('admin-transactions')}>
                          View all
                        </Button>
                      </div>
                      {sortedTransactions.length === 0 ? (
                        <p className="text-sm text-light-on-surface-variant py-4">No transactions recorded yet.</p>
                      ) : (
                        <div className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40">
                          {sortedTransactions.slice(0, 5).map((t) => (
                            <div key={t.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                              <div className="min-w-0">
                                <p className="font-label truncate">{t.title}</p>
                                <p className="text-xs font-mono text-light-on-surface-variant truncate">{t.reference}</p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-mono text-xs">{formatPKR(t.amount)}</p>
                                <StatusText status={t.status} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  </div>
                </div>
              )}

              {/* ─── USERS ────────────────────────────────────────────────── */}
              {activeRoute === 'admin-users' && (
                <Card className="p-4 sm:p-6 space-y-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-headline text-title-md">
                        All Registered Users ({filteredUsers.length} / {adminUsers.length})
                      </h2>
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Every account on the platform is managed here from one central list.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative w-full sm:w-64">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant pointer-events-none" />
                        <Input
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Search name, email, or ID..."
                          className="pl-9"
                        />
                      </div>
                      <Select
                        value={userStatusFilter}
                        onChange={(e) => setUserStatusFilter(e.target.value as typeof userStatusFilter)}
                        className="w-full sm:w-36"
                      >
                        <option value="all">All Status</option>
                        <option value="active">Active</option>
                        <option value="blocked">Blocked</option>
                      </Select>
                    </div>
                  </div>
                  <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[980px] text-left border-collapse text-light-on-surface dark:text-dark-on-surface">
                    <thead>
                      <tr className="border-b border-light-outline-variant/60 dark:border-dark-outline-variant text-xs font-label text-light-on-surface-variant">
                        <th className="py-3 pr-4">User / Badge</th>
                        <th className="py-3 px-3">ID / Contact</th>
                        <th className="py-3 px-3">Joined / Last Login</th>
                        <th className="py-3 px-3">Active Plan</th>
                        <th className="py-3 px-3 text-right">Available Balance</th>
                        <th className="py-3 px-3">Account / KYC</th>
                        <th className="py-3 pl-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedUsers.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-sm text-light-on-surface-variant">
                            No matching users found.
                          </td>
                        </tr>
                      ) : (
                        pagedUsers.map((u) => {
                          const uw = walletByUid.get(u.uid);
                          const activeUp = adminUserPlans.find((up) => up.userId === u.uid && up.status === 'active');
                          const nextStatus = u.status === 'active' ? 'blocked' : 'active';
                          const kycKey =
                            u.kycStatus === 'pending'
                              ? 'pending_verification'
                              : u.kycStatus === 'rejected'
                              ? 'verification_rejected'
                              : u.kycStatus || 'unverified';
                          const avatar = safeUrl(u.avatarUrl);
                          return (
                            <tr
                              key={u.uid}
                              className="border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-xs"
                            >
                              <td className="py-3 pr-4">
                                <div className="flex items-center gap-2.5">
                                  {avatar ? (
                                    <img src={avatar} alt={u.username} className="w-9 h-9 rounded-full object-cover shrink-0" />
                                  ) : (
                                    <div className="w-9 h-9 rounded-full bg-light-primary text-white flex items-center justify-center font-label text-xs shrink-0">
                                      {getInitials(u.username)}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => openAdminUserDetail(u.uid, 'overview')}
                                        className="font-label text-sm hover:text-royal-blue dark:hover:text-sky-blue hover:underline cursor-pointer truncate max-w-[140px]"
                                      >
                                        {u.username}
                                      </button>
                                      {u.kycStatus === 'verified' && (
                                        <span title="Verified Account" className="text-emerald-600 dark:text-emerald-400">
                                          <ShieldCheck className="w-4 h-4" />
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-light-on-surface-variant truncate max-w-[180px]">{u.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <p className="font-mono whitespace-nowrap">{u.memberId}</p>
                                <p className="text-[11px] text-light-on-surface-variant font-mono">{u.mobileNumber || '—'}</p>
                              </td>
                              <td className="py-3 px-3 text-[11px] whitespace-nowrap">
                                <p>Reg: {formatKarachiDate(u.createdAt)}</p>
                                <p className="text-light-on-surface-variant">
                                  Last: {u.lastLoginAt ? formatKarachiDate(u.lastLoginAt) : '—'}
                                </p>
                              </td>
                              <td className="py-3 px-3 text-xs whitespace-nowrap">
                                {activeUp?.planName || 'None'}
                              </td>
                              <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                                {formatPKR(uw?.availableBalance ?? 0)}
                              </td>
                              <td className="py-3 px-3 space-y-1">
                                <div><StatusText status={u.status} /></div>
                                <div><StatusText status={kycKey} /></div>
                              </td>
                              <td className="py-3 pl-3 text-right">
                                <div className="flex flex-wrap justify-end gap-1.5">
                                  <Button size="sm" variant="primary" onClick={() => openAdminUserDetail(u.uid, 'overview')}>
                                    Full Profile
                                  </Button>
                                  <Button size="sm" variant="secondary" onClick={() => openAdminUserDetail(u.uid, 'documents')}>
                                    Documents
                                  </Button>
                                  <Button size="sm" variant="secondary" onClick={() => openAdminUserDetail(u.uid, 'security')}>
                                    Security
                                  </Button>
                                  <Button size="sm" variant="outline" onClick={() => openAdminUserDetail(u.uid, 'financial')}>
                                    Transactions
                                  </Button>
                                  <Button size="sm" variant="outline" onClick={() => setActiveUserAction({ kind: 'adjust', user: u })}>
                                    Credit/Debit
                                  </Button>
                                  <Button size="sm" variant="outline" onClick={() => void sendRecoveryEmail(u.email, u)}>
                                    Reset Pwd
                                  </Button>
                                  <Button size="sm" variant="outline" onClick={() => exportUserRecordsJson(u)}>
                                    Export
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant={u.status === 'active' ? 'danger' : 'secondary'}
                                    onClick={() =>
                                      setConfirmState({
                                        title: u.status === 'active' ? `Block ${u.username}?` : `Unblock ${u.username}?`,
                                        description:
                                          u.status === 'active'
                                            ? 'This immediately restricts deposits, withdrawals, and plan purchases for this account.'
                                            : 'This restores full access to this account.',
                                        confirmLabel: u.status === 'active' ? 'Block Account' : 'Unblock Account',
                                        variant: u.status === 'active' ? 'danger' : 'primary',
                                        onConfirm: () => toggleUserStatus(u, nextStatus, `Admin marked account ${nextStatus}`),
                                      })
                                    }
                                  >
                                    {u.status === 'active' ? 'Suspend' : 'Restore'}
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  </div>
                  <PaginationBar page={userPage} totalItems={filteredUsers.length} onChange={setUserPage} />
                </Card>
              )}

              {/* ─── ACCOUNT VERIFICATION (KYC) ───────────────────────────── */}
              {activeRoute === 'admin-verification' && (
                <AdminKycView key={kycInitTab} initialFilter={kycInitTab} />
              )}

              {/* ─── INDIVIDUAL USER PROFILE (/admin/users/:userId) ──────── */}
              {activeRoute === 'admin-user-detail' && <AdminUserDetailView />}

              {/* ─── ACCOUNT ACTIVITY & SECURITY CENTER ───────────────────── */}
              {activeRoute === 'admin-security' && <AdminSecurityView />}

              {/* ─── DEPOSITS ─────────────────────────────────────────────── */}
              {activeRoute === 'admin-deposits' && (
                <Card className="p-4 sm:p-6 space-y-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-headline text-title-md">
                        Deposit Requests ({filteredDeposits.length})
                      </h2>
                      <p className="text-xs text-light-on-surface-variant">
                        Approving a deposit immediately adds the exact amount to the user account. Rejecting marks it declined without crediting.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <div className="relative w-full sm:w-56">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant pointer-events-none" />
                        <Input
                          value={depSearch}
                          onChange={(e) => setDepSearch(e.target.value)}
                          placeholder="Search user, method, Tx ID..."
                          className="pl-9"
                        />
                      </div>
                      <Select
                        value={depStatusFilter}
                        onChange={(e) => setDepStatusFilter(e.target.value as typeof depStatusFilter)}
                        className="w-full sm:w-36"
                      >
                        <option value="all">All Status</option>
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="completed">Completed</option>
                        <option value="rejected">Rejected</option>
                      </Select>
                      <Button size="sm" variant="secondary" onClick={() => setRoute('admin-settings')}>
                        Manage Methods
                      </Button>
                    </div>
                  </div>
                  <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left border-collapse text-light-on-surface dark:text-dark-on-surface">
                    <thead>
                      <tr className="border-b border-light-outline-variant/60 dark:border-dark-outline-variant text-xs font-label text-light-on-surface-variant">
                        <th className="py-3 pr-4">User / Date</th>
                        <th className="py-3 px-3">Method / Tx ID / Proof</th>
                        <th className="py-3 px-3 text-right">Amount</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 pl-3 text-right">Review</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedDeposits.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-sm text-light-on-surface-variant">
                            No deposit requests match your filter.
                          </td>
                        </tr>
                      ) : (
                        pagedDeposits.map((d) => (
                          <tr key={d.id} className="border-b border-light-outline-variant/40 text-sm transition-colors hover:bg-light-surface-container/55 dark:hover:bg-dark-surface-container/45">
                            <td className="py-3 pr-4">
                              <p className="font-label">{d.username}</p>
                              <p className="text-xs text-light-on-surface-variant">{formatKarachiDate(d.createdAt)}</p>
                            </td>
                            <td className="py-3 px-3">
                              <p>{d.methodLabel}</p>
                              <p className="text-xs font-mono text-light-on-surface-variant">{d.transactionId}</p>
                              {d.screenshotName && (
                                <button
                                  type="button"
                                  onClick={() => openProofModal(d)}
                                  className="mt-1 inline-flex items-center gap-1 rounded border border-royal-blue/30 bg-light-secondary-container/70 dark:bg-dark-secondary-container/70 px-2 py-0.5 text-[11px] font-label text-royal-blue dark:text-sky-blue hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container cursor-pointer max-w-[240px]"
                                  title={`Open screenshot: ${d.screenshotName}`}
                                >
                                  <Eye className="w-3 h-3 shrink-0" />
                                  <span className="truncate">View: {d.screenshotName}</span>
                                </button>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-mono whitespace-nowrap">{formatPKR(d.amount)}</td>
                            <td className="py-3 px-3">
                              <StatusText status={d.status} />
                            </td>
                            <td className="py-3 pl-3 text-right">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setDepDetailModal(d)}
                                >
                                  <Eye className="w-3.5 h-3.5" /> Details
                                </Button>
                                <Button
                                  size="sm"
                                  disabled={d.status !== 'pending'}
                                  onClick={() =>
                                    setConfirmState({
                                      title: 'Approve Deposit & Add Balance?',
                                      description: `Approve deposit ${d.transactionId} and immediately add ${formatPKR(d.amount)} to ${d.username}'s account balance.`,
                                      confirmLabel: 'Approve & Credit',
                                      variant: 'primary',
                                      onConfirm: () => reviewDeposit(d, 'approved', 'Deposit verified & credited'),
                                    })
                                  }
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={d.status !== 'pending'}
                                  onClick={() => {
                                    setDepRejectReason('');
                                    setDepRejectModal(d);
                                  }}
                                >
                                  Reject
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  </div>
                  <PaginationBar page={depPage} totalItems={filteredDeposits.length} onChange={setDepPage} />
                </Card>
              )}

              {/* ─── WITHDRAWALS ──────────────────────────────────────────── */}
              {activeRoute === 'admin-withdrawals' && (
                <Card className="p-4 sm:p-6 space-y-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-headline text-title-md">
                        Withdrawal Requests ({filteredWithdrawals.length})
                      </h2>
                      <p className="text-xs text-light-on-surface-variant">
                        Balance is deducted as soon as a user submits a withdrawal. Approve finalizes it; Reject immediately returns the amount to the user account.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <div className="relative w-full sm:w-56">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant pointer-events-none" />
                        <Input
                          value={wdSearch}
                          onChange={(e) => setWdSearch(e.target.value)}
                          placeholder="Search user, method, account..."
                          className="pl-9"
                        />
                      </div>
                      <Select
                        value={wdStatusFilter}
                        onChange={(e) => setWdStatusFilter(e.target.value as typeof wdStatusFilter)}
                        className="w-full sm:w-36"
                      >
                        <option value="all">All Status</option>
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="completed">Completed</option>
                        <option value="rejected">Rejected</option>
                      </Select>
                      <Button size="sm" variant="secondary" onClick={() => setRoute('admin-settings')}>
                        Manage Methods
                      </Button>
                    </div>
                  </div>
                  <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left border-collapse text-light-on-surface dark:text-dark-on-surface">
                    <thead>
                      <tr className="border-b border-light-outline-variant/60 dark:border-dark-outline-variant text-xs font-label text-light-on-surface-variant">
                        <th className="py-3 pr-4">User / Payout Account</th>
                        <th className="py-3 px-3">Date</th>
                        <th className="py-3 px-3 text-right">Gross / Fee / Net</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 pl-3 text-right">Review</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedWithdrawals.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-sm text-light-on-surface-variant">
                            No withdrawal requests match your filter.
                          </td>
                        </tr>
                      ) : (
                        pagedWithdrawals.map((w) => {
                          const payout = payoutByWdId.get(w.id);
                          const displayName = payout?.accountHolderName || w.accountHolderName;
                          const displayNumber = payout?.accountNumber || w.accountNumberMasked;
                          const hasFullNumber = Boolean(payout?.accountNumber);
                          return (
                          <tr key={w.id} className="border-b border-light-outline-variant/40 text-sm">
                            <td className="py-3 pr-4">
                              <p className="font-label">
                                {w.username} <span className="text-royal-blue dark:text-sky-blue">({w.methodLabel})</span>
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span className="text-xs font-medium text-light-on-surface dark:text-dark-on-surface">
                                  Name: <span className="font-semibold">{displayName}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await copyTextSafe(displayName);
                                    if (ok) toast.success('Account holder name copied.');
                                  }}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:bg-light-surface-container-high text-[10px] font-label cursor-pointer"
                                >
                                  <Copy className="w-2.5 h-2.5" /> Copy
                                </button>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                <span className="text-xs font-mono font-semibold text-light-on-surface dark:text-dark-on-surface break-all">
                                  No: {displayNumber}
                                </span>
                                {hasFullNumber ? (
                                  <button
                                    type="button"
                                    aria-label={`Copy payout account number for ${w.username}`}
                                    onClick={async () => {
                                      const ok = await copyTextSafe(displayNumber);
                                      if (ok) toast.success('Full account number copied.');
                                      else toast.error('Copy blocked. Please copy manually.');
                                    }}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container hover:bg-light-surface-container-high text-[11px] font-label cursor-pointer"
                                  >
                                    <Copy className="w-3 h-3" /> Copy
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-light-on-surface-variant">(Old masked)</span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-xs whitespace-nowrap">{formatKarachiDate(w.createdAt)}</td>
                            <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                              <p>{formatPKR(w.amount)}</p>
                              <p className="text-xs text-light-on-surface-variant">
                                Fee: {formatPKR(w.feeAmount)} · Net: {formatPKR(w.netAmount)}
                              </p>
                            </td>
                            <td className="py-3 px-3">
                              <StatusText status={w.status} />
                            </td>
                            <td className="py-3 pl-3 text-right">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setWdDetailModal(w)}
                                >
                                  <Eye className="w-3.5 h-3.5" /> Details
                                </Button>
                                <Button
                                  size="sm"
                                  disabled={w.status !== 'pending'}
                                  onClick={() => {
                                    setWdPayRef('');
                                    setWdApproveNote('');
                                    setWdReceiptName('');
                                    setWdReceiptDataUrl('');
                                    setWdApproveModal(w);
                                  }}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={w.status !== 'pending'}
                                  onClick={() => {
                                    setWdRejectReason('');
                                    setWdRejectModal(w);
                                  }}
                                >
                                  Reject
                                </Button>
                              </div>
                            </td>
                          </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  </div>
                  <PaginationBar page={wdPage} totalItems={filteredWithdrawals.length} onChange={setWdPage} />
                </Card>
              )}

              {/* ─── PLANS ────────────────────────────────────────────────── */}
              {activeRoute === 'admin-plans' && (
                <Card className="p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <h3 className="font-headline text-headline-sm">Dynamic Plan Catalog (Archived, Never Deleted)</h3>
                    <Button
                      size="sm"
                      onClick={() => {
                        setEditPlan(null);
                        setPName('');
                        setPPrice('100');
                        setPDaily('20');
                        setPDays('30');
                        setPlanDialog(true);
                      }}
                    >
                      <Plus className="w-4 h-4" /> New Plan
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {plans.map((p) => (
                      <div
                        key={p.id}
                        className="p-4 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-label">
                            {p.name}{' '}
                            <span className="text-xs font-mono text-light-on-surface-variant">(v{p.version})</span>
                          </p>
                          <p className="text-xs text-light-on-surface-variant">
                            Price {formatPKR(p.price)} · Daily {formatPKR(p.dailyEarning)} · {p.durationDays} days · Total Payout {formatPKR(p.totalPayout)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusText status={p.status} />
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditPlan(p);
                              setPName(p.name);
                              setPPrice(String(p.price));
                              setPDaily(String(p.dailyEarning));
                              setPDays(String(p.durationDays));
                              setPTerms(p.disclosedTerms);
                              setPlanDialog(true);
                            }}
                          >
                            Edit
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => archivePlan(p)}>
                            {p.status === 'active' ? 'Archive' : 'Restore'}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* ─── TRANSACTIONS ─────────────────────────────────────────── */}
              {activeRoute === 'admin-transactions' && (
                <Card className="p-4 sm:p-6 space-y-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <h2 className="font-headline text-title-md">
                      All Transactions ({filteredTransactions.length})
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      <div className="relative w-full sm:w-56">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant pointer-events-none" />
                        <Input
                          value={txSearch}
                          onChange={(e) => setTxSearch(e.target.value)}
                          placeholder="Search title, type, ref..."
                          className="pl-9"
                        />
                      </div>
                      <Select
                        value={txTypeFilter}
                        onChange={(e) => setTxTypeFilter(e.target.value)}
                        className="w-full sm:w-40"
                      >
                        <option value="all">All Types</option>
                        <option value="deposit">Deposits</option>
                        <option value="withdrawal">Withdrawals</option>
                        <option value="withdrawal_refund">Withdrawal Refund</option>
                        <option value="earning">Plan Earnings</option>
                        <option value="plan_purchase">Plan Purchase</option>
                        <option value="plan_replacement">Plan Replacement</option>
                        <option value="bonus">Signup Bonus</option>
                        <option value="adjustment">Admin Adjustment</option>
                      </Select>
                      <Select
                        value={txStatusFilter}
                        onChange={(e) => setTxStatusFilter(e.target.value as typeof txStatusFilter)}
                        className="w-full sm:w-36"
                      >
                        <option value="all">All Status</option>
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="completed">Completed</option>
                        <option value="rejected">Rejected</option>
                        <option value="refunded">Refunded</option>
                        <option value="replaced">Replaced</option>
                      </Select>
                      <Input
                        type="date"
                        aria-label="Filter transactions by date"
                        value={txDateFilter}
                        onChange={(e) => setTxDateFilter(e.target.value)}
                        className="w-full sm:w-40"
                      />
                    </div>
                  </div>
                  <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left border-collapse text-sm text-light-on-surface dark:text-dark-on-surface">
                    <thead>
                      <tr className="border-b border-light-outline-variant/60 text-xs font-label text-light-on-surface-variant">
                        <th className="py-3 pr-4">Date (PKT)</th>
                        <th className="py-3 px-4">Title</th>
                        <th className="py-3 px-4">Ref</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4 text-right">Status</th>
                        <th className="py-3 pl-4 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedTransactions.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-light-on-surface-variant">
                            No transactions match your filter.
                          </td>
                        </tr>
                      ) : (
                        pagedTransactions.map((t) => (
                          <tr key={t.id} className="border-b border-light-outline-variant/40">
                            <td className="py-3 pr-4 whitespace-nowrap">{formatKarachiDate(t.createdAt)}</td>
                            <td className="py-3 px-4">
                              <p className="font-label">{t.title}</p>
                              {t.rejectionReason && (
                                <p className="text-xs text-light-error dark:text-red-300">Reason: {t.rejectionReason}</p>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs">{t.reference}</td>
                            <td className="py-3 px-4 text-right font-mono">{formatPKR(t.amount)}</td>
                            <td className="py-3 px-4 text-right">
                              <StatusText status={t.status} />
                            </td>
                            <td className="py-3 pl-4 text-right">
                              <Button size="sm" variant="ghost" onClick={() => setTxDetailModal(t)}>
                                <Eye className="w-3.5 h-3.5" /> View
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  </div>
                  <PaginationBar page={txPage} totalItems={filteredTransactions.length} onChange={setTxPage} />
                </Card>
              )}

              {/* ─── REFERRALS ────────────────────────────────────────────── */}
              {activeRoute === 'admin-referrals' && (
                <Card className="p-4 sm:p-6 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                  <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left border-collapse text-sm text-light-on-surface dark:text-dark-on-surface">
                    <thead>
                      <tr className="border-b border-light-outline-variant/60 text-xs font-label text-light-on-surface-variant">
                        <th className="py-3 pr-4">Code</th>
                        <th className="py-3 px-4">Invited User</th>
                        <th className="py-3 px-4">Cash Reward</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 pl-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminReferrals.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-light-on-surface-variant">
                            No referral records yet.
                          </td>
                        </tr>
                      ) : (
                        adminReferrals.map((r) => (
                          <tr key={r.id} className="border-b border-light-outline-variant/40">
                            <td className="py-3 pr-4 font-mono text-xs">{r.referrerCode}</td>
                            <td className="py-3 px-4">{r.invitedUsername}</td>
                            <td className="py-3 px-4 font-mono">{formatPKR(0)}</td>
                            <td className="py-3 px-4">
                              <StatusText status={r.status} />
                            </td>
                            <td className="py-3 pl-4 text-right">
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => flagReferral(r, r.status === 'flagged' ? 'registered' : 'flagged')}
                              >
                                {r.status === 'flagged' ? 'Unflag' : 'Flag Abuse'}
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  </div>
                </Card>
              )}

              {/* ─── EARNINGS MANAGEMENT ──────────────────────────────────── */}
              {activeRoute === 'admin-earnings' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[
                      {
                        label: 'Total Earnings Claimed',
                        value: formatPKR(totalEarningsClaimedAll),
                        hint: `${adminEarnings.length} verified claims`,
                      },
                      {
                        label: "Today's Claimed Earnings",
                        value: formatPKR(todaysEarningsClaimedAll),
                        hint: 'Asia/Karachi (PKT) today',
                      },
                      {
                        label: 'Available Funding Reserve',
                        value: formatPKR(
                          Math.max(0, totalDepositsCompleted - totalWithdrawalsCompleted - totalEarningsClaimedAll),
                        ),
                        hint: 'Deposits − Withdrawals − Earnings',
                      },
                      {
                        label: 'Active Plans',
                        value: `${activeUserPlansCount}`,
                        hint: `${expiredUserPlansCount} expired plans`,
                      },
                      {
                        label: 'Failed Claim Attempts',
                        value: `${sortedAdminAttempts.filter((a) => a.attemptType !== 'duplicate_claim').length}`,
                        hint: 'Early, expired, blocked, or failed',
                      },
                      {
                        label: 'Duplicate Claim Attempts',
                        value: `${sortedAdminAttempts.filter((a) => a.attemptType === 'duplicate_claim').length}`,
                        hint: 'Blocked by rate limit / concurrency',
                      },
                    ].map((stat) => (
                      <Card
                        key={stat.label}
                        className="p-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low"
                      >
                        <p className="text-xs font-label text-light-on-surface-variant">{stat.label}</p>
                        <p className="font-headline text-title-lg font-mono mt-1 text-light-on-surface dark:text-dark-on-surface">
                          {stat.value}
                        </p>
                        <p className="text-[11px] text-light-on-surface-variant mt-0.5">{stat.hint}</p>
                      </Card>
                    ))}
                  </div>

                  <Card className="p-4 sm:p-6 space-y-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-light-surface-container dark:bg-dark-surface-container w-fit">
                        {(
                          [
                            ['users', `User Plans & Earnings (${sortedAdminUserPlans.length})`],
                            ['history', `Claim History (${sortedAdminEarnings.length})`],
                            ['attempts', `Failed & Duplicate (${sortedAdminAttempts.length})`],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setEarnTab(key)}
                            className={`px-3 py-1.5 text-xs font-label rounded-md cursor-pointer transition-colors ${
                              earnTab === key
                                ? 'bg-white dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <div className="relative w-full md:w-64">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant pointer-events-none" />
                        <Input
                          value={earnSearch}
                          onChange={(e) => setEarnSearch(e.target.value)}
                          placeholder="Search user, plan, or ID..."
                          className="pl-9"
                        />
                      </div>
                    </div>

                    {earnTab === 'users' && (
                      <div className="w-full overflow-x-auto">
                        <table className="w-full min-w-[760px] text-left border-collapse text-sm text-light-on-surface dark:text-dark-on-surface">
                          <thead>
                            <tr className="border-b border-light-outline-variant/60 text-xs font-label text-light-on-surface-variant">
                              <th className="py-3 pr-4">User / Plan</th>
                              <th className="py-3 px-3">Progress</th>
                              <th className="py-3 px-3">Last Claim (PKT)</th>
                              <th className="py-3 px-3">Next Eligible (PKT)</th>
                              <th className="py-3 px-3 text-right">Total Claimed</th>
                              <th className="py-3 px-3">Status</th>
                              <th className="py-3 pl-3 text-right">Correction</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedAdminUserPlans
                              .filter((up) => {
                                const q = earnSearch.trim().toLowerCase();
                                if (!q) return true;
                                const u = userByUid.get(up.userId);
                                return (
                                  up.planName.toLowerCase().includes(q) ||
                                  (u?.username || '').toLowerCase().includes(q) ||
                                  (u?.email || '').toLowerCase().includes(q) ||
                                  up.id.toLowerCase().includes(q)
                                );
                              })
                              .map((up) => {
                                const u = userByUid.get(up.userId);
                                const nextMs = getNextClaimTimestamp(up);
                                return (
                                  <tr key={up.id} className="border-b border-light-outline-variant/40 transition-colors hover:bg-light-surface-container/55 dark:hover:bg-dark-surface-container/45">
                                    <td className="py-3 pr-4">
                                      <p className="font-label">{u?.username || up.userId.slice(0, 8)}</p>
                                      <p className="text-xs text-light-on-surface-variant">
                                        {up.planName} · {formatPKR(up.dailyEarning)}/day
                                      </p>
                                    </td>
                                    <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                                      {up.claimedDays} / {up.durationDays} days
                                    </td>
                                    <td className="py-3 px-3 text-xs whitespace-nowrap">
                                      {up.lastClaimDate ? formatKarachiDate(up.lastClaimDate) : 'Not claimed yet'}
                                    </td>
                                    <td className="py-3 px-3 text-xs whitespace-nowrap">
                                      {up.status === 'active' ? formatKarachiDate(new Date(nextMs)) : '—'}
                                    </td>
                                    <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                                      {formatPKR(up.totalClaimedAmount)}
                                    </td>
                                    <td className="py-3 px-3">
                                      <StatusText status={up.status} />
                                    </td>
                                    <td className="py-3 pl-3 text-right">
                                      {u && (
                                        <Button
                                          size="sm"
                                          variant="secondary"
                                          onClick={() => {
                                            setAdjDir('credit');
                                            setAdjAmount('0');
                                            setAdjReason(`Earnings adjustment — ${up.planName}`);
                                            setAdjEvidence(up.id);
                                            setActiveUserAction({ kind: 'adjust', user: u });
                                          }}
                                        >
                                          Credit/Debit
                                        </Button>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            {sortedAdminUserPlans.length === 0 && (
                              <tr>
                                <td colSpan={7} className="py-8 text-center text-light-on-surface-variant">
                                  No purchased user plans yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {earnTab === 'history' && (
                      <div className="w-full overflow-x-auto">
                        <table className="w-full min-w-[660px] text-left border-collapse text-sm text-light-on-surface dark:text-dark-on-surface">
                          <thead>
                            <tr className="border-b border-light-outline-variant/60 text-xs font-label text-light-on-surface-variant">
                              <th className="py-3 pr-4">Claim ID</th>
                              <th className="py-3 px-3">User</th>
                              <th className="py-3 px-3">Date &amp; Time (PKT)</th>
                              <th className="py-3 px-3">Plan</th>
                              <th className="py-3 px-3">Days</th>
                              <th className="py-3 pl-3 text-right">Claim Amount</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedAdminEarnings
                              .filter((e) => {
                                const q = earnSearch.trim().toLowerCase();
                                if (!q) return true;
                                const u = userByUid.get(e.userId);
                                return (
                                  e.id.toLowerCase().includes(q) ||
                                  e.planName.toLowerCase().includes(q) ||
                                  (u?.username || '').toLowerCase().includes(q)
                                );
                              })
                              .map((e) => (
                                <tr key={e.id} className="border-b border-light-outline-variant/40">
                                  <td className="py-3 pr-4 font-mono text-xs whitespace-nowrap">{e.id}</td>
                                  <td className="py-3 px-3 font-label">
                                    {userByUid.get(e.userId)?.username || e.userId.slice(0, 8)}
                                  </td>
                                  <td className="py-3 px-3 text-xs whitespace-nowrap">
                                    {formatKarachiDate(e.createdAt || e.claimDate)}
                                  </td>
                                  <td className="py-3 px-3">{e.planName}</td>
                                  <td className="py-3 px-3 tabular-nums">{e.daysCount}</td>
                                  <td className="py-3 pl-3 text-right font-mono whitespace-nowrap">
                                    {formatPKR(e.amount)}
                                  </td>
                                </tr>
                              ))}
                            {sortedAdminEarnings.length === 0 && (
                              <tr>
                                <td colSpan={6} className="py-8 text-center text-light-on-surface-variant">
                                  No earning claims yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {earnTab === 'attempts' && (
                      <div className="w-full overflow-x-auto">
                        <table className="w-full min-w-[660px] text-left border-collapse text-sm text-light-on-surface dark:text-dark-on-surface">
                          <thead>
                            <tr className="border-b border-light-outline-variant/60 text-xs font-label text-light-on-surface-variant">
                              <th className="py-3 pr-4">Date &amp; Time (PKT)</th>
                              <th className="py-3 px-3">User</th>
                              <th className="py-3 px-3">Plan</th>
                              <th className="py-3 px-3">Attempt Type</th>
                              <th className="py-3 pl-3">Reason</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sortedAdminAttempts
                              .filter((a) => {
                                const q = earnSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  a.username.toLowerCase().includes(q) ||
                                  a.planName.toLowerCase().includes(q) ||
                                  a.attemptType.toLowerCase().includes(q) ||
                                  a.reason.toLowerCase().includes(q)
                                );
                              })
                              .map((a) => (
                                <tr key={a.id} className="border-b border-light-outline-variant/40">
                                  <td className="py-3 pr-4 text-xs whitespace-nowrap">
                                    {formatKarachiDate(a.createdAt)}
                                  </td>
                                  <td className="py-3 px-3 font-label">{a.username}</td>
                                  <td className="py-3 px-3">{a.planName}</td>
                                  <td className="py-3 px-3">
                                    <StatusText status={a.attemptType === 'duplicate_claim' ? 'pending' : 'rejected'} />
                                    <span className="ml-1.5 text-xs text-light-on-surface-variant capitalize">
                                      {a.attemptType.replace(/_/g, ' ')}
                                    </span>
                                  </td>
                                  <td className="py-3 pl-3 text-xs text-light-on-surface-variant max-w-xs">
                                    {a.reason}
                                  </td>
                                </tr>
                              ))}
                            {sortedAdminAttempts.length === 0 && (
                              <tr>
                                <td colSpan={5} className="py-8 text-center text-light-on-surface-variant">
                                  No failed or duplicate claim attempts logged yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* ─── TICKETS ──────────────────────────────────────────────── */}
              {activeRoute === 'admin-tickets' && (
                <Card className="p-6 space-y-3">
                  {adminTickets.length === 0 ? (
                    <p className="py-8 text-center text-sm text-light-on-surface-variant">No support tickets.</p>
                  ) : (
                    adminTickets.map((t) => (
                      <div
                        key={t.id}
                        className="p-4 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="max-w-xl">
                          <p className="font-label text-sm">
                            {t.subject} — {t.username}
                          </p>
                          <p className="text-xs text-light-on-surface-variant mt-1">{t.message}</p>
                          {t.adminReply && (
                            <p className="text-xs text-success dark:text-emerald-300 mt-1">Reply: {t.adminReply}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusText status={t.status} />
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setReplyTicket(t);
                              setReplyText(t.adminReply || '');
                              setReplyStatus(t.status);
                            }}
                          >
                            Reply
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </Card>
              )}

              {/* ─── NOTIFICATIONS ────────────────────────────────────────── */}
              {activeRoute === 'admin-notifications' && (
                <Card className="p-6 max-w-xl space-y-4">
                  <h3 className="font-headline text-headline-sm">Send Targeted Notification</h3>
                  <form
                    className="space-y-4"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!notifUser) return;
                      await sendUserNotification(notifUser, notifTitle, notifBody, 'system');
                      setNotifTitle('');
                      setNotifBody('');
                    }}
                  >
                    <Select required value={notifUser} onChange={(e) => setNotifUser(e.target.value)}>
                      <option value="">Select user...</option>
                      {adminUsers.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.username} ({u.email})
                        </option>
                      ))}
                    </Select>
                    <Input
                      required
                      minLength={2}
                      maxLength={120}
                      placeholder="Notification title"
                      value={notifTitle}
                      onChange={(e) => setNotifTitle(e.target.value)}
                    />
                    <Textarea
                      required
                      minLength={2}
                      maxLength={1000}
                      placeholder="Notification message"
                      value={notifBody}
                      onChange={(e) => setNotifBody(e.target.value)}
                    />
                    <Button type="submit">Send Notification</Button>
                  </form>
                </Card>
              )}

              {/* ─── ANNOUNCEMENTS ────────────────────────────────────────── */}
              {activeRoute === 'admin-announcements' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <Card className="lg:col-span-5 p-6 space-y-4">
                    <h3 className="font-headline text-headline-sm">Publish Announcement</h3>
                    <form
                      className="space-y-3"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await saveAnnouncement({
                          title: annTitle,
                          message: annMsg,
                          severity: annSev,
                          active: true,
                        });
                        setAnnTitle('');
                        setAnnMsg('');
                      }}
                    >
                      <Input
                        required
                        minLength={2}
                        maxLength={120}
                        placeholder="Banner title"
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                      />
                      <Textarea
                        required
                        minLength={2}
                        maxLength={1000}
                        placeholder="Banner message"
                        value={annMsg}
                        onChange={(e) => setAnnMsg(e.target.value)}
                      />
                      <Select value={annSev} onChange={(e) => setAnnSev(e.target.value as typeof annSev)}>
                        <option value="info">Info</option>
                        <option value="warning">Warning</option>
                        <option value="success">Success</option>
                      </Select>
                      <Button type="submit" className="w-full">
                        Publish Banner
                      </Button>
                    </form>
                  </Card>
                  <Card className="lg:col-span-7 p-6 space-y-3">
                    <h3 className="font-headline text-headline-sm">Active Announcements (Live Sync)</h3>
                    {announcements.length === 0 ? (
                      <p className="text-sm text-light-on-surface-variant">No announcements published.</p>
                    ) : (
                      announcements.map((a) => (
                        <div
                          key={a.id}
                          className="p-3 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex justify-between gap-3"
                        >
                          <div>
                            <p className="font-label text-sm">{a.title}</p>
                            <p className="text-xs text-light-on-surface-variant">{a.message}</p>
                          </div>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() =>
                              setConfirmState({
                                title: 'Remove Announcement?',
                                description: `Delete "${a.title}" from the live user banner feed.`,
                                confirmLabel: 'Remove',
                                variant: 'danger',
                                onConfirm: () => deleteAnnouncement(a.id),
                              })
                            }
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))
                    )}
                  </Card>
                </div>
              )}

              {/* ─── SETTINGS & PAYMENT METHODS ───────────────────────────── */}
              {activeRoute === 'admin-settings' && (
                <div className="space-y-6">
                  <Card className="p-6 space-y-4">
                    <div>
                      <h3 className="font-headline text-headline-sm">Website Configuration</h3>
                      <p className="text-xs text-light-on-surface-variant">
                        Changes sync in real time to the user-facing site, browser tab title, and favicon.
                      </p>
                    </div>
                    <form
                      className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await saveSettings({
                          siteName: sName,
                          logoUrl: sLogo,
                          faviconUrl: sFavicon,
                          minDeposit: Number(sMinDep),
                          minWithdrawal: Number(sMinWd),
                          withdrawalFeePercent: Number(sFee),
                          signupBonus: Number(sBonus),
                          supportEmail: sEmail,
                          telegramLink: sTelegram,
                          termsText: sTerms,
                          privacyText: sPrivacy,
                        });
                      }}
                    >
                      <div className="space-y-1">
                        <Label>Website Name</Label>
                        <Input required minLength={2} maxLength={80} value={sName} onChange={(e) => setSName(e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label>Logo URL</Label>
                        <Input value={sLogo} onChange={(e) => setSLogo(e.target.value)} placeholder="/assets/aistudio/Money_Mizaaj_circular_fintech_badge_271d39a1.png or https://..." />
                      </div>
                      <div className="space-y-1">
                        <Label>Favicon URL</Label>
                        <Input value={sFavicon} onChange={(e) => setSFavicon(e.target.value)} placeholder="/favicon.png or https://..." />
                      </div>
                      <div className="space-y-1">
                        <Label>Support Email</Label>
                        <Input type="email" required value={sEmail} onChange={(e) => setSEmail(e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label>Min Deposit (PKR)</Label>
                        <Input type="number" min={1} required value={sMinDep} onChange={(e) => setSMinDep(e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label>Min Withdrawal (PKR)</Label>
                        <Input type="number" min={1} required value={sMinWd} onChange={(e) => setSMinWd(e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label>Withdrawal Fee (%)</Label>
                        <Input type="number" min={0} max={50} step="0.1" required value={sFee} onChange={(e) => setSFee(e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label>Signup Bonus (PKR)</Label>
                        <Input type="number" min={0} max={10000} required value={sBonus} onChange={(e) => setSBonus(e.target.value)} />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <Label>Telegram Link</Label>
                        <Input value={sTelegram} onChange={(e) => setSTelegram(e.target.value)} />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <Label>Terms &amp; Conditions Text</Label>
                        <Textarea rows={4} value={sTerms} onChange={(e) => setSTerms(e.target.value)} />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <Label>Privacy Policy Text</Label>
                        <Textarea rows={4} value={sPrivacy} onChange={(e) => setSPrivacy(e.target.value)} />
                      </div>
                      <div className="sm:col-span-2">
                        <Button type="submit">Save Website Settings</Button>
                      </div>
                    </form>
                  </Card>

                  {/* Independent Deposit Methods */}
                  <Card className="p-6 space-y-4">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <div>
                        <h3 className="font-headline text-headline-sm">Deposit Methods ({depositMethods.length})</h3>
                        <p className="text-xs text-light-on-surface-variant">
                          Managed independently from withdrawal methods. Live synced to user Deposit page.
                        </p>
                      </div>
                      <Button size="sm" onClick={() => openNewMethod('deposit')}>
                        <Plus className="w-4 h-4" /> Add Deposit Method
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {depositMethods.map((m) => (
                        <div
                          key={m.id}
                          className="p-4 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex justify-between items-start gap-2"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-label uppercase text-royal-blue dark:text-sky-blue">
                              Deposit · {m.enabled ? 'Enabled' : 'Disabled'} · {formatPKR(m.minAmount)}–{formatPKR(m.maxAmount)}
                            </span>
                            <p className="font-label text-sm">{m.label}</p>
                            <p className="text-xs font-mono text-light-on-surface-variant break-all">
                              {m.accountTitle} · {m.accountNumber}
                            </p>
                            {m.processingTime && (
                              <p className="text-xs text-royal-blue dark:text-sky-blue mt-0.5">
                                Processing Time: {m.processingTime}
                              </p>
                            )}
                            {m.instructions && (
                              <p className="text-xs text-light-on-surface-variant mt-1">{m.instructions}</p>
                            )}
                          </div>
                          <div className="flex gap-1.5 shrink-0">
                            <Button size="sm" variant="secondary" onClick={() => openEditMethod(m)}>
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                setConfirmState({
                                  title: `Delete ${m.label}?`,
                                  description: 'This removes the deposit method from the user-facing Deposit page immediately.',
                                  confirmLabel: 'Delete Method',
                                  variant: 'danger',
                                  onConfirm: () => deletePaymentMethod(m.id),
                                })
                              }
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>

                  {/* Independent Withdrawal Methods */}
                  <Card className="p-6 space-y-4">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <div>
                        <h3 className="font-headline text-headline-sm">
                          Withdrawal Methods ({withdrawalMethods.length})
                        </h3>
                        <p className="text-xs text-light-on-surface-variant">
                          Managed independently from deposit methods. Live synced to user Withdrawal page.
                        </p>
                      </div>
                      <Button size="sm" onClick={() => openNewMethod('withdrawal')}>
                        <Plus className="w-4 h-4" /> Add Withdrawal Method
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {withdrawalMethods.map((m) => (
                        <div
                          key={m.id}
                          className="p-4 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex justify-between items-start gap-2"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-label uppercase text-emerald-700 dark:text-emerald-400">
                              Withdrawal · {m.enabled ? 'Enabled' : 'Disabled'} · {formatPKR(m.minAmount)}–{formatPKR(m.maxAmount)}
                            </span>
                            <p className="font-label text-sm">{m.label}</p>
                            <p className="text-xs text-light-on-surface-variant">
                              Min: <span className="font-mono">{formatPKR(m.minAmount)}</span> · Max: <span className="font-mono">{formatPKR(m.maxAmount)}</span>
                            </p>
                            {m.processingTime && (
                              <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                                Processing Time: {m.processingTime}
                              </p>
                            )}
                            {m.instructions && (
                              <p className="text-xs text-light-on-surface-variant mt-1">{m.instructions}</p>
                            )}
                          </div>
                          <div className="flex gap-1.5 shrink-0">
                            <Button size="sm" variant="secondary" onClick={() => openEditMethod(m)}>
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                setConfirmState({
                                  title: `Delete ${m.label}?`,
                                  description: 'This removes the withdrawal method from the user-facing Withdrawal page immediately.',
                                  confirmLabel: 'Delete Method',
                                  variant: 'danger',
                                  onConfirm: () => deletePaymentMethod(m.id),
                                })
                              }
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}

              {/* ─── AUDIT LOGS ───────────────────────────────────────────── */}
              {activeRoute === 'admin-audit' && (
                <Card className="p-4 sm:p-6 space-y-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h3 className="font-headline text-headline-sm">Immutable Admin Audit Logs</h3>
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant pointer-events-none" />
                      <Input
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Search action, target, reason..."
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <div className="w-full overflow-x-auto">
                  <table className="w-full min-w-[580px] text-left border-collapse text-sm text-light-on-surface dark:text-dark-on-surface">
                    <thead>
                      <tr className="border-b border-light-outline-variant/60 text-xs font-label text-light-on-surface-variant">
                        <th className="py-3 pr-4">Time</th>
                        <th className="py-3 px-4">Admin</th>
                        <th className="py-3 px-4">Action</th>
                        <th className="py-3 px-4">Target</th>
                        <th className="py-3 pl-4">Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedAuditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-light-on-surface-variant">
                            No audit log entries match your search.
                          </td>
                        </tr>
                      ) : (
                        pagedAuditLogs.map((l) => (
                          <tr key={l.id} className="border-b border-light-outline-variant/40">
                            <td className="py-3 pr-4 whitespace-nowrap">{formatKarachiDate(l.createdAt)}</td>
                            <td className="py-3 px-4 text-xs">{l.adminEmail}</td>
                            <td className="py-3 px-4 font-mono text-xs">{l.action}</td>
                            <td className="py-3 px-4 text-xs">
                              {l.targetType}:{l.targetId.slice(0, 10)}
                            </td>
                            <td className="py-3 pl-4 text-xs">{l.reason}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  </div>
                  <PaginationBar page={auditPage} totalItems={filteredAuditLogs.length} onChange={setAuditPage} />
                  {adminSupportSessions.length > 0 && (
                    <div className="pt-4 border-t border-light-outline-variant/60">
                      <h4 className="font-label text-sm mb-2">Recent Authorized Read-Only Support Sessions</h4>
                      {adminSupportSessions.map((s) => (
                        <p key={s.id} className="text-xs text-light-on-surface-variant py-1">
                          Target: <span className="font-mono">{s.targetUserId}</span> · Reason: {s.reason} · Read-only: Yes · Expires: {formatKarachiDate(s.expiresAt)}
                        </p>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              {/* ─── BACKUPS ──────────────────────────────────────────────── */}
              {activeRoute === 'admin-backup' && (
                <Card className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-headline text-headline-sm">Database Backup Snapshots</h3>
                      <p className="text-sm text-light-on-surface-variant">
                        Export live Firestore collections as JSON and record an audit snapshot.
                      </p>
                    </div>
                    <Button onClick={createBackupSnapshot}>
                      <Database className="w-4 h-4" /> Export &amp; Log Backup
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {adminBackups.map((b) => (
                      <div
                        key={b.id}
                        className="p-3 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex justify-between text-sm"
                      >
                        <span>
                          {b.label} ({b.recordCount} records)
                        </span>
                        <span className="text-xs text-light-on-surface-variant">{formatKarachiDate(b.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Confirmation Dialog */}
      <Dialog
        open={Boolean(confirmState)}
        onClose={() => {
          if (!confirmBusy) setConfirmState(null);
        }}
        title={confirmState?.title || 'Confirm Action'}
        description={confirmState?.description}
      >
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={confirmBusy}
            onClick={() => setConfirmState(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={confirmState?.variant === 'danger' ? 'danger' : 'primary'}
            disabled={confirmBusy}
            onClick={async () => {
              if (!confirmState) return;
              setConfirmBusy(true);
              try {
                await confirmState.onConfirm();
              } finally {
                setConfirmBusy(false);
                setConfirmState(null);
              }
            }}
          >
            {confirmState?.confirmLabel || 'Confirm'}
          </Button>
        </div>
      </Dialog>

      {/* User Management Action Dialogs */}
      <Dialog
        open={activeUserAction?.kind === 'profile'}
        onClose={() => setActiveUserAction(null)}
        title={`User Profile: ${activeUserAction?.user.username || ''}`}
      >
        {activeUserAction && (
          <div className="space-y-2 text-sm break-all">
            <p><strong>Email:</strong> {activeUserAction.user.email}</p>
            <p><strong>Mobile:</strong> {activeUserAction.user.mobileNumber || '—'}</p>
            <p><strong>Member ID:</strong> {activeUserAction.user.memberId}</p>
            <p><strong>Referral Code:</strong> {activeUserAction.user.referralCode}</p>
            <p><strong>Registered:</strong> {formatKarachiDate(activeUserAction.user.createdAt)}</p>
            <p><strong>Status:</strong> {activeUserAction.user.status}</p>
          </div>
        )}
      </Dialog>

      <Dialog
        open={activeUserAction?.kind === 'activity'}
        onClose={() => setActiveUserAction(null)}
        title={`Activity History: ${activeUserAction?.user.username || ''}`}
        description="Recent deposits, withdrawals, transactions, and referral records for this account."
      >
        {activeUserAction && (() => {
          const userDeps = adminDeposits.filter((d) => d.userId === activeUserAction.user.uid);
          const userWds = adminWithdrawals.filter((w) => w.userId === activeUserAction.user.uid);
          const userTxs = adminTransactions.filter((t) => t.userId === activeUserAction.user.uid);
          const userRefs = adminReferrals.filter((r) => r.referrerUid === activeUserAction.user.uid);
          return (
            <div className="space-y-4 text-sm max-h-[60vh] overflow-y-auto">
              <div>
                <h4 className="font-label text-xs uppercase text-light-on-surface-variant mb-2">
                  Deposits ({userDeps.length}) · Withdrawals ({userWds.length})
                </h4>
                {userDeps.length === 0 && userWds.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant">No deposit or withdrawal requests yet.</p>
                ) : (
                  <div className="space-y-2">
                    {userDeps.slice(0, 8).map((d) => (
                      <div key={d.id} className="p-2.5 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-label text-xs truncate">Deposit · {d.methodLabel}</p>
                          <p className="text-[11px] font-mono text-light-on-surface-variant truncate">{d.transactionId}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-xs">{formatPKR(d.amount)}</p>
                          <StatusText status={d.status} />
                        </div>
                      </div>
                    ))}
                    {userWds.slice(0, 8).map((w) => {
                      const payout = payoutByWdId.get(w.id);
                      const fullName = payout?.accountHolderName || w.accountHolderName;
                      const fullNumber = payout?.accountNumber || w.accountNumberMasked;
                      return (
                      <div key={w.id} className="p-2.5 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-label text-xs truncate">Withdrawal · {w.methodLabel}</p>
                          <p className="text-[11px] text-light-on-surface dark:text-dark-on-surface truncate">
                            {fullName} · <span className="font-mono">{fullNumber}</span>
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-xs">{formatPKR(w.amount)}</p>
                          <StatusText status={w.status} />
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <div>
                <h4 className="font-label text-xs uppercase text-light-on-surface-variant mb-2">
                  Transactions ({userTxs.length})
                </h4>
                {userTxs.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant">No transactions recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {userTxs.slice(0, 15).map((t) => (
                      <div key={t.id} className="p-2.5 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-label text-xs truncate">{t.title}</p>
                          <p className="text-[11px] font-mono text-light-on-surface-variant truncate">{t.reference}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-xs">{formatPKR(t.amount)}</p>
                          <StatusText status={t.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <h4 className="font-label text-xs uppercase text-light-on-surface-variant mb-2">
                  Referrals ({userRefs.length})
                </h4>
                {userRefs.length === 0 ? (
                  <p className="text-xs text-light-on-surface-variant">No referrals recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {userRefs.slice(0, 10).map((r) => (
                      <div key={r.id} className="p-2.5 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex items-center justify-between gap-2">
                        <span className="text-xs">{r.invitedUsername}</span>
                        <StatusText status={r.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Dialog>

      <Dialog
        open={activeUserAction?.kind === 'adjust'}
        onClose={() => setActiveUserAction(null)}
        title="Audited Balance Adjustment"
        description="Requires a mandatory reason, evidence reference, and creates an immutable user-visible ledger record."
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!activeUserAction) return;
            await adjustUserBalance({
              user: activeUserAction.user,
              direction: adjDir,
              amount: Number(adjAmount),
              reason: adjReason,
              evidenceRef: adjEvidence,
            });
            setActiveUserAction(null);
            setAdjReason('');
            setAdjEvidence('');
          }}
        >
          <Select value={adjDir} onChange={(e) => setAdjDir(e.target.value as 'credit' | 'debit')}>
            <option value="credit">Credit (+)</option>
            <option value="debit">Debit (-)</option>
          </Select>
          <Input type="number" min="1" required value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} placeholder="Amount (PKR)" />
          <Input required minLength={3} maxLength={320} value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="Reason for accounting correction" />
          <Input required minLength={1} maxLength={120} value={adjEvidence} onChange={(e) => setAdjEvidence(e.target.value)} placeholder="Evidence / Ticket Reference ID" />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setActiveUserAction(null)}>Cancel</Button>
            <Button type="submit">Confirm Audited Adjustment</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={activeUserAction?.kind === 'support'}
        onClose={() => setActiveUserAction(null)}
        title="Start Read-Only Support Session"
        description="Authorized, 30-minute time-limited, read-only, and permanently logged in audit logs."
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!activeUserAction) return;
            await createSupportSession(activeUserAction.user, supportReason);
            setActiveUserAction(null);
            setSupportReason('');
          }}
        >
          <Textarea required minLength={3} maxLength={320} value={supportReason} onChange={(e) => setSupportReason(e.target.value)} placeholder="Support ticket number & authorization reason..." />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setActiveUserAction(null)}>Cancel</Button>
            <Button type="submit">Start Read-Only Session</Button>
          </div>
        </form>
      </Dialog>

      {/* Ticket Reply Dialog */}
      <Dialog open={!!replyTicket} onClose={() => setReplyTicket(null)} title={`Reply: ${replyTicket?.subject || ''}`}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!replyTicket) return;
            await replySupportTicket(replyTicket, replyText, replyStatus);
            setReplyTicket(null);
          }}
        >
          <Select value={replyStatus} onChange={(e) => setReplyStatus(e.target.value as SupportTicketRecord['status'])}>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </Select>
          <Textarea required rows={4} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Write admin reply..." />
          <Button type="submit" className="w-full">Save Reply</Button>
        </form>
      </Dialog>

      {/* Plan Editor Dialog */}
      <Dialog open={planDialog} onClose={() => setPlanDialog(false)} title={editPlan ? 'Edit Plan (Creates New Version)' : 'Create Plan'}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const price = Number(pPrice);
            const daily = Number(pDaily);
            const days = Number(pDays);
            await savePlan(
              {
                name: pName,
                price,
                dailyEarning: daily,
                durationDays: days,
                totalPayout: price > 0 ? daily * days : 0,
                imageUrl: editPlan?.imageUrl || PLAN_STARTER_SRC,
                status: editPlan?.status || 'active',
                version: editPlan ? editPlan.version + 1 : 1,
                isDemo: true,
                disclosedTerms: pTerms,
              },
              editPlan?.id,
            );
            setPlanDialog(false);
          }}
        >
          <Input required minLength={2} maxLength={80} placeholder="Plan name" value={pName} onChange={(e) => setPName(e.target.value)} />
          <div className="grid grid-cols-3 gap-2">
            <Input type="number" min="1" required placeholder="Price" value={pPrice} onChange={(e) => setPPrice(e.target.value)} />
            <Input type="number" min="1" required placeholder="Daily" value={pDaily} onChange={(e) => setPDaily(e.target.value)} />
            <Input type="number" min="1" required placeholder="Days" value={pDays} onChange={(e) => setPDays(e.target.value)} />
          </div>
          <Textarea required minLength={5} maxLength={600} rows={3} value={pTerms} onChange={(e) => setPTerms(e.target.value)} placeholder="Disclosed plan terms" />
          <Button type="submit" className="w-full">Save Plan Version</Button>
        </form>
      </Dialog>

      {/* Payment Method Dialog */}
      <Dialog open={pmDialog} onClose={() => setPmDialog(false)} title={editPm ? `Edit ${pmKind === 'deposit' ? 'Deposit' : 'Withdrawal'} Method` : `Add ${pmKind === 'deposit' ? 'Deposit' : 'Withdrawal'} Method`}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const isDeposit = pmKind === 'deposit';
            await savePaymentMethod(
              {
                kind: pmKind,
                label: pmLabel,
                accountTitle: isDeposit ? pmTitle : 'User Payout Account',
                accountNumber: isDeposit ? pmNumber : 'User Entry',
                minAmount: Number(pmMin),
                maxAmount: Number(pmMax),
                enabled: pmEnabled,
                instructions:
                  pmInstructions.trim() ||
                  (isDeposit
                    ? 'Send the exact amount and enter your Transaction ID for verification.'
                    : 'Enter your account name, number, and amount.'),
                processingTime: pmProcessingTime.trim().slice(0, 60),
              },
              editPm?.id,
            );
            setPmDialog(false);
          }}
        >
          <div className="space-y-1">
            <Label>Type</Label>
            <Select value={pmKind} onChange={(e) => setPmKind(e.target.value as 'deposit' | 'withdrawal')}>
              <option value="deposit">Deposit Method (Admin Account)</option>
              <option value="withdrawal">Withdrawal Method (Limits Only)</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Quick Select Method</Label>
            <div className="flex flex-wrap gap-2">
              {['JazzCash', 'Easypaisa', 'Bank Transfer'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPmLabel(preset)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-label border cursor-pointer transition-colors ${
                    pmLabel.trim().toLowerCase() === preset.toLowerCase()
                      ? 'border-royal-blue bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-white'
                      : 'border-light-outline-variant/60 dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <Input
              required
              minLength={2}
              maxLength={60}
              placeholder="Method name (e.g. JazzCash or Easypaisa)"
              value={pmLabel}
              onChange={(e) => setPmLabel(e.target.value)}
            />
          </div>

          {pmKind === 'deposit' ? (
            <>
              <div className="space-y-1">
                <Label>Account Holder Name</Label>
                <Input
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Account holder name"
                  value={pmTitle}
                  onChange={(e) => setPmTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Account Number</Label>
                <Input
                  required
                  minLength={2}
                  maxLength={60}
                  placeholder="03XX-XXXXXXX"
                  value={pmNumber}
                  onChange={(e) => setPmNumber(e.target.value)}
                />
              </div>
            </>
          ) : (
            <p className="rounded-lg bg-light-secondary-container/60 dark:bg-dark-secondary-container/60 border border-royal-blue/20 p-3 text-xs text-light-on-secondary-container dark:text-blue-100">
              No admin name or number needed for withdrawals. Users will enter their own {pmLabel || 'JazzCash / Easypaisa'} name, number, and amount.
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Min Amount (PKR)</Label>
              <Input type="number" min={1} required value={pmMin} onChange={(e) => setPmMin(e.target.value)} placeholder="Min PKR" />
            </div>
            <div className="space-y-1">
              <Label>Max Amount (PKR)</Label>
              <Input type="number" min={1} required value={pmMax} onChange={(e) => setPmMax(e.target.value)} placeholder="Max PKR" />
            </div>
          </div>

          <div className="space-y-1">
            <Label>Processing Time (Optional)</Label>
            <Input
              maxLength={60}
              value={pmProcessingTime}
              onChange={(e) => setPmProcessingTime(e.target.value)}
              placeholder={pmKind === 'deposit' ? 'e.g. Within 15–30 minutes' : 'e.g. Within 24 hours'}
            />
          </div>

          <div className="space-y-1">
            <Label>Instructions (Optional)</Label>
            <Textarea
              rows={2}
              value={pmInstructions}
              onChange={(e) => setPmInstructions(e.target.value)}
              placeholder={
                pmKind === 'deposit'
                  ? 'Instructions shown to users on Deposit page...'
                  : 'Optional note shown to users on Withdrawal page...'
              }
            />
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={pmEnabled} onChange={(e) => setPmEnabled(e.target.checked)} className="rounded border-light-outline-variant" />
            <span>Enabled for users</span>
          </label>
          <Button type="submit" className="w-full">
            Save {pmKind === 'deposit' ? 'Deposit' : 'Withdrawal'} Method
          </Button>
        </form>
      </Dialog>

      {/* Deposit Payment Screenshot Viewer */}
      <Dialog
        open={Boolean(proofModal)}
        onClose={() => setProofModal(null)}
        title="Payment Screenshot Proof"
        description={
          proofModal
            ? `${proofModal.deposit.username} · ${proofModal.deposit.methodLabel} · ${formatPKR(proofModal.deposit.amount)} · Tx ID: ${proofModal.deposit.transactionId}`
            : ''
        }
      >
        {proofModal && (
          <div className="space-y-4">
            <div className="rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container p-3 flex items-center justify-center min-h-[220px]">
              {proofModal.loading ? (
                <div className="flex flex-col items-center gap-2 text-sm text-light-on-surface-variant">
                  <RefreshCw className="w-5 h-5 animate-spin text-royal-blue" />
                  <span>Loading screenshot...</span>
                </div>
              ) : proofModal.proof ? (
                <img
                  src={proofModal.proof.dataUrl}
                  alt={`Payment proof for ${proofModal.deposit.transactionId}`}
                  className="max-h-[65vh] w-auto max-w-full rounded-lg object-contain"
                />
              ) : (
                <p className="text-sm text-center text-light-on-surface-variant max-w-md px-4">
                  {proofModal.error}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-light-on-surface-variant">
              <span className="truncate max-w-[300px]">
                File: {proofModal.deposit.screenshotName || '—'}
              </span>
              <div className="flex items-center gap-2">
                {proofModal.proof && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => downloadProofImage(proofModal.proof!, proofModal.deposit)}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setProofModal(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </Dialog>

      {/* Deposit Details Modal */}
      <Dialog
        open={Boolean(depDetailModal)}
        onClose={() => setDepDetailModal(null)}
        title="Deposit Request Details"
        description={depDetailModal ? `${depDetailModal.username} · ${depDetailModal.methodLabel}` : ''}
      >
        {depDetailModal && (() => {
          const usr = userByUid.get(depDetailModal.userId);
          return (
            <div className="space-y-3 text-sm">
              <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container p-3.5 space-y-1.5">
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Deposit ID</span><span className="font-mono text-xs break-all">{depDetailModal.id}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">User ID</span><span className="font-mono text-xs break-all">{depDetailModal.userId}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Username</span><span className="font-label">{depDetailModal.username}</span></div>
                {usr?.email && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Email</span><span className="text-xs break-all">{usr.email}</span></div>}
                {usr?.mobileNumber && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Mobile</span><span className="font-mono text-xs">{usr.mobileNumber}</span></div>}
                <div className="flex justify-between gap-2 pt-1.5 border-t border-light-outline-variant/60"><span className="text-light-on-surface-variant">Method</span><span>{depDetailModal.methodLabel}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Receiving Account</span><span className="text-xs break-all">{depDetailModal.receivingAccount}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Amount</span><span className="font-mono font-semibold">{formatPKR(depDetailModal.amount)}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Transaction ID</span><span className="font-mono text-xs break-all">{depDetailModal.transactionId}</span></div>
                {depDetailModal.referenceId && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Approval Ref</span><span className="font-mono text-xs break-all">{depDetailModal.referenceId}</span></div>}
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Date &amp; Time</span><span>{formatKarachiDate(depDetailModal.createdAt)}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Status</span><StatusText status={depDetailModal.status} /></div>
                {depDetailModal.reviewedBy && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Reviewed By</span><span className="text-xs break-all">{depDetailModal.reviewedBy}</span></div>}
              </div>
              {depDetailModal.rejectionReason && (
                <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-xs text-light-error dark:text-red-200">
                  <strong>Rejection Reason:</strong> {depDetailModal.rejectionReason}
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                {depDetailModal.screenshotName && (
                  <Button size="sm" variant="secondary" onClick={() => openProofModal(depDetailModal)}>
                    <Eye className="w-3.5 h-3.5" /> View Screenshot
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setDepDetailModal(null)}>Close</Button>
              </div>
            </div>
          );
        })()}
      </Dialog>

      {/* Deposit Rejection Reason Modal */}
      <Dialog
        open={Boolean(depRejectModal)}
        onClose={() => { if (!depRejectBusy) setDepRejectModal(null); }}
        title="Reject Deposit Request"
        description={depRejectModal ? `No balance will be credited for ${depRejectModal.username} (${formatPKR(depRejectModal.amount)}).` : ''}
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!depRejectModal) return;
            setDepRejectBusy(true);
            try {
              await reviewDeposit(depRejectModal, 'rejected', depRejectReason.trim() || 'Payment verification failed');
              setDepRejectModal(null);
            } finally {
              setDepRejectBusy(false);
            }
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="dep-rej-reason">Rejection Reason</Label>
            <Textarea
              id="dep-rej-reason"
              required
              minLength={3}
              maxLength={240}
              rows={3}
              value={depRejectReason}
              onChange={(e) => setDepRejectReason(e.target.value)}
              placeholder="Explain why this deposit was rejected (shown to user)..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={depRejectBusy} onClick={() => setDepRejectModal(null)}>Cancel</Button>
            <Button type="submit" variant="danger" disabled={depRejectBusy}>
              {depRejectBusy ? 'Rejecting...' : 'Confirm Reject Deposit'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Admin Withdrawal Complete Details Modal (Full Unmasked Account Number) */}
      <Dialog
        open={Boolean(wdDetailModal)}
        onClose={() => setWdDetailModal(null)}
        title="Withdrawal Payout Details"
        description={wdDetailModal ? `${wdDetailModal.username} · ${wdDetailModal.methodLabel}` : ''}
      >
        {wdDetailModal && (() => {
          const usr = userByUid.get(wdDetailModal.userId);
          const payout = payoutByWdId.get(wdDetailModal.id);
          const fullName = payout?.accountHolderName || wdDetailModal.accountHolderName;
          const fullNumber = payout?.accountNumber || wdDetailModal.accountNumberMasked;
          const prevHistory = adminWithdrawals
            .filter((x) => x.userId === wdDetailModal.userId && x.id !== wdDetailModal.id)
            .slice(0, 5);
          return (
            <div className="space-y-4 text-sm">
              <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container p-3.5 space-y-1.5">
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Withdrawal ID</span><span className="font-mono text-xs break-all">{wdDetailModal.id}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">User ID</span><span className="font-mono text-xs break-all">{wdDetailModal.userId}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Username</span><span className="font-label">{wdDetailModal.username}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Mobile</span><span className="font-mono text-xs">{usr?.mobileNumber || '—'}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Email</span><span className="text-xs break-all">{usr?.email || '—'}</span></div>
                <div className="flex justify-between gap-2 pt-1.5 border-t border-light-outline-variant/60"><span className="text-light-on-surface-variant">Payment Method</span><span className="font-label">{wdDetailModal.methodLabel}</span></div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant">Account Holder</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold">{fullName}</span>
                    <button
                      type="button"
                      onClick={async () => { if (await copyTextSafe(fullName)) toast.success('Account holder name copied.'); }}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-light-outline-variant bg-white dark:bg-dark-surface-container-high text-[10px] font-label cursor-pointer"
                    >
                      <Copy className="w-2.5 h-2.5" /> Copy
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-light-on-surface-variant">Full Account No.</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-semibold break-all">{fullNumber}</span>
                    {payout?.accountNumber && (
                      <button
                        type="button"
                        onClick={async () => { if (await copyTextSafe(fullNumber)) toast.success('Full account number copied.'); }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-light-outline-variant bg-white dark:bg-dark-surface-container-high text-[10px] font-label cursor-pointer"
                      >
                        <Copy className="w-2.5 h-2.5" /> Copy
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex justify-between gap-2 pt-1.5 border-t border-light-outline-variant/60"><span className="text-light-on-surface-variant">Requested Amount</span><span className="font-mono">{formatPKR(wdDetailModal.amount)}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Withdrawal Fee</span><span className="font-mono">{formatPKR(wdDetailModal.feeAmount)}</span></div>
                <div className="flex justify-between gap-2 font-label"><span>Net Payable Amount</span><span className="font-mono text-royal-blue dark:text-sky-blue">{formatPKR(wdDetailModal.netAmount)}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Requested At (PKT)</span><span>{formatKarachiDate(wdDetailModal.createdAt)}</span></div>
                <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Status</span><StatusText status={wdDetailModal.status} /></div>
                {wdDetailModal.paymentReference && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Payment Reference</span><span className="font-mono text-xs break-all">{wdDetailModal.paymentReference}</span></div>}
                {wdDetailModal.reviewedBy && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Reviewed By</span><span className="text-xs break-all">{wdDetailModal.reviewedBy}</span></div>}
                {wdDetailModal.reviewedAt && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Reviewed At (PKT)</span><span className="text-xs">{formatKarachiDate(wdDetailModal.reviewedAt)}</span></div>}
              </div>

              {wdDetailModal.rejectionReason && (
                <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-xs text-light-error dark:text-red-200">
                  <strong>Rejection Reason:</strong> {wdDetailModal.rejectionReason}
                </div>
              )}

              {prevHistory.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-label uppercase text-light-on-surface-variant">Previous Withdrawal History ({prevHistory.length})</p>
                  <div className="space-y-1.5">
                    {prevHistory.map((h) => (
                      <div key={h.id} className="p-2 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex items-center justify-between gap-2 text-xs">
                        <span>{h.methodLabel} · {formatKarachiDate(h.createdAt)}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono">{formatPKR(h.amount)}</span>
                          <StatusText status={h.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                {wdDetailModal.receiptName && (
                  <Button size="sm" variant="secondary" onClick={() => openWdReceiptModal(wdDetailModal)}>
                    <Eye className="w-3.5 h-3.5" /> View Receipt
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setWdDetailModal(null)}>Close</Button>
              </div>
            </div>
          );
        })()}
      </Dialog>

      {/* Approve Withdrawal Modal (with optional Payment Reference & Receipt Upload) */}
      <Dialog
        open={Boolean(wdApproveModal)}
        onClose={() => { if (!wdApproveBusy && !wdReceiptBusy) setWdApproveModal(null); }}
        title="Approve Withdrawal Payout"
        description={
          wdApproveModal
            ? `Confirm actual external payout of ${formatPKR(wdApproveModal.netAmount)} net (gross ${formatPKR(wdApproveModal.amount)} already deducted) for ${wdApproveModal.username}.`
            : ''
        }
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!wdApproveModal || wdReceiptBusy) return;
            setWdApproveBusy(true);
            try {
              await reviewWithdrawal(
                wdApproveModal,
                'approved',
                wdApproveNote.trim() || 'Withdrawal approved & paid',
                {
                  paymentReference: wdPayRef.trim(),
                  ...(wdReceiptDataUrl && wdReceiptName
                    ? {
                        receipt: {
                          name: wdReceiptName,
                          dataUrl: wdReceiptDataUrl,
                          contentType: 'image/jpeg' as const,
                        },
                      }
                    : {}),
                },
              );
              setWdApproveModal(null);
            } finally {
              setWdApproveBusy(false);
            }
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="wd-payref">Payment Reference / Trx ID (Optional)</Label>
            <Input
              id="wd-payref"
              maxLength={80}
              value={wdPayRef}
              onChange={(e) => setWdPayRef(e.target.value)}
              placeholder="e.g. JC-9823412"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wd-receipt-file">Upload Payment Receipt (Optional)</Label>
            <input
              id="wd-receipt-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="block w-full text-xs text-light-on-surface-variant file:mr-3 file:rounded-md file:border-0 file:bg-light-secondary-container file:px-3 file:py-1.5 file:text-xs file:font-label file:text-royal-blue cursor-pointer"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) {
                  setWdReceiptName('');
                  setWdReceiptDataUrl('');
                  return;
                }
                setWdReceiptBusy(true);
                try {
                  const compressed = await compressScreenshotToDataUrl(file);
                  setWdReceiptName(file.name.slice(0, 120));
                  setWdReceiptDataUrl(compressed.dataUrl);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Could not process receipt image.');
                  setWdReceiptName('');
                  setWdReceiptDataUrl('');
                } finally {
                  setWdReceiptBusy(false);
                }
              }}
            />
            {wdReceiptBusy && <p className="text-xs text-royal-blue">Compressing receipt...</p>}
            {wdReceiptName && !wdReceiptBusy && <p className="text-xs text-emerald-700 dark:text-emerald-300">Attached: {wdReceiptName}</p>}
          </div>
          <div className="space-y-1">
            <Label htmlFor="wd-app-note">Admin Note (Optional)</Label>
            <Input
              id="wd-app-note"
              maxLength={240}
              value={wdApproveNote}
              onChange={(e) => setWdApproveNote(e.target.value)}
              placeholder="External payout verified"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={wdApproveBusy} onClick={() => setWdApproveModal(null)}>Cancel</Button>
            <Button type="submit" disabled={wdApproveBusy || wdReceiptBusy}>
              {wdApproveBusy ? 'Approving...' : 'Confirm Approve Withdrawal'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Reject Withdrawal & Refund Modal */}
      <Dialog
        open={Boolean(wdRejectModal)}
        onClose={() => { if (!wdRejectBusy) setWdRejectModal(null); }}
        title="Reject Withdrawal & Refund Balance"
        description={wdRejectModal ? `Full reserved amount of ${formatPKR(wdRejectModal.amount)} will be automatically refunded to ${wdRejectModal.username}'s wallet.` : ''}
      >
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!wdRejectModal) return;
            setWdRejectBusy(true);
            try {
              await reviewWithdrawal(wdRejectModal, 'rejected', wdRejectReason.trim() || 'Rejected by admin — refunded');
              setWdRejectModal(null);
            } finally {
              setWdRejectBusy(false);
            }
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="wd-rej-reason">Rejection Reason</Label>
            <Textarea
              id="wd-rej-reason"
              required
              minLength={3}
              maxLength={240}
              rows={3}
              value={wdRejectReason}
              onChange={(e) => setWdRejectReason(e.target.value)}
              placeholder="Explain why this withdrawal is rejected (shown to user)..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={wdRejectBusy} onClick={() => setWdRejectModal(null)}>Cancel</Button>
            <Button type="submit" variant="danger" disabled={wdRejectBusy}>
              {wdRejectBusy ? 'Refunding...' : 'Reject & Refund Amount'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Admin Withdrawal Receipt Viewer */}
      <Dialog
        open={Boolean(wdReceiptModal)}
        onClose={() => setWdReceiptModal(null)}
        title="Withdrawal Payment Receipt"
      >
        {wdReceiptModal && (
          <div className="space-y-4">
            <div className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container dark:bg-dark-surface-container p-3 flex items-center justify-center min-h-[200px]">
              {wdReceiptModal.loading ? (
                <p className="text-sm text-light-on-surface-variant">Loading receipt...</p>
              ) : wdReceiptModal.receipt ? (
                <img
                  src={wdReceiptModal.receipt.dataUrl}
                  alt="Withdrawal payout receipt"
                  className="max-h-[60vh] w-auto max-w-full rounded-lg object-contain"
                />
              ) : (
                <p className="text-sm text-light-on-surface-variant">{wdReceiptModal.error}</p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              {wdReceiptModal.receipt && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = wdReceiptModal.receipt!.dataUrl;
                    a.download = `${sanitizeFilename(wdReceiptModal.wd.id, 'receipt')}.jpg`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  }}
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setWdReceiptModal(null)}>Close</Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Admin Transaction Details Modal */}
      <Dialog
        open={Boolean(txDetailModal)}
        onClose={() => setTxDetailModal(null)}
        title="Transaction Details"
        description={txDetailModal?.title}
      >
        {txDetailModal && (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Transaction ID</span><span className="font-mono text-xs break-all">{txDetailModal.id}</span></div>
            <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">User ID</span><span className="font-mono text-xs break-all">{txDetailModal.userId}</span></div>
            <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Type</span><span className="capitalize">{txDetailModal.type.replace(/_/g, ' ')}</span></div>
            <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Reference</span><span className="font-mono text-xs break-all">{txDetailModal.reference}</span></div>
            <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Amount</span><span className="font-mono font-semibold">{formatPKR(txDetailModal.amount)}</span></div>
            {typeof txDetailModal.previousBalance === 'number' && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Previous Balance</span><span className="font-mono">{formatPKR(txDetailModal.previousBalance)}</span></div>}
            {typeof txDetailModal.updatedBalance === 'number' && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Updated Balance</span><span className="font-mono">{formatPKR(txDetailModal.updatedBalance)}</span></div>}
            {txDetailModal.paymentMethod && <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Payment Method</span><span>{txDetailModal.paymentMethod}</span></div>}
            <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Status</span><StatusText status={txDetailModal.status} /></div>
            <div className="flex justify-between gap-2"><span className="text-light-on-surface-variant">Date &amp; Time (PKT)</span><span>{formatKarachiDate(txDetailModal.createdAt)}</span></div>
            {txDetailModal.note && <div className="pt-2 border-t border-light-outline-variant/60"><p className="text-xs text-light-on-surface-variant">Description</p><p>{txDetailModal.note}</p></div>}
            {txDetailModal.rejectionReason && (
              <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-xs text-light-error dark:text-red-200">
                <strong>Rejection Reason:</strong> {txDetailModal.rejectionReason}
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
};
