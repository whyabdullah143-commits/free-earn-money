# Security Specification — Free Earn Money

## 1. Data Invariants
1. A `users/{userId}` document containing PII (`email`, `mobileNumber`) may only be read by its owner (`request.auth.uid == userId`) or a verified admin.
2. Users cannot self-assign `role: "admin"` or `role: "super_admin"` or modify `status` (`blocked`) on their own profile.
3. All `deposits`, `withdrawals`, `walletLedger`, `transactions`, `earnings`, and `supportTickets` are strictly scoped to `resource.data.userId == request.auth.uid` (or verified admin).
4. `walletLedger`, `adminAuditLogs`, and `planVersions` are strictly append-only (no `update`, no `delete`).
5. `referrals` forbid self-referrals (`referrerUid != invitedUid`) and always record `rewardAmount == 0` (no cash referral rewards).
6. Document IDs are validated against `^[a-zA-Z0-9_\-]+$` with max length 128.
7. Every timestamp field (`createdAt`, `updatedAt`) is validated server-side against `request.time`.
8. Withdrawals must enforce `amount >= 1` (plus active method min/max configured by admin), `feeAmount >= 0`, `netAmount == amount - feeAmount` (within float rounding tolerance), and masked account numbers only.
9. Real-money flag `realMoneyEnabled` remains `false` in demo settings unless modified by a verified Super Admin.
10. Bootstrapped Super Admin (`whyabdullah143@gmail.com`) strictly requires `request.auth.token.email_verified == true`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: `POST /users/u1` with `{ role: "super_admin" }`
2. **Email Spoofing Admin Read**: Read `/adminAuditLogs` with `email: "whyabdullah143@gmail.com"`, `email_verified: false`
3. **Cross-User PII Read**: User `u1` executes `GET /users/u2`
4. **Shadow Field Injection**: `POST /deposits/d1` adding `{ autoApprove: true }`
5. **Client-Spoofed Deposit Approval**: User `u1` creates deposit with `{ status: "completed" }`
6. **Negative Withdrawal Exploit**: User `u1` creates withdrawal with `{ amount: -500 }`
7. **Self-Referral Exploit**: User `u1` creates referral with `{ referrerUid: "u1", invitedUid: "u1" }`
8. **Cash Referral Reward Injection**: User `u1` creates referral with `{ rewardAmount: 500 }`
9. **Audit Log Tampering**: Admin or user executes `DELETE /adminAuditLogs/log1`
10. **Ledger Rewrite**: User `u1` executes `UPDATE /walletLedger/l1` with `{ amount: 999999 }`
11. **Unbounded List Scraping**: User `u1` executes `LIST /transactions` without `where('userId', '==', 'u1')`
12. **ID Poisoning**: `POST /supportTickets/<200-char invalid id with spaces>`
