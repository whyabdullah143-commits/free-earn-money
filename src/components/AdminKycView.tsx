import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquarePlus,
  Search,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/src/context/AppContext';
import { formatKarachiDate, formatKarachiDayKey, getInitials, safeUrl, toEpochMs } from '@/src/lib/utils';
import {
  KYC_CORRECTION_REASONS,
  KYC_REJECTION_REASONS,
  formatCnic,
  getKycStatusLabel,
  isValidCnic,
} from '@/src/lib/kyc';
import { KycDocumentViewer } from '@/src/components/KycDocumentViewer';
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
import type { KycDocumentRecord, KycRequestRecord, UserProfile } from '@/src/types';

type KycTab =
  | 'all'
  | 'unverified'
  | 'pending'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'revoked';

export const AdminKycView: React.FC<{ initialFilter?: KycTab }> = ({ initialFilter = 'all' }) => {
  const {
    adminUsers,
    adminKycRequests,
    adminKycReviewEvents,
    adminKycRegistry,
    getKycDocument,
    logKycDocumentDownload,
    markKycUnderReview,
    requestKycCorrections,
    addKycReviewNote,
    searchKycByFullCnic,
    reviewKycRequest,
    revokeUserKyc,
    openAdminUserDetail,
  } = useApp();

  const [tab, setTab] = useState<KycTab>(initialFilter);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [cnicQuery, setCnicQuery] = useState('');
  const [cnicMatches, setCnicMatches] = useState<KycRequestRecord[] | null>(null);
  const [cnicSearching, setCnicSearching] = useState(false);

  const [selectedReq, setSelectedReq] = useState<KycRequestRecord | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [docRecord, setDocRecord] = useState<KycDocumentRecord | null>(null);
  const [docLoading, setDocLoading] = useState(false);

  // Action dialogs
  const [approveChecked, setApproveChecked] = useState(false);
  const [overrideDuplicate, setOverrideDuplicate] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [approveNote, setApproveNote] = useState('');

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectPreset, setRejectPreset] = useState<string>(KYC_REJECTION_REASONS[0]);
  const [rejectCustom, setRejectCustom] = useState('');

  const [corrOpen, setCorrOpen] = useState(false);
  const [corrPreset, setCorrPreset] = useState<string>(KYC_CORRECTION_REASONS[0]);
  const [corrCustom, setCorrCustom] = useState('');

  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');

  const [internalNote, setInternalNote] = useState('');
  const [busy, setBusy] = useState(false);

  const sortedRequests = useMemo(
    () =>
      [...adminKycRequests].sort(
        (a, b) => toEpochMs(b.submittedAt || b.createdAt) - toEpochMs(a.submittedAt || a.createdAt),
      ),
    [adminKycRequests],
  );

  // Map latest request per user
  const latestReqByUser = useMemo(() => {
    const map = new Map<string, KycRequestRecord>();
    for (const r of sortedRequests) {
      if (!map.has(r.userId)) map.set(r.userId, r);
    }
    return map;
  }, [sortedRequests]);

  // Live counters for 7 tabs
  const counts = useMemo(() => {
    const unverifiedUsers = adminUsers.filter((u) => (u.kycStatus || 'unverified') === 'unverified').length;
    const pending = sortedRequests.filter((r) => r.status === 'pending').length;
    const underReview = sortedRequests.filter((r) => r.status === 'under_review').length;
    const verified = adminUsers.filter((u) => u.kycStatus === 'verified').length;
    const rejected = sortedRequests.filter((r) => r.status === 'rejected' || r.status === 'correction_requested').length;
    const revoked = sortedRequests.filter((r) => r.status === 'revoked').length;
    return {
      all: adminUsers.length,
      unverified: unverifiedUsers,
      pending,
      under_review: underReview,
      verified,
      rejected,
      revoked,
    };
  }, [adminUsers, sortedRequests]);

  const tabs: { key: KycTab; label: string; count: number }[] = [
    { key: 'all', label: 'All Accounts', count: counts.all },
    { key: 'unverified', label: 'Unverified', count: counts.unverified },
    { key: 'pending', label: 'Pending Requests', count: counts.pending },
    { key: 'under_review', label: 'Under Review', count: counts.under_review },
    { key: 'verified', label: 'Verified Accounts', count: counts.verified },
    { key: 'rejected', label: 'Rejected / Corrections', count: counts.rejected },
    { key: 'revoked', label: 'Revoked', count: counts.revoked },
  ];

  // Unified rows for display
  const filteredRows = useMemo(() => {
    if (cnicMatches !== null) {
      return cnicMatches.map((r) => ({
        user: adminUsers.find((u) => u.uid === r.userId) || null,
        req: r,
      }));
    }

    const q = search.trim().toLowerCase();
    const matchSearch = (u: UserProfile | null, r: KycRequestRecord | null) => {
      if (!q) return true;
      const fields = [
        u?.uid,
        u?.memberId,
        u?.username,
        u?.email,
        u?.mobileNumber,
        r?.id,
        r?.fullLegalName,
        r?.username,
        r?.registeredEmail,
        r?.mobileNumber,
        r?.cnicMasked,
        r?.memberId,
      ];
      return fields.some((f) => (f || '').toLowerCase().includes(q));
    };

    const matchDate = (u: UserProfile | null, r: KycRequestRecord | null) => {
      if (!dateFilter) return true;
      const regDay = formatKarachiDayKey(u?.createdAt);
      const subDay = formatKarachiDayKey(r?.submittedAt || r?.createdAt);
      const revDay = formatKarachiDayKey(r?.reviewedAt);
      return regDay === dateFilter || subDay === dateFilter || revDay === dateFilter;
    };

    if (tab === 'pending' || tab === 'under_review' || tab === 'rejected' || tab === 'revoked') {
      return sortedRequests
        .filter((r) => {
          if (tab === 'rejected') return r.status === 'rejected' || r.status === 'correction_requested';
          return r.status === tab;
        })
        .map((r) => ({ user: adminUsers.find((u) => u.uid === r.userId) || null, req: r }))
        .filter(({ user, req }) => matchSearch(user, req) && matchDate(user, req));
    }

    return adminUsers
      .filter((u) => {
        const st = u.kycStatus || 'unverified';
        if (tab === 'unverified') return st === 'unverified';
        if (tab === 'verified') return st === 'verified';
        return true;
      })
      .map((u) => ({ user: u, req: latestReqByUser.get(u.uid) || null }))
      .filter(({ user, req }) => matchSearch(user, req) && matchDate(user, req));
  }, [adminUsers, sortedRequests, latestReqByUser, tab, search, dateFilter, cnicMatches]);

  const handleOpenDetail = async (user: UserProfile | null, req: KycRequestRecord | null) => {
    setSelectedUser(user || (req ? adminUsers.find((u) => u.uid === req.userId) || null : null));
    setSelectedReq(req);
    setDocRecord(null);
    setInternalNote('');
    setApproveChecked(false);
    setOverrideDuplicate(false);
    setApproveNote('');
    if (req) {
      setDocLoading(true);
      try {
        const loaded = await getKycDocument(req.id, true);
        setDocRecord(loaded);
      } finally {
        setDocLoading(false);
      }
    }
  };

  const handleCnicSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cnicQuery.trim()) {
      setCnicMatches(null);
      return;
    }
    const formatted = formatCnic(cnicQuery);
    if (!isValidCnic(formatted)) {
      toast.error('Enter a complete 13-digit CNIC (XXXXX-XXXXXXX-X) for audited search.');
      return;
    }
    setCnicSearching(true);
    try {
      const results = await searchKycByFullCnic(formatted);
      setCnicMatches(results);
      if (results.length === 0) toast.info('No verification requests matched that CNIC.');
    } finally {
      setCnicSearching(false);
    }
  };

  const duplicateConflict = useMemo(() => {
    if (!selectedReq) return null;
    const match = adminKycRegistry.find(
      (g) => g.cnicHash === selectedReq.cnicHash && g.userId !== selectedReq.userId,
    );
    return match || null;
  }, [selectedReq, adminKycRegistry]);

  const selectedReqEvents = useMemo(
    () =>
      selectedReq
        ? [...adminKycReviewEvents]
            .filter((e) => e.requestId === selectedReq.id)
            .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt))
        : [],
    [selectedReq, adminKycReviewEvents],
  );

  const selectedUserPrevReqs = useMemo(
    () =>
      selectedReq
        ? sortedRequests.filter((r) => r.userId === selectedReq.userId && r.id !== selectedReq.id)
        : [],
    [selectedReq, sortedRequests],
  );

  const canReviewSelected =
    selectedReq && ['pending', 'under_review', 'correction_requested'].includes(selectedReq.status);

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-sm flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-royal-blue dark:text-sky-blue" />
              Account Verification Center (KYC)
            </h2>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Manual identity review queue, private document vault, duplicate CNIC checks, and audit trail.
            </p>
          </div>
          {counts.pending > 0 && (
            <span className="text-xs font-label px-3 py-1.5 rounded-lg bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-200 border border-orange-300/60">
              {counts.pending} Pending Request{counts.pending === 1 ? '' : 's'}
            </span>
          )}
        </div>

        {/* 7 Tabs with Live Counters */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => {
            const active = tab === t.key && cnicMatches === null;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setCnicMatches(null);
                  setTab(t.key);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-label border transition-colors cursor-pointer flex items-center gap-2 ${
                  active
                    ? 'bg-royal-blue text-white border-royal-blue shadow-sm'
                    : 'bg-light-surface-container/60 dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant/60 dark:border-dark-outline-variant hover:bg-light-surface-container'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md ${
                    active ? 'bg-white/20 text-white' : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Filter Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search User ID, username, email, mobile, request ID, masked CNIC..."
              className="pl-9"
            />
          </div>
          <div className="lg:col-span-2">
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              title="Filter by Registration, Submission, or Approval Date"
            />
          </div>
          <form onSubmit={handleCnicSearch} className="lg:col-span-5 flex gap-2">
            <Input
              value={cnicQuery}
              onChange={(e) => setCnicQuery(formatCnic(e.target.value))}
              maxLength={15}
              placeholder="Audited full CNIC search (XXXXX-XXXXXXX-X)"
              className="font-mono text-xs"
            />
            <Button type="submit" size="sm" variant="secondary" disabled={cnicSearching}>
              {cnicSearching ? 'Searching...' : 'Find CNIC'}
            </Button>
            {cnicMatches !== null && (
              <Button type="button" size="sm" variant="outline" onClick={() => { setCnicMatches(null); setCnicQuery(''); }}>
                Clear
              </Button>
            )}
          </form>
        </div>
        {cnicMatches !== null && (
          <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300/60 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200">
            Showing audited full-CNIC hash match results ({cnicMatches.length}). This search has been logged in Admin Audit Logs.
          </div>
        )}
      </Card>

      {/* Main Queue Table */}
      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[820px]">
            <thead className="bg-light-surface-container/80 dark:bg-dark-surface-container text-[11px] font-label uppercase tracking-wider text-light-on-surface-variant">
              <tr>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Request / CNIC</th>
                <th className="py-3 px-4">Dates (PKT)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/40 text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-light-on-surface-variant">
                    No matching accounts or verification requests found.
                  </td>
                </tr>
              ) : (
                filteredRows.map(({ user, req }) => {
                  const rowKey = req ? `${req.id}` : `u-${user?.uid}`;
                  const displayName = user?.username || req?.username || 'User';
                  const displayEmail = user?.email || req?.registeredEmail || '—';
                  const displayMobile = req?.mobileNumber || user?.mobileNumber || '—';
                  const memberId = user?.memberId || req?.memberId || '—';
                  const avatar = safeUrl(user?.avatarUrl);
                  const rowStatus = req
                    ? req.status === 'pending'
                      ? 'pending_verification'
                      : req.status === 'rejected'
                      ? 'verification_rejected'
                      : req.status === 'approved'
                      ? 'verified'
                      : req.status
                    : user?.kycStatus || 'unverified';

                  return (
                    <tr key={rowKey} className="hover:bg-light-surface-container/40 dark:hover:bg-dark-surface-container/30 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {avatar ? (
                            <img src={avatar} alt={displayName} className="w-9 h-9 rounded-full object-cover shrink-0" />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-light-primary text-white flex items-center justify-center font-label text-xs shrink-0">
                              {getInitials(displayName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-label text-sm truncate">{displayName}</p>
                            <p className="font-mono text-[11px] text-light-on-surface-variant">{memberId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="truncate max-w-[190px]">{displayEmail}</p>
                        <p className="text-light-on-surface-variant font-mono text-[11px]">{displayMobile}</p>
                      </td>
                      <td className="py-3 px-4">
                        {req ? (
                          <>
                            <p className="font-mono font-medium">{req.id}</p>
                            <p className="font-mono text-[11px] text-light-on-surface-variant">CNIC: {req.cnicMasked}</p>
                          </>
                        ) : (
                          <span className="text-light-on-surface-variant">No submission</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-light-on-surface-variant space-y-0.5">
                        <p>Reg: {formatKarachiDate(user?.createdAt)}</p>
                        {req && <p>Sub: {formatKarachiDate(req.submittedAt || req.createdAt)}</p>}
                        {req?.reviewedAt && <p>Rev: {formatKarachiDate(req.reviewedAt)}</p>}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={rowStatus} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void handleOpenDetail(user, req)}
                          >
                            <Eye className="w-3.5 h-3.5" /> {req ? 'Review' : 'Details'}
                          </Button>
                          {(user?.uid || req?.userId) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openAdminUserDetail(user?.uid || req!.userId, 'overview')}
                            >
                              <UserIcon className="w-3.5 h-3.5" /> Profile
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Protected Verification Details Drawer / Dialog */}
      <Dialog
        open={Boolean(selectedReq || selectedUser)}
        onClose={() => {
          setSelectedReq(null);
          setSelectedUser(null);
          setDocRecord(null);
        }}
        title={selectedReq ? `Verification Review — ${selectedReq.id}` : `Account Status — ${selectedUser?.username || ''}`}
        description="Private identity review record. Viewing documents and downloading copies are strictly audit-logged."
      >
        <div className="space-y-5 max-h-[75vh] overflow-y-auto pr-1 text-xs">
          {/* User Identity Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-light-surface-container/70 dark:bg-dark-surface-container p-3.5">
            <div className="flex items-center gap-3">
              {safeUrl(selectedUser?.avatarUrl) ? (
                <img src={safeUrl(selectedUser?.avatarUrl)} alt="" className="w-11 h-11 rounded-full object-cover" />
              ) : (
                <div className="w-11 h-11 rounded-full bg-light-primary text-white flex items-center justify-center font-label">
                  {getInitials(selectedUser?.username || selectedReq?.username || 'U')}
                </div>
              )}
              <div>
                <p className="font-label text-sm">{selectedUser?.username || selectedReq?.username}</p>
                <p className="text-light-on-surface-variant font-mono">
                  {selectedUser?.memberId || selectedReq?.memberId} · Account: {selectedUser?.status || 'active'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusText
                status={
                  selectedReq
                    ? selectedReq.status === 'pending'
                      ? 'pending_verification'
                      : selectedReq.status === 'rejected'
                      ? 'verification_rejected'
                      : selectedReq.status === 'approved'
                      ? 'verified'
                      : selectedReq.status
                    : selectedUser?.kycStatus || 'unverified'
                }
              />
              {(selectedUser?.uid || selectedReq?.userId) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openAdminUserDetail(selectedUser?.uid || selectedReq!.userId, 'overview')}
                >
                  Open Profile
                </Button>
              )}
            </div>
          </div>

          {duplicateConflict && (
            <div className="rounded-xl border border-red-400 bg-red-50 dark:bg-red-950/50 p-3 flex items-start gap-2.5 text-red-900 dark:text-red-100">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
              <div>
                <p className="font-label">Duplicate CNIC Warning</p>
                <p>
                  This CNIC hash is already approved on account <span className="font-mono">{duplicateConflict.userId}</span> (Req: {duplicateConflict.kycRequestId}). Review carefully before approving.
                </p>
              </div>
            </div>
          )}

          {selectedReq ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant p-3.5">
                <p><strong>User ID:</strong> <span className="font-mono">{selectedReq.userId}</span></p>
                <p><strong>Username:</strong> {selectedReq.username}</p>
                <p><strong>Registered Email:</strong> {selectedReq.registeredEmail}</p>
                <p><strong>Mobile Number:</strong> {selectedReq.mobileNumber}</p>
                <p><strong>Full Legal Name:</strong> {selectedReq.fullLegalName}</p>
                <p><strong>Father / Husband Name:</strong> {selectedReq.fatherOrHusbandName}</p>
                <p className="sm:col-span-2">
                  <strong>Complete CNIC Number:</strong>{' '}
                  <span className="font-mono font-bold text-sm text-royal-blue dark:text-sky-blue">
                    {docRecord?.cnicFull || (docLoading ? 'Decrypting...' : selectedReq.cnicMasked)}
                  </span>
                </p>
                <p><strong>Country / Province:</strong> {selectedReq.country}, {selectedReq.province}</p>
                <p><strong>District / City:</strong> {selectedReq.district}, {selectedReq.city}</p>
                <p className="sm:col-span-2"><strong>Complete Address:</strong> {selectedReq.address}</p>
                <p><strong>Submitted At:</strong> {formatKarachiDate(selectedReq.submittedAt || selectedReq.createdAt)}</p>
                <p><strong>Reviewed At:</strong> {selectedReq.reviewedAt ? formatKarachiDate(selectedReq.reviewedAt) : 'Not reviewed yet'}</p>
                {selectedReq.rejectionReason && (
                  <p className="sm:col-span-2 text-red-700 dark:text-red-300">
                    <strong>Rejection / Revoke Reason:</strong> {selectedReq.rejectionReason}
                  </p>
                )}
              </div>

              {/* Protected Document Viewer */}
              <div className="space-y-2">
                <h4 className="font-label text-sm">Submitted Identity Documents</h4>
                {docLoading ? (
                  <div className="p-6 text-center rounded-xl bg-light-surface-container/60 dark:bg-dark-surface-container">
                    Loading private CNIC documents...
                  </div>
                ) : docRecord ? (
                  <KycDocumentViewer
                    request={selectedReq}
                    document={docRecord}
                    isAdminMode={true}
                    onLogDownload={logKycDocumentDownload}
                  />
                ) : (
                  <p className="text-light-error">Private document record could not be loaded.</p>
                )}
              </div>

              {/* Admin Action Buttons */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-light-outline-variant/60">
                {selectedReq.status === 'pending' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const ok = await markKycUnderReview(selectedReq);
                        if (ok) setSelectedReq({ ...selectedReq, status: 'under_review' });
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Clock className="w-3.5 h-3.5" /> Mark Under Review
                  </Button>
                )}
                {canReviewSelected && (
                  <>
                    <Button size="sm" onClick={() => setApproveOpen(true)}>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve Verification
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setCorrOpen(true)}>
                      <AlertTriangle className="w-3.5 h-3.5" /> Request Corrections
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => setRejectOpen(true)}>
                      <XCircle className="w-3.5 h-3.5" /> Reject Verification
                    </Button>
                  </>
                )}
                {selectedReq.status === 'approved' && selectedUser && (
                  <Button size="sm" variant="danger" onClick={() => setRevokeOpen(true)}>
                    <ShieldAlert className="w-3.5 h-3.5" /> Revoke Verification
                  </Button>
                )}
              </div>

              {/* Internal Review Note Form */}
              <div className="space-y-2 rounded-xl bg-light-surface-container/50 dark:bg-dark-surface-container p-3.5">
                <Label htmlFor="kyc-internal-note">Add Internal Review Note (Admin Only)</Label>
                <div className="flex gap-2">
                  <Input
                    id="kyc-internal-note"
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="Record verification observations..."
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || internalNote.trim().length < 3}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const ok = await addKycReviewNote(selectedReq, internalNote);
                        if (ok) setInternalNote('');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" /> Save Note
                  </Button>
                </div>
              </div>

              {/* Review History */}
              <div className="space-y-2">
                <h4 className="font-label text-xs uppercase tracking-wider text-light-on-surface-variant">
                  Review History ({selectedReqEvents.length})
                </h4>
                {selectedReqEvents.length === 0 ? (
                  <p className="text-light-on-surface-variant">No review events logged yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedReqEvents.map((ev) => (
                      <div key={ev.id} className="p-2.5 rounded-lg bg-light-surface-container/60 dark:bg-dark-surface-container flex items-start justify-between gap-2">
                        <div>
                          <p className="font-label capitalize">{ev.action.replace(/_/g, ' ')}</p>
                          <p className="text-light-on-surface-variant">{ev.note}</p>
                          <p className="text-[11px] font-mono text-light-on-surface-variant">
                            By: {ev.actorEmail} · {formatKarachiDate(ev.createdAt)}
                          </p>
                        </div>
                        <StatusText status={ev.statusAfter === 'pending' ? 'pending_verification' : ev.statusAfter === 'approved' ? 'verified' : ev.statusAfter} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedUserPrevReqs.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-light-outline-variant/50">
                  <h4 className="font-label text-xs uppercase tracking-wider text-light-on-surface-variant">
                    Previous Verification Requests ({selectedUserPrevReqs.length})
                  </h4>
                  {selectedUserPrevReqs.map((pr) => (
                    <div key={pr.id} className="flex items-center justify-between p-2 rounded-lg border border-light-outline-variant/50">
                      <span className="font-mono">{pr.id} · {formatKarachiDate(pr.submittedAt)}</span>
                      <StatusText status={pr.status === 'approved' ? 'verified' : pr.status} />
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-light-on-surface-variant">
              This user has not submitted a verification request yet. Current status: <strong>{getKycStatusLabel(selectedUser?.kycStatus)}</strong>.
            </p>
          )}
        </div>
      </Dialog>

      {/* Approve Confirmation Dialog */}
      <Dialog
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Confirm Verification Approval"
        description="Confirm that you manually inspected both CNIC sides and matched the user's legal name, CNIC number, and address."
      >
        <div className="space-y-4 text-xs">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" checked={approveChecked} onChange={(e) => setApproveChecked(e.target.checked)} className="mt-0.5 accent-royal-blue" />
            <span>I confirm I manually verified this user's CNIC details and documents.</span>
          </label>
          {duplicateConflict && (
            <label className="flex items-start gap-2.5 cursor-pointer text-red-700 dark:text-red-300">
              <input type="checkbox" checked={overrideDuplicate} onChange={(e) => setOverrideDuplicate(e.target.checked)} className="mt-0.5 accent-red-600" />
              <span>Authorize duplicate CNIC exception (documented reason required below).</span>
            </label>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="kyc-approve-note">Approval Note (optional, required for override)</Label>
            <Textarea id="kyc-approve-note" rows={2} value={approveNote} onChange={(e) => setApproveNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setApproveOpen(false)}>Cancel</Button>
            <Button
              disabled={busy || !approveChecked || (Boolean(duplicateConflict) && (!overrideDuplicate || approveNote.trim().length < 5))}
              onClick={async () => {
                if (!selectedReq) return;
                setBusy(true);
                try {
                  const ok = await reviewKycRequest(selectedReq, 'approved', approveNote, overrideDuplicate);
                  if (ok) {
                    setApproveOpen(false);
                    setSelectedReq(null);
                    setDocRecord(null);
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? 'Approving...' : 'Approve & Verify'}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectOpen} onClose={() => setRejectOpen(false)} title="Reject Verification Request">
        <div className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <Label htmlFor="kyc-reject-preset">Preset Rejection Reason</Label>
            <Select id="kyc-reject-preset" value={rejectPreset} onChange={(e) => setRejectPreset(e.target.value)}>
              {KYC_REJECTION_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kyc-reject-custom">Custom Details / Reason *</Label>
            <Textarea id="kyc-reject-custom" rows={3} value={rejectCustom} onChange={(e) => setRejectCustom(e.target.value)} placeholder="Add specific guidance for the user..." />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                if (!selectedReq) return;
                const finalReason = rejectCustom.trim() ? `${rejectPreset}: ${rejectCustom.trim()}` : rejectPreset;
                setBusy(true);
                try {
                  const ok = await reviewKycRequest(selectedReq, 'rejected', finalReason);
                  if (ok) {
                    setRejectOpen(false);
                    setRejectCustom('');
                    setSelectedReq(null);
                    setDocRecord(null);
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Request Corrections Dialog */}
      <Dialog open={corrOpen} onClose={() => setCorrOpen(false)} title="Request Verification Corrections">
        <div className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <Label htmlFor="kyc-corr-preset">Correction Type</Label>
            <Select id="kyc-corr-preset" value={corrPreset} onChange={(e) => setCorrPreset(e.target.value)}>
              {KYC_CORRECTION_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kyc-corr-custom">Specific Instructions *</Label>
            <Textarea id="kyc-corr-custom" rows={3} value={corrCustom} onChange={(e) => setCorrCustom(e.target.value)} placeholder="Explain clearly what the user should correct and re-upload..." />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCorrOpen(false)}>Cancel</Button>
            <Button
              disabled={busy}
              onClick={async () => {
                if (!selectedReq) return;
                const finalReason = corrCustom.trim() ? `${corrPreset}: ${corrCustom.trim()}` : corrPreset;
                setBusy(true);
                try {
                  const ok = await requestKycCorrections(selectedReq, finalReason);
                  if (ok) {
                    setCorrOpen(false);
                    setCorrCustom('');
                    setSelectedReq(null);
                    setDocRecord(null);
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              Send Correction Request
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Revoke Verification Dialog */}
      <Dialog open={revokeOpen} onClose={() => setRevokeOpen(false)} title="Revoke Account Verification">
        <div className="space-y-4 text-xs">
          <p className="text-light-on-surface-variant">
            Revoking verification will lock future plan purchases while preserving the user's existing wallet balance. A documented reason is mandatory.
          </p>
          <Textarea rows={3} value={revokeReason} onChange={(e) => setRevokeReason(e.target.value)} placeholder="Enter documented reason (minimum 5 characters)..." />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRevokeOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={busy || revokeReason.trim().length < 5}
              onClick={async () => {
                if (!selectedUser) return;
                setBusy(true);
                try {
                  const ok = await revokeUserKyc(selectedUser, revokeReason);
                  if (ok) {
                    setRevokeOpen(false);
                    setRevokeReason('');
                    setSelectedReq(null);
                    setDocRecord(null);
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              Confirm Revoke
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
