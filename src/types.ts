import type { Timestamp } from 'firebase/firestore';

export type UserRoute =
  | 'dashboard'
  | 'plans'
  | 'earnings'
  | 'deposit'
  | 'withdrawal'
  | 'wallet'
  | 'transactions'
  | 'refer'
  | 'profile'
  | 'verification'
  | 'help'
  | 'notifications'
  | 'terms'
  | 'privacy';

export type KycStatus =
  | 'unverified'
  | 'pending'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'revoked';

export type AnimationMode = 'full' | 'balanced' | 'reduced';

export type AdminRoute =
  | 'admin-dashboard'
  | 'admin-users'
  | 'admin-user-detail'
  | 'admin-verification'
  | 'admin-security'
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
  kycStatus?: KycStatus;
  kycRequestId?: string;
  kycVerifiedAt?: string;
  kycRejectionReason?: string;
  lastLoginAt?: string;
  lastLoginDevice?: string;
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
  status: 'active' | 'expired' | 'replaced';
  startDate: string;
  endDate: string;
  lastClaimDate?: string;
  nextClaimDate: string;
  claimedDays: number;
  totalClaimedAmount: number;
  replacedByPlanId?: string;
  replacedByPlanName?: string;
  replacedAt?: string;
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
  rejectionReason?: string;
  referenceId?: string;
  reviewedBy?: string;
  reviewedAt?: string;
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
  rejectionReason?: string;
  paymentReference?: string;
  receiptName?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  isDemo: boolean;
  createdAt?: AppTimestamp;
  updatedAt?: AppTimestamp;
}

export interface WithdrawalReceiptRecord {
  id: string;
  userId: string;
  receiptName: string;
  contentType: 'image/jpeg' | 'image/webp' | 'image/png';
  dataUrl: string;
  createdAt?: AppTimestamp;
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

export interface ClaimAttemptRecord {
  id: string;
  userId: string;
  username: string;
  userPlanId: string;
  planName: string;
  attemptType: 'early_claim' | 'duplicate_claim' | 'expired_plan' | 'blocked_account' | 'failed_tx';
  reason: string;
  createdAt?: AppTimestamp;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  type:
    | 'deposit'
    | 'withdrawal'
    | 'withdrawal_refund'
    | 'earning'
    | 'bonus'
    | 'plan_purchase'
    | 'plan_replacement'
    | 'adjustment';
  title: string;
  amount: number;
  previousBalance?: number;
  updatedBalance?: number;
  paymentMethod?: string;
  direction: 'credit' | 'debit';
  status: 'pending' | 'approved' | 'completed' | 'rejected' | 'refunded' | 'replaced';
  reference: string;
  note?: string;
  rejectionReason?: string;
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
  category: 'system' | 'deposit' | 'withdrawal' | 'plan' | 'referral' | 'security' | 'kyc';
  read: boolean;
  createdAt?: AppTimestamp;
}

export type KycRequestStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'correction_requested'
  | 'revoked';

export interface KycRequestRecord {
  id: string;
  userId: string;
  username: string;
  memberId: string;
  registeredEmail: string;
  registeredMobile: string;
  fullLegalName: string;
  fatherOrHusbandName: string;
  mobileNumber: string;
  cnicMasked: string;
  cnicHash: string;
  country: 'Pakistan';
  province: string;
  city: string;
  district: string;
  address: string;
  frontImageName: string;
  backImageName: string;
  frontQualityNote?: string;
  backQualityNote?: string;
  frontFileSize?: number;
  backFileSize?: number;
  frontMimeType?: string;
  backMimeType?: string;
  status: KycRequestStatus;
  consentAccepted: boolean;
  consentTimestamp: string;
  isResubmission: boolean;
  previousRequestId?: string;
  rejectionReason?: string;
  correctionReason?: string;
  adminNote?: string;
  lastReviewAction?: string;
  reviewedBy?: string;
  reviewedByUid?: string;
  reviewedAt?: string;
  submittedAt: string;
  createdAt?: AppTimestamp;
  updatedAt?: AppTimestamp;
}

export interface KycDocumentRecord {
  id: string;
  userId: string;
  cnicFull: string;
  frontImageName: string;
  frontContentType: 'image/jpeg' | 'image/webp' | 'image/png';
  frontDataUrl: string;
  frontFileSize?: number;
  backImageName: string;
  backContentType: 'image/jpeg' | 'image/webp' | 'image/png';
  backDataUrl: string;
  backFileSize?: number;
  createdAt?: AppTimestamp;
}

export interface KycReviewEventRecord {
  id: string;
  requestId: string;
  userId: string;
  action:
    | 'submitted'
    | 'resubmitted'
    | 'under_review'
    | 'approved'
    | 'rejected'
    | 'correction_requested'
    | 'revoked'
    | 'note_added';
  statusAfter: string;
  note: string;
  actorUid: string;
  actorEmail: string;
  createdAt?: AppTimestamp;
}

export interface KycRegistryRecord {
  id: string;
  cnicHash: string;
  userId: string;
  kycRequestId: string;
  approvedAt: string;
  approvedBy: string;
  overrideReason?: string;
  createdAt?: AppTimestamp;
}

export interface UserSessionRecord {
  id: string;
  userId: string;
  username: string;
  email: string;
  sessionRef: string;
  status: 'active' | 'ended' | 'expired' | 'revoked';
  deviceType: string;
  browserName: string;
  osName: string;
  ipNote?: string;
  lastActiveAt: string;
  logoutAt?: string;
  revokedAt?: string;
  revokedBy?: string;
  revokeReason?: string;
  createdAt?: AppTimestamp;
}

export type SecurityEventType =
  | 'ACCOUNT_REGISTERED'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_RESET_COMPLETED'
  | 'SESSION_REVOKED'
  | 'PROFILE_UPDATED'
  | 'KYC_SUBMITTED'
  | 'KYC_RESUBMITTED'
  | 'KYC_UNDER_REVIEW'
  | 'KYC_CORRECTION_REQUESTED'
  | 'KYC_APPROVED'
  | 'KYC_REJECTED'
  | 'KYC_REVOKED'
  | 'KYC_NOTE_ADDED'
  | 'KYC_DOC_VIEWED'
  | 'KYC_DOC_DOWNLOADED'
  | 'DEPOSIT_REQUESTED'
  | 'DEPOSIT_APPROVED'
  | 'DEPOSIT_REJECTED'
  | 'WITHDRAWAL_REQUESTED'
  | 'WITHDRAWAL_APPROVED'
  | 'WITHDRAWAL_REJECTED'
  | 'PLAN_ACTIVATED'
  | 'PLAN_REPLACED'
  | 'EARNINGS_CLAIMED'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_RESTORED'
  | 'BALANCE_ADJUSTED';

export interface SecurityEventRecord {
  id: string;
  userId: string;
  username: string;
  email: string;
  eventType: SecurityEventType;
  status: 'success' | 'failed' | 'warning' | 'info';
  title: string;
  reference?: string;
  actor: string;
  actorRole: 'user' | 'admin' | 'system';
  deviceType?: string;
  browserName?: string;
  osName?: string;
  sessionRef?: string;
  note?: string;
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
  processingTime?: string;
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
