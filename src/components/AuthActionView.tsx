import React, { useEffect, useRef, useState } from 'react';
import {
  applyActionCode,
  confirmPasswordReset,
  verifyPasswordResetCode,
} from 'firebase/auth';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { auth } from '@/src/lib/firebase';
import { useApp } from '@/src/context/AppContext';
import { APP_LOGO_SRC } from '@/src/data/defaults';
import { safeUrl } from '@/src/lib/utils';
import { Button, Card, Input, Label } from '@/src/components/ui/primitives';

interface AuthActionViewProps {
  mode: string;
  oobCode: string;
  onDone: () => void;
}

export const AuthActionView: React.FC<AuthActionViewProps> = ({
  mode,
  oobCode,
  onDone,
}) => {
  const { settings, refreshVerificationStatus } = useApp();
  const [status, setStatus] = useState<'loading' | 'ready' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const run = async () => {
      if (!oobCode) {
        setStatus('error');
        setMessage('Verification code is missing or invalid.');
        return;
      }

      if (mode === 'verifyEmail') {
        try {
          await applyActionCode(auth, oobCode);
          if (auth.currentUser) {
            await refreshVerificationStatus(true);
          }
          setStatus('success');
          setMessage('Your email address has been verified. All account protections are now active.');
        } catch (err) {
          const code = (err as { code?: string })?.code || '';
          setStatus('error');
          if (code === 'auth/expired-action-code') {
            setMessage('This verification link has expired. Please sign in and request a new verification email.');
          } else if (code === 'auth/invalid-action-code') {
            setMessage('This verification link is invalid or has already been used.');
          } else {
            setMessage('Could not verify your email right now. Please try again or request a fresh email.');
          }
        }
        return;
      }

      if (mode === 'resetPassword') {
        try {
          const email = await verifyPasswordResetCode(auth, oobCode);
          setAccountEmail(email);
          setStatus('ready');
        } catch {
          setStatus('error');
          setMessage('This password reset link is invalid or has expired. Please request a new one.');
        }
        return;
      }

      setStatus('error');
      setMessage('Unsupported account action.');
    };

    void run();
  }, [mode, oobCode, refreshVerificationStatus]);

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setMessage('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage('Passwords do not match.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await confirmPasswordReset(auth, oobCode, newPassword);
      setStatus('success');
      setMessage('Your password has been updated. You can now sign in with your new password.');
    } catch {
      setStatus('error');
      setMessage('Could not update password. The link may have expired.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-8 bg-light-background dark:bg-dark-background">
      <Card className="w-full max-w-md p-6 sm:p-8 space-y-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <img
            src={safeUrl(settings.logoUrl) || APP_LOGO_SRC}
            alt="Free Earn Money Logo"
            className="w-16 h-16 rounded-full object-contain drop-shadow-md"
            referrerPolicy="no-referrer"
          />
          <span className="font-headline text-title-md font-bold text-light-on-surface dark:text-dark-on-surface">
            {settings.siteName}
          </span>
        </div>

        {status === 'loading' && (
          <div className="py-6 space-y-3">
            <Loader2 className="w-10 h-10 mx-auto text-light-primary dark:text-sky-blue animate-spin" />
            <h1 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {mode === 'resetPassword' ? 'Checking Reset Link...' : 'Verifying Your Email...'}
            </h1>
            <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Please wait a moment while we complete your request.
            </p>
          </div>
        )}

        {status === 'success' && (
          <div className="py-2 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-success-container dark:bg-emerald-950/60 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-success dark:text-emerald-400" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {mode === 'resetPassword' ? 'Password Updated' : 'Email Verified'}
              </h1>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {message}
              </p>
            </div>
            <Button onClick={onDone} size="lg" className="w-full">
              <ShieldCheck className="w-4 h-4" />
              Continue to {settings.siteName}
            </Button>
          </div>
        )}

        {status === 'error' && (
          <div className="py-2 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-light-error-container dark:bg-red-950/60 flex items-center justify-center">
              <XCircle className="w-8 h-8 text-light-error dark:text-red-400" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Action Could Not Be Completed
              </h1>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {message}
              </p>
            </div>
            <Button onClick={onDone} size="lg" className="w-full">
              Back to {settings.siteName}
            </Button>
          </div>
        )}

        {status === 'ready' && mode === 'resetPassword' && (
          <form onSubmit={handleResetSubmit} className="space-y-4 text-left">
            <div className="text-center space-y-1">
              <div className="w-12 h-12 mx-auto rounded-full bg-light-secondary-container dark:bg-dark-secondary-container flex items-center justify-center">
                <Lock className="w-6 h-6 text-light-primary dark:text-sky-blue" />
              </div>
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Set New Password
              </h1>
              {accountEmail && (
                <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  For {accountEmail}
                </p>
              )}
            </div>

            {message && (
              <div className="rounded-lg bg-light-error-container dark:bg-red-950/60 border border-light-error/30 p-3 text-xs text-light-on-error-container dark:text-red-200">
                {message}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="reset-pwd">New Password</Label>
              <div className="relative">
                <Input
                  id="reset-pwd"
                  type={showPwd ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reset-confirm">Confirm New Password</Label>
              <Input
                id="reset-confirm"
                type={showPwd ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
};
