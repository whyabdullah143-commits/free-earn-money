import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import {
  Copy,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '@/src/context/AppContext';
import { BOOTSTRAPPED_ADMIN_EMAIL, auth, db } from '@/src/lib/firebase';
import { APP_LOGO_SRC } from '@/src/data/defaults';
import { checkCooldown, copyTextSafe, safeUrl } from '@/src/lib/utils';
import { Button, Card, Input, Label } from '@/src/components/ui/primitives';

interface AdminLoginViewProps {
  onExit: () => void;
  onUnlock: (uid: string) => void;
}

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({ onUnlock }) => {
  const {
    settings,
    refreshVerificationStatus,
    logout,
  } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingAdminUid, setPendingAdminUid] = useState<string | null>(null);

  const checkIsAuthorizedAdmin = async (uid: string, userEmail: string, emailVerified: boolean) => {
    try {
      const adminDoc = await getDoc(doc(db, 'admins', uid));
      if (adminDoc.exists()) return true;
    } catch {
      // fall through to verified email check
    }
    if (emailVerified && userEmail.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      return true;
    }
    return false;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const waitSec = checkCooldown('admin_login', 2000);
    if (waitSec > 0) {
      setError(`Please wait ${waitSec}s before trying again.`);
      return;
    }
    setError('');
    setPendingAdminUid(null);
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      const current = auth.currentUser;
      if (!current) {
        setError('Authentication did not complete. Please try again.');
        return;
      }
      await current.reload();
      await current.getIdToken(true);
      const refreshed = auth.currentUser || current;
      const userEmail = (refreshed.email || '').trim().toLowerCase();

      const authorized = await checkIsAuthorizedAdmin(
        refreshed.uid,
        userEmail,
        refreshed.emailVerified,
      );

      if (!authorized) {
        if (userEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() && !refreshed.emailVerified) {
          setPendingAdminUid(refreshed.uid);
          return;
        }
        await signOut(auth);
        setError('Access denied: Only the authorized Administrator account can sign in here.');
        return;
      }

      await refreshVerificationStatus(true);
      toast.success('Signed in to Central Admin Console.');
      onUnlock(refreshed.uid);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError('Invalid admin email or password. Please check your credentials.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many attempts. Please wait a moment and try again.');
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid admin email address.');
      } else {
        setError('Admin authentication failed. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (pendingAdminUid) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-8 bg-gradient-to-br from-slate-950 via-admin-navy to-slate-900 text-white">
        <Card className="w-full max-w-md p-6 sm:p-8 space-y-5 bg-slate-900 border-slate-800 text-white shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-headline text-title-md text-white">One-Time Admin UID Activation</h1>
              <p className="text-xs text-slate-400">Required once in Firebase Firestore</p>
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            For database security, add a document in Firestore under collection <span className="font-mono text-white">admins</span> with Document ID set to your UID below (fields: <span className="font-mono text-white">uid</span>, <span className="font-mono text-white">role: &quot;super_admin&quot;</span>):
          </p>
          <div className="flex items-center gap-2 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2.5">
            <span className="font-mono text-xs text-sky-blue break-all flex-1">{pendingAdminUid}</span>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyTextSafe(pendingAdminUid);
                if (ok) toast.success('Admin UID copied.');
                else toast.error('Could not copy automatically. Please select and copy manually.');
              }}
              className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white shrink-0 cursor-pointer"
              aria-label="Copy UID"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
          <Button
            className="w-full"
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await checkIsAuthorizedAdmin(pendingAdminUid, BOOTSTRAPPED_ADMIN_EMAIL, false);
              setBusy(false);
              if (ok) {
                toast.success('Signed in to Central Admin Console.');
                onUnlock(pendingAdminUid);
              } else {
                toast.info('Admin UID document not found yet in Firestore /admins.');
              }
            }}
          >
            Enter Admin Panel
          </Button>
          <div className="flex justify-end text-xs pt-1">
            <button
              type="button"
              onClick={async () => {
                await logout();
                setPendingAdminUid(null);
              }}
              className="text-red-400 hover:text-red-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-8 bg-gradient-to-br from-slate-950 via-admin-navy to-slate-900 text-white">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}
        className="w-full max-w-md space-y-6"
      >
        <div className="flex flex-col items-center text-center gap-3">
          <div className="relative">
            <img
              src={safeUrl(settings.logoUrl) || APP_LOGO_SRC}
              alt={`${settings.siteName} Admin`}
              className="w-20 h-20 rounded-full object-contain drop-shadow-2xl"
              referrerPolicy="no-referrer"
            />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-royal-blue border-2 border-admin-navy flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5 text-white" />
            </span>
          </div>
          <div>
            <h1 className="font-headline text-headline-md text-white">
              {settings.siteName} — Central Admin
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Single master console · Authorized Firebase Admin login only
            </p>
          </div>
        </div>

        <Card className="p-6 sm:p-8 space-y-5 bg-slate-900/90 border-slate-800 text-white shadow-2xl">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-royal-blue/20 text-sky-blue flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-headline text-title-md text-white">Admin Panel Login</h2>
              <p className="text-xs text-slate-400">
                Sign in with your authorized Firebase email &amp; password.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-red-950/70 border border-red-500/40 p-3 text-xs text-red-200 leading-relaxed">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="admin-email" className="text-slate-200">Admin Email</Label>
              <Input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="bg-slate-950 border-slate-700 text-white placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-password" className="text-slate-200">Password</Label>
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pr-10 bg-slate-950 border-slate-700 text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Verifying Admin...' : 'Login to Admin Panel'}
            </Button>
          </form>

          <p className="text-[11px] text-center text-slate-500 border-t border-slate-800 pt-3">
            Password resets and admin accounts are managed exclusively in Firebase Console Authentication.
          </p>
        </Card>
      </motion.div>
    </div>
  );
};
