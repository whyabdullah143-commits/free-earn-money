import type { PaymentMethodRecord, PlanRecord, WebsiteSettings } from '@/src/types';

export const APP_LOGO_SRC = '/assets/aistudio/Money_Mizaaj_circular_fintech_badge_271d39a1.png';
export const REFERRAL_GIFT_SRC = '/src/assets/images/referral_gift_3d_1798224860215.jpg';
export const WALLET_HERO_SRC = '/src/assets/images/wallet_3d_hero_1798224960874.jpg';
export const PLAN_STARTER_SRC = '/src/assets/images/plan_starter_3d_1798224958560.jpg';

export const DEFAULT_SETTINGS: WebsiteSettings = {
  siteName: 'Money Mizaaj',
  logoUrl: APP_LOGO_SRC,
  faviconUrl: '/favicon.png',
  minDeposit: 100,
  minWithdrawal: 100,
  withdrawalFeePercent: 5,
  signupBonus: 50,
  supportEmail: 'support@moneymizaaj.app',
  telegramLink: 'https://t.me/moneymizaaj_support',
  demoMode: false,
  realMoneyEnabled: true,
  termsText:
    'Welcome to Money Mizaaj. Every new account receives a Rs. 50.00 promotional signup bonus tracked separately inside your wallet ledger. All deposit and withdrawal requests are manually reviewed and verified by the administration team before balance updates are finalized. Users may hold one active plan at a time and may not repurchase the same plan. Please verify all payment references carefully before submitting a request.',
  privacyText:
    'We collect only the profile details required to operate your account (username, email address, optional mobile number, and member identifiers). Personally identifiable information is isolated and readable only by you or verified administrators performing audited support. Withdrawal account numbers are masked immediately and never permanently stored in plain text. You may request account review or export of your records via Help Center support tickets.',
};

export const DEFAULT_DEMO_PLANS: PlanRecord[] = [
  {
    id: 'plan-1',
    name: 'Plan 1 — Starter Plan',
    description: '30-day starter earning plan with automated daily claims and full ledger tracking.',
    price: 100,
    dailyEarning: 20,
    durationDays: 30,
    totalPayout: 600,
    imageUrl: PLAN_STARTER_SRC,
    status: 'active',
    version: 1,
    isDemo: true,
    disclosedTerms:
      'Activation amount: Rs. 100.00. Daily claim: Rs. 20.00 for 30 days (total payout: Rs. 600.00). One active plan per user; repeat purchase of the same plan is not allowed. Historical plan terms remain preserved for your records.',
  },
];

export const DEFAULT_PAYMENT_METHODS: PaymentMethodRecord[] = [
  {
    id: 'dep-jazzcash',
    kind: 'deposit',
    label: 'JazzCash',
    accountTitle: 'Money Mizaaj Account',
    accountNumber: '0300-0000101',
    instructions: 'Send the exact amount and enter your unique Transaction ID for admin verification.',
    minAmount: 100,
    maxAmount: 100000,
    enabled: true,
  },
  {
    id: 'dep-easypaisa',
    kind: 'deposit',
    label: 'Easypaisa',
    accountTitle: 'Money Mizaaj Account',
    accountNumber: '0345-0000202',
    instructions: 'Send the exact amount and enter your unique Transaction ID for admin verification.',
    minAmount: 100,
    maxAmount: 100000,
    enabled: true,
  },
  {
    id: 'wd-jazzcash',
    kind: 'withdrawal',
    label: 'JazzCash Payout',
    accountTitle: 'Temporary Entry (Masked on Submit)',
    accountNumber: 'Masked after submit',
    instructions: 'Minimum Rs. 100.00 · 5% fee · Target processing within 24 hours.',
    minAmount: 100,
    maxAmount: 50000,
    enabled: true,
  },
  {
    id: 'wd-easypaisa',
    kind: 'withdrawal',
    label: 'Easypaisa Payout',
    accountTitle: 'Temporary Entry (Masked on Submit)',
    accountNumber: 'Masked after submit',
    instructions: 'Minimum Rs. 100.00 · 5% fee · Target processing within 24 hours.',
    minAmount: 100,
    maxAmount: 50000,
    enabled: true,
  },
];

export const DEFAULT_FAQS = [
  {
    q: 'How are deposits and withdrawals processed?',
    a: 'All deposit and withdrawal requests are manually reviewed and verified by the administration team. Target withdrawal processing time is within 24 hours.',
  },
  {
    q: 'How does the Rs. 50 signup bonus work?',
    a: 'Every newly created account receives a Rs. 50.00 promotional signup bonus tracked separately from deposits, plan earnings, and reserved funds in your wallet ledger.',
  },
  {
    q: 'Can I purchase the same plan more than once?',
    a: 'No. Each user can hold only one active plan at a time and cannot repurchase a plan they have already purchased. Once expired, you can choose a different available plan.',
  },
  {
    q: 'How does the referral program work?',
    a: 'Share your unique referral code or QR link with friends. Every invited signup is verified and tracked in your referral history with built-in self-referral and duplicate-account protection.',
  },
  {
    q: 'Are my withdrawal account details permanently saved?',
    a: 'No. Account numbers entered during withdrawal requests are masked immediately (e.g., ******4821) and never permanently stored in plain text.',
  },
  {
    q: 'How are missed daily claims handled?',
    a: 'When your active plan reaches its Next Claim Date, eligible missed daily claims accumulate automatically (capped at remaining plan duration) so you can claim them together with one click.',
  },
];
