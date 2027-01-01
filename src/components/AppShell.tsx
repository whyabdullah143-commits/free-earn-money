import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CreditCard,
  Gift,
  HelpCircle,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Shield,
  ShieldAlert,
  Sun,
  TrendingUp,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '@/src/context/AppContext';
import { APP_LOGO_SRC } from '@/src/data/defaults';
import { cn, getInitials, safeUrl } from '@/src/lib/utils';
import { PWAInstallButton } from '@/src/components/PWAInstall';
import { UnverifiedPopup } from '@/src/components/UnverifiedPopup';
import { Button, Dialog } from '@/src/components/ui/primitives';
import type { UserRoute } from '@/src/types';

const NAV_ITEMS: { key: UserRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { key: 'plans', label: 'Plans', icon: Layers },
  { key: 'earnings', label: 'Earnings', icon: TrendingUp },
  { key: 'deposit', label: 'Deposit', icon: CreditCard },
  { key: 'withdrawal', label: 'Withdrawal', icon: Wallet },
  { key: 'wallet', label: 'Wallet', icon: Shield },
  { key: 'transactions', label: 'Transaction History', icon: ReceiptText },
  { key: 'refer', label: 'Refer & Invite', icon: Gift },
  { key: 'profile', label: 'Profile & Settings', icon: UserCog },
  { key: 'help', label: 'Help Center', icon: HelpCircle },
];

const ROUTE_TITLES: Record<UserRoute, { title: string; subtitle: string }> = {
  dashboard: { title: 'Home', subtitle: 'Live wallet summary, overview, and quick actions' },
  plans: { title: 'Plans', subtitle: 'Browse and activate earning plans' },
  earnings: { title: 'Earnings', subtitle: '24-hour verified claim timer, dashboard, and history' },
  deposit: { title: 'Deposit', subtitle: 'Submit and track deposit requests' },
  withdrawal: { title: 'Withdrawal', subtitle: 'Reserve funds and track masked payout requests' },
  wallet: { title: 'Wallet', subtitle: 'Balances breakdown and immutable ledger' },
  transactions: { title: 'Transaction History', subtitle: 'Filterable account ledger and activity records' },
  refer: { title: 'Refer & Invite', subtitle: 'Invite friends and track your referral network' },
  profile: { title: 'Profile & Settings', subtitle: 'Account details, security, and display preferences' },
  verification: { title: 'Account Verification', subtitle: 'Dedicated identity verification center, CNIC upload, and status' },
  help: { title: 'Help Center', subtitle: 'Support tickets, email, Telegram, and FAQs' },
  notifications: { title: 'Notifications', subtitle: 'Account alerts and system updates' },
  terms: { title: 'Terms & Conditions', subtitle: 'Account rules and platform disclosures' },
  privacy: { title: 'Privacy Policy', subtitle: 'Data isolation and security safeguards' },
};

const MOBILE_TABS: { key: UserRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'dashboard', label: 'Home', icon: Home },
  { key: 'plans', label: 'Plans', icon: Layers },
  { key: 'earnings', label: 'Earnings', icon: TrendingUp },
  { key: 'wallet', label: 'Wallet', icon: Wallet },
  { key: 'profile', label: 'Profile', icon: UserCog },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    profile,
    settings,
    route,
    setRoute,
    sidebarCollapsed,
    setSidebarCollapsed,
    theme,
    toggleTheme,
    notifications,
    logout,
  } = useApp();

  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeRoute = (route in ROUTE_TITLES ? route : 'dashboard') as UserRoute;
  const meta = ROUTE_TITLES[activeRoute];

  const handleNav = (key: UserRoute) => {
    setRoute(key);
    setMobileDrawer(false);
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip flex bg-transparent text-light-on-background dark:text-dark-on-background">
      {/* Desktop Collapsible Glass Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex min-h-screen shrink-0 bg-light-surface-container-lowest/96 dark:bg-dark-surface-container-low/96 border-r border-light-outline-variant/70 dark:border-sky-blue/15 flex-col justify-between p-4 transition-all duration-300 ease-out sticky top-0 h-screen overflow-y-auto shadow-[4px_0_28px_-14px_rgba(37,99,235,0.12)]',
          sidebarCollapsed ? 'w-20' : 'w-64',
        )}
      >
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => handleNav('dashboard')}
              className="flex items-center gap-2 overflow-hidden cursor-pointer"
            >
              <img
                src={safeUrl(settings.logoUrl) || APP_LOGO_SRC}
                alt="Money Mizaaj Logo"
                className="w-10 h-10 rounded-full object-contain shrink-0"
                referrerPolicy="no-referrer"
              />
              {!sidebarCollapsed && (
                <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
                  {settings.siteName}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="w-8 h-8 rounded-md flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0 cursor-pointer"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
            </button>
          </div>

          <nav aria-label="User Navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = activeRoute === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleNav(key)}
                  aria-current={active ? 'page' : undefined}
                  title={sidebarCollapsed ? label : undefined}
                  className={cn(
                    'relative isolate flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors duration-150 cursor-pointer',
                    active
                      ? 'text-white'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container/70 dark:hover:bg-dark-surface-container/60 hover:text-light-on-surface dark:hover:text-dark-on-surface',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="user-sidebar-active"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-light-primary to-royal-blue dark:from-royal-blue dark:to-blue-500 shadow-lg shadow-royal-blue/25 border border-white/25 z-0"
                    />
                  )}
                  <Icon className="relative z-10 w-5 h-5 shrink-0" />
                  {!sidebarCollapsed && (
                    <span className="relative z-10 font-label text-label-lg whitespace-nowrap truncate">{label}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 space-y-1">
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-light-error dark:text-dark-error hover:bg-light-error-container/60 dark:hover:bg-dark-error-container/40 transition-colors cursor-pointer"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!sidebarCollapsed && (
              <span className="font-label text-label-lg whitespace-nowrap">Logout</span>
            )}
          </button>
        </div>
      </aside>

      {/* Animated Glass Mobile Drawer */}
      <AnimatePresence>
        {mobileDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 lg:hidden bg-admin-navy/65"
            onClick={() => setMobileDrawer(false)}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="w-72 max-w-[85vw] h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant p-5 flex flex-col justify-between overflow-y-auto shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={safeUrl(settings.logoUrl) || APP_LOGO_SRC}
                      alt="Money Mizaaj"
                      className="w-10 h-10 rounded-full object-contain shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {settings.siteName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileDrawer(false)}
                    aria-label="Close menu"
                    className="p-2 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <nav className="flex flex-col gap-1">
                  {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleNav(key)}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-xl text-left cursor-pointer transition-colors',
                        activeRoute === key
                          ? 'bg-gradient-to-r from-light-primary to-royal-blue dark:from-royal-blue dark:to-blue-500 text-white shadow-md shadow-royal-blue/25'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container/70 dark:hover:bg-dark-surface-container/70',
                      )}
                    >
                      <Icon className="w-5 h-5 shrink-0" />
                      <span className="font-label text-label-lg">{label}</span>
                    </button>
                  ))}
                </nav>
              </div>
              <div className="pt-4 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawer(false);
                    setConfirmLogout(true);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-light-error dark:text-dark-error hover:bg-light-error-container/60 dark:hover:bg-dark-error-container/40 transition-colors cursor-pointer"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="font-label text-label-lg">Logout</span>
                </button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-24 lg:pb-0 overflow-x-clip">
        <header className="mm-glass-chrome sticky top-0 z-20 px-3 sm:px-8 py-3 sm:py-4 border-b border-light-outline-variant/70 dark:border-sky-blue/15 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawer(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 border border-light-outline-variant dark:border-dark-outline-variant cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-title-md sm:text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                {meta.title}
              </h1>
              <p className="hidden sm:block text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {meta.subtitle} • ID:{' '}
                <span className="font-mono text-mono-md">{profile?.memberId || 'FEM-00000'}</span>
              </p>
              <p className="sm:hidden text-[11px] font-mono text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {profile?.memberId || 'FEM-00000'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light or Dark Mode"
              className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 sm:w-5 sm:h-5" /> : <Moon className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
            <button
              type="button"
              onClick={() => handleNav('notifications')}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
            >
              <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-royal-blue text-white font-label text-label-sm flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleNav('profile')}
              className="flex items-center gap-2 p-1 sm:pl-2 sm:pr-3 sm:py-1.5 rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 border border-light-outline-variant/60 dark:border-dark-outline-variant/60 cursor-pointer"
            >
              {safeUrl(profile?.avatarUrl) ? (
                <img
                  src={safeUrl(profile?.avatarUrl)}
                  alt={profile?.username || 'Member'}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-light-primary dark:bg-royal-blue text-white flex items-center justify-center font-label text-xs sm:text-label-md">
                  {getInitials(profile?.username || 'User')}
                </div>
              )}
              <span className="hidden sm:inline font-label text-label-md text-light-on-surface dark:text-dark-on-surface max-w-[120px] truncate">
                {profile?.username || 'Member'}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-8 max-w-7xl w-full mx-auto flex flex-col gap-5 sm:gap-6">
          {profile?.status === 'blocked' && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 dark:border-red-800/80 bg-red-50 dark:bg-red-950/50 p-4 flex flex-wrap items-center justify-between gap-3 text-red-900 dark:text-red-100"
            >
              <div className="flex items-start gap-3 min-w-0">
                <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-label text-sm">Account Restricted</p>
                  <p className="text-xs text-red-800/90 dark:text-red-200/90">
                    Your account is currently blocked by an administrator. Deposits, withdrawals, and plan purchases are disabled until reactivated.
                  </p>
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => handleNav('help')}>
                Contact Support
              </Button>
            </div>
          )}
          {children}
        </main>

        <footer className="px-4 sm:px-8 py-4 border-t border-light-outline-variant/40 dark:border-dark-outline-variant/50 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant flex flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} {settings.siteName} · Asia/Karachi (PKT)</span>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => handleNav('terms')} className="hover:text-royal-blue dark:hover:text-sky-blue hover:underline cursor-pointer">
              Terms &amp; Conditions
            </button>
            <button type="button" onClick={() => handleNav('privacy')} className="hover:text-royal-blue dark:hover:text-sky-blue hover:underline cursor-pointer">
              Privacy Policy
            </button>
            <button type="button" onClick={() => handleNav('help')} className="hover:text-royal-blue dark:hover:text-sky-blue hover:underline cursor-pointer">
              Help Center
            </button>
          </div>
        </footer>
      </div>

      {/* Fixed Floating Liquid Glass Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="mm-glass-chrome lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-16 px-2 pb-[env(safe-area-inset-bottom)] border-t border-light-outline-variant/70 dark:border-sky-blue/15 grid grid-cols-5 shadow-[0_-8px_28px_-12px_rgba(37,99,235,0.16)]"
      >
        {MOBILE_TABS.map(({ key, label, icon: Icon }) => {
          const active = activeRoute === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleNav(key)}
              className={cn(
                'relative isolate flex flex-col items-center justify-center gap-0.5 py-2 my-1 rounded-2xl text-[11px] font-label cursor-pointer transition-colors',
                active
                  ? 'text-light-primary dark:text-sky-blue'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant',
              )}
            >
              {active && (
                <motion.span
                  layoutId="user-mobile-active"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-x-1.5 inset-y-0.5 rounded-2xl bg-light-secondary-container/80 dark:bg-royal-blue/25 border border-royal-blue/20 dark:border-sky-blue/30 shadow-inner z-0"
                />
              )}
              <Icon className="relative z-10 w-5 h-5" />
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Logout Confirmation Dialog */}
      <Dialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        title="Confirm Sign Out"
        description="Are you sure you want to log out of Money Mizaaj?"
      >
        <div className="flex items-center justify-end gap-3">
          <Button variant="secondary" onClick={() => setConfirmLogout(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              setConfirmLogout(false);
              await logout();
            }}
          >
            <LogOut className="w-4 h-4" />
            Logout
          </Button>
        </div>
      </Dialog>

      <UnverifiedPopup />
    </div>
  );
};
