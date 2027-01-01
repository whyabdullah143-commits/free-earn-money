import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eye,
  Gift,
  Layers,
  Lock,
  Mail,
  MessageSquare,
  Moon,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/src/context/AppContext';
import { DEFAULT_FAQS, PLAN_STARTER_SRC, WALLET_HERO_SRC } from '@/src/data/defaults';
import {
  compressScreenshotToDataUrl,
  copyTextSafe,
  formatKarachiDate,
  formatKarachiDay,
  formatKarachiDayKey,
  formatPKR,
  getNextClaimTimestamp,
  safeUrl,
  sanitizeFilename,
  toEpochMs,
} from '@/src/lib/utils';
import type { AnimationMode, TransactionRecord, WithdrawalReceiptRecord, WithdrawalRecord } from '@/src/types';
import { AnimatedBalance } from '@/src/components/AnimatedCounter';
import { KycVerificationSection } from '@/src/components/KycVerificationSection';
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

// ─── 1. Dashboard View ────────────────────────────────────────────────────────
export const DashboardView: React.FC = () => {
  const {
    wallet,
    userPlans,
    withdrawals,
    transactions,
    earnings,
    announcements,
    kycStatus,
    openProfileVerification,
    setRoute,
  } = useApp();

  const activePlan = userPlans.find((up) => up.status === 'active');
  const pendingWithdrawals = withdrawals
    .filter((w) => w.status === 'pending' || w.status === 'approved')
    .reduce((sum, w) => sum + w.amount, 0);
  const activeAnnouncement = announcements.find((a) => a.active);

  const chartData = useMemo(() => {
    if (earnings.length === 0) {
      return [
        { day: 'Day 1', amount: 0 },
        { day: 'Day 2', amount: 0 },
        { day: 'Day 3', amount: 0 },
        { day: 'Day 4', amount: 0 },
        { day: 'Day 5', amount: 0 },
        { day: 'Day 6', amount: 0 },
      ];
    }
    return earnings.slice(-10).map((e, idx) => ({
      day: `Claim ${idx + 1}`,
      amount: e.amount,
    }));
  }, [earnings]);

  return (
    <div className="flex flex-col gap-6">
      {kycStatus !== 'verified' && (
        <div
          className={`rounded-xl border px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm ${
            kycStatus === 'pending'
              ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-300 dark:border-orange-800 text-orange-950 dark:text-orange-100'
              : kycStatus === 'rejected'
              ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-950 dark:text-red-100'
              : 'bg-light-secondary-container/70 dark:bg-dark-secondary-container/60 border-royal-blue/30 text-light-on-secondary-container dark:text-blue-100'
          }`}
        >
          <div className="min-w-0">
            <span className="font-label mr-2">
              {kycStatus === 'pending'
                ? 'Verification Under Review:'
                : kycStatus === 'rejected'
                ? 'Verification Rejected:'
                : 'Account Unverified:'}
            </span>
            <span className="text-xs sm:text-sm">
              {kycStatus === 'pending'
                ? 'Your identity verification request is currently under review by an administrator.'
                : kycStatus === 'rejected'
                ? 'Your request was rejected. Review the reason and resubmit to activate plans.'
                : 'Verify your identity to activate earning plans and unlock eligible features.'}
            </span>
          </div>
          <Button size="sm" variant={kycStatus === 'pending' ? 'outline' : 'primary'} onClick={openProfileVerification}>
            {kycStatus === 'pending' ? 'View Status' : kycStatus === 'rejected' ? 'Resubmit Verification' : 'Verify Now'}
          </Button>
        </div>
      )}

      {activeAnnouncement && (
        <div className="rounded-xl bg-light-secondary-container dark:bg-dark-secondary-container/70 border border-royal-blue/25 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm text-light-on-secondary-container dark:text-blue-100">
          <div>
            <span className="font-label mr-2">{activeAnnouncement.title}:</span>
            <span>{activeAnnouncement.message}</span>
          </div>
          <StatusText status={activeAnnouncement.severity} />
        </div>
      )}

      {/* Hero Wallet Summary */}
      <section className="lg-hero-glass lg-glow-border rounded-2xl bg-gradient-to-br from-admin-navy via-light-primary to-royal-blue p-5 sm:p-8 text-white grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
        <div className="lg:col-span-8 flex flex-col gap-3">
          <span className="inline-flex w-fit items-center gap-1.5 px-3 py-1 rounded-full bg-admin-navy/50 border border-white/30 text-xs font-label">
            PKR Wallet · Live Balance
          </span>
          <p className="text-body-sm text-white/80">Total Combined Balance</p>
          <p className="font-display text-display-lg-mobile sm:text-display-lg">
            <AnimatedBalance value={wallet?.totalBalance ?? 0} />
          </p>
          <p className="text-body-sm text-white/85">
            Available: <span className="font-mono">{formatPKR(wallet?.availableBalance ?? 0)}</span> · Reserved:{' '}
            <span className="font-mono">{formatPKR(wallet?.reservedBalance ?? 0)}</span> · Bonus:{' '}
            <span className="font-mono">{formatPKR(wallet?.bonusBalance ?? 0)}</span>
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 sm:gap-3 pt-2">
            <Button variant="white" className="w-full sm:w-auto justify-center" onClick={() => setRoute('deposit')}>
              <ArrowDownLeft className="w-4 h-4" />
              Deposit
            </Button>
            <Button
              variant="outline"
              className="w-full sm:w-auto justify-center bg-admin-navy/45 border-white/40 text-white hover:bg-admin-navy/70"
              onClick={() => setRoute('withdrawal')}
            >
              <ArrowUpRight className="w-4 h-4" />
              Withdraw
            </Button>
            <Button
              variant="outline"
              className="w-full sm:w-auto justify-center bg-transparent border-white/30 text-white hover:bg-white/10"
              onClick={() => setRoute('plans')}
            >
              <Layers className="w-4 h-4" />
              View Plans
            </Button>
          </div>
        </div>
        <div className="lg:col-span-4 flex items-center justify-center">
          <img
            src={WALLET_HERO_SRC}
            alt="3D Digital Wallet"
            className="w-48 h-48 rounded-xl object-cover border border-white/30 shadow-2xl float-3d"
            referrerPolicy="no-referrer"
          />
        </div>
      </section>

      {/* Database-backed KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Deposit', value: wallet?.totalDeposit ?? 0, hint: 'Approved deposits' },
          { label: 'Total Withdrawal', value: wallet?.totalWithdrawal ?? 0, hint: 'Completed payouts' },
          { label: "Today's Earnings", value: wallet?.todaysEarnings ?? 0, hint: 'Daily claims today' },
          { label: 'Total Earnings', value: wallet?.totalEarnings ?? 0, hint: 'Cumulative earnings' },
          { label: 'Pending Withdrawals', value: pendingWithdrawals, hint: 'Reserved in ledger' },
          { label: 'Signup Bonus Credit', value: wallet?.bonusBalance ?? 0, hint: 'Promotional bonus bucket' },
          { label: 'Referral Earnings', value: wallet?.referralEarnings ?? 0, hint: 'Referral rewards tracker' },
        ].map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
          >
            <Card data-tilt="true" className="p-5 flex flex-col gap-1 h-full">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {kpi.label}
              </span>
              <p className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                <AnimatedBalance value={kpi.value} />
              </p>
              <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {kpi.hint}
              </span>
            </Card>
          </motion.div>
        ))}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <Card data-tilt="true" className="p-5 flex flex-col gap-1 h-full">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Active Plans
            </span>
            <p className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {activePlan ? 1 : 0}
            </p>
            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {activePlan
                ? getNextClaimTimestamp(activePlan) > Date.now()
                  ? `Next claim: ${formatKarachiDate(new Date(getNextClaimTimestamp(activePlan)))}`
                  : 'Daily claim ready!'
                : 'No active plan'}
            </span>
          </Card>
        </motion.div>
      </section>

      {/* Chart & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-headline text-headline-sm">Earnings Trend</h3>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Live daily claim records (PKR)
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setRoute('earnings')}>
              Earnings center
            </Button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="femFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  formatter={(v) => [formatPKR(Number(v ?? 0)), 'Daily Claim']}
                  contentStyle={{ borderRadius: 10, border: '1px solid #CBD5E1' }}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#femFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-headline text-headline-sm">Recent Transactions</h3>
            <Button variant="ghost" size="sm" onClick={() => setRoute('transactions')}>
              View all
            </Button>
          </div>
          <div className="space-y-3">
            {transactions.length === 0 ? (
              <p className="py-10 text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No transactions recorded yet.
              </p>
            ) : (
              transactions.slice(0, 5).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-2 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-label truncate">{tx.title}</p>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {formatKarachiDate(tx.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-mono tabular-nums ${
                        tx.direction === 'credit'
                          ? 'text-success dark:text-emerald-300'
                          : 'text-light-error dark:text-red-300'
                      }`}
                    >
                      {tx.direction === 'credit' ? '+' : '-'}
                      {formatPKR(tx.amount)}
                    </p>
                    <StatusText status={tx.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

// ─── 2. Wallet View ───────────────────────────────────────────────────────────
export const WalletView: React.FC = () => {
  const { wallet, ledger, setRoute } = useApp();

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl bg-light-secondary-container dark:bg-dark-secondary-container/70 border border-royal-blue/25 p-4 flex items-start gap-3 text-sm text-light-on-secondary-container dark:text-blue-100">
        <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-royal-blue dark:text-sky-blue" />
        <p>
          <strong>Segregated Wallet Accounting:</strong> Promotional signup bonus credits (Rs. 50.00), deposits, plan earnings, and reserved withdrawal amounts are tracked as separate immutable entries in your wallet ledger.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card data-tilt="true" className="p-5 space-y-1">
          <span className="text-xs font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Combined Total Balance
          </span>
          <p className="font-headline text-headline-md">
            <AnimatedBalance value={wallet?.totalBalance ?? 0} />
          </p>
        </Card>
        <Card data-tilt="true" className="p-5 space-y-1">
          <span className="text-xs font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Total Deposits
          </span>
          <p className="font-headline text-headline-md">
            <AnimatedBalance value={wallet?.totalDeposit ?? 0} />
          </p>
        </Card>
        <Card data-tilt="true" className="p-5 space-y-1">
          <span className="text-xs font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Promotional Bonus Bucket
          </span>
          <p className="font-headline text-headline-md">
            <AnimatedBalance value={wallet?.bonusBalance ?? 0} />
          </p>
        </Card>
        <Card data-tilt="true" className="p-5 space-y-1">
          <span className="text-xs font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Reserved Balance
          </span>
          <p className="font-headline text-headline-md">
            <AnimatedBalance value={wallet?.reservedBalance ?? 0} />
          </p>
          <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-1">
            <Lock className="w-3 h-3" /> Pending withdrawals
          </span>
        </Card>
      </section>

      <div className="flex flex-wrap gap-3">
        <Button onClick={() => setRoute('deposit')}>
          <ArrowDownLeft className="w-4 h-4" /> Submit Deposit
        </Button>
        <Button variant="secondary" onClick={() => setRoute('withdrawal')}>
          <ArrowUpRight className="w-4 h-4" /> Request Withdrawal
        </Button>
      </div>

      <Card className="p-4 sm:p-6 space-y-4 overflow-hidden">
        <h3 className="font-headline text-headline-sm">Immutable Wallet Ledger</h3>
        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <th className="py-3 pr-4">Date (PKT)</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Bucket</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 pl-4 text-right">Balance After</th>
              </tr>
            </thead>
            <tbody>
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No ledger entries yet.
                  </td>
                </tr>
              ) : (
                ledger.map((entry) => (
                  <tr key={entry.id} className="border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-sm">
                    <td className="py-3 pr-4 whitespace-nowrap">{formatKarachiDate(entry.createdAt)}</td>
                    <td className="py-3 px-4 capitalize">{entry.entryType.replace(/_/g, ' ')}</td>
                    <td className="py-3 px-4 capitalize">{entry.bucket === 'simulated' ? 'Main' : entry.bucket}</td>
                    <td className="py-3 px-4 max-w-xs truncate">{entry.reason}</td>
                    <td className={`py-3 px-4 text-right font-mono tabular-nums ${entry.amount >= 0 ? 'text-success dark:text-emerald-300' : 'text-light-error dark:text-red-300'}`}>
                      {entry.amount >= 0 ? '+' : ''}
                      {formatPKR(entry.amount)}
                    </td>
                    <td className="py-3 pl-4 text-right font-mono tabular-nums">
                      {formatPKR(entry.balanceAfter)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

// ─── 3. Plans View ────────────────────────────────────────────────────────────
export const PlansView: React.FC = () => {
  const { plans, userPlans, wallet, purchaseDemoPlan, kycStatus, openProfileVerification, setRoute } = useApp();
  const [confirmPlan, setConfirmPlan] = useState<typeof plans[0] | null>(null);
  const [verifyPromptOpen, setVerifyPromptOpen] = useState(false);
  const [flippedPlanId, setFlippedPlanId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handlePlanSelect = (plan: typeof plans[0]) => {
    if (kycStatus !== 'verified') {
      setVerifyPromptOpen(true);
      return;
    }
    setConfirmPlan(plan);
  };

  const activeUserPlan = userPlans.find((u) => u.status === 'active');
  const pastUserPlans = useMemo(
    () =>
      userPlans
        .filter((u) => u.status !== 'active')
        .sort((a, b) => toEpochMs(b.replacedAt || b.updatedAt || b.createdAt) - toEpochMs(a.replacedAt || a.updatedAt || a.createdAt)),
    [userPlans],
  );
  const isReplacing = Boolean(activeUserPlan && confirmPlan && activeUserPlan.planId !== confirmPlan.id);

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl bg-light-secondary-container dark:bg-dark-secondary-container/70 border border-royal-blue/25 p-4 text-sm text-light-on-secondary-container dark:text-blue-100">
        <strong>Single Active Plan Rule:</strong> You can have only <strong>one active earning plan</strong> at a time. Purchasing a new plan replaces your previous plan after confirmation, stops future earnings on the old plan, preserves your history, and starts a fresh <strong>24-hour</strong> claim timer on the dedicated <strong>Earnings</strong> page.
      </div>

      {activeUserPlan && (
        <Card className="p-5 sm:p-6 border-2 border-royal-blue/40 bg-light-surface-container-lowest dark:bg-dark-surface-container-low space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-label text-light-primary dark:text-sky-blue">
                Current Active Plan (v{activeUserPlan.planVersion}) · Active Count: 1
              </span>
              <h3 className="font-headline text-headline-md">{activeUserPlan.planName}</h3>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Claimed {activeUserPlan.claimedDays} / {activeUserPlan.durationDays} days · Daily earning:{' '}
                <span className="font-mono">{formatPKR(activeUserPlan.dailyEarning)}</span> · Total claimed:{' '}
                <span className="font-mono">{formatPKR(activeUserPlan.totalClaimedAmount)}</span>
              </p>
            </div>
            <Button
              className="w-full sm:w-auto justify-center"
              onClick={() => setRoute('earnings')}
            >
              <Clock className="w-4 h-4" />
              Open Earnings &amp; Claim
            </Button>
          </div>
          <div className="w-full h-3 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden p-0.5">
            <div
              className="lg-progress-bar h-full rounded-full transition-all duration-700 ease-out"
              style={{
                width: `${Math.min(100, (activeUserPlan.claimedDays / Math.max(1, activeUserPlan.durationDays)) * 100)}%`,
              }}
            />
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>Start: {formatKarachiDay(activeUserPlan.startDate)}</span>
            <span>End: {formatKarachiDay(activeUserPlan.endDate)}</span>
            <span>Next Eligible: {formatKarachiDate(new Date(getNextClaimTimestamp(activeUserPlan)))}</span>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plans.filter((p) => p.status === 'active').map((plan) => {
          const isCurrentActive = activeUserPlan?.planId === plan.id;
          const canReplace = Boolean(activeUserPlan && !isCurrentActive);
          const isFlipped = flippedPlanId === plan.id;
          return (
            <div key={plan.id} className="lg-flip-scene">
              <div className="lg-flip-inner h-full" data-flipped={isFlipped ? 'true' : 'false'}>
                {/* Front Face */}
                <Card data-tilt="true" className="lg-flip-face overflow-hidden flex flex-col h-full">
                  <div className="aspect-[4/3] bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                    <img
                      src={safeUrl(plan.imageUrl) || PLAN_STARTER_SRC}
                      alt={plan.name}
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-headline text-headline-sm">{plan.name}</h3>
                        <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Plan Catalog · Version {plan.version}
                        </p>
                      </div>
                      <StatusText status={isCurrentActive ? 'active' : 'open'} />
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container p-3">
                        <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Plan Price
                        </span>
                        <p className="font-mono font-semibold tabular-nums">{formatPKR(plan.price)}</p>
                      </div>
                      <div className="rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container p-3">
                        <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Daily Earning
                        </span>
                        <p className="font-mono font-semibold tabular-nums">{formatPKR(plan.dailyEarning)}</p>
                      </div>
                      <div className="rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container p-3">
                        <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Duration
                        </span>
                        <p className="font-mono font-semibold tabular-nums">{plan.durationDays} days</p>
                      </div>
                      <div className="rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container p-3">
                        <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Total Payout
                        </span>
                        <p className="font-mono font-semibold tabular-nums">{formatPKR(plan.totalPayout)}</p>
                      </div>
                    </div>

                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant flex-1 line-clamp-2">
                      {plan.disclosedTerms}
                    </p>

                    <div className="flex gap-2">
                      <Button
                        disabled={isCurrentActive}
                        onClick={() => handlePlanSelect(plan)}
                        className="flex-1"
                      >
                        {isCurrentActive
                          ? 'Active Now'
                          : canReplace
                          ? `Replace (${formatPKR(plan.price)})`
                          : `Activate (${formatPKR(plan.price)})`}
                      </Button>
                      <Button
                        variant="outline"
                        size="md"
                        aria-label={`View full terms for ${plan.name}`}
                        onClick={() => setFlippedPlanId(isFlipped ? null : plan.id)}
                      >
                        Terms
                      </Button>
                    </div>
                  </div>
                </Card>

                {/* Back Face (3D Flip Terms Summary) */}
                <Card className="lg-flip-back p-6 flex flex-col justify-between gap-4 bg-gradient-to-br from-light-surface-container-lowest/95 to-light-secondary-container/60 dark:from-dark-surface-container-low/95 dark:to-dark-secondary-container/40">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-label text-light-primary dark:text-sky-blue">
                          Plan Breakdown · v{plan.version}
                        </span>
                        <h3 className="font-headline text-headline-sm">{plan.name}</h3>
                      </div>
                      <StatusText status={isCurrentActive ? 'active' : 'open'} />
                    </div>
                    <div className="space-y-2 text-sm border-y border-light-outline-variant/50 dark:border-dark-outline-variant/60 py-3">
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Activation Price</span>
                        <span className="font-mono font-semibold tabular-nums">{formatPKR(plan.price)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Daily Claim</span>
                        <span className="font-mono font-semibold tabular-nums">{formatPKR(plan.dailyEarning)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Total Payout ({plan.durationDays}d)</span>
                        <span className="font-mono font-semibold tabular-nums text-success dark:text-emerald-300">{formatPKR(plan.totalPayout)}</span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-label text-light-on-surface dark:text-dark-on-surface">
                        Disclosed Terms
                      </p>
                      <p className="text-xs leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {plan.disclosedTerms}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      disabled={isCurrentActive}
                      onClick={() => handlePlanSelect(plan)}
                      className="flex-1"
                    >
                      {isCurrentActive
                        ? 'Active Now'
                        : canReplace
                        ? `Replace (${formatPKR(plan.price)})`
                        : `Activate (${formatPKR(plan.price)})`}
                    </Button>
                    <Button variant="secondary" onClick={() => setFlippedPlanId(null)}>
                      Back
                    </Button>
                  </div>
                </Card>
              </div>
            </div>
          );
        })}
      </div>

      {pastUserPlans.length > 0 && (
        <Card className="p-4 sm:p-6 space-y-4">
          <h3 className="font-headline text-headline-sm">Previous Plan History ({pastUserPlans.length})</h3>
          <div className="space-y-2.5">
            {pastUserPlans.map((up) => (
              <div
                key={up.id}
                className="p-3.5 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-label">
                    {up.planName}{' '}
                    <span className="text-xs font-mono text-light-on-surface-variant">(v{up.planVersion})</span>
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Started {formatKarachiDay(up.startDate)} · Claimed {up.claimedDays}/{up.durationDays} days · Earned {formatPKR(up.totalClaimedAmount)}
                  </p>
                  {up.status === 'replaced' && (
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                      Replaced by <strong>{up.replacedByPlanName || 'a newer plan'}</strong>
                      {up.replacedAt ? ` on ${formatKarachiDate(up.replacedAt)}` : ''}
                    </p>
                  )}
                </div>
                <StatusText status={up.status} />
              </div>
            ))}
          </div>
        </Card>
      )}

      <Dialog
        open={!!confirmPlan}
        onClose={() => {
          if (!busy) setConfirmPlan(null);
        }}
        title={isReplacing ? `Replace ${activeUserPlan?.planName} with ${confirmPlan?.name}?` : `Activate ${confirmPlan?.name || ''}?`}
        description={`Available balance: ${formatPKR(wallet?.availableBalance ?? 0)} · Required: ${formatPKR(confirmPlan?.price ?? 0)}.`}
      >
        {isReplacing ? (
          <div className="space-y-3 mb-5 text-sm">
            <div className="rounded-xl border border-orange-300 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 p-3.5 text-orange-950 dark:text-orange-100">
              Replacing your current plan will deactivate its future earnings. Only your newly activated plan will generate new earnings. Please review the applicable refund and previously accrued earnings conditions before continuing.
            </div>
            <div className="rounded-lg bg-light-surface-container dark:bg-dark-surface-container p-3 text-xs space-y-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <p><strong>Current Plan:</strong> {activeUserPlan?.planName} (will be marked <em>Replaced</em>)</p>
              <p><strong>New Plan:</strong> {confirmPlan?.name} ({formatPKR(confirmPlan?.dailyEarning ?? 0)}/day for {confirmPlan?.durationDays} days)</p>
              <p><strong>Refund Policy:</strong> Previously paid activation amount for {activeUserPlan?.planName} is non-refundable once activated.</p>
              <p><strong>Claimed Earnings:</strong> All {formatPKR(activeUserPlan?.totalClaimedAmount ?? 0)} already claimed stays safely in your wallet.</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-4">
            {confirmPlan?.disclosedTerms}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => setConfirmPlan(null)}>
            Cancel
          </Button>
          <Button
            disabled={busy}
            onClick={async () => {
              if (!confirmPlan) return;
              setBusy(true);
              try {
                const ok = await purchaseDemoPlan(confirmPlan);
                if (ok) setConfirmPlan(null);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Activating...' : 'Confirm & Activate New Plan'}
          </Button>
        </div>
      </Dialog>

      <Dialog
        open={verifyPromptOpen}
        onClose={() => setVerifyPromptOpen(false)}
        title="Account Verification Required"
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {kycStatus === 'pending'
              ? 'Your account verification is currently under review.'
              : 'You must verify your account before purchasing or activating an earning plan.'}
          </p>
          <div className="flex justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setVerifyPromptOpen(false)}>
              Cancel
            </Button>
            {kycStatus !== 'pending' && (
              <Button
                onClick={() => {
                  setVerifyPromptOpen(false);
                  openProfileVerification();
                }}
              >
                Verify Account
              </Button>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
};

function buildQuickAmounts(minAmount: number, maxAmount: number): number[] {
  const min = Math.max(1, Math.round(minAmount));
  const max = Math.max(min, Math.round(maxAmount));
  if (min === max) return [min];

  const candidateSets = [
    [min, min * 5, min * 10, min * 50],
    [min, min * 2, min * 5, min * 10],
    [min, min * 2, min * 3, min * 4],
  ];

  let picks: number[] = [];
  for (const set of candidateSets) {
    const valid = Array.from(new Set(set.filter((v) => v >= min && v <= max))).sort((a, b) => a - b);
    if (valid.length >= 4) {
      picks = valid.slice(0, 4);
      break;
    }
    if (valid.length > picks.length) {
      picks = valid;
    }
  }

  if (picks.length < 4 && !picks.includes(max)) {
    picks = Array.from(new Set([...picks, max])).sort((a, b) => a - b).slice(0, 4);
  }
  return picks;
}

const ALLOWED_PROOF_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_PROOF_BYTES = 10 * 1024 * 1024;

// ─── 4. Deposit View ──────────────────────────────────────────────────────────
export const DepositView: React.FC = () => {
  const { paymentMethods, deposits, settings, submitDeposit } = useApp();
  const depMethods = paymentMethods.filter((m) => m.kind === 'deposit' && m.enabled);
  const [selectedId, setSelectedId] = useState(depMethods[0]?.id || '');
  const selectedMethod = depMethods.find((m) => m.id === selectedId) || depMethods[0];
  const effectiveMinDep = Math.max(
    1,
    selectedMethod && selectedMethod.minAmount > 0 ? selectedMethod.minAmount : settings.minDeposit || 1,
  );
  const effectiveMaxDep = Math.max(
    effectiveMinDep,
    selectedMethod && selectedMethod.maxAmount > 0 ? selectedMethod.maxAmount : 10000000,
  );
  const [amount, setAmount] = useState(() => String(effectiveMinDep));
  const [txId, setTxId] = useState('');
  const [screenshotName, setScreenshotName] = useState('');
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [screenshotDataUrl, setScreenshotDataUrl] = useState('');
  const [screenshotContentType, setScreenshotContentType] = useState<'image/jpeg' | 'image/webp' | 'image/png'>('image/jpeg');
  const [compressingProof, setCompressingProof] = useState(false);
  const [screenshotError, setScreenshotError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevMinRef = useRef<number>(effectiveMinDep);
  const prevMethodRef = useRef<string>(selectedMethod?.id || '');

  const quickAmounts = useMemo(
    () => buildQuickAmounts(effectiveMinDep, effectiveMaxDep),
    [effectiveMinDep, effectiveMaxDep],
  );

  useEffect(() => {
    if (depMethods.length > 0 && !depMethods.some((m) => m.id === selectedId)) {
      setSelectedId(depMethods[0].id);
    }
  }, [depMethods, selectedId]);

  useEffect(() => {
    const methodId = selectedMethod?.id || '';
    const methodChanged = prevMethodRef.current !== methodId;
    const minChanged = prevMinRef.current !== effectiveMinDep;
    const n = Number(amount);
    if (
      methodChanged ||
      minChanged ||
      !Number.isFinite(n) ||
      n < effectiveMinDep ||
      n > effectiveMaxDep
    ) {
      setAmount(String(effectiveMinDep));
    }
    prevMethodRef.current = methodId;
    prevMinRef.current = effectiveMinDep;
  }, [effectiveMinDep, effectiveMaxDep, selectedMethod?.id]);

  useEffect(() => {
    return () => {
      if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
    };
  }, [screenshotPreview]);

  const clearScreenshot = () => {
    if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
    setScreenshotPreview('');
    setScreenshotName('');
    setScreenshotDataUrl('');
    setScreenshotContentType('image/jpeg');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      clearScreenshot();
      return;
    }
    if (!ALLOWED_PROOF_TYPES.includes(file.type)) {
      clearScreenshot();
      const msg = 'Only PNG, JPG, or WebP screenshot images are allowed.';
      setScreenshotError(msg);
      toast.error(msg);
      return;
    }
    if (file.size <= 0 || file.size > MAX_PROOF_BYTES) {
      clearScreenshot();
      const msg = 'Screenshot file size must be between 1 KB and 10 MB.';
      setScreenshotError(msg);
      toast.error(msg);
      return;
    }
    setCompressingProof(true);
    setScreenshotError('');
    try {
      const compressed = await compressScreenshotToDataUrl(file);
      if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
      setScreenshotName(file.name.trim().slice(0, 120));
      setScreenshotPreview(URL.createObjectURL(file));
      setScreenshotDataUrl(compressed.dataUrl);
      setScreenshotContentType(compressed.contentType);
    } catch (err) {
      clearScreenshot();
      const msg = err instanceof Error ? err.message : 'Could not process the selected screenshot.';
      setScreenshotError(msg);
      toast.error(msg);
    } finally {
      setCompressingProof(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMethod) return;
    if (compressingProof) {
      toast.info('Please wait while your screenshot finishes processing.');
      return;
    }
    if (!screenshotName.trim() || !screenshotDataUrl) {
      const msg = 'Payment screenshot upload is required before submitting.';
      setScreenshotError(msg);
      toast.error(msg);
      return;
    }
    setBusy(true);
    try {
      const ok = await submitDeposit({
        method: selectedMethod,
        amount: Number(amount),
        transactionId: txId,
        screenshotName: screenshotName.trim(),
        screenshotDataUrl,
        screenshotContentType,
      });
      if (ok) {
        setTxId('');
        clearScreenshot();
        setScreenshotError('');
        setAmount(String(effectiveMinDep));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl bg-light-secondary-container dark:bg-dark-secondary-container/70 border border-royal-blue/25 p-4 flex items-start gap-3 text-sm text-light-on-secondary-container dark:text-blue-100">
        <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-royal-blue dark:text-sky-blue" />
        <p>
          <strong>Manual Verification:</strong> Select a payment method, enter your unique Transaction ID, upload your payment screenshot, and submit your request. Limits ({selectedMethod?.label || 'Deposit'}): <strong>{formatPKR(effectiveMinDep)} – {formatPKR(effectiveMaxDep)}</strong>. Balances update once verified by Admin.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-4 sm:p-6 space-y-5">
          <h3 className="font-headline text-headline-sm">Submit Deposit Request</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Payment Method</Label>
              {depMethods.length === 0 ? (
                <p className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                  No deposit methods are currently enabled. Please contact support.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {depMethods.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedId(m.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selectedMethod?.id === m.id
                          ? 'border-royal-blue bg-light-secondary-container/60 dark:bg-dark-secondary-container/60'
                          : 'border-light-outline-variant/60 dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                      }`}
                    >
                      <p className="font-label text-sm">{m.label}</p>
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {formatPKR(m.minAmount)} – {formatPKR(m.maxAmount)}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedMethod && (
              <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container p-4 flex items-center justify-between gap-3">
                <div className="text-sm space-y-0.5 min-w-0">
                  <p className="text-[11px] font-label uppercase text-royal-blue dark:text-sky-blue">
                    {selectedMethod.label} · {formatPKR(selectedMethod.minAmount)} – {formatPKR(selectedMethod.maxAmount)}
                  </p>
                  <p className="font-label truncate">Name: {selectedMethod.accountTitle}</p>
                  <p className="font-mono text-mono-md break-all">Number: {selectedMethod.accountNumber}</p>
                  {selectedMethod.processingTime && (
                    <p className="text-xs text-royal-blue dark:text-sky-blue">
                      Processing Time: {selectedMethod.processingTime}
                    </p>
                  )}
                  {selectedMethod.instructions && (
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      {selectedMethod.instructions}
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  aria-label="Copy receiving account number"
                  onClick={async () => {
                    const ok = await copyTextSafe(selectedMethod.accountNumber);
                    if (ok) toast.success('Receiving account number copied.');
                    else toast.error('Copy blocked by browser. Please copy manually.');
                  }}
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="dep-amount">Amount (PKR)</Label>
                <span className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Min {formatPKR(effectiveMinDep)} · Max {formatPKR(effectiveMaxDep)}
                </span>
              </div>
              <Input
                id="dep-amount"
                type="number"
                min={effectiveMinDep}
                max={effectiveMaxDep}
                step="1"
                required
                placeholder={String(effectiveMinDep)}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <div className="flex flex-wrap gap-2 pt-1">
                {quickAmounts.map((v) => {
                  const isActive = Number(amount) === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAmount(String(v))}
                      className={`px-3 py-1 rounded-md text-xs font-label border transition-colors cursor-pointer ${
                        isActive
                          ? 'border-royal-blue bg-light-secondary-container/80 text-light-primary dark:bg-dark-secondary-container/80 dark:text-sky-blue'
                          : 'border-transparent bg-light-surface-container dark:bg-dark-surface-container hover:bg-light-surface-container-high'
                      }`}
                    >
                      Rs. {v.toLocaleString('en-PK')}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dep-txid">Transaction ID (Unique Reference)</Label>
              <Input
                id="dep-txid"
                required
                placeholder="TRX-104829"
                value={txId}
                onChange={(e) => setTxId(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dep-file">
                Payment Screenshot (Required) <span className="text-light-error dark:text-red-400">*</span>
              </Label>
              <div
                className={`flex items-center justify-between gap-2 rounded-md border border-dashed px-4 py-3 text-sm transition-colors ${
                  screenshotError
                    ? 'border-light-error dark:border-red-400 bg-red-50/40 dark:bg-red-950/20'
                    : screenshotName
                    ? 'border-royal-blue bg-light-secondary-container/30 dark:bg-dark-secondary-container/30'
                    : 'border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container/60 dark:hover:bg-dark-surface-container'
                }`}
              >
                <label
                  htmlFor="dep-file"
                  className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                >
                  {screenshotPreview ? (
                    <img
                      src={screenshotPreview}
                      alt="Payment screenshot preview"
                      className="w-10 h-10 rounded object-cover border border-light-outline-variant/60 dark:border-dark-outline-variant shrink-0"
                    />
                  ) : (
                    <Upload className="w-4 h-4 text-royal-blue shrink-0" />
                  )}
                  <span className="truncate">
                    {screenshotName || 'Upload payment screenshot (PNG, JPG, WebP)'}
                  </span>
                </label>
                {screenshotName && (
                  <button
                    type="button"
                    aria-label="Remove payment screenshot"
                    onClick={clearScreenshot}
                    className="p-1 rounded hover:bg-light-surface-container-high dark:hover:bg-slate-700 text-light-on-surface-variant cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                id="dep-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={handleFileChange}
              />
              {screenshotError ? (
                <p className="text-xs text-light-error dark:text-red-400 font-medium">{screenshotError}</p>
              ) : (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {compressingProof
                    ? 'Preparing screenshot for secure admin viewing...'
                    : screenshotName && screenshotDataUrl
                    ? 'Screenshot attached & ready for admin viewing.'
                    : 'Screenshot upload is mandatory to submit your deposit request.'}
                </p>
              )}
            </div>

            <Button type="submit" disabled={busy || compressingProof || !selectedMethod} className="w-full" size="lg">
              {compressingProof ? 'Processing screenshot...' : busy ? 'Submitting...' : 'Submit Deposit Request'}
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-5 p-4 sm:p-6 space-y-4">
          <h3 className="font-headline text-headline-sm">Deposit History</h3>
          <div className="space-y-3">
            {deposits.length === 0 ? (
              <p className="py-10 text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No deposit requests yet.
              </p>
            ) : (
              deposits.map((d) => (
                <div
                  key={d.id}
                  className="p-3.5 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-label text-sm">{d.methodLabel}</p>
                    <p className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {d.transactionId}
                    </p>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {formatKarachiDate(d.createdAt)}
                    </p>
                    {d.status === 'rejected' && (d.rejectionReason || d.adminNote) && (
                      <p className="text-xs text-light-error dark:text-red-300 mt-1 break-words">
                        Reason: {d.rejectionReason || d.adminNote}
                      </p>
                    )}
                    {d.status === 'approved' && d.referenceId && (
                      <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 mt-0.5 truncate">
                        Ref: {d.referenceId}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold text-sm">{formatPKR(d.amount)}</p>
                    <StatusText status={d.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

// ─── 5. Withdrawal View ───────────────────────────────────────────────────────
export const WithdrawalView: React.FC = () => {
  const { paymentMethods, withdrawals, wallet, settings, submitWithdrawal, getWithdrawalReceipt } = useApp();
  const wdMethods = paymentMethods.filter((m) => m.kind === 'withdrawal' && m.enabled);
  const [selectedId, setSelectedId] = useState(wdMethods[0]?.id || '');
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [amount, setAmount] = useState('100');
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [receiptModal, setReceiptModal] = useState<{
    wd: WithdrawalRecord;
    loading: boolean;
    receipt: WithdrawalReceiptRecord | null;
    error: string;
  } | null>(null);

  const selectedMethod = wdMethods.find((m) => m.id === selectedId) || wdMethods[0];
  const effectiveMinWd = Math.max(
    1,
    selectedMethod && selectedMethod.minAmount > 0 ? selectedMethod.minAmount : settings.minWithdrawal || 1,
  );
  const effectiveMaxWd =
    selectedMethod && selectedMethod.maxAmount > 0 ? selectedMethod.maxAmount : 10000000;
  useEffect(() => {
    if (wdMethods.length > 0 && !wdMethods.some((m) => m.id === selectedId)) {
      setSelectedId(wdMethods[0].id);
    }
  }, [wdMethods, selectedId]);
  useEffect(() => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n < effectiveMinWd || n > effectiveMaxWd) {
      setAmount(String(effectiveMinWd));
    }
  }, [effectiveMinWd, effectiveMaxWd]);
  const parsedAmount = Math.max(0, Number(amount) || 0);
  const feeAmount = Number(((parsedAmount * settings.withdrawalFeePercent) / 100).toFixed(2));
  const netAmount = Math.max(0, Number((parsedAmount - feeAmount).toFixed(2)));
  const remainingAfter = Math.max(0, Number(((wallet?.availableBalance ?? 0) - parsedAmount).toFixed(2)));

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMethod) return;
    if (parsedAmount < effectiveMinWd) {
      toast.error(`Minimum withdrawal for ${selectedMethod.label} is ${formatPKR(effectiveMinWd)}.`);
      return;
    }
    if (parsedAmount > effectiveMaxWd) {
      toast.error(`Maximum withdrawal for ${selectedMethod.label} is ${formatPKR(effectiveMaxWd)}.`);
      return;
    }
    if (parsedAmount > (wallet?.availableBalance ?? 0)) {
      toast.error('Withdrawal amount exceeds your available balance.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmSubmit = async () => {
    if (!selectedMethod) return;
    setBusy(true);
    try {
      const ok = await submitWithdrawal({
        method: selectedMethod,
        accountHolderName: holderName,
        accountNumber,
        amount: parsedAmount,
      });
      if (ok) {
        setHolderName('');
        setAccountNumber('');
        setConfirmOpen(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const openReceipt = async (wd: WithdrawalRecord) => {
    setReceiptModal({ wd, loading: true, receipt: null, error: '' });
    const receipt = await getWithdrawalReceipt(wd.id);
    if (receipt) {
      setReceiptModal({ wd, loading: false, receipt, error: '' });
    } else {
      setReceiptModal({ wd, loading: false, receipt: null, error: 'Payment receipt not available for this payout.' });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl bg-light-secondary-container dark:bg-dark-secondary-container/70 border border-royal-blue/25 p-4 text-sm text-light-on-secondary-container dark:text-blue-100">
        <strong>Security Policy:</strong> Requested amount is deducted immediately and automatically refunded if rejected. Account numbers are masked in your history and shared privately with <strong>Admin only</strong> to process your payout. Fee: {settings.withdrawalFeePercent}% · Limits ({selectedMethod?.label || 'Withdrawal'}): <strong>{formatPKR(effectiveMinWd)} – {formatPKR(effectiveMaxWd)}</strong>.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-headline text-headline-sm">Request Withdrawal</h3>
            <span className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Available: {formatPKR(wallet?.availableBalance ?? 0)}
            </span>
          </div>
          <form onSubmit={handleOpenConfirm} className="space-y-4">
            <div className="space-y-2">
              <Label>Payment Method</Label>
              {wdMethods.length === 0 ? (
                <p className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                  No withdrawal methods are currently enabled. Please contact support.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {wdMethods.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedId(m.id)}
                      className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selectedMethod?.id === m.id
                          ? 'border-royal-blue bg-light-secondary-container/60 dark:bg-dark-secondary-container/60'
                          : 'border-light-outline-variant/60 dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                      }`}
                    >
                      <p className="font-label text-sm">{m.label}</p>
                      <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Min {formatPKR(m.minAmount)} – Max {formatPKR(m.maxAmount)}
                      </p>
                    </button>
                  ))}
                </div>
              )}
              {selectedMethod?.processingTime && (
                <p className="text-xs text-royal-blue dark:text-sky-blue pt-0.5">
                  Processing Time: {selectedMethod.processingTime}
                </p>
              )}
              {selectedMethod?.instructions && (
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant pt-0.5">
                  {selectedMethod.instructions}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wd-holder">Account Holder Name</Label>
              <Input
                id="wd-holder"
                required
                minLength={2}
                maxLength={80}
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="Full account title"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wd-account">Complete Account Number</Label>
              <Input
                id="wd-account"
                required
                minLength={4}
                autoComplete="off"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="03XX-XXXXXXX"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="wd-amount">Amount (PKR)</Label>
                <span className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Min {formatPKR(effectiveMinWd)} · Max {formatPKR(effectiveMaxWd)}
                </span>
              </div>
              <Input
                id="wd-amount"
                type="number"
                min={effectiveMinWd}
                max={effectiveMaxWd}
                step="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Withdrawal Amount</span>
                <span className="font-mono">{formatPKR(parsedAmount)}</span>
              </div>
              <div className="flex justify-between text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>Withdrawal Fee ({settings.withdrawalFeePercent}%)</span>
                <span className="font-mono">-{formatPKR(feeAmount)}</span>
              </div>
              <div className="flex justify-between font-label pt-2 border-t border-light-outline-variant/60 dark:border-dark-outline-variant">
                <span>Net Receiving Amount</span>
                <span className="font-mono text-royal-blue dark:text-sky-blue">{formatPKR(netAmount)}</span>
              </div>
              <div className="flex justify-between text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>Remaining Available Balance</span>
                <span className="font-mono">{formatPKR(remainingAfter)}</span>
              </div>
            </div>

            <Button type="submit" disabled={busy || !selectedMethod} className="w-full" size="lg">
              Review &amp; Submit Withdrawal
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-5 p-4 sm:p-6 space-y-4">
          <h3 className="font-headline text-headline-sm">Withdrawal History</h3>
          <div className="space-y-3">
            {withdrawals.length === 0 ? (
              <p className="py-10 text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No withdrawal requests yet.
              </p>
            ) : (
              withdrawals.map((w) => (
                <div
                  key={w.id}
                  className="p-3.5 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-label text-sm">{w.methodLabel}</p>
                    <p className="text-xs font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {w.accountHolderName} · {w.accountNumberMasked}
                    </p>
                    <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Net: {formatPKR(w.netAmount)} · Fee: {formatPKR(w.feeAmount)}
                    </p>
                    <p className="text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {formatKarachiDate(w.createdAt)}
                    </p>
                    {w.paymentReference && (
                      <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                        Ref: {w.paymentReference}
                      </p>
                    )}
                    {w.status === 'rejected' && (w.rejectionReason || w.adminNote) && (
                      <p className="text-xs text-light-error dark:text-red-300 break-words">
                        Reason: {w.rejectionReason || w.adminNote} (Refunded)
                      </p>
                    )}
                    {w.receiptName && (
                      <button
                        type="button"
                        onClick={() => openReceipt(w)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-label text-royal-blue dark:text-sky-blue hover:underline cursor-pointer"
                      >
                        <Eye className="w-3 h-3" /> View Payment Receipt
                      </button>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-semibold text-sm">{formatPKR(w.amount)}</p>
                    <StatusText status={w.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Pre-Submission Withdrawal Confirmation */}
      <Dialog
        open={confirmOpen}
        onClose={() => {
          if (!busy) setConfirmOpen(false);
        }}
        title="Confirm Withdrawal Request"
        description="Please verify your payout details and final receiving amount before submitting."
      >
        <div className="rounded-xl bg-light-surface-container dark:bg-dark-surface-container p-4 space-y-2 text-sm mb-4">
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-variant">Method</span>
            <span className="font-label">{selectedMethod?.label}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-variant">Account Name</span>
            <span className="font-label">{holderName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-variant">Account Number</span>
            <span className="font-mono break-all">{accountNumber}</span>
          </div>
          <div className="flex justify-between gap-2 pt-2 border-t border-light-outline-variant/60">
            <span className="text-light-on-surface-variant">Withdrawal Amount</span>
            <span className="font-mono">{formatPKR(parsedAmount)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-light-on-surface-variant">Withdrawal Fee ({settings.withdrawalFeePercent}%)</span>
            <span className="font-mono">-{formatPKR(feeAmount)}</span>
          </div>
          <div className="flex justify-between gap-2 font-label">
            <span>Final Amount You Receive</span>
            <span className="font-mono text-royal-blue dark:text-sky-blue">{formatPKR(netAmount)}</span>
          </div>
          <div className="flex justify-between gap-2 text-xs text-light-on-surface-variant">
            <span>Remaining Available Balance</span>
            <span className="font-mono">{formatPKR(remainingAfter)}</span>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => setConfirmOpen(false)}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={handleConfirmSubmit}>
            {busy ? 'Submitting...' : 'Confirm & Submit'}
          </Button>
        </div>
      </Dialog>

      {/* Withdrawal Receipt Viewer */}
      <Dialog
        open={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title="Withdrawal Payment Receipt"
        description={
          receiptModal
            ? `${receiptModal.wd.methodLabel} · ${formatPKR(receiptModal.wd.netAmount)} net · ${formatKarachiDate(receiptModal.wd.reviewedAt || receiptModal.wd.updatedAt)}`
            : ''
        }
      >
        {receiptModal && (
          <div className="space-y-4">
            <div className="rounded-xl border border-light-outline-variant/60 bg-light-surface-container dark:bg-dark-surface-container p-3 flex items-center justify-center min-h-[200px]">
              {receiptModal.loading ? (
                <p className="text-sm text-light-on-surface-variant">Loading receipt...</p>
              ) : receiptModal.receipt ? (
                <img
                  src={receiptModal.receipt.dataUrl}
                  alt="Withdrawal payout receipt"
                  className="max-h-[60vh] w-auto max-w-full rounded-lg object-contain"
                />
              ) : (
                <p className="text-sm text-light-on-surface-variant">{receiptModal.error}</p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              {receiptModal.receipt && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = receiptModal.receipt!.dataUrl;
                    a.download = `${sanitizeFilename(receiptModal.wd.id, 'receipt')}.jpg`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  }}
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setReceiptModal(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
};

// ─── 6. Transaction History ───────────────────────────────────────────────────
export const TransactionsView: React.FC = () => {
  const { transactions } = useApp();
  const [filter, setFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const pageSize = 10;

  const sorted = useMemo(
    () => [...transactions].sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [transactions],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter((t) => {
      const matchType = filter === 'all' || t.type === filter;
      const matchStatus = statusFilter === 'all' || t.status === statusFilter;
      const matchDate = !dateFilter || formatKarachiDayKey(t.createdAt) === dateFilter;
      const matchQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.reference.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        (t.note || '').toLowerCase().includes(q);
      return matchType && matchStatus && matchDate && matchQuery;
    });
  }, [sorted, filter, statusFilter, dateFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const typeLabel = (key: string) => {
    const labels: Record<string, string> = {
      all: 'All',
      deposit: 'Deposits',
      withdrawal: 'Withdrawals',
      withdrawal_refund: 'Refunds',
      earning: 'Plan Earnings',
      plan_purchase: 'Plan Purchase',
      plan_replacement: 'Plan Replaced',
      bonus: 'Bonus',
      adjustment: 'Adjustments',
    };
    return labels[key] || key.replace(/_/g, ' ');
  };

  return (
    <Card className="p-4 sm:p-6 space-y-5 overflow-hidden">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <div className="relative w-full min-w-0 sm:flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant" />
            <Input
              placeholder="Search reference, ID, or title..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 w-full"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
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
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-40"
            />
            {dateFilter && (
              <Button size="sm" variant="ghost" onClick={() => setDateFilter('')}>
                Clear
              </Button>
            )}
          </div>
        </div>
        <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto max-w-full gap-1 p-1 rounded-lg bg-light-surface-container dark:bg-dark-surface-container">
          {['all', 'deposit', 'withdrawal', 'withdrawal_refund', 'earning', 'plan_purchase', 'plan_replacement', 'bonus', 'adjustment'].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setFilter(key);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-label rounded-md cursor-pointer shrink-0 whitespace-nowrap ${
                filter === key
                  ? 'bg-white dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {typeLabel(key)}
            </button>
          ))}
        </div>
      </div>

      <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left border-collapse">
          <thead>
            <tr className="border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <th className="py-3 pr-4">Date (PKT)</th>
              <th className="py-3 px-4">Type / Description</th>
              <th className="py-3 px-4">Reference</th>
              <th className="py-3 px-4 text-right">Amount</th>
              <th className="py-3 px-4 text-right">Status</th>
              <th className="py-3 pl-4 text-right">Details</th>
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No matching transactions found.
                </td>
              </tr>
            ) : (
              paged.map((t) => (
                <tr key={t.id} className="border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-sm">
                  <td className="py-3 pr-4 whitespace-nowrap">{formatKarachiDate(t.createdAt)}</td>
                  <td className="py-3 px-4">
                    <p className="font-label">{t.title}</p>
                    {t.note && <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{t.note}</p>}
                    {t.rejectionReason && (
                      <p className="text-xs text-light-error dark:text-red-300">Reason: {t.rejectionReason}</p>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs">{t.reference}</td>
                  <td className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap ${t.direction === 'credit' ? 'text-success dark:text-emerald-300' : 'text-light-error dark:text-red-300'}`}>
                    {t.amount === 0 ? formatPKR(0) : `${t.direction === 'credit' ? '+' : '-'}${formatPKR(t.amount)}`}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <StatusText status={t.status} />
                  </td>
                  <td className="py-3 pl-4 text-right">
                    <Button size="sm" variant="ghost" onClick={() => setSelectedTx(t)}>
                      <Eye className="w-3.5 h-3.5" /> View
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > pageSize && (
        <div className="flex items-center justify-between gap-2 text-xs text-light-on-surface-variant">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(filtered.length, safePage * pageSize)} of {filtered.length}
          </span>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </Button>
            <span className="px-2 font-mono">{safePage}/{totalPages}</span>
            <Button size="sm" variant="outline" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>
              Next <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Transaction Details"
        description={selectedTx?.title}
      >
        {selectedTx && (
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-light-on-surface-variant">Transaction ID</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono text-xs truncate">{selectedTx.id}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextSafe(selectedTx.id);
                    if (ok) toast.success('Transaction ID copied.');
                  }}
                  className="p-1 rounded hover:bg-light-surface-container cursor-pointer"
                  aria-label="Copy transaction ID"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Reference</span>
              <span className="font-mono text-xs break-all">{selectedTx.reference}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Type</span>
              <span>{typeLabel(selectedTx.type)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Amount</span>
              <span className="font-mono font-semibold">{formatPKR(selectedTx.amount)}</span>
            </div>
            {typeof selectedTx.previousBalance === 'number' && (
              <div className="flex justify-between gap-2">
                <span className="text-light-on-surface-variant">Previous Balance</span>
                <span className="font-mono">{formatPKR(selectedTx.previousBalance)}</span>
              </div>
            )}
            {typeof selectedTx.updatedBalance === 'number' && (
              <div className="flex justify-between gap-2">
                <span className="text-light-on-surface-variant">Updated Balance</span>
                <span className="font-mono">{formatPKR(selectedTx.updatedBalance)}</span>
              </div>
            )}
            {selectedTx.paymentMethod && (
              <div className="flex justify-between gap-2">
                <span className="text-light-on-surface-variant">Payment Method</span>
                <span>{selectedTx.paymentMethod}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Status</span>
              <StatusText status={selectedTx.status} />
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Date &amp; Time (PKT)</span>
              <span>{formatKarachiDate(selectedTx.createdAt)}</span>
            </div>
            {selectedTx.note && (
              <div className="pt-2 border-t border-light-outline-variant/60">
                <p className="text-xs text-light-on-surface-variant">Description</p>
                <p className="text-sm">{selectedTx.note}</p>
              </div>
            )}
            {selectedTx.rejectionReason && (
              <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-xs text-light-error dark:text-red-200">
                <strong>Rejection Reason:</strong> {selectedTx.rejectionReason}
              </div>
            )}
          </div>
        )}
      </Dialog>
    </Card>
  );
};

// ─── 7. Notifications View ────────────────────────────────────────────────────
export const NotificationsView: React.FC = () => {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <Card className="p-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-headline text-headline-sm">Notifications</h3>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {unread} unread messages
          </p>
        </div>
        {unread > 0 && (
          <Button variant="secondary" size="sm" onClick={markAllNotificationsRead}>
            <CheckCircle2 className="w-4 h-4" />
            Mark all as read
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {notifications.length === 0 ? (
          <p className="py-10 text-center text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No notifications yet.
          </p>
        ) : (
          notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => !n.read && markNotificationRead(n.id)}
              className={`w-full text-left p-4 rounded-xl border transition-colors ${
                n.read
                  ? 'border-light-outline-variant/40 dark:border-dark-outline-variant/40 bg-transparent cursor-default'
                  : 'border-royal-blue/40 bg-light-secondary-container/40 dark:bg-dark-secondary-container/40 cursor-pointer hover:border-royal-blue'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-label text-sm">{n.title}</p>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                    {n.body}
                  </p>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-2">
                    {formatKarachiDate(n.createdAt)} · {n.category}
                    {!n.read ? ' · Tap to mark read' : ''}
                  </p>
                </div>
                {!n.read && <StatusText status="open" />}
              </div>
            </button>
          ))
        )}
      </div>
    </Card>
  );
};

// ─── 8. Profile & Settings View ───────────────────────────────────────────────
export const ProfileSettingsView: React.FC = () => {
  const {
    profile,
    userPlans,
    theme,
    toggleTheme,
    animationMode,
    setAnimationMode,
    updateUserProfile,
    changeUserPassword,
    logout,
  } = useApp();
  const [username, setUsername] = useState(profile?.username || '');
  const [mobile, setMobile] = useState(profile?.mobileNumber || '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl || '');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showLogout, setShowLogout] = useState(false);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username || '');
      setMobile(profile.mobileNumber || '');
      setAvatarUrl(profile.avatarUrl || '');
    }
  }, [profile]);

  const activePlan = userPlans.find((up) => up.status === 'active');

  return (
    <div className="space-y-6">
      <KycVerificationSection />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <Card className="lg:col-span-5 p-4 sm:p-6 space-y-4">
        <h3 className="font-headline text-headline-sm">Account Overview</h3>
        <div className="space-y-3 text-sm">
          {[
            ['Username', profile?.username || '—'],
            ['Email', profile?.email || '—'],
            ['Mobile Number', profile?.mobileNumber || 'Not set'],
            ['User ID', profile?.memberId || '—'],
            ['Joining Date', formatKarachiDay(profile?.createdAt as string)],
            ['Referral Code', profile?.referralCode || '—'],
            ['Active Plan', activePlan?.planName || 'None'],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3 py-2 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">{k}</span>
              <span className="font-mono font-medium text-right break-all min-w-0">{v}</span>
            </div>
          ))}
          <div className="flex justify-between items-center py-2">
            <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">Account Status</span>
            <StatusText status={profile?.status || 'active'} />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap gap-3">
          <Button variant="secondary" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
          </Button>
          <Button variant="danger" onClick={() => setShowLogout(true)}>
            Logout
          </Button>
        </div>
      </Card>

      <div className="lg:col-span-7 flex flex-col gap-6">
        <Card className="p-6 space-y-4">
          <h3 className="font-headline text-headline-sm">Edit Profile</h3>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await updateUserProfile({ username, mobileNumber: mobile, avatarUrl });
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="pf-name">Username</Label>
              <Input id="pf-name" minLength={3} maxLength={40} value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-mobile">Mobile Number</Label>
              <Input id="pf-mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="0300-1234567" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-avatar">Profile Picture URL (https://)</Label>
              <Input id="pf-avatar" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
            </div>
            <Button type="submit">Save Profile Changes</Button>
          </form>
        </Card>

        <Card className="p-6 space-y-4">
          <h3 className="font-headline text-headline-sm">Change Password</h3>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (newPwd.length < 6 || newPwd !== confirmPwd) {
                toast.error('Passwords must match and be at least 6 characters.');
                return;
              }
              const ok = await changeUserPassword(newPwd);
              if (ok) {
                setNewPwd('');
                setConfirmPwd('');
              }
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="pf-pwd">New Password</Label>
                <Input id="pf-pwd" type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pf-pwd2">Confirm Password</Label>
                <Input id="pf-pwd2" type="password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} required />
              </div>
            </div>
            <Button type="submit" variant="secondary">Update Password</Button>
          </form>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-headline text-headline-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-royal-blue dark:text-sky-blue" />
                Animation Effects
              </h3>
              <p className="mt-1 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Customize glass lighting, background motion, and touch ripples for comfort or battery savings. System reduced-motion preferences are respected automatically.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Animation Effects">
            {(
              [
                {
                  id: 'full',
                  label: 'Full Effects',
                  desc: 'Ambient spotlight, 3D hover tilt, light sweeps, and glass ripples.',
                },
                {
                  id: 'balanced',
                  label: 'Balanced Effects',
                  desc: 'Smooth transitions, crisp ripples, and lightweight drift (Recommended).',
                },
                {
                  id: 'reduced',
                  label: 'Reduced Effects',
                  desc: 'Minimal motion with ripples and ambient drift turned off.',
                },
              ] as { id: AnimationMode; label: string; desc: string }[]
            ).map((opt) => {
              const selected = animationMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setAnimationMode(opt.id);
                    toast.success(`Animation mode set to ${opt.label}`);
                  }}
                  className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-royal-blue dark:border-sky-blue bg-light-secondary-container/80 dark:bg-royal-blue/20 shadow-sm'
                      : 'border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-low/70 dark:bg-dark-surface-container/60 hover:border-royal-blue/50 dark:hover:border-sky-blue/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-xs text-light-on-surface dark:text-dark-on-surface">
                      {opt.label}
                    </span>
                    <span
                      className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        selected
                          ? 'border-royal-blue dark:border-sky-blue'
                          : 'border-light-outline/50 dark:border-dark-outline/70'
                      }`}
                    >
                      {selected && (
                        <span className="w-1.5 h-1.5 rounded-full bg-royal-blue dark:bg-sky-blue" />
                      )}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      <Dialog
        open={showLogout}
        onClose={() => setShowLogout(false)}
        title="Confirm Logout"
        description="End your current session safely."
      >
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setShowLogout(false)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={async () => {
              setShowLogout(false);
              await logout();
            }}
          >
            Confirm Logout
          </Button>
        </div>
      </Dialog>
      </div>
    </div>
  );
};

// ─── 9. Help Center View ──────────────────────────────────────────────────────
export const HelpCenterView: React.FC = () => {
  const { settings, tickets, createSupportTicket, setRoute } = useApp();
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<'account' | 'deposit' | 'withdrawal' | 'plans' | 'referral' | 'security' | 'other'>('account');
  const [message, setMessage] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [faqSearch, setFaqSearch] = useState('');

  const filteredFaqs = DEFAULT_FAQS.filter(
    (f) =>
      f.q.toLowerCase().includes(faqSearch.toLowerCase()) ||
      f.a.toLowerCase().includes(faqSearch.toLowerCase()),
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4 sm:p-5 flex items-center gap-3 min-w-0">
          <Mail className="w-6 h-6 text-royal-blue shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">Email Support</p>
            <p className="text-sm font-medium break-all">{settings.supportEmail}</p>
          </div>
        </Card>
        <Card className="p-5 flex items-center gap-3">
          <MessageSquare className="w-6 h-6 text-royal-blue" />
          <div>
            <p className="text-xs font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">Telegram Support</p>
            {safeUrl(settings.telegramLink) ? (
              <a
                href={safeUrl(settings.telegramLink)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-royal-blue dark:text-sky-blue hover:underline"
              >
                Open Telegram Channel
              </a>
            ) : (
              <span className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Not configured yet
              </span>
            )}
          </div>
        </Card>
        <Card className="p-5 flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-royal-blue shrink-0" />
          <div className="space-y-0.5">
            <p className="text-xs font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">Policies</p>
            <div className="flex flex-wrap gap-3 text-sm">
              <button
                type="button"
                onClick={() => setRoute('terms')}
                className="font-medium text-royal-blue dark:text-sky-blue hover:underline cursor-pointer"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => setRoute('privacy')}
                className="font-medium text-royal-blue dark:text-sky-blue hover:underline cursor-pointer"
              >
                Privacy Policy
              </button>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6 p-6 space-y-4">
          <h3 className="font-headline text-headline-sm">Submit a Support Ticket</h3>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await createSupportTicket({ subject, category, message });
              if (ok) {
                setSubject('');
                setMessage('');
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="tkt-subject">Subject</Label>
              <Input id="tkt-subject" minLength={3} maxLength={120} required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Short summary of your request" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tkt-cat">Category</Label>
              <Select id="tkt-cat" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
                {['account', 'deposit', 'withdrawal', 'plans', 'referral', 'security', 'other'].map((c) => (
                  <option key={c} value={c}>{c.toUpperCase()}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tkt-msg">Message</Label>
              <Textarea id="tkt-msg" rows={4} minLength={5} maxLength={1000} required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe your issue clearly..." />
            </div>
            <Button type="submit" className="w-full">
              <Send className="w-4 h-4" /> Submit Ticket
            </Button>
          </form>

          {tickets.length > 0 && (
            <div className="pt-4 border-t border-light-outline-variant/60 dark:border-dark-outline-variant space-y-3">
              <h4 className="font-label text-sm">Your Tickets</h4>
              {tickets.map((t) => (
                <div key={t.id} className="p-3 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container space-y-1 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label">{t.subject}</span>
                    <StatusText status={t.status} />
                  </div>
                  <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">{t.message}</p>
                  {t.adminReply && (
                    <p className="text-xs text-success dark:text-emerald-300 pt-1">
                      <strong>Admin Reply:</strong> {t.adminReply}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-headline text-headline-sm">FAQs</h3>
            <Input
              placeholder="Filter FAQs..."
              value={faqSearch}
              onChange={(e) => setFaqSearch(e.target.value)}
              className="w-full sm:max-w-[200px]"
            />
          </div>
          <div className="space-y-2">
            {filteredFaqs.map((f, idx) => (
              <div key={f.q} className="rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant overflow-hidden bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/90">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  aria-expanded={openFaq === idx}
                  className="w-full px-4 py-3 flex items-center justify-between text-left text-sm font-label cursor-pointer hover:bg-light-surface-container/50 dark:hover:bg-dark-surface-container/50 transition-colors"
                >
                  <span>{f.q}</span>
                  <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-300 ${openFaq === idx ? 'rotate-180 text-royal-blue dark:text-sky-blue' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {openFaq === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="px-4 pb-3.5 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {f.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

// ─── 10. Legal View (Terms / Privacy) ─────────────────────────────────────────
export const LegalView: React.FC<{ kind: 'terms' | 'privacy' }> = ({ kind }) => {
  const { settings } = useApp();
  return (
    <Card className="p-6 sm:p-8 space-y-4 max-w-4xl">
      <h2 className="font-headline text-headline-md">
        {kind === 'terms' ? 'Terms and Conditions' : 'Privacy Policy'}
      </h2>
      <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {settings.siteName} · Timezone: Asia/Karachi · Platform Policies
      </p>
      <div className="pt-2 text-body-md leading-relaxed whitespace-pre-line text-light-on-surface dark:text-dark-on-surface">
        {kind === 'terms' ? settings.termsText : settings.privacyText}
      </div>
    </Card>
  );
};
