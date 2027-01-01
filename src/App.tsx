import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Toaster } from 'sonner';
import { AppProvider, useApp } from '@/src/context/AppContext';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { OfflineIndicator } from '@/src/components/PWAInstall';
import { AppShell } from '@/src/components/AppShell';
import { GlobalTouchEffects } from '@/src/components/GlobalTouchEffects';
import { LiquidBackground } from '@/src/components/LiquidBackground';
import { Skeleton } from '@/src/components/ui/primitives';
import { isAdminPath } from '@/src/lib/routes';

// Route-level code splitting so 1,000+ concurrent users only download what they need
const AuthView = lazy(() => import('@/src/components/AuthView').then((m) => ({ default: m.AuthView })));
const AuthActionView = lazy(() => import('@/src/components/AuthActionView').then((m) => ({ default: m.AuthActionView })));
const ReferInviteView = lazy(() => import('@/src/components/ReferInviteView').then((m) => ({ default: m.ReferInviteView })));
const AdminPanel = lazy(() => import('@/src/components/AdminPanel').then((m) => ({ default: m.AdminPanel })));
const AdminLoginView = lazy(() => import('@/src/components/AdminLoginView').then((m) => ({ default: m.AdminLoginView })));
const DashboardView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.DashboardView })));
const DepositView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.DepositView })));
const EarningsView = lazy(() => import('@/src/components/EarningsView').then((m) => ({ default: m.EarningsView })));
const HelpCenterView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.HelpCenterView })));
const LegalView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.LegalView })));
const NotificationsView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.NotificationsView })));
const PlansView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.PlansView })));
const ProfileSettingsView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.ProfileSettingsView })));
const TransactionsView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.TransactionsView })));
const WalletView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.WalletView })));
const WithdrawalView = lazy(() => import('@/src/components/UserViews').then((m) => ({ default: m.WithdrawalView })));
const VerificationPageView = lazy(() => import('@/src/components/KycVerificationSection').then((m) => ({ default: m.VerificationPageView })));

const ADMIN_SESSION_KEY = 'fem_admin_session_uid';

const PageLoader: React.FC<{ fullScreen?: boolean }> = ({ fullScreen = false }) => (
  <div
    className={`flex items-center justify-center p-8 ${
      fullScreen ? 'min-h-screen bg-light-background dark:bg-dark-background' : 'min-h-[320px]'
    }`}
  >
    <div className="w-full max-w-md space-y-4">
      <Skeleton className="h-8 w-44 mx-auto" />
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-10 w-full" />
    </div>
  </div>
);

const AppContent: React.FC = () => {
  const { authReady, firebaseUser, isAdmin, route, setRoute } = useApp();
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [adminSessionUid, setAdminSessionUid] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ADMIN_SESSION_KEY) || sessionStorage.getItem(ADMIN_SESSION_KEY);
    } catch {
      return null;
    }
  });
  const [authAction, setAuthAction] = useState<{ mode: string; oobCode: string } | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const oobCode = params.get('oobCode');
    if ((mode === 'verifyEmail' || mode === 'resetPassword') && oobCode) {
      return { mode, oobCode };
    }
    return null;
  });

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Only clear saved admin session AFTER Firebase finishes restoring auth and confirms no user is signed in
  useEffect(() => {
    if (authReady && !firebaseUser && adminSessionUid) {
      try {
        localStorage.removeItem(ADMIN_SESSION_KEY);
        sessionStorage.removeItem(ADMIN_SESSION_KEY);
      } catch {
        // ignore
      }
      setAdminSessionUid(null);
    }
  }, [authReady, firebaseUser, adminSessionUid]);

  // Keep admin unlock synchronized if the user signs out from another tab
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === ADMIN_SESSION_KEY) {
        setAdminSessionUid(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const unlockAdminSession = (uid: string) => {
    try {
      localStorage.setItem(ADMIN_SESSION_KEY, uid);
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
    setAdminSessionUid(uid);
  };

  const exitAdminToSite = () => {
    try {
      localStorage.removeItem(ADMIN_SESSION_KEY);
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
    setAdminSessionUid(null);
    setRoute('dashboard');
    setPathname('/');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Always show the top of the active page on login or route change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route, firebaseUser?.uid]);

  if (authAction) {
    return (
      <Suspense fallback={<PageLoader fullScreen />}>
        <AuthActionView
          mode={authAction.mode}
          oobCode={authAction.oobCode}
          onDone={() => {
            window.history.replaceState({}, document.title, window.location.pathname);
            setAuthAction(null);
          }}
        />
      </Suspense>
    );
  }

  if (!authReady) {
    return <PageLoader fullScreen />;
  }

  // Strictly gate the single central Admin Panel to /admin URL with explicit Admin Login session
  if (isAdminPath(pathname)) {
    const adminUnlocked = Boolean(firebaseUser && isAdmin && adminSessionUid === firebaseUser.uid);
    return (
      <Suspense fallback={<PageLoader fullScreen />}>
        {adminUnlocked ? (
          <AdminPanel onExit={exitAdminToSite} />
        ) : (
          <AdminLoginView onExit={exitAdminToSite} onUnlock={unlockAdminSession} />
        )}
      </Suspense>
    );
  }

  if (!firebaseUser) {
    return (
      <Suspense fallback={<PageLoader fullScreen />}>
        <AuthView />
      </Suspense>
    );
  }

  const renderUserView = () => {
    switch (route) {
      case 'plans':
        return <PlansView />;
      case 'earnings':
        return <EarningsView />;
      case 'deposit':
        return <DepositView />;
      case 'withdrawal':
        return <WithdrawalView />;
      case 'wallet':
        return <WalletView />;
      case 'transactions':
        return <TransactionsView />;
      case 'refer':
        return <ReferInviteView />;
      case 'profile':
        return <ProfileSettingsView />;
      case 'verification':
        return <VerificationPageView />;
      case 'help':
        return <HelpCenterView />;
      case 'notifications':
        return <NotificationsView />;
      case 'terms':
        return <LegalView kind="terms" />;
      case 'privacy':
        return <LegalView kind="privacy" />;
      case 'dashboard':
      default:
        return <DashboardView />;
    }
  };

  return (
    <AppShell>
      <Suspense fallback={<PageLoader />}>
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {renderUserView()}
          </motion.div>
        </AnimatePresence>
      </Suspense>
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AppProvider>
          <LiquidBackground />
          <div className="relative z-10 min-h-screen">
            <AppContent />
          </div>
          <GlobalTouchEffects />
          <OfflineIndicator />
          <Toaster
            position="top-right"
            richColors
            closeButton
            toastOptions={{
              className: 'mm-glass-toast',
              duration: 4200,
            }}
          />
        </AppProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
