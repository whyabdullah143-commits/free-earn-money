import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useApp } from '@/src/context/AppContext';
import { APP_LOGO_SRC, WALLET_HERO_SRC } from '@/src/data/defaults';
import { safeUrl } from '@/src/lib/utils';
import { Button, Card, Input, Label } from '@/src/components/ui/primitives';

export const AuthView: React.FC = () => {
  const {
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    sendRecoveryEmail,
    settings,
    theme,
    toggleTheme,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register' | 'recovery'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (mode === 'login') {
        if (!emailRegex.test(identifier.trim())) {
          setError('Please enter a valid registered email address (mobile lookup requires a verified backend directory).');
          return;
        }
        await loginWithEmail(identifier, password);
      } else if (mode === 'register') {
        if (username.trim().length < 3) {
          setError('Username must be at least 3 characters.');
          return;
        }
        if (!emailRegex.test(email.trim())) {
          setError('Please enter a valid email address.');
          return;
        }
        const mobileDigits = mobile.replace(/\D/g, '');
        if (mobileDigits.length < 10) {
          setError('Please enter a valid mobile number with at least 10 digits.');
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }
        if (!acceptedTerms) {
          setError('Please accept the Terms and Privacy Policy.');
          return;
        }
        await registerWithEmail({
          username,
          email,
          mobileNumber: mobile,
          password,
          referralCode,
        });
      } else {
        const target = (email || identifier).trim();
        if (!emailRegex.test(target)) {
          setError('Please enter a valid registered email address for recovery.');
          return;
        }
        await sendRecoveryEmail(target);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication error.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-light-background dark:bg-dark-background flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="lg:w-1/2 bg-gradient-to-br from-admin-navy via-light-primary to-royal-blue text-white p-5 sm:p-8 lg:p-14 flex flex-col justify-between gap-8 lg:gap-10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={safeUrl(settings.logoUrl) || APP_LOGO_SRC}
              alt="Free Earn Money Logo"
              className="w-12 h-12 rounded-full object-contain drop-shadow-md shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-headline text-title-md font-bold tracking-tight truncate">
              {settings.siteName}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Light or Dark Mode"
            className="w-10 h-10 shrink-0 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
          className="space-y-5 sm:space-y-6 max-w-lg"
        >
          <span className="inline-flex w-fit items-center gap-2 px-3 py-1 rounded-full bg-admin-navy/45 border border-white/25 text-xs font-label">
            Secure Rewards &amp; Wallet Platform
          </span>
          <h1 className="font-display text-display-lg-mobile sm:text-display-lg leading-tight" style={{ textWrap: 'balance' }}>
            Smart Rewards &amp; Wallet Management
          </h1>
          <p className="text-body-md sm:text-body-lg text-white/85">
            Track your Rs. 50 signup bonus, manage active plans, share QR referral links, and monitor every transaction with real-time security protection.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <img
              src={WALLET_HERO_SRC}
              alt="3D Digital Wallet Illustration"
              className="w-28 h-28 sm:w-36 sm:h-36 rounded-xl object-cover border border-white/25 shadow-2xl float-3d shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="space-y-2 text-sm text-white/90">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-sky-blue shrink-0" />
                <span>Immutable real-time wallet ledger</span>
              </div>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-sky-blue shrink-0" />
                <span>Masked withdrawal account entry</span>
              </div>
            </div>
          </div>
        </motion.div>

        <p className="text-xs text-white/70">
          Timezone: Asia/Karachi · Currency: PKR (Rs.) · Protected by verified access rules.
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="lg:w-1/2 flex items-center justify-center p-4 sm:p-8 lg:p-10">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.35, delay: 0.06, ease: [0.2, 0, 0, 1] }}
          className="w-full max-w-md"
        >
        <Card className="w-full p-5 sm:p-8 space-y-5 sm:space-y-6">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Password Recovery'}
            </h2>
            <p className="mt-1 text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {mode === 'login'
                ? 'Access your Free Earn Money wallet and referral dashboard.'
                : mode === 'register'
                ? 'Register to receive your Rs. 50.00 signup bonus.'
                : 'Enter your registered email to receive a secure reset link.'}
            </p>
          </div>

          <div className="flex rounded-lg bg-light-surface-container dark:bg-dark-surface-container p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-label rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-label rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="rounded-lg bg-light-error-container dark:bg-red-950/60 border border-light-error/30 p-3 text-xs text-light-on-error-container dark:text-red-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="auth-username">Username</Label>
                  <Input
                    id="auth-username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="amina_khan"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="auth-email">Email Address</Label>
                  <Input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="auth-mobile">Mobile Number</Label>
                  <Input
                    id="auth-mobile"
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="0300-1234567"
                  />
                </div>
              </>
            )}

            {mode === 'login' && (
              <div className="space-y-1.5">
                <Label htmlFor="auth-identifier">Email Address</Label>
                <Input
                  id="auth-identifier"
                  type="email"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            )}

            {mode === 'recovery' && (
              <div className="space-y-1.5">
                <Label htmlFor="auth-rec-email">Registered Email</Label>
                <Input
                  id="auth-rec-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
            )}

            {mode !== 'recovery' && (
              <div className="space-y-1.5">
                <Label htmlFor="auth-password">Password</Label>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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
            )}

            {mode === 'register' && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="auth-confirm">Confirm Password</Label>
                  <Input
                    id="auth-confirm"
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="auth-ref">Referral Code (Optional)</Label>
                  <Input
                    id="auth-ref"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value)}
                    placeholder="FEM-XXXX-YYYY"
                  />
                </div>
                <label className="flex items-start gap-2.5 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 rounded border-light-outline-variant"
                  />
                  <span>
                    I accept the Terms &amp; Conditions and Privacy Policy of Free Earn Money.
                  </span>
                </label>
              </>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={busy}>
              {busy
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Account'
                : 'Send Recovery Link'}
            </Button>
          </form>

          {mode === 'login' && (
            <button
              type="button"
              onClick={() => setMode('recovery')}
              className="w-full text-center text-xs font-label text-light-primary dark:text-sky-blue hover:underline cursor-pointer"
            >
              Forgot password? Recover via verified email
            </button>
          )}
          {mode === 'recovery' && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-center text-xs font-label text-light-primary dark:text-sky-blue hover:underline cursor-pointer"
            >
              Back to Sign In
            </button>
          )}

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-light-outline-variant/60 dark:border-dark-outline-variant" />
            <span className="mx-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              or continue instantly
            </span>
            <div className="flex-grow border-t border-light-outline-variant/60 dark:border-dark-outline-variant" />
          </div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            className="w-full"
            disabled={busy}
            onClick={async () => {
              setError('');
              setBusy(true);
              try {
                await loginWithGoogle();
              } catch {
                // toast handled
              } finally {
                setBusy(false);
              }
            }}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.74 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.6c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.68-5.17 3.68-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>Continue with Google</span>
          </Button>
        </Card>
        </motion.div>
      </div>
    </div>
  );
};
