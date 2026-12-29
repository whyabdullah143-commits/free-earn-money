import type { Timestamp } from 'firebase/firestore';

export type UserRoute =
  | 'dashboard'
  | 'plans'
  | 'deposit'
  | 'withdrawal'
  | 'wallet'
  | 'transactions'
  | 'refer'
  | 'profile'
  | 'help'
  | 'notifications'
  | 'terms'
  | 'privacy';

export type AdminRoute =
  | 'admin-dashboard'
  | 'admin-users'
  | 'admin-deposits'
  | 'admin-withdrawals'
  | 'admin-plans'
  | 'admin-transactions'
  | 'admin-referrals'
  | 'admin-earnings'
  | 'admin-tickets'
  | 'admin-notifications'
  | 'admin-announcements'
  | 'admin-settings'
  | 'admin-audit'
  | 'admin-backup';

export type AppTimestamp = Timestamp | Date | string | null;

export interface UserProfile {
  uid: string;
  username: string;
  memberId: string;
  email: string;
  mobileNumber?: string;
  role: 'user' | 'admin' | 'super_admin';
  status: 'active' | 'blocked';
  referralCode: string;
  referredBy?: string;
  avatarUrl?: string;
  activePlanId?: string;
  emailVerified?: boolean;
  createdAt?: AppTimestamp;
  updatedAt?: AppTimestamp;
}

export interface WalletRecord {
  userId: string;
  totalBalance: number;
  availableBalance: number;
  totalDeposit: number;
  totalWithdrawal: number;
  totalEarnings: number;
  todaysEarnings: number;
  referralEarnings: number;
  bonusBalance: number;
  reservedBalance: number;
  realBalance: number;
  currency: 'PKR';
  updatedAt?: AppTimestamp;
}

export interface WalletLedgerEntry {
  id: string;
  userId: string;
  entryType:
    | 'deposit'
    | 'earning'
    | 'signup_bonus'
    | 'plan_purchase'
    | 'withdrawal_reserve'
    | 'withdrawal_release'
    | 'withdrawal_complete'
    | 'admin_credit'
    | 'admin_debit';
  bucket: 'simulated' | 'bonus' | 'real';
  amount: number;
  balanceAfter: number;
  reason: string;
  evidenceRef?: string;
  createdBy: string;
  createdAt?: AppTimestamp;
}

export interface PlanRecord {
  id: string;
  name: string;
  description?: string;
  price: number;
  dailyEarning: number;
  durationDays: number;
  totalPayout: number;
  imageUrl?: string;
  status: 'active' | 'archived';
  version: number;
  isDemo: boolean;
  disclosedTerms: string;
  createdAt?: AppTimestamp;
  updatedAt?: AppTimestamp;
}

export interface UserPlanRecord {
  id: string;
  userId: string;
  planId: string;
  planName: string;
  planVersion: number;
  price: number;
  dailyEarning: number;
  durationDays: number;
  totalPayout: number;
  status: 'active' | 'expired';
  startDate: string;
  endDate: string;
  lastClaimDate?: string;
  nextClaimDate: string;
  claimedDays: number;
  totalClaimedAmount: number;
  createdAt?: AppTimestamp;
  updatedAt?: AppTimestamp;
}

export interface DepositRecord {
  id: string;
  userId: string;
  username: string;
  methodId: string;
  methodLabel: string;
  amount: number;
  transactionId: string;
  screenshotName?: string;
  receivingAccount: string;
  status: 'pending' | 'approved' | 'completed' | 'rejected';
  adminNote?: string;
  isDemo: boolean;
  createdAt?: AppTimestamp;
  updatedAt?: AppTimestamp;
}

export interface DepositProofRecord {
  id: string;
  userId: string;
  screenshotName: string;
  contentType: 'image/jpeg' | 'image/webp' | 'image/png';
  dataUrl: string;
  createdAt?: AppTimestamp;
}

export interface WithdrawalRecord {
  id: string;
  userId: string;
  username: string;
  methodId: string;
  methodLabel: string;
  accountHolderName: string;
  accountNumberMasked: string;
  amount: number;
  feeAmount: number;
  netAmount: number;
  status: 'pending' | 'approved' | 'completed' | 'rejected';
  adminNote?: string;
  isDemo: boolean;
  createdAt?: AppTimestamp;
  updatedAt?: AppTimestamp;
}

export interface WithdrawalPayoutDetail {
  id: string;
  userId: string;
  accountHolderName: string;
  accountNumber: string;
  methodLabel: string;
  createdAt?: AppTimestamp;
}

export interface EarningRecord {
  id: string;
  userId: string;
  userPlanId: string;
  planName: string;
  amount: number;
  daysCount: number;
  claimDate: string;
  isDemo: boolean;
  createdAt?: AppTimestamp;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  type: 'deposit' | 'withdrawal' | 'earning' | 'bonus' | 'plan_purchase' | 'adjustment';
  title: string;
  amount: number;
  direction: 'credit' | 'debit';
  status: 'pending' | 'approved' | 'completed' | 'rejected';
  reference: string;
  note?: string;
  isDemo: boolean;
  createdAt?: AppTimestamp;
}

export interface ReferralRecord {
  id: string;
  referrerUid: string;
  referrerCode: string;
  invitedUid: string;
  invitedUsername: string;
  planStatus: string;
  rewardAmount: number;
  status: 'registered' | 'active' | 'flagged';
  createdAt?: AppTimestamp;
}

export interface SupportTicketRecord {
  id: string;
  userId: string;
  username: string;
  subject: string;
  category: 'account' | 'deposit' | 'withdrawal' | 'plans' | 'referral' | 'security' | 'other';
  message: string;
  adminReply?: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt?: AppTimestamp;
  updatedAt?: AppTimestamp;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'system' | 'deposit' | 'withdrawal' | 'plan' | 'referral' | 'security';
  read: boolean;
  createdAt?: AppTimestamp;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success';
  active: boolean;
  createdAt?: AppTimestamp;
}

export interface PaymentMethodRecord {
  id: string;
  kind: 'deposit' | 'withdrawal';
  label: string;
  accountTitle: string;
  accountNumber: string;
  instructions?: string;
  minAmount: number;
  maxAmount: number;
  enabled: boolean;
  updatedAt?: AppTimestamp;
}

export interface WebsiteSettings {
  siteName: string;
  logoUrl: string;
  faviconUrl: string;
  minDeposit: number;
  minWithdrawal: number;
  withdrawalFeePercent: number;
  signupBonus: number;
  supportEmail: string;
  telegramLink: string;
  demoMode: boolean;
  realMoneyEnabled: boolean;
  termsText: string;
  privacyText: string;
  updatedAt?: AppTimestamp;
}

export interface AdminAuditLogRecord {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  evidenceRef?: string;
  createdAt?: AppTimestamp;
}

export interface BackupSnapshotRecord {
  id: string;
  createdBy: string;
  label: string;
  recordCount: number;
  createdAt?: AppTimestamp;
}

export interface SupportSessionRecord {
  id: string;
  adminUid: string;
  targetUserId: string;
  reason: string;
  readOnly: boolean;
  status: 'active' | 'ended';
  expiresAt: string;
  createdAt?: AppTimestamp;
}
