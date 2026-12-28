import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Link2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { useApp } from '@/src/context/AppContext';
import { REFERRAL_GIFT_SRC } from '@/src/data/defaults';
import { copyTextSafe, formatKarachiDay, formatPKR } from '@/src/lib/utils';
import { Button, Card, Input, Label, StatusText } from '@/src/components/ui/primitives';

export const ReferInviteView: React.FC = () => {
  const { profile, referrals } = useApp();
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [imgFailed, setImgFailed] = useState(false);

  const referralCode = profile?.referralCode || 'FEM-MEMBER-0000';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://moneymizaaj.app';
  const inviteLink = `${origin}/?ref=${encodeURIComponent(referralCode)}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Join Money Mizaaj with my referral code ${referralCode}: ${inviteLink}`,
  )}`;

  useEffect(() => {
    let active = true;
    QRCode.toString(inviteLink, {
      type: 'svg',
      width: 136,
      margin: 1,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrSvg('');
      });
    return () => {
      active = false;
    };
  }, [inviteLink]);

  const handleCopy = async (text: string, label: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedMsg(true);
      toast.success(`${label} copied to clipboard.`);
      setTimeout(() => setCopiedMsg(false), 2400);
    } else {
      toast.error('Copy blocked by browser. Please select and copy manually.');
    }
  };

  const activeReferrals = referrals.filter((r) => r.status === 'active').length;

  return (
    <div className="flex flex-col gap-6">
      {/* Hero 3D Gift Banner */}
      <section className="lg-hero-glass lg-glow-border rounded-2xl bg-gradient-to-br from-admin-navy via-light-primary to-royal-blue p-5 sm:p-8 text-white grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
        <div className="lg:col-span-8 flex flex-col gap-4">
          <span className="inline-flex w-fit items-center gap-1.5 px-3 sm:px-4 py-1 rounded-full bg-admin-navy/50 border border-white/30 font-label text-label-sm">
            Official Referral Program
          </span>
          <h2 className="font-display text-display-lg-mobile sm:text-display-lg" style={{ textWrap: 'balance' }}>
            Share &amp; Earn Together
          </h2>
          <p className="text-body-lg text-white/90 max-w-2xl">
            Share your unique invitation link or QR code. Invited friends who join with your code appear directly in your referral tracker below.
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-1">
            <Button
              variant="white"
              size="lg"
              className="w-full sm:w-auto justify-center px-4 sm:px-6"
              onClick={() => handleCopy(inviteLink, 'Invite link')}
            >
              <Copy className="w-5 h-5" />
              <span>Copy Invite Link</span>
            </Button>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 h-12 px-4 sm:px-6 py-3 rounded-md bg-admin-navy/50 border border-white/40 text-white font-label text-label-lg hover:bg-admin-navy/70 transition-colors whitespace-nowrap"
            >
              <Share2 className="w-5 h-5" />
              <span>Share via WhatsApp</span>
            </a>
          </div>
        </div>
        <div className="lg:col-span-4 flex items-center justify-center">
          {imgFailed ? (
            <div className="w-48 h-48 rounded-xl bg-admin-navy/40 border border-white/30 flex items-center justify-center text-sm font-label text-white/80 float-3d">
              Referral Gift Preview
            </div>
          ) : (
            <img
              src={REFERRAL_GIFT_SRC}
              alt="3D Referral Gift Illustration"
              className="w-48 h-48 rounded-xl object-cover border border-white/30 shadow-2xl float-3d"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
            />
          )}
        </div>
      </section>

      {/* Stats Row */}
      <section aria-label="Referral Statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card data-tilt="true" className="p-6 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Total Invited Users
          </span>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {referrals.length}
          </p>
          <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Database-backed count
          </span>
        </Card>
        <Card data-tilt="true" className="p-6 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Active Referrals
          </span>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {activeReferrals}
          </p>
          <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Verified signups
          </span>
        </Card>
        <Card data-tilt="true" className="p-6 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Referral Earnings
          </span>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatPKR(0)}
          </p>
          <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Referral program tracker
          </span>
        </Card>
        <Card data-tilt="true" className="p-6 flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Pending Bonus
          </span>
          <p className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatPKR(0)}
          </p>
          <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Anti-abuse protected
          </span>
        </Card>
      </section>

      {/* Code, Link & QR Code Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8 p-4 sm:p-8 flex flex-col gap-6">
          <div>
            <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              Your Invitation Credentials
            </h3>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Share either your referral code or direct registration link. Self-referrals and duplicate accounts are automatically blocked.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="ref-code-input">Unique Referral Code</Label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <Input
                id="ref-code-input"
                type="text"
                readOnly
                value={referralCode}
                className="w-full sm:flex-1 min-w-0 font-mono text-mono-md"
              />
              <Button className="w-full sm:w-auto justify-center" onClick={() => handleCopy(referralCode, 'Referral code')}>
                <Copy className="w-4 h-4" />
                <span>Copy Code</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="ref-link-input">Invitation Link</Label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <Input
                id="ref-link-input"
                type="text"
                readOnly
                value={inviteLink}
                className="w-full sm:flex-1 min-w-0 font-mono text-mono-md"
              />
              <Button className="w-full sm:w-auto justify-center" onClick={() => handleCopy(inviteLink, 'Invitation link')}>
                <Link2 className="w-4 h-4" />
                <span>Copy Link</span>
              </Button>
            </div>
          </div>

          {copiedMsg && (
            <p className="text-body-sm text-success dark:text-emerald-300 font-label">
              Copied to clipboard!
            </p>
          )}
        </Card>

        <Card className="lg:col-span-4 p-6 sm:p-8 flex flex-col items-center justify-center gap-4 text-center">
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Scan QR Code
          </h3>
          <div className="p-4 rounded-xl bg-white border border-light-outline-variant shadow-sm">
            {qrSvg ? (
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`}
                alt="Referral QR Code"
                width={136}
                height={136}
                className="w-[136px] h-[136px]"
              />
            ) : (
              <div className="w-[136px] h-[136px] flex items-center justify-center text-xs text-slate-500">
                Generating QR...
              </div>
            )}
          </div>
          <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Point any mobile camera to open your invite link
          </p>
        </Card>
      </section>

      {/* Referral History Table */}
      <Card className="p-4 sm:p-8 flex flex-col gap-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              Referral History
            </h3>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Invited friends and verification status
            </p>
          </div>
          <span className="px-4 py-1 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm">
            {referrals.length} Records
          </span>
        </div>

        <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-label-md font-label text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <th className="py-3 pr-4">Invited User</th>
                <th className="py-3 px-4">Joined Date</th>
                <th className="py-3 px-4">Plan Status</th>
                <th className="py-3 px-4">Cash Reward</th>
                <th className="py-3 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {referrals.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 text-center text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    No referrals recorded yet. Share your code above to invite friends.
                  </td>
                </tr>
              ) : (
                referrals.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-body-md"
                  >
                    <td className="py-3 pr-4 font-label">{r.invitedUsername}</td>
                    <td className="py-3 px-4 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {formatKarachiDay(r.createdAt as string)}
                    </td>
                    <td className="py-3 px-4">{r.planStatus}</td>
                    <td className="py-3 px-4 tabular-nums">{formatPKR(0)}</td>
                    <td className="py-3 pl-4 text-right">
                      <StatusText status={r.status} />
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
