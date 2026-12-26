# Security Summary

**Reviewed Files**: 9 (`firestore.rules`, `src/context/AppContext.tsx`, `src/lib/utils.ts`, `src/components/AppShell.tsx`, `src/components/AuthView.tsx`, `src/components/ReferInviteView.tsx`, `src/components/UserViews.tsx`, `src/components/AdminPanel.tsx`, `src/index.css`)
**Issues Resolved**: 8

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Concurrent Financial Updates | `src/context/AppContext.tsx` | 894, 988, 1257, 1340, 1453 | Plan purchases, earnings claims, deposit/withdrawal approvals, and balance adjustments relied on client-cached balances and non-transactional batch writes, risking double-credits, double-releases, or overdrafts during concurrent actions. | High | Fixed | Converted `submitWithdrawal`, `purchaseDemoPlan`, `claimPlanEarnings`, `reviewDeposit`, `reviewWithdrawal`, and `adjustUserBalance` to atomic Firestore transactions that re-read live server state before writing. |
| Weak Wallet & Plan Update Guards | `firestore.rules` | 404, 474 | Owner update rules allowed modifying wallet balances and plan claim counters without monotonic bounds, allowing a tampered client to raise bonus credits, lower reserved amounts, or roll back claimed days. | High | Fixed | Added monotonic constraints enforcing `bonusBalance <= existing().bonusBalance`, `totalEarnings >= existing().totalEarnings`, `reservedBalance >= existing().reservedBalance`, bounded claim deltas, and `claimedDays > existing().claimedDays`. |
| Duplicate Deposit References | `src/context/AppContext.tsx` | 739 | Deposit reference IDs were only checked against locally loaded state, allowing duplicate submissions across tabs or after a refresh. | Medium | Fixed | Added a live Firestore query checking for an existing matching `transactionId` scoped to the user before creating the deposit record. |
| Desynchronized Transaction History | `src/context/AppContext.tsx` | 1274, 1356 | Admin deposit and withdrawal reviews updated the request document but left the matching user transaction record permanently stuck as `pending`. | Medium | Fixed | Updated the matching `transactions` record atomically inside the same Firestore transaction when reviewing deposits and withdrawals. |
| Unvalidated Dynamic Image & External URLs | `src/lib/utils.ts`, `src/components/AppShell.tsx`, `src/components/AuthView.tsx`, `src/context/AppContext.tsx` | 79, 113, 83, 1554 | Dynamic `logoUrl`, `avatarUrl`, `plan.imageUrl`, and `telegramLink` values were saved or passed to `<img>` without rejecting protocol-relative (`//...`) or non-http(s) URLs. | Medium | Fixed | Hardened `safeUrl()` to reject `//` protocol-relative URLs and enforced it on both save (`updateUserProfile`, `savePlan`, `saveSettings`) and render (`AppShell`, `AuthView`, `UserViews`). |
| Missing Auth Form & Error Mapping | `src/components/AuthView.tsx`, `src/context/AppContext.tsx` | 35, 607 | Email format and mobile digit length were not strictly checked on the client, and raw Firebase auth error codes were shown directly to users. | Low | Fixed | Added strict email regex and 10-digit mobile checks in `AuthView` plus user-friendly `formatAuthError()` messages covering duplicate accounts, invalid credentials, weak passwords, rate limits, and disabled providers. |
| Stale Form & Method State | `src/components/UserViews.tsx`, `src/components/AdminPanel.tsx` | 544, 730, 1033, 150 | Profile edit inputs, admin website settings fields, and selected payment methods could remain stale when Firestore snapshots loaded asynchronously after mount. | Low | Fixed | Added `useEffect` hooks to synchronize profile fields, settings inputs, and active payment method selection when live data updates. |
| Mobile Horizontal Overflow | `src/index.css`, `src/components/AppShell.tsx`, `src/components/ReferInviteView.tsx`, `src/components/UserViews.tsx`, `src/components/AdminPanel.tsx` | — | Narrow mobile viewports (320px–414px) risked horizontal overflow from wide tables, fixed button widths, unwrapped inputs, and missing bottom safe-area insets. | Low | Fixed | Added `overflow-x: clip`, responsive flex stacking, full-width mobile buttons, horizontally scrollable table wrappers inside cards, and safe-area bottom padding on mobile navigation. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Access Control & Role Isolation | `firestore.rules` | Default-deny fallback with strict owner-only reads on user PII/wallets and verified-email admin checks (`isBootstrappedAdmin()` or `admins/{uid}`) on privileged writes and lists. |
| Immutable Audit & Ledger Trails | `firestore.rules` | `walletLedger`, `earnings`, `planVersions`, `adminAuditLogs`, and `backupSnapshots` explicitly forbid client updates and deletes (`allow update, delete: if false`). |
| Demo-First Financial Segregation | `firestore.rules`, `src/context/AppContext.tsx` | Real-money balances (`realBalance`) and referral cash rewards (`referralEarnings`, `rewardAmount`) remain locked at `0` in rules, and withdrawal account numbers are masked immediately before storage. |
| External Configuration | Firebase Console | Email/Password sign-in requires enabling the **Email/Password** provider in Firebase Console (Google Sign-In works immediately). Mobile-number login requires a separate backend phone-to-email lookup service. |
| Transitive Dev Dependencies | `package.json` | A prior dependency audit noted 3 moderate transitive notices in build/lint tooling (`glob` and `minimatch` under `vite-plugin-pwa`, `eslint`, and `@firebase/eslint-plugin-security-rules`), not in runtime browser code. |

---

## PoC Verification

### Double-Credit / Double-Release Race on Deposit & Withdrawal Reviews

#### Summary
| Field | Value |
|---|---|
| Issue Type | Non-atomic Financial State Transition |
| Impact | High |
| Affected File | `src/context/AppContext.tsx:1257-1439` |
| Test Scenario | Two simultaneous clicks or tabs trigger `reviewDeposit(dep, 'completed', ...)` on the same pending deposit or `reviewWithdrawal(wd, 'rejected', ...)` on the same pending withdrawal. |

#### How It Was Fixed
Both `reviewDeposit` and `reviewWithdrawal` now execute inside a Firestore `runTransaction` that reads the live request document before applying any wallet or ledger changes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Two concurrent calls enter `reviewDeposit` / `reviewWithdrawal` for the same document ID. | Both start a Firestore transaction reading `depRef` / `wdRef`. |
| 2 | First transaction verifies `status` is not `completed` or `rejected`, updates the request status, syncs `transactions/{id}`, adjusts `wallets/{userId}`, and appends `walletLedger` and `notifications`. | First transaction commits atomically. |
| 3 | Second transaction automatically retries on conflict, reads `liveDep.status === 'completed'` (or `liveWd.status === 'rejected'`), and hits the guard at line 1278 / 1360 throwing `already finalized`. | **Handled Safely** — second write is aborted with zero double-credit or double-release. |

#### Conclusion
**Fix Verified** - Concurrent approval or rejection requests can no longer double-credit deposits, double-release reserved withdrawals, or leave transaction history out of sync.

### Tampered Wallet Bonus & Plan Claim Rollback

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Monotonic Security Rule Constraints |
| Impact | High |
| Affected File | `firestore.rules:404-414`, `firestore.rules:472-478` |
| Test Scenario | A signed-in user crafts a direct Firestore SDK `updateDoc` raising `bonusBalance` from `50` to `50000`, reducing `reservedBalance` to `0`, or resetting `userPlans.claimedDays` back to `0`. |

#### How It Was Fixed
Updated `firestore.rules` with monotonic field invariants on both `wallets/{userId}` and `userPlans/{userPlanId}` owner updates, linted cleanly with `@firebase/eslint-plugin-security-rules`, and deployed to Firestore.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Direct write arrives at `wallets/{userId}` with `bonusBalance: 50000` or `reservedBalance: 0`. | Evaluated by `allow update` at `firestore.rules:397-414`. |
| 2 | Rule checks `incoming().bonusBalance <= existing().bonusBalance` and `incoming().reservedBalance >= existing().reservedBalance` and `incoming().availableBalance <= existing().availableBalance + 600`. | Evaluates to `false`. |
| 3 | Direct write arrives at `userPlans/{userPlanId}` with `claimedDays: 0` when `existing().claimedDays` is `3`. | Fails `incoming().claimedDays > existing().claimedDays` at `firestore.rules:475`. |

#### Conclusion
**Fix Verified** - Firestore rejects tampered bonus inflation, reserved balance clears, and plan claim rollbacks at the database boundary.

### Protocol-Relative URL Injection in Branding & Profile Images

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Dynamic URL Handling |
| Impact | Medium |
| Affected File | `src/lib/utils.ts:79-89` |
| Test Scenario | Submitting `//evil.example/payload.png` or `javascript:alert(1)` as a profile avatar, custom logo URL, plan image, or Telegram link. |

#### How It Was Fixed
Updated `safeUrl()` to explicitly reject strings starting with `//` and require either a single-slash relative path or an `http:` / `https:` URL before saving or rendering.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Input `//evil.example/payload.png` or `javascript:alert(1)` enters `safeUrl()`. | Reaches check at `src/lib/utils.ts:81`. |
| 2 | `url.startsWith('/') && !url.startsWith('//')` is `false`; `new URL(url)` either throws or has a non-`http(s)` protocol. | Returns empty string `''`. |
| 3 | Write handlers (`updateUserProfile`, `savePlan`, `saveSettings`) reject the save with a validation toast; render sites fall back to bundled default images. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Protocol-relative and non-HTTP(S) URLs are blocked at both write and render boundaries.
