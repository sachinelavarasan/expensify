# Local-first migration plan

Move Expensify from "every screen calls the API" to **data stored on the device (SQLite)**, with **optional sync to the user's own Google Drive**. A **slimmed-down server** stays only for AI (Gemini) and push notifications.

Status: draft · Last updated: 2026-12-15

---

## 1. Goals and non-goals

**Goals**
- All financial data lives on the device; the app works fully offline.
- Optional Google Drive sync (hidden appDataFolder) for backup and multiple devices.
- No user accounts, passwords or OTP on our server; the server stores no financial data.
- Existing users move over without losing anything.

**Non-goals (for now)**
- Shared or family accounts (sync assumes one person, one or a few devices).
- iOS in this release: Android ships first. All libraries chosen work on iOS, so it can follow later without redesign (needs App Attest, an iOS Google Sign-In client, App Store review).
- Web app support (expo-sqlite and Google Sign-In are mobile-first).
- End-to-end encryption of the Drive data (listed as a later option, §11).

## 2. Target architecture

```
┌──────────────── Phone ────────────────┐        ┌──── User's Google Drive ────┐
│ Screens / hooks (React Query)         │        │ appDataFolder (hidden)      │
│        │                              │  sync  │  manifest.json              │
│ Local repositories (lib/db/repos/*)   │◄──────►│  changes/<deviceId>/*.json  │
│        │                              │        │  snapshot.json              │
│ SQLite (expo-sqlite + drizzle)        │        │  attachments/<uuid>.<ext>   │
│ Files (attachments, profile image)    │        └─────────────────────────────┘
│ Local notifications + background task │
└──────────────┬────────────────────────┘
               │ only AI requests + push-token registration
               ▼
┌──────── Slim API (NestJS on Vercel) ────────┐
│ /v2/ai/*      stateless Gemini proxy        │
│ /v2/devices   push token registry           │
│ cron: daily reminder push                   │
│ DB: devices table only                      │
└─────────────────────────────────────────────┘
```

## 3. Key decisions

| Topic | Decision | Reason |
|---|---|---|
| Local DB | `expo-sqlite` + `drizzle-orm/expo-sqlite` | You already know Drizzle; schema and queries port from `expensify-api` with small dialect changes |
| Data fetching in the UI | Keep React Query; swap each `queryFn` from `apiClient` to a local repo call | Query keys and cache invalidation stay as they are, so screens barely change |
| IDs | Keep UUIDs (the server already uses `uuid` primary keys) | Needed for merging data from several devices |
| Amounts | **Integer minor units** (paise) + currency; decimal places per currency (INR 2, JPY 0, KWD 3). `decimal.js` stays for parsing input, formatting and division | Exact `SUM` in SQL for totals, trends and budgets. Converted once during migration |
| Export | **`.xlsx` and CSV** with SheetJS (already a dependency for import). Upgrade `xlsx` 0.18.5 (npm, unmaintained, known prototype-pollution/ReDoS issues) to the SheetJS CDN release 0.20.x | No new package, no lost feature |
| Daily reminder | **Local notification** at a user-chosen time; cancelled for today once a transaction is logged | Works offline, correct local time, no cron. Server push kept only for announcements |
| Platform | **Android only** for this release; iOS later | Smaller scope; no iOS project or store setup exists yet |
| Login | No login. Google Sign-In only when sync is turned on. App lock stays (`AppLockContext`) | Local data doesn't need an account |
| Drive scope | `https://www.googleapis.com/auth/drive.appdata` | Hidden folder for this app only; not a restricted scope, so no heavy Google security review |
| Google auth library | `@react-native-google-signin/google-signin` | Gets Drive access tokens on the device, no server needed |
| Server protection | Firebase App Check (Play Integrity / App Attest) + request limit per install | Replaces the JWT guard once accounts are gone |

## 4. Local data model

Port every table from `expensify-api/src/database/schemas/schema.ts`, minus the server-only ones.

| Server table | Local table | Notes |
|---|---|---|
| `exp_users` | `profile` (single row) + `settings` (key/value) | Keep name, currency, default transaction, default grouping, profile image path. Drop email, phone, password, OTP fields |
| `exp_transaction_types` | constant in code | Static: 1 = expense, 2 = income |
| `exp_transaction_categories` | `categories` | Seed default categories on first launch |
| `exp_transactions` | `transactions` | `exp_ts_amount` TEXT → `amount_minor INTEGER`. `exp_ts_tags` is a Postgres array → store as JSON text. Keep `deleted_at` as the **trash** flag (see below) |
| `exp_bank_accounts` | `accounts` | Keep `currency`; balances and opening amounts as integer minor units |
| `exp_starred_transactions` | `starred_transactions` | |
| `exp_budgets` | `budgets` | |
| `exp_recurring_transactions` | `recurring_transactions` | Due-date logic moves to the device (§7) |
| `exp_debts`, `exp_debt_repayments` | `debts`, `debt_repayments` | |
| `exp_goals`, `exp_goal_contributions` | `goals`, `goal_contributions` | |
| `exp_merchant_aliases` | `merchant_aliases` | Local cache of AI merchant cleanup |
| `exp_ai_summaries` | `ai_summaries` | Local cache keyed by month + data hash |
| `exp_notification_token`, `exp_notification_log` | — | Stay on the server (as `devices`) |

**Columns added to every synced table**
- `updated_at INTEGER NOT NULL`: milliseconds, set by the repo layer on every write.
- `tombstone INTEGER NOT NULL DEFAULT 0`: a permanent delete. The row is kept so the delete can sync, and it's hidden from all queries.
- `updated_by TEXT`: the device ID, used to break ties when merging.

Don't confuse the two kinds of delete: `transactions.deleted_at` means **moved to trash** (the user can restore it). `tombstone = 1` means **gone for good** (purged or hard-deleted). The 30-day trash purge sets `tombstone = 1`.

**Schema migrations**: drizzle-kit `--dialect sqlite` generates SQL files, bundled with the babel inline-import plugin and run by `migrate()` at startup before any screen renders. Keep a `schema_version` that sync checks (§6).

## 5. Endpoint-by-endpoint replacement

Every endpoint in `expensify.controller.ts` (and auth) gets a local equivalent. Port the business logic from `expensify.service.ts` and `database/repositories/*` (about 5.8k lines in total).

### Transactions
| Endpoint | Local replacement |
|---|---|
| `GET transactions` (filters, paging) | `transactionsRepo.list(filters)` |
| `GET transactions/trend`, `GET transactions/category-trend` | `statsRepo.trend()` / `statsRepo.categoryTrend()`: group in SQL, add up in JS |
| `POST transactions` | `transactionsRepo.create()` |
| `POST transactions/transfer` | `transactionsRepo.createTransfer()`: two rows with the same `transfer_group_id`, written in one SQLite transaction |
| `GET/PUT/DELETE transaction/:id` | `get` / `update` / `trash` |
| `GET transactions/trash`, `PATCH :id/restore`, `DELETE :id/purge` | `listTrash` / `restore` / `purge` (sets tombstone) |
| `DELETE/PATCH transactions/bulk` | `bulkTrash` / `bulkUpdate` in one transaction |
| `POST bulk-transactions`, `POST import-data` | `importRepo.importRows()`. The file is already parsed on the client, so only the insert logic moves |
| `POST/DELETE transaction/attachment` | Save the file to `FileSystem.documentDirectory/attachments/<uuid>.<ext>`; keep the path on the transaction |

### Categories, accounts, starred
| Endpoint | Local replacement |
|---|---|
| `GET/POST/PUT/DELETE categories`, `PATCH categories/reorder` | `categoriesRepo.*` |
| `GET/POST/PUT/DELETE accounts`, `GET accounts/:id`, `GET accounts/:id/transactions`, `PATCH accounts/:id/primary` | `accountsRepo.*` (balances calculated locally) |
| `GET/POST/DELETE starred`, `starred/bulk`, `starred/:transactionId` | `starredRepo.*` |

### Budgets, recurring, debts, goals
| Endpoint | Local replacement |
|---|---|
| `GET budgets`, `POST budget`, `PATCH/DELETE budget/:id`, `POST budgets/copy-previous-month` | `budgetsRepo.*` |
| `GET recurring-transactions`, `POST/PUT/DELETE recurring-transaction`, `POST recurring-transactions/import` | `recurringRepo.*` |
| `GET/POST/PUT/DELETE debts`, `debts/:id/repayments` | `debtsRepo.*` |
| `GET/POST/PUT/DELETE goals`, `goals/:id/contributions` | `goalsRepo.*` |

### Exports
| Endpoint | Local replacement |
|---|---|
| `GET export-excel` (exceljs) | Build `.xlsx` (and CSV) on the device with SheetJS (`xlsx`, already used for import); share with `expo-sharing` (already installed) |
| `GET export-pdf`, `GET statement-pdf` (pdfkit) | HTML template → `expo-print` `printToFileAsync` → `expo-sharing` |

### Profile, settings, notifications, account
| Endpoint | Local replacement |
|---|---|
| `GET getme`, `PUT profile`, `POST setting-changes` | `profileRepo` / `settingsRepo` |
| `POST/DELETE profile/image` | Local file + path in `profile` |
| `POST enable-notification`, `PUT disable-notification` | Daily reminder on/off + time stored locally. Push token for announcements via `POST/DELETE /v2/devices` |
| `POST account/delete` | "Erase all data": wipe SQLite + files; optionally also delete the Drive appDataFolder |
| Auth: `signup`, `verify-signup-otp`, `resend-otp`, `login`, `forgot-password`, `reset-password`, `refresh-token` | Removed. Only used for the one-time migration (§9) |

### AI (stays on the server, but without database access)
| Endpoint | New call |
|---|---|
| `POST ai/parse-transaction` | `POST /v2/ai/parse-transaction { text, categories[], accounts[] }` |
| `POST ai/suggest-category` | `POST /v2/ai/suggest-category { title, candidates[] }` |
| `GET/POST ai/monthly-summary` | App builds the snapshot → `POST /v2/ai/monthly-summary { snapshot }`. Cache in local `ai_summaries` by data hash |
| Merchant cleanup during import | `POST /v2/ai/clean-merchants { descriptions[] }`. Check local `merchant_aliases` first, store the results |

## 6. Google Drive sync design

**Folder layout (appDataFolder)**
```
manifest.json                   schema_version, list of devices, latest snapshot id
snapshot.json                   full state of all synced tables at some point in time
changes/<deviceId>/<seq>.json   batches of changed rows (upserts + tombstones)
attachments/<uuid>.<ext>        one Drive file per attachment / profile image
```
Each device only ever **writes its own `changes/<deviceId>/` files**, so two devices never overwrite the same file.

**Local bookkeeping**: a `sync_outbox` table (rows changed since the last push), plus `sync_state` (last pulled seq per remote device, last snapshot id).

**Sync cycle**
1. **Pull**: list `changes/*`, download files newer than `sync_state`, apply rows.
2. **Merge rule**: for each row ID, the newer `updated_at` wins; on a tie, the higher `updated_by` device ID wins. Tombstones win over older edits.
3. **Push**: write the outbox as `changes/<myDeviceId>/<nextSeq>.json`, then clear the outbox.
4. **Attachments**: upload new local files; download missing ones lazily (when opened).
5. **Compaction**: when more than ~200 change files exist, write a new `snapshot.json`, update `manifest.json`, delete change files already included in it.

**When to sync**: app comes to the foreground; 30 s after the last write (debounced); background task (`expo-background-task`, about every 6 h); "Sync now" button in settings.

**Edge cases**
- `schema_version` on Drive is newer than the app → stop syncing and ask the user to update.
- Fresh install with sync on → restore from snapshot + changes before showing the dashboard.
- Signing in with a different Google account → ask: merge, replace local data, or cancel.
- Clock skew between devices → acceptable for one user; a hybrid logical clock can come later if needed.
- Token expiry → `GoogleSignin.getTokens()` silently refreshes; on failure, show "Reconnect Google Drive".

## 7. Work that moves from the server to the device

| Server today | On the device |
|---|---|
| `sendRecurringTransactionReminders` (monthly push + advances `next_due_date`) | On app start and in the background task: create due recurring transactions, advance `next_due_date`, deactivate past `end_date`. Schedule a local notification for the next due date (the existing `utils/recurringAlerts.ts` helps here) |
| `purgeTrashedTransactions` (30 days) | On app start: tombstone transactions trashed more than 30 days ago, delete their attachment files |
| Cloudinary uploads/deletes | Local files + Drive sync |
| `expensifySendNotification` (daily "Today Reminder" push) | Repeating local notification at the user's chosen time. After a transaction is logged today, cancel today's and schedule from tomorrow |
| Widget data (`widgets/widgetData.ts` calls `apiClient`) | Read SQLite directly in the widget task handler |

Already on the device, keep as is: `budgetAlerts`, `debtReminders`, `plannedPaymentReminders`, `notifyBudgetThreshold`, `upcomingPayments`.

## 8. Slim server (`expensify-api` v2)

**Keep**
- `ai/gemini.service.ts` and the four prompt builders (moved into a new `ai` controller that takes context in the request body).
- `notification/` (Expo push via `expo-server-sdk`).
- Broadcast push for announcements and update notices (admin-only endpoint, reading from `devices`).
- Stale token cleanup (`deleteStale`).

**New**
- `devices` table: `install_id (pk)`, `push_token`, `platform`, `app_version`, `last_seen_at`.
- `POST /v2/devices`, `DELETE /v2/devices/:installId`.
- `POST /v2/ai/parse-transaction | suggest-category | monthly-summary | clean-merchants`.
- `AppCheckGuard` using `firebase-admin` `appCheck().verifyToken()` on every `/v2` route (Play Integrity provider; App Attest added with iOS).
- Throttler keyed by `install_id` (for example 30 AI calls per hour, 200 per day).
- Request body size limits and validation DTOs for the context arrays (max categories, max description length).
- No logging of request bodies; state this in the privacy policy.

**Remove, after the migration window (§9)**
- `modules/expensify` (all v1 endpoints) and `modules/expensify/auth`.
- `mail/` (OTP emails, nodemailer), `storage/` (Cloudinary), `backup/`.
- All cron jobs (daily reminder, recurring transactions, trash purging).
- Tables: users, transactions, categories, accounts, starred, budgets, recurring, debts, goals, aliases, AI summaries, notification log.
- Dependencies: `bcrypt`, `@nestjs/jwt`, `cloudinary`, `nodemailer`, `exceljs`, `pdfkit`.

## 9. Migrating existing users

**Server preparation (before the app release)**
- New endpoint `GET /expensify/migration/export`, protected by the **user's own JWT** (the current `GET /backup/export` only accepts the admin `x-backup-token`, so the app can't use it).
- Extend `BackupService.exportUserData` to also include what it currently leaves out: **goals, goal contributions, merchant aliases, AI summaries and profile/settings** (name, currency, defaults, profile image URL).
- Freeze writes: once a user has migrated, the v1 write endpoints reject their requests (`409 MIGRATED`), so an old app version on another phone can't write data that will never reach the device.

**In the new app version (first launch)**
1. Tokens found in secure storage and `migrated` flag not set → show "Moving your data to this phone".
2. Call `GET /expensify/migration/export` (refresh the token first if needed).
3. Insert everything into SQLite in **one transaction**, mapping server columns to local ones and converting text amounts to integer minor units (round to the currency's decimal places and log any row that needed rounding).
4. Download attachments and the profile image from Cloudinary into local files (keep going if some fail; retry later).
5. Check counts against the export (transactions, accounts, categories…). On a mismatch, roll back and allow a retry.
6. Set `migrated = true`, call `POST /expensify/migration/complete`, clear JWT tokens.
7. Suggest turning on Google Drive sync right away.

**Users with no account / new installs**: go straight to local onboarding (currency, default categories).

**Sunset timeline (suggested)**
- Release day (R): new app ships; v1 stays fully working for users who haven't updated.
- R + 1 month: force update via minimum version check (`expo-updates` / Play in-app update).
- R + 3 months: v1 becomes read-only for everyone except the migration export.
- R + 6 months: delete all user financial data from the server, drop old tables and Cloudinary assets. Announce this in the app and update the privacy policy.

## 10. Phases and task checklist

### Phase 0: Preparation
- [ ] Create a branch `feat/local-first`; add a feature flag `DATA_SOURCE = 'api' | 'local'` so it can ship gradually
- [ ] Add dependencies: `expo-sqlite`, `drizzle-orm`, `drizzle-kit` (dev), `babel-plugin-inline-import`, `expo-print`, `expo-background-task`, `@react-native-google-signin/google-signin`, `@react-native-firebase/app-check`
- [ ] Upgrade `xlsx` from npm 0.18.5 to the SheetJS CDN release (0.20.x); recheck import in `components/ImportTransactionsBody.tsx`
- [ ] Write a list of every `apiClient` call site (about 51 files) mapped to its future repo function

### Phase 1: Local database and repositories
- [ ] `lib/db/schema.ts`: SQLite schema per §4 with the sync columns
- [ ] `utils/money.ts`: currency decimal-places table, `toMinor(text, currency)`, `fromMinor(int, currency)`, formatting; replace text-amount handling across the app
- [ ] `lib/db/client.ts`: open the DB, run migrations at startup, show a splash until ready
- [ ] `lib/db/repos/*`: one repo per domain; every write sets `updated_at`, `updated_by` and adds to `sync_outbox`
- [ ] Seed default categories and profile on first launch
- [ ] Port business logic from `expensify.service.ts`: filters, trend, category trend, transfers, bulk actions, budget copy, account balances, recurring import, debts and goals progress
- [ ] Unit tests for repos (jest + in-memory SQLite) comparing results with the API for the same data

### Phase 2: Switch the UI to local data
- [ ] Replace `queryFn`/`mutationFn` in each hook (`useTransaction`, `useTransactionsList`, `useBudget*`, `useDebt*`, `useGoals`, `useStarredTransactions`, `useRecurringTransaction`, `useCategoryListOperation`, `useBankAccountOperation`, `useSettings`, `useUserStore`, `useNetWorth`, `usePeriodComparison`, …)
- [ ] Remove the React Query AsyncStorage persister (SQLite is now the persistent store)
- [ ] Attachments and profile image → local files (`useTransactionAttachment`)
- [ ] Exports: `.xlsx` and CSV with SheetJS, PDF and statement with `expo-print` (`useExportTransactions`)
- [ ] Widgets read SQLite (`widgets/widgetData.ts`)
- [ ] Onboarding without signup; settings screen gets "Erase all data"

### Phase 3: Device jobs and notifications
- [ ] Recurring engine: create due transactions, advance `next_due_date`, local reminders
- [ ] 30-day trash purge on app start
- [ ] Daily reminder as a local notification: settings for on/off and time; skip today once a transaction is logged
- [ ] Register the background task (recurring + sync)
- [ ] Push token registration against `/v2/devices` with an anonymous `install_id` (stored in SecureStore)

### Phase 4: Slim server v2
- [ ] `devices` table + migration; `/v2/devices` endpoints
- [ ] `/v2/ai/*` endpoints that accept context in the body; reuse the existing prompt builders
- [ ] Firebase App Check guard; throttling per `install_id`; DTO limits; no body logging
- [ ] Admin broadcast endpoint for announcements; remove the daily reminder cron
- [ ] App: AI hooks (`useParseQuickAdd`, `useAICategorySuggestion`, `useAiMonthlySummary`, import cleanup) send local context; local caches for summaries and merchant aliases

### Phase 5: Google Drive sync
- [ ] Google Sign-In setup (OAuth client IDs for Android/iOS, consent screen with `drive.appdata`)
- [ ] `lib/sync/drive.ts`: list/read/write/delete files in appDataFolder
- [ ] `lib/sync/engine.ts`: pull → merge → push → attachments → compaction (§6)
- [ ] Settings UI: connect/disconnect, last synced time, "Sync now", errors
- [ ] Restore flow on a fresh install; handle a different Google account
- [ ] Tests: two simulated devices editing and deleting the same rows, offline edits, schema version mismatch

### Phase 6: Migration and release
- [ ] Server: user-JWT migration export, extended export contents, `migration/complete`, write freeze after migration
- [ ] App: first-launch migration flow with count checks and rollback (§9)
- [ ] Beta on Play internal testing with real exported accounts (copies of production data, with consent)
- [ ] Staged rollout (10% → 50% → 100%) with the feature flag
- [ ] Privacy policy and Play Data Safety form updated ("data stored on device / in your Google Drive")

### Phase 7: Cleanup
- [ ] Remove `apiClient` auth/refresh logic, `tokenStore`, `AuthContext` login screens, unused `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`/`CLERK_SECRET_KEY` env vars
- [ ] Server: remove v1 modules, mail, storage, backup, old crons, old tables, unused dependencies (§8)
- [ ] Delete user data from Postgres and Cloudinary after the announced date

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| User loses phone without sync turned on → data gone | Nudge to enable Drive sync after onboarding and periodically; manual export to file stays available |
| Data loss during migration | Single SQLite transaction, count checks, server data kept for 6 months, retry button |
| Sync bugs overwriting data | Per-device change files, newest-wins per row, tombstones, two-device tests; snapshot kept before compaction |
| Big rewrite (≈51 files, 74 endpoints) | Feature flag + phase-by-phase, one domain at a time; repo tests compared against API results |
| AI endpoint abuse without accounts | App Check + throttling + body limits |
| Slow queries on large histories | Indexes on `date`, `category`, `account_id`, `deleted_at`, `tombstone`; paginate lists |
| Drive storage/quotas | Compaction; attachments compressed before upload |
| Later wish: E2E privacy | Optional passphrase-based encryption of change/snapshot files (Phase 8, not planned yet) |

## 12. Auth and security setup

There is **no app account**. Four separate pieces each do one job:

| Who | Proves what | How |
|---|---|---|
| Person holding the phone | Allowed to open the app | App lock (PIN/biometric, existing `AppLockContext` + `lib/appLock.ts`) |
| Data at rest | Unreadable if the file is copied off the phone | SQLCipher-encrypted SQLite, key in SecureStore (recommended) |
| User on Drive | Which Drive to sync with | Google Sign-In with `drive.appdata`; token stays on the phone |
| App calling our server | It's the genuine app on a real device | Firebase App Check (Play Integrity) + anonymous `install_id` |
| Existing user, migrating | Which server data is theirs | Old JWT, or the old email/password login once |

### 12.1 Console setup (one time)

Everything uses the existing Firebase / Google Cloud project **`expensify-514ab`** (already in `google-services.json`, with packages `com.sachinelavarasan.expensify` and `.dev`). Per §15, these move to the new packages: set up OAuth clients, fingerprints and App Check for the new packages, not the old ones.

**Signing fingerprints to collect** (SHA-1 for Google Sign-In, SHA-256 for App Check):
- Play App Signing key: Play Console → Test and release → App integrity → App signing.
- Upload key: `eas credentials` → Android → production keystore.
- Dev build key(s): `eas credentials` for the development profile (package `.dev`), and the local debug keystore if you build locally.

**Google Cloud console**
- [ ] APIs & Services → enable **Google Drive API**.
- [ ] OAuth consent screen (Google Auth Platform → Branding / Audience / Data access): app name, support email, logo, privacy policy URL, home page; add scope `https://www.googleapis.com/auth/drive.appdata`.
- [ ] Credentials → create an **Android OAuth client** for each package + SHA-1 pair: prod package × (Play signing SHA-1, upload SHA-1); dev package × dev SHA-1.
- [ ] Credentials → a **Web OAuth client** (only needed if we later request an ID token, e.g. to identify the user to our server).
- [ ] Publish the consent screen to **In production**. While it's in "Testing", only listed test users can sign in and their tokens expire after 7 days. `drive.appdata` is not a restricted scope, so no security assessment; Google may still ask for brand verification (privacy policy, domain).

**Firebase console**
- [ ] Add the SHA-1 and SHA-256 fingerprints above to both Android apps, then download a fresh `google-services.json` / `google-services-dev.json`.
- [ ] App Check → register both Android apps with the **Play Integrity** provider.
- [ ] App Check → add **debug tokens** for emulators / dev builds.
- [ ] Project settings → Service accounts → generate a key for the server (`firebase-admin`).

**Play Console**
- [ ] App integrity → Play Integrity API → link the Google Cloud project `expensify-514ab`.

### 12.2 App configuration (`app.config.js`)

- [ ] Plugins: `@react-native-firebase/app`, `@react-native-google-signin/google-signin`, and `["expo-sqlite", { "useSQLCipher": true }]`.
- [ ] `android.allowBackup: false`. The manifest currently has `allowBackup="true"`, so Android's own cloud backup could restore the database file to a new phone **without** its SecureStore key (unreadable), and it copies financial data to a backup we don't control. Drive sync is the restore path instead.
- [ ] Env: keep `EXPO_PUBLIC_API_URL`; add `EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN` for development profiles only. Remove `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY` (unused in code).
- [ ] Rebuild the dev client after adding native modules (`eas build --profile development`).

### 12.3 App code

| File | Responsibility |
|---|---|
| `lib/installId.ts` | On first launch create a random UUID (`expo-crypto` `randomUUID()`), store in SecureStore, return it. A reinstall gets a new ID, which is fine |
| `lib/db/key.ts` | On first launch generate 32 random bytes (`expo-crypto` `getRandomBytes`), store hex in SecureStore. No `requireAuthentication`, so the widget can open the DB in the background |
| `lib/db/client.ts` | Open the DB, run `PRAGMA key = "x'<hex>'"` before anything else, then migrations |
| `lib/googleAuth.ts` | `GoogleSignin.configure({ scopes: [drive.appdata] })`; `connect()` → `signIn()`; `getAccessToken()` → `getTokens()` (refreshes silently); `disconnect()` → `revokeAccess()` + `signOut()` |
| `lib/appCheck.ts` | Initialise App Check at startup (Play Integrity in release, debug provider with the debug token in dev); `getAppCheckToken()` |
| `lib/serverClient.ts` | Replaces `lib/apiClient.ts`: axios with base URL; request interceptor adds `X-Firebase-AppCheck` and `X-Install-Id`. No JWT, no refresh logic |
| `contexts/AuthContext.tsx` | Replaced by a small `SyncAccountContext` (connected Google account, last sync, errors). Keeps the migration login state until sunset |

Check the Google Sign-In library's docs when setting up: Android's legacy Google Sign-In SDK is deprecated in favour of Credential Manager + `AuthorizationClient`, and the library's recommended API for requesting Drive scopes may differ between its free and paid editions.

### 12.4 Server (`expensify-api`)

- [ ] Add `firebase-admin`; initialise once from env.
- [ ] `AppCheckGuard` on every `/v2` route: read `X-Firebase-AppCheck`, `getAppCheck().verifyToken(token)`, reject with 401 when missing or invalid. Optional: `{ consume: true }` with limited-use tokens on AI routes for replay protection.
- [ ] `APPCHECK_ENFORCE` flag: start in **monitor** mode (log failures, allow), switch to enforce once real traffic passes.
- [ ] Throttler keyed by `X-Install-Id` (fall back to IP): extend `ThrottlerGuard` and override `getTracker()`.
- [ ] Broadcast push endpoint protected by an admin token (same pattern as `BACKUP_ADMIN_TOKEN`).
- [ ] Vercel env: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `APPCHECK_ENFORCE`, `BROADCAST_ADMIN_TOKEN`, plus the existing Gemini key. Keep the JWT secrets until the v1 sunset.

```ts
@Injectable()
export class AppCheckGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const token = req.header('x-firebase-appcheck');
    try {
      if (!token) throw new Error('missing');
      await getAppCheck().verifyToken(token);
      return true;
    } catch (e) {
      if (process.env.APPCHECK_ENFORCE !== 'true') return true; // monitor mode
      throw new UnauthorizedException();
    }
  }
}
```

### 12.5 Offline behaviour with Google connected

Google sign-in is **never a gate** for using the app; it's only needed at the moment of syncing.

**What the phone keeps after the first sign-in**
- The connected account (email, name) in local `settings`; the Google library also caches the signed-in user, so `getCurrentUser()` works offline.
- Google's grant for the Drive scope, valid until the user revokes it.
- A short-lived access token (about 1 hour), used only for Drive calls and renewed silently by `getTokens()` when online.

**While offline**
- The app opens from SQLite; app lock works; the Google account still shows as connected.
- Every write goes to SQLite and to `sync_outbox` with `updated_at` (§6).
- Settings shows the state, e.g. "Last synced 3 days ago · 12 changes waiting". Nothing is blocked.

**When the network returns**
- Triggers: NetInfo change to online (`@react-native-community/netinfo`, already installed), app comes to the foreground, background task, or "Sync now".
- Silent token refresh → pull other devices' changes → merge (newest `updated_at` wins per row) → push the outbox.
- Two phones edited offline: changes combine row by row; only the same row edited on both loses the older edit.

**Cases that need network**

| Case | Behaviour |
|---|---|
| First "Connect Google Drive" | Needs internet; button shows "Connect when online" while offline |
| Restore on a new phone | Needs internet to download data |
| Access revoked or Google password changed while offline | Token refresh fails on reconnect → "Reconnect Google Drive" banner; local data and the outbox are kept and sync after re-sign-in |
| Offline or unused for a long time | Outbox keeps queuing. If Google expires an unused grant (about 6 months), same reconnect prompt, no data loss |

**Implementation tasks**
- [ ] `syncStatus` in `SyncAccountContext`: `idle | waiting-for-network | syncing | needs-reconnect | error`, last synced time, outbox count.
- [ ] Sync engine skips cleanly when offline (no error toast) and retries with backoff after failures.
- [ ] Map token-refresh errors (revoked / invalid grant) to `needs-reconnect`, never to clearing local data.
- [ ] Settings and dashboard banner for "changes waiting" and "Reconnect Google Drive".

### 12.6 Migration login (until the v1 sunset)

- Keep `login`, `refresh-token`, `forgot-password`, `reset-password`. Remove `signup`, `verify-signup-otp`, `resend-otp` on release day.
- If the stored refresh token still works → migrate silently. If it's expired → show the old login screen once, then migrate.
- After migration: delete the JWTs from SecureStore and mark the user as migrated on the server.

### 12.7 Testing checklist

- [ ] Google sign-in works on: dev build (dev package), internal-testing build from Play (Play signing key). Most "DEVELOPER_ERROR" failures are a missing SHA-1/package OAuth client.
- [ ] App Check passes from a Play-installed build; fails from a sideloaded/modified APK when enforced.
- [ ] Encrypted DB opens after app restart, in the widget, and after an app update; can't be opened with `sqlite3` when copied off the device.
- [ ] Revoking Drive access in the Google account settings → app shows "Reconnect Google Drive" and keeps working locally.
- [ ] Airplane mode: add, edit and delete records; outbox count grows; turning network back on syncs automatically without user action.
- [ ] Two devices edit offline (different rows and the same row), then go online → different rows both kept, same row keeps the newer edit.
- [ ] App killed while offline with pending changes → outbox survives restart and syncs later.
- [ ] Reinstall + sign in with the same Google account → data restored from Drive.

## 13. Decisions log
- 2026-12-15: Amounts → integer minor units with per-currency decimal places.
- 2026-12-15: Export → `.xlsx` and CSV via SheetJS (upgrade to CDN release).
- 2026-12-15: Daily reminder → local notification; server push only for announcements.
- 2026-12-15: Android only for this release; iOS later.
- 2026-12-15: Ship local-first as a new Play app with a new name and package (only 12 testers on the old app); see §15.

## 14. Open questions
- How long to keep v1 running (the 1 / 3 / 6 month timeline in §9)?
- Encrypt the local database with SQLCipher (recommended in §12)?

## 15. New app name and package

The local-first version ships as a **new Play app** with a new name and a new package. The current app only has the 12 closed testers, so a new package loses almost nothing, and the result is a clean package that matches the brand and never has to change again.

- New app name: **TBD**
- New package: **`com.sachinelavarasan.<newname>`** (prod) and **`com.sachinelavarasan.<newname>.dev`** (dev), **TBD**

The package can never change after the first upload, so choose it carefully and keep "expensify" out of it.

### What changes

| Area | Change |
|---|---|
| Google Play | New app and listing. Closed testing again: at least 12 testers, opted in for 14 days in a row |
| Firebase | Add two new Android apps (prod and `.dev`) to the existing project `expensify-514ab`; download new `google-services.json` / `google-services-dev.json` |
| Google Sign-In | Android OAuth clients for the **new** packages only (§12.1); the consent screen uses the new name |
| App Check | Register the new apps with Play Integrity; link the new Play listing |
| Signing | EAS creates a new keystore for the new package, so all SHA-1 / SHA-256 values in §12.1 are new |
| Repo | Same repo and same EAS project (`slug` stays `expensify`). Only `name`, `package` and the generated `android/` folder change |

`scheme` (`expensify://`) can change too, because the new app has no existing deep links.

### Order of work

- [ ] Choose the final app name and package.
- [ ] **Start the 14-day clock early:** create the new app in Play Console, upload a basic build with the new package to closed testing, and invite the same 12 testers. The clock runs while the local-first work is being built.
- [ ] `app.config.js`: new `name`, `package` (prod and dev), `scheme`; regenerate `android/` (`npx expo prebuild --clean`).
- [ ] Firebase: add the new Android apps and their fingerprints, then download the new `google-services.json` files.
- [ ] Google Cloud: consent screen with the new name, Drive API, and OAuth clients for the new packages (§12.1). Do this before the Google Sign-In test.
- [ ] Rename in-app text: screens, notifications, export file names, widget and quick-action labels.
- [ ] New icon, splash screen and store listing (title, descriptions, screenshots, feature graphic).
- [ ] Update README, docs and every mention of the old package (for example §12.1).

### Moving the existing testers

- [ ] Ship a last update to the **old** app with a banner: "We've moved, install [new name]", linking to the new Play listing.
- [ ] Testers install the new app and either use the migration login once (§12.6, against the same v1 server) to bring their data across, or start fresh.
- [ ] Once everyone has moved, unpublish the old app in Play Console. The v1 server shutdown still follows §9.
