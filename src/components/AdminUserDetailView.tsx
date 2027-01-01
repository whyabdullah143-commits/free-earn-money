import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Eye,
  KeyRound,
  MonitorSmartphone,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useApp } from '@/src/context/AppContext';
import { formatKarachiDate, formatPKR, getInitials, safeUrl, toEpochMs } from '@/src/lib/utils';
import { getKycStatusLabel } from '@/src/lib/kyc';
import { KycDocumentViewer } from '@/src/components/KycDocumentViewer';
import {
  Button,
  Card,
  Dialog,
  Label,
  StatusText,
  Textarea,
} from '@/src/components/ui/primitives';
import type { AppTimestamp, KycDocumentRecord, UserSessionRecord } from '@/src/types';

type DetailTab =
  | 'overview'
  | 'personal'
  | 'documents'
  | 'verification'
  | 'financial'
  | 'security'
  | 'admin';

const TABS: { key: DetailTab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'personal', label: 'Personal Information' },
  { key: 'documents', label: 'Documents' },
  { key: 'verification', label: 'Verification Activity' },
  { key: 'financial', label: 'Financial Activity' },
  { key: 'security', label: 'Security & Login Activity' },
  { key: 'admin', label: 'Admin Activity' },
];

export const AdminUserDetailView: React.FC = () => {
  const {
    selectedAdminUserId,
    selectedAdminUserTab,
    setRoute,
    adminUsers,
    adminWallets,
    adminUserPlans,
    adminDeposits,
    adminWithdrawals,
    adminEarnings,
    adminTransactions,
    adminKycRequests,
    adminKycReviewEvents,
    adminUserSessions,
    adminSecurityEvents,
    adminAuditLogs,
    getKycDocument,
    logKycDocumentDownload,
    toggleUserStatus,
    sendRecoveryEmail,
    revokeUserSession,
  } = useApp();

  const initialTab: DetailTab = TABS.some((t) => t.key === selectedAdminUserTab)
    ? (selectedAdminUserTab as DetailTab)
    : 'overview';
  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab);
  const [loadedDoc, setLoadedDoc] = useState<KycDocumentRecord | null>(null);
  const [loadedDocReqId, setLoadedDocReqId] = useState<string | null>(null);
  const [docLoading, setDocLoading] = useState(false);

  const [statusReason, setStatusReason] = useState('');
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<UserSessionRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [busy, setBusy] = useState(false);

  const user = useMemo(
    () => adminUsers.find((u) => u.uid === selectedAdminUserId) || null,
    [adminUsers, selectedAdminUserId],
  );
  const wallet = useMemo(
    () => adminWallets.find((w) => w.userId === selectedAdminUserId) || null,
    [adminWallets, selectedAdminUserId],
  );
  const plans = useMemo(
    () => adminUserPlans.filter((p) => p.userId === selectedAdminUserId),
    [adminUserPlans, selectedAdminUserId],
  );
  const deposits = useMemo(
    () => adminDeposits.filter((d) => d.userId === selectedAdminUserId),
    [adminDeposits, selectedAdminUserId],
  );
  const withdrawals = useMemo(
    () => adminWithdrawals.filter((w) => w.userId === selectedAdminUserId),
    [adminWithdrawals, selectedAdminUserId],
  );
  const earnings = useMemo(
    () => adminEarnings.filter((e) => e.userId === selectedAdminUserId),
    [adminEarnings, selectedAdminUserId],
  );
  const transactions = useMemo(
    () =>
      adminTransactions
        .filter((t) => t.userId === selectedAdminUserId)
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminTransactions, selectedAdminUserId],
  );
  const kycReqs = useMemo(
    () =>
      adminKycRequests
        .filter((r) => r.userId === selectedAdminUserId)
        .sort((a, b) => toEpochMs(b.submittedAt || b.createdAt) - toEpochMs(a.submittedAt || a.createdAt)),
    [adminKycRequests, selectedAdminUserId],
  );
  const latestKyc = kycReqs[0] || null;
  const kycEvents = useMemo(
    () =>
      adminKycReviewEvents
        .filter((e) => e.userId === selectedAdminUserId)
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminKycReviewEvents, selectedAdminUserId],
  );
  const sessions = useMemo(
    () =>
      adminUserSessions
        .filter((s) => s.userId === selectedAdminUserId)
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminUserSessions, selectedAdminUserId],
  );
  const securityEvents = useMemo(
    () =>
      adminSecurityEvents
        .filter((e) => e.userId === selectedAdminUserId)
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminSecurityEvents, selectedAdminUserId],
  );
  const auditLogs = useMemo(
    () =>
      adminAuditLogs
        .filter((l) => l.targetId === selectedAdminUserId || l.evidenceRef === selectedAdminUserId)
        .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt)),
    [adminAuditLogs, selectedAdminUserId],
  );

  // Unified chronological User Account Activity Timeline (never contains passwords, hashes, or raw CNICs)
  const timeline = useMemo(() => {
    const items: { id: string; at: AppTimestamp | undefined; category: string; title: string; detail: string; status: string }[] = [];
    if (user) {
      items.push({
        id: `reg-${user.uid}`,
        at: user.createdAt,
        category: 'Account',
        title: 'Account Registered',
        detail: `Member ID ${user.memberId}`,
        status: 'success',
      });
    }
    for (const s of securityEvents) {
      items.push({
        id: `sec-${s.id}`,
        at: s.createdAt,
        category: 'Security',
        title: s.title,
        detail: `${s.actorRole} · ${s.actor}${s.note ? ` · ${s.note}` : ''}`,
        status: s.status,
      });
    }
    for (const ke of kycEvents) {
      items.push({
        id: `kyc-${ke.id}`,
        at: ke.createdAt,
        category: 'Verification',
        title: `KYC ${ke.action.replace(/_/g, ' ')}`,
        detail: `${ke.note} (by ${ke.actorEmail})`,
        status: ke.statusAfter,
      });
    }
    for (const d of deposits) {
      items.push({
        id: `dep-${d.id}`,
        at: d.createdAt,
        category: 'Deposit',
        title: `Deposit ${formatPKR(d.amount)}`,
        detail: `${d.methodLabel} · Tx ${d.transactionId}`,
        status: d.status,
      });
    }
    for (const w of withdrawals) {
      items.push({
        id: `wd-${w.id}`,
        at: w.createdAt,
        category: 'Withdrawal',
        title: `Withdrawal ${formatPKR(w.amount)}`,
        detail: `${w.methodLabel} · Net ${formatPKR(w.netAmount)}`,
        status: w.status,
      });
    }
    for (const p of plans) {
      items.push({
        id: `pln-${p.id}`,
        at: p.startDate || p.createdAt,
        category: 'Plan',
        title: `Purchased ${p.planName}`,
        detail: `${formatPKR(p.price)} · Daily ${formatPKR(p.dailyEarning)}`,
        status: p.status,
      });
    }
    for (const e of earnings.slice(0, 30)) {
      items.push({
        id: `ern-${e.id}`,
        at: e.createdAt,
        category: 'Earnings',
        title: `Claimed ${formatPKR(e.amount)}`,
        detail: `${e.planName} · ${e.claimDate}`,
        status: 'completed',
      });
    }
    return items.sort((a, b) => toEpochMs(b.at) - toEpochMs(a.at)).slice(0, 80);
  }, [user, securityEvents, kycEvents, deposits, withdrawals, plans, earnings]);

  const handleLoadDocs = async (requestId: string) => {
    setDocLoading(true);
    setLoadedDocReqId(requestId);
    try {
      const rec = await getKycDocument(requestId, true);
      setLoadedDoc(rec);
    } finally {
      setDocLoading(false);
    }
  };

  if (!user) {
    return (
      <Card className="p-8 text-center space-y-4">
        <p className="font-headline text-headline-sm">User Record Not Found</p>
        <p className="text-xs text-light-on-surface-variant">
          Return to User Management to select an active member account.
        </p>
        <Button variant="secondary" onClick={() => setRoute('admin-users')}>
          <ArrowLeft className="w-4 h-4" /> Back to User Management
        </Button>
      </Card>
    );
  }

  const activePlan = plans.find((p) => p.status === 'active');
  const kycBadge =
    user.kycStatus === 'pending'
      ? 'pending_verification'
      : user.kycStatus === 'rejected'
      ? 'verification_rejected'
      : user.kycStatus || 'unverified';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={() => setRoute('admin-users')}>
          <ArrowLeft className="w-4 h-4" /> Back to User Management
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => void sendRecoveryEmail(user.email, user)}
          >
            <KeyRound className="w-3.5 h-3.5" /> Reset Password
          </Button>
          <Button
            size="sm"
            variant={user.status === 'active' ? 'danger' : 'primary'}
            onClick={() => setStatusDialogOpen(true)}
          >
            <Ban className="w-3.5 h-3.5" /> {user.status === 'active' ? 'Suspend Account' : 'Restore Account'}
          </Button>
        </div>
      </div>

      {/* Header Profile Card */}
      <Card className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          {safeUrl(user.avatarUrl) ? (
            <img src={safeUrl(user.avatarUrl)} alt={user.username} className="w-16 h-16 rounded-full object-cover shrink-0 border border-light-outline-variant" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-light-primary to-royal-blue text-white flex items-center justify-center font-headline text-xl shrink-0">
              {getInitials(user.username)}
            </div>
          )}
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-headline text-headline-sm truncate">{user.username}</h2>
              <StatusText status={kycBadge} />
              <StatusText status={user.status} />
            </div>
            <p className="text-xs text-light-on-surface-variant font-mono truncate">
              {user.memberId} · UID: {user.uid}
            </p>
            <p className="text-xs text-light-on-surface-variant truncate">
              {user.email} · {user.mobileNumber || 'No mobile'}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-right">
          <div className="rounded-xl bg-light-surface-container/70 dark:bg-dark-surface-container px-4 py-2">
            <span className="text-[11px] text-light-on-surface-variant block">Available Balance</span>
            <strong className="font-mono text-sm">{formatPKR(wallet?.availableBalance || 0)}</strong>
          </div>
          <div className="rounded-xl bg-light-surface-container/70 dark:bg-dark-surface-container px-4 py-2">
            <span className="text-[11px] text-light-on-surface-variant block">Active Plan</span>
            <strong className="text-sm">{activePlan?.planName || 'None'}</strong>
          </div>
        </div>
      </Card>

      {/* 7 Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-label border transition-colors cursor-pointer ${
                active
                  ? 'bg-royal-blue text-white border-royal-blue shadow-sm'
                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant/60 hover:bg-light-surface-container'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5 p-5 space-y-3 text-xs">
            <h3 className="font-headline text-headline-sm flex items-center gap-2">
              <Wallet className="w-4 h-4 text-royal-blue" /> Account &amp; Wallet Summary
            </h3>
            {[
              ['Registration Date', formatKarachiDate(user.createdAt)],
              ['Last Login Date', user.lastLoginAt ? formatKarachiDate(user.lastLoginAt) : 'Not recorded yet'],
              ['Last Login Device', user.lastLoginDevice || 'Not recorded yet'],
              ['Verification Status', getKycStatusLabel(user.kycStatus)],
              ['Total Balance', formatPKR(wallet?.totalBalance || 0)],
              ['Available Balance', formatPKR(wallet?.availableBalance || 0)],
              ['Reserved Balance', formatPKR(wallet?.reservedBalance || 0)],
              ['Total Deposits', formatPKR(wallet?.totalDeposit || 0)],
              ['Total Withdrawals', formatPKR(wallet?.totalWithdrawal || 0)],
              ['Total Earnings', formatPKR(wallet?.totalEarnings || 0)],
              ['Active Plan', activePlan?.planName || 'None'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 py-1.5 border-b border-light-outline-variant/40">
                <span className="text-light-on-surface-variant">{k}</span>
                <span className="font-mono text-right break-all">{v}</span>
              </div>
            ))}
          </Card>

          <Card className="lg:col-span-7 p-5 space-y-3">
            <h3 className="font-headline text-headline-sm">Unified Account Activity Timeline</h3>
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {timeline.map((item) => (
                <div key={item.id} className="p-3 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-label">
                      <span className="text-royal-blue dark:text-sky-blue mr-1.5">[{item.category}]</span>
                      {item.title}
                    </p>
                    <p className="text-light-on-surface-variant break-words">{item.detail}</p>
                    <p className="text-[11px] font-mono text-light-on-surface-variant">{formatKarachiDate(item.at)}</p>
                  </div>
                  <StatusText status={item.status} />
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'personal' && (
        <Card className="p-6 space-y-4 text-xs">
          <h3 className="font-headline text-headline-sm">Personal &amp; Verified Identity Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              ['Username', user.username],
              ['Member ID', user.memberId],
              ['Email Address', user.email],
              ['Mobile Number', user.mobileNumber || '—'],
              ['Full Legal Name', latestKyc?.fullLegalName || 'Not submitted'],
              ['Father / Husband Name', latestKyc?.fatherOrHusbandName || 'Not submitted'],
              ['Masked CNIC', latestKyc?.cnicMasked || 'Not submitted'],
              ['Country', latestKyc?.country || 'Pakistan'],
              ['Province', latestKyc?.province || '—'],
              ['District', latestKyc?.district || '—'],
              ['City', latestKyc?.city || '—'],
              ['Residential Address', latestKyc?.address || '—'],
            ].map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container">
                <span className="text-[11px] text-light-on-surface-variant block">{k}</span>
                <strong className="text-sm font-medium break-words">{v}</strong>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-light-on-surface-variant">
            To view the complete unmasked CNIC number or CNIC images (audit-logged), open the Documents tab.
          </p>
        </Card>
      )}

      {activeTab === 'documents' && (
        <Card className="p-6 space-y-4">
          <h3 className="font-headline text-headline-sm flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-royal-blue" /> Identity Document Vault
          </h3>
          {kycReqs.length === 0 ? (
            <p className="text-xs text-light-on-surface-variant">No CNIC documents have been submitted by this user.</p>
          ) : (
            <div className="space-y-4">
              {kycReqs.map((r) => (
                <div key={r.id} className="rounded-xl border border-light-outline-variant/70 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono font-semibold">{r.id}</p>
                      <p className="text-light-on-surface-variant">
                        Submitted {formatKarachiDate(r.submittedAt || r.createdAt)} · Masked CNIC: {r.cnicMasked}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusText status={r.status === 'approved' ? 'verified' : r.status} />
                      {loadedDocReqId !== r.id && (
                        <Button size="sm" variant="secondary" disabled={docLoading} onClick={() => void handleLoadDocs(r.id)}>
                          <Eye className="w-3.5 h-3.5" /> Load Documents
                        </Button>
                      )}
                    </div>
                  </div>
                  {loadedDocReqId === r.id && loadedDoc && (
                    <div className="space-y-2 pt-2">
                      <p className="text-xs">
                        Full CNIC (Audit Logged): <strong className="font-mono text-royal-blue dark:text-sky-blue">{loadedDoc.cnicFull}</strong>
                      </p>
                      <KycDocumentViewer
                        request={r}
                        document={loadedDoc}
                        isAdminMode={true}
                        onLogDownload={logKycDocumentDownload}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'verification' && (
        <Card className="p-6 space-y-4 text-xs">
          <h3 className="font-headline text-headline-sm">Verification History &amp; Review Notes</h3>
          {kycEvents.length === 0 ? (
            <p className="text-light-on-surface-variant">No verification activity logged yet.</p>
          ) : (
            <div className="space-y-2">
              {kycEvents.map((ev) => (
                <div key={ev.id} className="p-3 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex items-start justify-between gap-2">
                  <div>
                    <p className="font-label capitalize">{ev.action.replace(/_/g, ' ')}</p>
                    <p className="text-light-on-surface-variant">{ev.note}</p>
                    <p className="font-mono text-[11px] text-light-on-surface-variant">
                      Ref: {ev.requestId} · Actor: {ev.actorEmail} · {formatKarachiDate(ev.createdAt)}
                    </p>
                  </div>
                  <StatusText status={ev.statusAfter === 'approved' ? 'verified' : ev.statusAfter} />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {activeTab === 'financial' && (
        <div className="space-y-5">
          <Card className="p-5 space-y-3 text-xs">
            <h3 className="font-headline text-headline-sm">Transactions ({transactions.length})</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[640px]">
                <thead className="border-b border-light-outline-variant/60 text-light-on-surface-variant">
                  <tr>
                    <th className="py-2 pr-3">Date (PKT)</th>
                    <th className="py-2 pr-3">Title / Ref</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/40">
                  {transactions.length === 0 ? (
                    <tr><td colSpan={4} className="py-4 text-light-on-surface-variant">No transactions recorded.</td></tr>
                  ) : (
                    transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 pr-3 font-mono">{formatKarachiDate(t.createdAt)}</td>
                        <td className="py-2 pr-3">{t.title} <span className="font-mono text-light-on-surface-variant">({t.reference})</span></td>
                        <td className="py-2 pr-3 font-mono">{t.direction === 'credit' ? '+' : '-'}{formatPKR(t.amount)}</td>
                        <td className="py-2 pr-3"><StatusText status={t.status} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <Card className="p-5 space-y-2">
              <h4 className="font-headline text-headline-sm">Purchased Plans ({plans.length})</h4>
              {plans.length === 0 ? <p className="text-light-on-surface-variant">No plans purchased.</p> : plans.map((p) => (
                <div key={p.id} className="p-2.5 rounded-lg bg-light-surface-container/60 flex justify-between items-center">
                  <div>
                    <p className="font-label">{p.planName}</p>
                    <p className="text-light-on-surface-variant font-mono">Daily {formatPKR(p.dailyEarning)} · Paid {formatPKR(p.price)}</p>
                  </div>
                  <StatusText status={p.status} />
                </div>
              ))}
            </Card>
            <Card className="p-5 space-y-2">
              <h4 className="font-headline text-headline-sm">Earnings Claims ({earnings.length})</h4>
              {earnings.length === 0 ? <p className="text-light-on-surface-variant">No earnings claimed.</p> : earnings.slice(0, 15).map((e) => (
                <div key={e.id} className="p-2.5 rounded-lg bg-light-surface-container/60 flex justify-between items-center">
                  <span>{e.planName} · {e.claimDate}</span>
                  <strong className="font-mono text-emerald-600 dark:text-emerald-400">+{formatPKR(e.amount)}</strong>
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="space-y-5 text-xs">
          <Card className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-headline text-headline-sm flex items-center gap-2">
                <MonitorSmartphone className="w-4 h-4 text-royal-blue" /> Login Sessions ({sessions.length})
              </h3>
              <Button size="sm" variant="secondary" onClick={() => void sendRecoveryEmail(user.email, user)}>
                <KeyRound className="w-3.5 h-3.5" /> Send Password Reset Email
              </Button>
            </div>
            {sessions.length === 0 ? (
              <p className="text-light-on-surface-variant">No tracked sessions yet. Sessions appear on next user login.</p>
            ) : (
              <div className="space-y-2">
                {sessions.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="font-label">{s.browserName} on {s.osName} ({s.deviceType})</p>
                      <p className="font-mono text-[11px] text-light-on-surface-variant">
                        {s.sessionRef} · Started {formatKarachiDate(s.createdAt)}
                        {s.logoutAt ? ` · Ended ${formatKarachiDate(s.logoutAt)}` : ''}
                      </p>
                      {s.revokeReason && <p className="text-red-600 dark:text-red-300">Revoked: {s.revokeReason}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusText status={s.status} />
                      {s.status === 'active' && (
                        <Button size="sm" variant="danger" onClick={() => setRevokeTarget(s)}>
                          Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="font-headline text-headline-sm flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-royal-blue" /> Security &amp; Password Events ({securityEvents.length})
            </h3>
            <p className="text-[11px] text-light-on-surface-variant">
              Actual passwords, hashes, and tokens are never stored, displayed, or logged.
            </p>
            {securityEvents.length === 0 ? (
              <p className="text-light-on-surface-variant">No security events recorded for this account yet.</p>
            ) : (
              <div className="space-y-1.5">
                {securityEvents.map((e) => (
                  <div key={e.id} className="p-2.5 rounded-lg border border-light-outline-variant/50 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-label">{e.title}</p>
                      <p className="text-light-on-surface-variant">{e.note || e.eventType}</p>
                      <p className="font-mono text-[11px] text-light-on-surface-variant">
                        {e.actorRole.toUpperCase()}: {e.actor} · {formatKarachiDate(e.createdAt)}
                      </p>
                    </div>
                    <StatusText status={e.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {activeTab === 'admin' && (
        <Card className="p-5 space-y-3 text-xs">
          <h3 className="font-headline text-headline-sm">Admin Audit Actions ({auditLogs.length})</h3>
          {auditLogs.length === 0 ? (
            <p className="text-light-on-surface-variant">No admin actions recorded for this user yet.</p>
          ) : (
            <div className="space-y-2">
              {auditLogs.map((l) => (
                <div key={l.id} className="p-3 rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container flex justify-between items-start gap-2">
                  <div>
                    <p className="font-mono font-semibold">{l.action}</p>
                    <p className="text-light-on-surface-variant">{l.reason}</p>
                    <p className="font-mono text-[11px] text-light-on-surface-variant">
                      Admin: {l.adminEmail} · {formatKarachiDate(l.createdAt)}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Suspend / Restore Dialog */}
      <Dialog
        open={statusDialogOpen}
        onClose={() => setStatusDialogOpen(false)}
        title={user.status === 'active' ? 'Suspend User Account' : 'Restore User Account'}
      >
        <div className="space-y-4 text-xs">
          <Label htmlFor="adm-usr-reason">Documented Reason *</Label>
          <Textarea
            id="adm-usr-reason"
            rows={3}
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
            placeholder="Reason for changing account status..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setStatusDialogOpen(false)}>Cancel</Button>
            <Button
              variant={user.status === 'active' ? 'danger' : 'primary'}
              disabled={busy || statusReason.trim().length < 3}
              onClick={async () => {
                setBusy(true);
                try {
                  await toggleUserStatus(user, user.status === 'active' ? 'blocked' : 'active', statusReason.trim());
                  setStatusReason('');
                  setStatusDialogOpen(false);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Confirm
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Revoke Session Dialog */}
      <Dialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={`Revoke Session ${revokeTarget?.sessionRef || ''}`}
      >
        <div className="space-y-4 text-xs">
          <p className="text-light-on-surface-variant">
            Revoking this session will immediately sign the user out of that active session on their browser.
          </p>
          <Textarea
            rows={3}
            value={revokeReason}
            onChange={(e) => setRevokeReason(e.target.value)}
            placeholder="Enter documented security reason (min 4 chars)..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRevokeTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={busy || revokeReason.trim().length < 4}
              onClick={async () => {
                if (!revokeTarget) return;
                setBusy(true);
                try {
                  const ok = await revokeUserSession(revokeTarget, revokeReason);
                  if (ok) {
                    setRevokeTarget(null);
                    setRevokeReason('');
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              Revoke Session
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
