import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  MonitorSmartphone,
  Search,
  ShieldAlert,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '@/src/context/AppContext';
import { formatKarachiDate, formatKarachiDayKey, toEpochMs } from '@/src/lib/utils';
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
import type { AppTimestamp, UserSessionRecord } from '@/src/types';

type SecurityTab = 'events' | 'sessions' | 'alerts';

export const AdminSecurityView: React.FC = () => {
  const {
    adminSecurityEvents,
    adminUserSessions,
    adminUsers,
    revokeUserSession,
    openAdminUserDetail,
  } = useApp();

  const [tab, setTab] = useState<SecurityTab>('events');
  const [search, setSearch] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [revokeTarget, setRevokeTarget] = useState<UserSessionRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [busy, setBusy] = useState(false);

  const PAGE_SIZE = 10;

  const uniqueEventTypes = useMemo(
    () => Array.from(new Set(adminSecurityEvents.map((e) => e.eventType))).sort(),
    [adminSecurityEvents],
  );

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...adminSecurityEvents]
      .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt))
      .filter((e) => {
        if (eventTypeFilter !== 'all' && e.eventType !== eventTypeFilter) return false;
        if (statusFilter !== 'all' && e.status !== statusFilter) return false;
        const day = formatKarachiDayKey(e.createdAt);
        if (dateFrom && day < dateFrom) return false;
        if (dateTo && day > dateTo) return false;
        if (q) {
          return (
            e.username.toLowerCase().includes(q) ||
            e.email.toLowerCase().includes(q) ||
            e.userId.toLowerCase().includes(q) ||
            e.title.toLowerCase().includes(q) ||
            (e.reference || '').toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [adminSecurityEvents, search, eventTypeFilter, statusFilter, dateFrom, dateTo]);

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...adminUserSessions]
      .sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt))
      .filter((s) => {
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (q) {
          return (
            s.username.toLowerCase().includes(q) ||
            s.email.toLowerCase().includes(q) ||
            s.userId.toLowerCase().includes(q) ||
            s.sessionRef.toLowerCase().includes(q)
          );
        }
        return true;
      });
  }, [adminUserSessions, search, statusFilter]);

  // Suspicious login alerts derived from real data (multi-device active sessions, revoked sessions, suspended accounts)
  const alerts = useMemo(() => {
    const list: { id: string; userId: string; username: string; reason: string; severity: string; at: AppTimestamp | undefined }[] = [];
    const activeByUser = new Map<string, UserSessionRecord[]>();
    for (const s of adminUserSessions) {
      if (s.status === 'active') {
        const arr = activeByUser.get(s.userId) || [];
        arr.push(s);
        activeByUser.set(s.userId, arr);
      }
      if (s.status === 'revoked') {
        list.push({
          id: `rev-${s.id}`,
          userId: s.userId,
          username: s.username,
          reason: `Session ${s.sessionRef} revoked by admin: ${s.revokeReason || 'Security review'}`,
          severity: 'warning',
          at: s.revokedAt || s.createdAt,
        });
      }
    }
    activeByUser.forEach((sessList, userId) => {
      if (sessList.length >= 2) {
        list.push({
          id: `multi-${userId}`,
          userId,
          username: sessList[0].username,
          reason: `${sessList.length} concurrent active sessions detected across browsers/devices.`,
          severity: 'warning',
          at: sessList[0].createdAt,
        });
      }
    });
    for (const u of adminUsers.filter((x) => x.status === 'blocked')) {
      list.push({
        id: `blk-${u.uid}`,
        userId: u.uid,
        username: u.username,
        reason: 'Account is currently suspended by administrator.',
        severity: 'failed',
        at: u.updatedAt || u.createdAt,
      });
    }
    return list.sort((a, b) => toEpochMs(b.at) - toEpochMs(a.at));
  }, [adminUserSessions, adminUsers]);

  const totalPages = Math.max(1, Math.ceil((tab === 'events' ? filteredEvents.length : filteredSessions.length) / PAGE_SIZE));
  const pagedEvents = filteredEvents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pagedSessions = filteredSessions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-sm flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-royal-blue dark:text-sky-blue" />
              Account Activity &amp; Security Center
            </h2>
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Monitor login sessions, password security events, admin actions, and active-session revocations in real time.
            </p>
          </div>
          <div className="flex gap-2">
            {([
              ['events', `Security Events (${adminSecurityEvents.length})`],
              ['sessions', `Login Sessions (${adminUserSessions.length})`],
              ['alerts', `Alerts (${alerts.length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setPage(1);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-label border cursor-pointer transition-colors ${
                  tab === key
                    ? 'bg-royal-blue text-white border-royal-blue'
                    : 'bg-light-surface-container/60 dark:bg-dark-surface-container border-light-outline-variant/60'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Honest Privacy & Telemetry Note */}
        <div className="rounded-xl bg-light-surface-container/70 dark:bg-dark-surface-container px-4 py-2.5 text-[11px] text-light-on-surface-variant">
          Security guarantee: passwords, password hashes, and auth tokens are never stored, displayed, or logged. Because this app runs without a custom backend proxy, client IP addresses and physical geolocation are not fabricated; unauthenticated failed sign-in attempts are rate-limited locally while authenticated account/security events persist immutably in Firestore.
        </div>

        {tab !== 'alerts' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search user, email, ID, session ref..."
                className="pl-9"
              />
            </div>
            {tab === 'events' && (
              <Select
                value={eventTypeFilter}
                onChange={(e) => {
                  setEventTypeFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Event Types</option>
                {uniqueEventTypes.map((et) => (
                  <option key={et} value={et}>{et}</option>
                ))}
              </Select>
            )}
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              {tab === 'events' ? (
                <>
                  <option value="success">Success</option>
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="failed">Failed</option>
                </>
              ) : (
                <>
                  <option value="active">Active</option>
                  <option value="ended">Ended</option>
                  <option value="expired">Expired</option>
                  <option value="revoked">Revoked</option>
                </>
              )}
            </Select>
            {tab === 'events' && (
              <div className="flex gap-1.5">
                <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} title="From date" />
                <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} title="To date" />
              </div>
            )}
          </div>
        )}
      </Card>

      {tab === 'events' && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="bg-light-surface-container/80 dark:bg-dark-surface-container text-[11px] font-label uppercase tracking-wider text-light-on-surface-variant">
                <tr>
                  <th className="py-3 px-4">Date &amp; Time (PKT)</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Event / Actor</th>
                  <th className="py-3 px-4">Device / Note</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/40">
                {pagedEvents.length === 0 ? (
                  <tr><td colSpan={6} className="py-8 text-center text-light-on-surface-variant">No security events match your filters.</td></tr>
                ) : (
                  pagedEvents.map((e) => (
                    <tr key={e.id} className="hover:bg-light-surface-container/40">
                      <td className="py-3 px-4 font-mono whitespace-nowrap">{formatKarachiDate(e.createdAt)}</td>
                      <td className="py-3 px-4">
                        <p className="font-label">{e.username}</p>
                        <p className="text-[11px] text-light-on-surface-variant truncate max-w-[180px]">{e.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium">{e.title}</p>
                        <p className="font-mono text-[11px] text-light-on-surface-variant">{e.actorRole.toUpperCase()} · {e.actor}</p>
                      </td>
                      <td className="py-3 px-4 text-light-on-surface-variant max-w-[240px]">
                        <p className="truncate">{e.note || `${e.browserName || ''} ${e.osName || ''}`.trim() || '—'}</p>
                      </td>
                      <td className="py-3 px-4"><StatusText status={e.status} /></td>
                      <td className="py-3 px-4 text-right">
                        <Button size="sm" variant="outline" onClick={() => openAdminUserDetail(e.userId, 'security')}>
                          <UserIcon className="w-3.5 h-3.5" /> View
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-light-outline-variant/40 text-xs">
              <span>Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {tab === 'sessions' && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[780px]">
              <thead className="bg-light-surface-container/80 dark:bg-dark-surface-container text-[11px] font-label uppercase tracking-wider text-light-on-surface-variant">
                <tr>
                  <th className="py-3 px-4">Session Ref</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Device / Browser / OS</th>
                  <th className="py-3 px-4">Started / Ended (PKT)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant/40">
                {pagedSessions.length === 0 ? (
                  <tr><td colSpan={6} className="py-8 text-center text-light-on-surface-variant">No tracked sessions found yet.</td></tr>
                ) : (
                  pagedSessions.map((s) => (
                    <tr key={s.id} className="hover:bg-light-surface-container/40">
                      <td className="py-3 px-4 font-mono">{s.sessionRef}</td>
                      <td className="py-3 px-4">
                        <p className="font-label">{s.username}</p>
                        <p className="text-[11px] text-light-on-surface-variant">{s.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="flex items-center gap-1.5">
                          <MonitorSmartphone className="w-3.5 h-3.5 text-royal-blue" />
                          {s.browserName} · {s.osName} ({s.deviceType})
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">
                        <p>In: {formatKarachiDate(s.createdAt)}</p>
                        {s.logoutAt && <p>Out: {formatKarachiDate(s.logoutAt)}</p>}
                      </td>
                      <td className="py-3 px-4"><StatusText status={s.status} /></td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          {s.status === 'active' && (
                            <Button size="sm" variant="danger" onClick={() => setRevokeTarget(s)}>
                              Revoke
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => openAdminUserDetail(s.userId, 'security')}>
                            Profile
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'alerts' && (
        <Card className="p-5 space-y-3">
          {alerts.length === 0 ? (
            <p className="text-xs text-light-on-surface-variant py-6 text-center">
              No active suspicious login alerts or suspended accounts detected.
            </p>
          ) : (
            alerts.map((a) => (
              <div key={a.id} className="p-3.5 rounded-xl border border-amber-300/60 bg-amber-50/70 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-label">{a.username}</p>
                    <p className="text-light-on-surface-variant">{a.reason}</p>
                    <p className="font-mono text-[11px] text-light-on-surface-variant">{formatKarachiDate(a.at)}</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => openAdminUserDetail(a.userId, 'security')}>
                  Inspect Account
                </Button>
              </div>
            ))
          )}
        </Card>
      )}

      <Dialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={`Revoke Session ${revokeTarget?.sessionRef || ''}`}
      >
        <div className="space-y-4 text-xs">
          <Label htmlFor="sec-revoke-reason">Security Reason *</Label>
          <Textarea
            id="sec-revoke-reason"
            rows={3}
            value={revokeReason}
            onChange={(e) => setRevokeReason(e.target.value)}
            placeholder="Document why this active session is being revoked..."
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
