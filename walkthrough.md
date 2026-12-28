# Security Summary

**Reviewed Files**: 14 (`firestore.rules`, `index.html`, `package.json`, `vite.config.ts`, `.env.example`, `.gitignore`, `security_spec.md`, `src/App.tsx`, `src/lib/firebase.ts`, `src/lib/utils.ts`, `src/context/AppContext.tsx`, `src/components/AdminLoginView.tsx`, `src/components/AuthActionView.tsx`, `src/components/ReferInviteView.tsx`)
**Issues Resolved**: 8 (plus 5 manual/platform items listed as `Needs Follow-Up`)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Missing Admin Guard & Unsafe Export Filename | `src/context/AppContext.tsx` | 2009, 2021 | `exportUserRecordsJson` did not re-check `isAdmin` before exporting user records, and passed `user.memberId` straight into the download filename. | High | Fixed | Added an explicit `if (!isAdmin) return;` guard and sanitized the filename via `sanitizeFilename()` allowing only `[a-zA-Z0-9_-]`. |
| Unauthorized Admin Login Session Left Open | `src/components/AdminLoginView.tsx` | 77, 89 | Non-admin users who signed in on `/admin` saw "Access denied" while staying signed in, and unexpected errors showed raw SDK messages. | Medium | Fixed | Immediately calls `signOut(auth)` when a non-admin account tries `/admin` (outside the pending bootstrapped admin setup flow), added login cooldown, and replaced raw error fallback text with a safe generic message. |
| Production Console Metadata Leak | `src/lib/firebase.ts` | 61 | `handleFirestoreError` logged full user UID, email, and auth provider details to `console.error` and embedded them in thrown error messages even in production builds. | Medium | Fixed | Restricted full auth metadata logging to `import.meta.env.DEV` only; production logs and thrown errors now include only operation type, path, and safe error text. |
| Backslash & Control-Character URL Bypass | `src/lib/utils.ts` | 79–108 | `safeUrl()` blocked `//` but did not strip ASCII control characters or reject backslash paths (`/\evil.example`) that browsers can normalize into protocol-relative redirects or image loads. | Medium | Fixed | Added `sanitizeText()` and hardened `safeUrl()` to trim input, strip ASCII control characters, reject any backslash (`\`), and allow only single-slash relative paths or `http:`/`https:` URLs. |
| Silent Favicon URL Clearing | `src/context/AppContext.tsx` | 1917 | `saveSettings()` validated `logoUrl` and `telegramLink`, but silently replaced invalid `faviconUrl` values with `''` instead of rejecting the save. | Low | Fixed | Added explicit validation check rejecting invalid `faviconUrl` entries with a clear error message, and sanitized text inputs across profile, ticket, registration, and settings writes. |
| Missing Action Cooldowns & Password Error Mapping | `src/context/AppContext.tsx` | 727–820, 881, 964, 1272, 1350 | Login, registration, password reset, email verification resend, deposit/withdrawal submission, and support ticket creation had no client-side cooldown throttling, and `changeUserPassword` lacked length check and error mapping. | Medium | Fixed | Added `checkCooldown()` throttling helper on auth and submission flows (complementing Firebase Auth's built-in server-side rate limits) and mapped `changeUserPassword` errors through friendly messages including `auth/requires-recent-login`. |
| Withdrawal Net-Amount & Flag Integrity in Database Rules | `firestore.rules` | 192, 365, 651 | Rules checked `netAmount <= amount` without enforcing `netAmount ≈ amount - feeAmount`, allowed owners to flip their own `emailVerified` display field, and allowed target users to set any `status` on `supportSessions`. | Medium | Fixed | Added `math.abs(data.netAmount - (data.amount - data.feeAmount)) <= 0.02`, locked owner updates to `emailVerified` unless `request.auth.token.email_verified == true`, and restricted target users on `supportSessions` to `status == 'ended'`. |
| Baseline Security Meta Tags & Stale Spec Email | `index.html`, `security_spec.md` | 14–15, 13, 17 | `index.html` lacked `referrer` and `nosniff` meta tags, and `security_spec.md` still listed a retired admin email instead of the active admin account. | Low | Fixed | Added `<meta name="referrer" content="strict-origin-when-cross-origin" />` and `<meta http-equiv="X-Content-Type-Options" content="nosniff" />` (kept iframe-safe for preview), and updated `security_spec.md` to `whyabdullah143@gmail.com`. |
| Client-Side Wallet Arithmetic Ceiling | `firestore.rules` | 402–412 | On the Firebase Starter tier (no Cloud Functions/server backend), owners can update their own wallet within a `+600` daily-claim cap when claiming plan earnings. | High | Needs Follow-Up | Move balance, plan claim, deposit, and withdrawal ledger mutations into server-side Cloud Functions (Blaze tier) using the Admin SDK so clients can never directly write wallet balances. |
| API Keys, Hosting Headers & CORS | Cloud Console / Hosting | — | `firebase-applet-config.json` holds public Firebase web client config (expected for browser Firebase apps). There is no custom Express API server in this project, so HTTP response headers (`HSTS`, `CSP frame-ancestors`, CORS) and server-side API rate limits cannot be set inside Vite client code. | Medium | Needs Follow-Up | Restrict the Firebase Web API key to your production domain HTTP referrers in Google Cloud Console, confirm Authorized Domains in Firebase Auth, and configure HSTS/CSP headers on your hosting/reverse-proxy layer. |
| Git History Secret Scan | Workspace | — | No `.git` repository exists in this workspace container, so prior commit history could not be scanned here. | Medium | Needs Follow-Up | Run `gitleaks` or enable GitHub Secret Scanning directly on your GitHub repository to check past commits and confirm no keys or `.env` files were ever pushed. |
| Build-Time Transitive Dependency Notices | `package.json` | — | `bun audit` reported 3 moderate transitive advisories in dev/build tooling (`glob@11.1.0`, `minimatch@5.1.9/10.2.6/11.0.23` under `vite-plugin-pwa`, `eslint`, and `@firebase/eslint-plugin-security-rules`), not shipped to browser users. | Low | Needs Follow-Up | Upgrade build tooling carefully when upstream major versions align with Vite 8 and ESLint 10. |
| Unused Template Server Packages | `package.json` | 15, 21, 23, 43, 45 | `@google/genai`, `express`, `@types/express`, `dotenv`, and `tsx` are present in the starter template but unused by the client SPA. | Low | Needs Follow-Up | Safe to keep for compatibility with the project runtime, or remove later when cleaning up production builds. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Passwords & Hashing | `src/context/AppContext.tsx`, Firebase Auth | Passwords are never stored in Firestore or local/session storage. Firebase Authentication manages credential hashing, salting, session tokens, and server-side auth rate limiting. |
| XSS & Safe Rendering | `src/` | Zero instances of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, or `new Function`. QR codes render as safe `<img src="data:image/svg+xml;charset=utf-8,..." />`. |
| Exposed Files & Secrets | `/`, `/public`, `.env.example`, `.gitignore` | No hardcoded private keys, service account JSONs, or `.env` files exist in the project or `/public`. `.gitignore` excludes `.env*`, `node_modules/`, `dist/`, and logs. |
| Access Control & Admin Isolation | `firestore.rules`, `src/App.tsx`, `src/components/AdminPanel.tsx` | Default-deny rules isolate all user PII/wallets/requests to owner or verified admin (`whyabdullah143@gmail.com` or locked `/admins/{uid}` with `create/update/delete: false`). Admin panel renders only on `/admin` with explicit session login and `isAdmin` check. |
| Debug Mode & Error Boundaries | `vite.config.ts`, `src/components/ErrorBoundary.tsx` | PWA devOptions are disabled, React production build strips dev warnings, and `ErrorBoundary` prevents raw stack traces from appearing in the UI. |
| Concurrent Financial Safety | `src/context/AppContext.tsx` | Plan purchases, daily earnings claims, deposit/withdrawal reviews, and balance adjustments run inside atomic Firestore transactions that re-read live server state first. |
| Masking & Immutable Audit Trail | `firestore.rules`, `src/context/AppContext.tsx` | Withdrawal account numbers are masked immediately on submit; `walletLedger`, `earnings`, `planVersions`, `adminAuditLogs`, and `backupSnapshots` forbid updates and deletes. |

---

## PoC Verification

### Unchecked Admin Export & Unsafe Download Filename
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Defense-in-Depth Admin Check & Unsanitized Filename |
| Impact | High |
| Affected File | `src/context/AppContext.tsx:2009-2026` |
| Test Scenario | Calling `exportUserRecordsJson(user)` without admin privileges or with a `memberId` containing path/special characters (`../../report`). |

#### How It Was Fixed
Added `if (!isAdmin) return;` at the top of `exportUserRecordsJson` and routed `user.memberId` through `sanitizeFilename()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Non-admin context invokes `exportUserRecordsJson(user)`. | Guard checks `!isAdmin` and returns immediately without creating a Blob or download. |
| 2 | Admin invokes export with `memberId = "../../FEM 1001!"`. | `sanitizeFilename()` strips all characters outside `[a-zA-Z0-9_-]`. |
| 3 | Download attribute receives `FEM1001-records.json`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Only admins can export user JSON archives, and downloaded filenames contain strictly safe alphanumeric/underscore/hyphen characters.

### Backslash Protocol-Relative URL Bypass & Favicon Rejection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Dynamic URL Handling |
| Impact | Medium |
| Affected File | `src/lib/utils.ts:101-112`, `src/context/AppContext.tsx:1917-1927` |
| Test Scenario | Supplying `/\evil.example/logo.png`, control characters inside `https://`, or `javascript:alert(1)` as `faviconUrl` or `logoUrl`. |

#### How It Was Fixed
Hardened `safeUrl()` to strip ASCII control characters, reject any string containing `\`, reject `//` prefixes, and enforce `http:`/`https:` or single-slash relative paths. Updated `saveSettings()` to explicitly reject invalid `faviconUrl` values.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Input `/\evil.example/logo.png` enters `safeUrl()`. | `trimmed.includes('\\')` evaluates to `true`. |
| 2 | Function immediately returns `''`. | Rejected before storage or DOM assignment. |
| 3 | `saveSettings({ faviconUrl: 'javascript:alert(1)' })` runs. | `merged.faviconUrl && !cleanFavicon` triggers error toast and aborts write. |

#### Conclusion
**Fix Verified** - Malformed, backslash-normalized, control-character, and non-HTTP(S) URLs are blocked at both write and render boundaries.

### Tampered Withdrawal Net Amount & `emailVerified` Field Spoofing
#### Summary
| Field | Value |
|---|---|
| Issue Type | Incomplete Database Validation Rules |
| Impact | Medium |
| Affected File | `firestore.rules:192`, `firestore.rules:365`, `firestore.rules:651` |
| Test Scenario | Direct Firestore write submitting a withdrawal with `amount: 1000, feeAmount: 50, netAmount: 1000`, updating `users/{uid}.emailVerified: true` on an unverified token, or setting `supportSessions/{id}.status: 'active'` as a regular user. |

#### How It Was Fixed
Enforced `math.abs(data.netAmount - (data.amount - data.feeAmount)) <= 0.02`, checked `request.auth.token.email_verified == true` when changing `emailVerified`, and limited target user updates on `supportSessions` to `status == 'ended'`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Crafted withdrawal (`amount: 1000, feeAmount: 50, netAmount: 1000`) reaches `isValidWithdrawal`. | `math.abs(1000 - 950)` is `50 > 0.02`, so rule evaluates to `false`. |
| 2 | Unverified user updates own `users/{uid}` with `emailVerified: true`. | Token check `request.auth.token.email_verified == true` is `false`; write denied. |
| 3 | Target user attempts to reopen an ended `supportSessions/{id}` with `status: 'active'`. | Fails `incoming().status == 'ended'`; write denied. |

#### Conclusion
**Fix Verified** - Database rules reject mismatched withdrawal math, spoofed verification badges, and reopened support sessions.

### Production Error Metadata Leak & Stale Non-Admin Session on `/admin`
#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Log Exposure & Session Hygiene |
| Impact | Medium |
| Affected File | `src/lib/firebase.ts:61-71`, `src/components/AdminLoginView.tsx:77-92` |
| Test Scenario | Triggering a Firestore error in production builds or signing into `/admin` with a regular member account. |

#### How It Was Fixed
Gated full auth context error logging behind `import.meta.env.DEV` in `handleFirestoreError`, and called `signOut(auth)` when an unauthorized account submits credentials on `/admin`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Production Firestore error calls `handleFirestoreError()`. | Logs only `operationType` and `path`; omits UID, email, and provider list. |
| 2 | Regular user signs in on `/admin`. | `!authorized` calls `await signOut(auth)` immediately and shows generic access-denied message. |

#### Conclusion
**Fix Verified** - Account metadata stays out of production console logs, and unauthorized `/admin` login attempts terminate the session right away.
