import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Layers,
  Loader2,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '@/src/context/AppContext';
import {
  DAY_MS,
  formatCountdownVerbose,
  formatKarachiDate,
  formatKarachiDay,
  formatKarachiDayKey,
  formatKarachiTime,
  formatPKR,
  getNextClaimTimestamp,
  toEpochMs,
} from '@/src/lib/utils';
import { AnimatedBalance } from '@/src/components/AnimatedCounter';
import { Button, Card, Skeleton, StatusText } from '@/src/components/ui/primitives';

const HISTORY_PAGE_SIZE = 8;
const RING_RADIUS = 88;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const EarningsView: React.FC = () => {
  const {
    profile,
    wallet,
    userPlans,
    earnings,
    earningsLoading,
    serverClockOffsetMs,
    claimPlanEarnings,
    setRoute,
  } = useApp();

  const [nowMs, setNowMs] = useState(() => Date.now() + serverClockOffsetMs);
  const [claiming, setClaiming] = useState(false);
  const [justClaimed, setJustClaimed] = useState(false);
  const [page, setPage] = useState(1);

  const activePlan = useMemo(
    () => userPlans.find((up) => up.status === 'active') || null,
    [userPlans],
  );

  const nextClaimMs = activePlan ? getNextClaimTimestamp(activePlan) : 0;
  const remainingMs = activePlan ? Math.max(0, nextClaimMs - nowMs) : 0;
  const isSuspended = profile?.status === 'blocked';
  const remainingDays = activePlan
    ? Math.max(0, activePlan.durationDays - activePlan.claimedDays)
    : 0;
  const canClaimNow =
    Boolean(activePlan) &&
    remainingDays > 0 &&
    remainingMs === 0 &&
    !isSuspended &&
    !claiming;

  // Keep ticking every second using authoritative server clock offset while countdown is active
  useEffect(() => {
    setNowMs(Date.now() + serverClockOffsetMs);
    if (!activePlan) return;
    if (Math.max(0, nextClaimMs - (Date.now() + serverClockOffsetMs)) <= 0) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now() + serverClockOffsetMs);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activePlan?.id, nextClaimMs, serverClockOffsetMs]);

  const sortedEarnings = useMemo(() => {
    return [...earnings].sort((a, b) => {
      const aMs = toEpochMs(a.createdAt) || toEpochMs(a.claimDate);
      const bMs = toEpochMs(b.createdAt) || toEpochMs(b.claimDate);
      return bMs - aMs;
    });
  }, [earnings]);

  const todayKey = useMemo(
    () => formatKarachiDayKey(new Date(Date.now() + serverClockOffsetMs)),
    [serverClockOffsetMs, sortedEarnings.length],
  );

  const todaysClaimedAmount = useMemo(() => {
    return sortedEarnings
      .filter((e) => formatKarachiDayKey(e.createdAt || e.claimDate) === todayKey)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [sortedEarnings, todayKey]);

  const totalClaimedAllTime = useMemo(() => {
    if (activePlan) return activePlan.totalClaimedAmount;
    return sortedEarnings.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [activePlan, sortedEarnings]);

  const totalClaimsCount = sortedEarnings.length;
  const latestEarning = sortedEarnings[0] || null;
  const lastClaimDisplay = activePlan?.lastClaimDate || latestEarning?.claimDate || latestEarning?.createdAt || null;
  const availableToClaim = canClaimNow && activePlan ? activePlan.dailyEarning : 0;

  // Progress of the 24-hour ring: 0% at start of cooldown -> 100% when ready to claim
  const elapsedFraction = activePlan
    ? Math.max(0, Math.min(1, 1 - remainingMs / DAY_MS))
    : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - elapsedFraction);

  const totalPages = Math.max(1, Math.ceil(sortedEarnings.length / HISTORY_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedEarnings = sortedEarnings.slice(
    (safePage - 1) * HISTORY_PAGE_SIZE,
    safePage * HISTORY_PAGE_SIZE,
  );

  const handleClaim = async () => {
    if (!activePlan || !canClaimNow) return;
    setClaiming(true);
    try {
      const ok = await claimPlanEarnings(activePlan);
      if (ok) {
        setNowMs(Date.now() + serverClockOffsetMs);
        setPage(1);
        setJustClaimed(true);
        window.setTimeout(() => setJustClaimed(false), 2600);
      }
    } finally {
      setClaiming(false);
    }
  };

  if (earningsLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-72 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Info Notice */}
      <div className="rounded-xl bg-light-secondary-container dark:bg-dark-secondary-container/70 border border-royal-blue/25 p-4 flex items-start gap-3 text-sm text-light-on-secondary-container dark:text-blue-100">
        <TrendingUp className="w-5 h-5 shrink-0 mt-0.5 text-royal-blue dark:text-sky-blue" />
        <p>
          <strong>24-Hour Verified Claim Cycle:</strong> Earnings are calculated from your active plan&apos;s original saved terms. Each successful claim starts a fresh server-verified <strong>24-hour</strong> countdown — device clock changes, refreshes, or logouts never reset it. All dates &amp; times are shown in <strong>Asia/Karachi (PKT)</strong>.
        </p>
      </div>

      {/* Active Plan Hero + Circular 24-Hour Timer OR Empty State */}
      {!activePlan ? (
        <Card className="p-8 sm:p-12 text-center bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/70">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-light-secondary-container dark:bg-dark-secondary-container flex items-center justify-center mb-4">
            <Layers className="w-8 h-8 text-royal-blue dark:text-sky-blue" />
          </div>
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            No Active Plan
          </h2>
          <p className="mt-2 text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md mx-auto">
            You currently do not have an active earning plan.
          </p>
          <div className="mt-6">
            <Button size="lg" onClick={() => setRoute('plans')}>
              View Plans
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </Card>
      ) : (
        <section className="lg-hero-glass lg-glow-border rounded-2xl bg-gradient-to-br from-admin-navy via-light-primary to-royal-blue p-5 sm:p-8 text-white border border-white/15">
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left: Plan Summary + Claim Button */}
            <div className="lg:col-span-7 flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-label">
                  <Sparkles className="w-3.5 h-3.5" />
                  Active Plan · v{activePlan.planVersion}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-300/35 text-xs font-label text-emerald-100 capitalize">
                  {activePlan.status}
                </span>
              </div>

              <div>
                <h2 className="font-display text-headline-lg sm:text-display-sm text-white">
                  {activePlan.planName}
                </h2>
                <p className="text-body-sm text-white/80 mt-1">
                  Daily Earning:{' '}
                  <span className="font-mono font-semibold text-white">
                    {formatPKR(activePlan.dailyEarning)}
                  </span>{' '}
                  · Progress: <span className="font-mono">{activePlan.claimedDays} / {activePlan.durationDays}</span> claims
                </p>
              </div>

              {/* Plan Cycle Progress Bar */}
              <div className="space-y-2 max-w-xl">
                <div className="w-full h-3 rounded-full bg-white/15 overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-300 to-emerald-300 transition-all duration-700 ease-out"
                    style={{
                      width: `${Math.min(100, (activePlan.claimedDays / Math.max(1, activePlan.durationDays)) * 100)}%`,
                    }}
                  />
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-xs text-white/80">
                  <span>Activated: {formatKarachiDay(activePlan.startDate)}</span>
                  <span>Expires: {formatKarachiDay(activePlan.endDate)}</span>
                </div>
              </div>

              {isSuspended && (
                <div className="rounded-xl bg-red-950/60 border border-red-400/40 p-3 flex items-center gap-2 text-xs text-red-100 max-w-xl">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Your account is suspended. Earning claims are temporarily disabled.</span>
                </div>
              )}

              {/* Large Claim Earnings Button with 4 Required States */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <Button
                  size="lg"
                  variant={canClaimNow ? 'white' : 'secondary'}
                  disabled={!canClaimNow}
                  onClick={handleClaim}
                  className={`w-full sm:w-auto sm:min-w-[270px] justify-center font-label py-3.5 px-6 text-base transition-all ${
                    canClaimNow
                      ? 'bg-white text-admin-navy hover:bg-blue-50 shadow-[0_0_28px_rgba(125,211,252,0.7)] ring-2 ring-sky-200/80 animate-pulse'
                      : claiming
                      ? 'bg-white/25 text-white border border-white/30'
                      : 'bg-admin-navy/55 text-white/85 border border-white/25 cursor-not-allowed hover:bg-admin-navy/55'
                  }`}
                >
                  {claiming ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Claiming Earnings...
                    </>
                  ) : justClaimed ? (
                    <span className="mm-claim-pop inline-flex items-center gap-2 text-emerald-200">
                      <CheckCircle2 className="w-5 h-5" />
                      Earnings Claimed!
                    </span>
                  ) : canClaimNow ? (
                    <>
                      <Coins className="w-5 h-5 text-royal-blue" />
                      Claim Earnings ({formatPKR(activePlan.dailyEarning)})
                    </>
                  ) : (
                    <>
                      <Clock className="w-5 h-5" />
                      <span className="flex flex-col sm:flex-row sm:items-center sm:gap-2 leading-tight">
                        <span>Next Claim Available In</span>
                        <span className="font-mono text-sm sm:text-base font-bold tabular-nums">
                          {formatCountdownVerbose(remainingMs)}
                        </span>
                      </span>
                    </>
                  )}
                </Button>
                <div className="text-xs text-white/80">
                  <p>Wallet Balance</p>
                  <p className="font-mono text-sm font-semibold text-white">
                    {formatPKR(wallet?.availableBalance ?? 0)}
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Animated Circular 24-Hour Countdown Ring */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center">
              <div className="relative w-56 h-56 sm:w-60 sm:h-60 flex items-center justify-center">
                <svg
                  className="w-full h-full -rotate-90"
                  viewBox="0 0 216 216"
                  aria-label="24-hour claim countdown ring"
                >
                  <defs>
                    <linearGradient id="mm-earn-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={canClaimNow ? '#6EE7B7' : '#7DD3FC'} />
                      <stop offset="100%" stopColor={canClaimNow ? '#10B981' : '#60A5FA'} />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="108"
                    cy="108"
                    r={RING_RADIUS}
                    fill="rgba(11,18,32,0.45)"
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="12"
                  />
                  <circle
                    cx="108"
                    cy="108"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="url(#mm-earn-ring)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={strokeDashoffset}
                    style={{ transition: 'stroke-dashoffset 0.6s ease-out' }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span className="text-[11px] uppercase tracking-wider font-label text-white/75">
                    {canClaimNow ? 'Claim Status' : 'Time Remaining'}
                  </span>
                  <span className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-white whitespace-nowrap">
                    {formatCountdownVerbose(remainingMs)}
                  </span>
                  <span
                    className={`mt-1.5 inline-flex items-center gap-1 text-xs font-label ${
                      canClaimNow ? 'text-emerald-200' : 'text-sky-200'
                    }`}
                  >
                    {canClaimNow ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Ready to Claim
                      </>
                    ) : (
                      <>
                        <CalendarClock className="w-3.5 h-3.5" /> 24h Lock Active
                      </>
                    )}
                  </span>
                </div>
              </div>
              <p className="mt-2 text-xs text-white/75 text-center">
                {canClaimNow
                  ? `Eligible amount: ${formatPKR(activePlan.dailyEarning)}`
                  : `Next eligible: ${formatKarachiDate(new Date(nextClaimMs))} (PKT)`}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 11-Metric Dynamic Earnings Dashboard */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Active Plan Name',
            text: activePlan ? activePlan.planName : 'No Active Plan',
            hint: activePlan ? `Version ${activePlan.planVersion}` : 'Activate a plan to earn',
          },
          {
            label: 'Daily Earning Amount',
            amount: activePlan ? activePlan.dailyEarning : 0,
            hint: 'From original saved plan terms',
          },
          {
            label: "Today's Claimed Earnings",
            amount: todaysClaimedAmount,
            hint: 'Asia/Karachi (PKT) today',
          },
          {
            label: 'Total Claimed Earnings',
            amount: totalClaimedAllTime,
            hint: activePlan ? `Cycle total (${activePlan.planName})` : 'All-time claimed total',
          },
          {
            label: 'Available to Claim',
            amount: availableToClaim,
            hint: canClaimNow ? 'Ready to credit wallet' : activePlan ? 'Unlocks after 24h timer' : 'No active plan',
          },
          {
            label: 'Last Claim Date & Time',
            text: lastClaimDisplay ? formatKarachiDate(lastClaimDisplay) : 'Not claimed yet',
            hint: 'Pakistan Standard Time',
          },
          {
            label: 'Next Claim Date & Time',
            text: activePlan ? formatKarachiDate(new Date(nextClaimMs)) : '—',
            hint: activePlan ? (canClaimNow ? 'Ready now!' : 'PKT server-verified') : 'No active schedule',
          },
          {
            label: 'Remaining Claim Time',
            text: activePlan ? formatCountdownVerbose(remainingMs) : '—',
            hint: activePlan ? (canClaimNow ? 'Countdown complete' : '24h cooldown running') : '—',
            mono: true,
          },
          {
            label: 'Plan Expiry Date',
            text: activePlan ? formatKarachiDate(activePlan.endDate) : '—',
            hint: activePlan ? `${remainingDays} claims left` : '—',
          },
          {
            label: 'Plan Status',
            text: activePlan ? activePlan.status.toUpperCase() : 'NONE',
            hint: activePlan ? 'Original terms preserved' : 'Browse Plans page',
            status: activePlan ? activePlan.status : 'inactive',
          },
          {
            label: 'Total Successful Claims',
            text: `${totalClaimsCount}`,
            hint: 'Verified claim records',
            mono: true,
          },
          {
            label: 'Available Wallet Balance',
            amount: wallet?.availableBalance ?? 0,
            hint: 'Synced live with Wallet',
          },
        ].map((item, idx) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: idx * 0.02, ease: 'easeOut' }}
          >
            <Card className="p-4 sm:p-5 h-full flex flex-col justify-between gap-1 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
              <span className="font-label text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {item.label}
              </span>
              {'amount' in item && typeof item.amount === 'number' ? (
                <p className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  <AnimatedBalance value={item.amount} />
                </p>
              ) : item.status ? (
                <div className="py-0.5">
                  <StatusText status={item.status === 'inactive' ? 'pending' : item.status} />
                </div>
              ) : (
                <p
                  className={`font-headline text-base text-light-on-surface dark:text-dark-on-surface break-words ${
                    item.mono ? 'font-mono tabular-nums' : ''
                  }`}
                >
                  {item.text}
                </p>
              )}
              <span className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {item.hint}
              </span>
            </Card>
          </motion.div>
        ))}
      </section>

      {/* Separate Paginated Earnings History Table */}
      <Card className="p-4 sm:p-6 space-y-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              Earnings History ({sortedEarnings.length})
            </h3>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Sorted newest first · Also recorded in Transaction History under &ldquo;Plan Earnings&rdquo;
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setRoute('transactions')}>
            View Transaction History
          </Button>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse text-sm text-light-on-surface dark:text-dark-on-surface">
            <thead>
              <tr className="border-b border-light-outline-variant/60 dark:border-dark-outline-variant text-xs font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <th className="py-3 pr-4">Transaction ID</th>
                <th className="py-3 px-3">Plan Name</th>
                <th className="py-3 px-3 text-right">Claimed Amount</th>
                <th className="py-3 px-3">Claim Date</th>
                <th className="py-3 px-3">Claim Time (PKT)</th>
                <th className="py-3 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {pagedEarnings.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    No earning claims recorded yet. Once your 24-hour timer completes, claim your earnings above.
                  </td>
                </tr>
              ) : (
                pagedEarnings.map((e) => {
                  const stamp = e.createdAt || e.claimDate;
                  return (
                    <tr
                      key={e.id}
                      className="border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 transition-colors hover:bg-light-surface-container/50 dark:hover:bg-dark-surface-container/45"
                    >
                      <td className="py-3 pr-4 font-mono text-xs whitespace-nowrap">{e.id}</td>
                      <td className="py-3 px-3 font-medium">{e.planName}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        +{formatPKR(e.amount)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">{formatKarachiDay(stamp)}</td>
                      <td className="py-3 px-3 font-mono text-xs whitespace-nowrap">
                        {formatKarachiTime(stamp)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <StatusText status="completed" />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {sortedEarnings.length > HISTORY_PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-light-on-surface-variant">
            <span>
              Page {safePage} of {totalPages} ({sortedEarnings.length} claims)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
