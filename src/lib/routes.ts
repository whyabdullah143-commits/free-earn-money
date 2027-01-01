import type { AdminRoute, UserRoute } from '@/src/types';

export type AppRoute = UserRoute | AdminRoute;

export const ROUTE_TO_PATH: Record<AppRoute, string> = {
  dashboard: '/',
  plans: '/plans',
  earnings: '/earnings',
  deposit: '/deposit',
  withdrawal: '/withdrawal',
  wallet: '/wallet',
  transactions: '/transactions',
  refer: '/refer',
  profile: '/profile',
  verification: '/profile/verification',
  help: '/help',
  notifications: '/notifications',
  terms: '/terms',
  privacy: '/privacy',
  'admin-dashboard': '/admin',
  'admin-users': '/admin/users',
  'admin-user-detail': '/admin/users',
  'admin-verification': '/admin/verification',
  'admin-security': '/admin/security',
  'admin-deposits': '/admin/deposits',
  'admin-withdrawals': '/admin/withdrawals',
  'admin-plans': '/admin/plans',
  'admin-transactions': '/admin/transactions',
  'admin-referrals': '/admin/referrals',
  'admin-earnings': '/admin/earnings',
  'admin-tickets': '/admin/tickets',
  'admin-notifications': '/admin/notifications',
  'admin-announcements': '/admin/announcements',
  'admin-settings': '/admin/settings',
  'admin-audit': '/admin/audit',
  'admin-backup': '/admin/backup',
};

const PATH_TO_ROUTE_ALIASES: Record<string, AppRoute> = {
  '/': 'dashboard',
  '/dashboard': 'dashboard',
  '/plans': 'plans',
  '/plan': 'plans',
  '/earnings': 'earnings',
  '/earning': 'earnings',
  '/deposit': 'deposit',
  '/deposits': 'deposit',
  '/withdrawal': 'withdrawal',
  '/withdraw': 'withdrawal',
  '/withdrawals': 'withdrawal',
  '/wallet': 'wallet',
  '/transactions': 'transactions',
  '/transaction': 'transactions',
  '/refer': 'refer',
  '/referral': 'refer',
  '/referrals': 'refer',
  '/profile': 'profile',
  '/settings': 'profile',
  '/profile/verification': 'verification',
  '/verification': 'verification',
  '/kyc': 'verification',
  '/help': 'help',
  '/support': 'help',
  '/notifications': 'notifications',
  '/terms': 'terms',
  '/privacy': 'privacy',
  '/admin': 'admin-dashboard',
  '/admin/dashboard': 'admin-dashboard',
  '/admin/users': 'admin-users',
  '/admin/verification': 'admin-verification',
  '/admin/verifications': 'admin-verification',
  '/admin/kyc': 'admin-verification',
  '/admin/security': 'admin-security',
  '/admin/activity': 'admin-security',
  '/admin/deposits': 'admin-deposits',
  '/admin/withdrawals': 'admin-withdrawals',
  '/admin/plans': 'admin-plans',
  '/admin/transactions': 'admin-transactions',
  '/admin/referrals': 'admin-referrals',
  '/admin/earnings': 'admin-earnings',
  '/admin/tickets': 'admin-tickets',
  '/admin/support': 'admin-tickets',
  '/admin/notifications': 'admin-notifications',
  '/admin/announcements': 'admin-announcements',
  '/admin/settings': 'admin-settings',
  '/admin/audit': 'admin-audit',
  '/admin/backup': 'admin-backup',
};

export function normalizePathname(pathname: string): string {
  const clean = (pathname || '/').trim().replace(/\/+$/, '');
  return clean || '/';
}

export function isAdminPath(pathname: string): boolean {
  const clean = normalizePathname(pathname).toLowerCase();
  return clean === '/admin' || clean.startsWith('/admin/');
}

export function parseAdminUserDetailId(pathname: string): string | null {
  const clean = normalizePathname(pathname);
  const match = clean.match(/^\/admin\/users\/([a-zA-Z0-9_-]{1,128})$/i);
  return match ? match[1] : null;
}

export function adminUserDetailPath(userId: string): string {
  return `/admin/users/${encodeURIComponent(userId)}`;
}

export function routeToPath(route: AppRoute): string {
  return ROUTE_TO_PATH[route] || '/';
}

export function pathToRoute(pathname: string): AppRoute | null {
  const clean = normalizePathname(pathname);
  if (parseAdminUserDetailId(clean)) return 'admin-user-detail';
  return PATH_TO_ROUTE_ALIASES[clean.toLowerCase()] || null;
}
