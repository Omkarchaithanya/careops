# Manus-only hardening validation

Date: 3 December 2026. Environment: the existing Manus project, Preview runtime and shared managed MySQL. Baseline: `652c96629c8f2b930859846aab14e525df05a53e` on the canonical `Omkarchaithanya/careops` main branch. GitHub is source storage, not a hosting change. Both GitHub GraphQL and REST confirmed the repository is public. At 17:11 IST the owner explicitly authorized retaining public visibility and pushing the tested hardening. No repository visibility change is required or performed. This report travels with the hardening checkpoint; Version history identifies the accepted commit.

## Required proof actually run

| Command / check | Actual result |
| --- | --- |
| `pnpm check` | PASS, TypeScript `tsc --noEmit` |
| `pnpm test` | PASS, 180 tests across 26 files |
| `pnpm build` | PASS, Vite frontend and esbuild server |
| `pnpm verify:http` | PASS against the existing Manus-managed development process on port 3000 |
| `git diff --check` | PASS before checkpoint preparation |

The final full check/test/build run completed at approximately 15:59 IST. The latest HTTP run completed at approximately 15:58 IST. Logs were retained in the sandbox under `/tmp/careops-final-{check,test,build,http}.txt`; these temporary logs are not committed or public downloads. Earlier reports describe earlier increments and do not replace this evidence.

Build warnings remain: the runtime `/api/platform/config.js` script is not a module, and the main minified frontend chunk is about 510.40 kB. Neither failed the build. No broad dependency upgrade, visual redesign or hosting migration was attempted.

### Actual non-destructive HTTP observations

- `/api/health`: HTTP 200, database ready, search catalog ready, `operationsEnabled:false`, `Cache-Control:no-store`.
- The mounted `/api/trpc/care.bootstrap`: HTTP 403 with the explicit operational-workflows-paused message. This checks the actual care procedure, not an unrelated missing URL.
- Anonymous `research.answer` POSTs, both raw and with emulated same-origin metadata: HTTP 401 before research admission.
- Anonymous planning read and JSON-import mutation: HTTP 401; no planning data written.
- Anonymous access query: no spend grant and no CSRF token.
- `/manus-routes.json`: HTTP 200 JSON containing the six actual page routes.
- Research attempt totals before and after the checks were unchanged. No research completion/model request was made by the HTTP script.

Readiness tests also cover DB/table failures, catalog failure, bounded checks and a fresh database failure not being hidden by cached catalog success. Each health request rechecks database connectivity and an actual budget-table query. Search capability uses a bounded catalog GET, no completion, zero retries and a maximum 15-second catalog cache. A catalog GET is not a paid-search benchmark or proof of sufficient credits.

## Controlled migration and actual database inspection

The reviewed additive `0001_research_and_planning.sql` was applied once using `pnpm db:migrate`, through the same Drizzle journal as `0000_initial_users`. It adopts the existing budget table with `CREATE TABLE IF NOT EXISTS`, creates the planning and receipt tables, uses InnoDB, and keeps the receipt index inside its restartable table DDL. No blanket `db:push` was run; the misleading script and separate budget migrator were removed. Active schema generation excludes paused operational tables. Subsequent schema generation reported no drift.

Read-only managed MySQL inspection verified exactly these tables:

- `__drizzle_migrations`
- `users`
- `careops_research_budgets`
- `planning_workspaces`
- `research_receipts`

Both applied migration hashes match the committed SQL files and the two-entry journal. Budget bucket/attempt totals match the pre-migration baseline; no counters were reset. No care tables were created. Actual planning and receipt row counts were both zero at the final inspection. No test users, grants, clients, cases or operational data were inserted.

## Authorization and privacy boundaries

Existing Manus OAuth, project-bound JWT validation, `webdev_app_session` and the Preview Bearer fallback remain. No second login or fabricated Preview principal exists. Research requires an existing positive-ID non-Cron user; paid web search additionally requires an existing administrator or configured owner grant. Same-origin metadata plus Origin/host checks and a 15-minute HMAC CSRF token bind mutations to the user, project, session and origin. Checks occur before research accounting/provider work. Limits remain 20 attempts/app/UTC day, 4/authenticated-principal/UTC hour and 2 concurrent, with failed admitted attempts still counted.

The actual database contains one ordinary user and no administrators, and `OWNER_OPEN_ID` is absent. Therefore paid search currently fails closed for that user. No first-user promotion or inferred owner assignment was performed. Authenticated direct-source inspection does not require the paid grant.

These controls are not physical-browser attestation: a non-browser client possessing stolen valid authorized session credentials can emulate browser headers. Explicit grants, protected sessions and durable caps remain the spend boundary. No claim is made that browser headers alone prove a real browser.

Client planning and access caches are principal-partitioned, with server checks that supplied scope matches the session. Scope never selects database ownership. Commands reject mismatched expected scope, including an account switch during access preflight. Logout cancels/resets private query state and clears the request token. Planning rows/details/export are hidden on logout, initial loading and read failure; work forms remount on principal changes. Controller/component regressions cover account changes, delayed prior-principal cache updates, stale successful data alongside query errors, and disabled exports. Ordinary save failures preserve drafts.

## Durable planning and the genuine legacy file

The canonical workflow, per-user transactional aggregate/revisions, full receipt-backed attachment, import validation and UI commands are implemented. Tests cover reread persistence, user isolation, stale revisions, rollback, completion/self-review gates, complete snapshots, bounded receipt retention and sanitized storage failure. Those behavioral store tests use a mocked transactional database; they are not an actual authenticated MySQL save/refresh roundtrip or browser acceptance.

The genuine existing `careops-work.json` was dry-validated using the final parser: 2,559 bytes, one real user-created planning task, zero attached snapshots. A repeated merge was idempotent. Import checks reject malformed/oversized files, unsafe source URLs, conflicting IDs and invalid review states atomically. Historical snapshots are forcibly marked `historical-import-unverified`, regardless of submitted provenance. Newly attached evidence resolves a same-user server receipt, not a client-submitted full answer. A self-review is not independent approval.

**The genuine file was not imported into managed MySQL.** Its authenticated owner has not been positively resolved. The only existing ordinary account was not assumed to own the file. The working authenticated **Import JSON** action is available on the planning page; the genuine export remains preserved outside the repository. No dummy file was substituted, and no successful real import is claimed.

## Independent review and fixes

A separate read-only reviewer inspected the implementation against the latest Manus-only requirements and ran check/test/build. Its initial verdict requested changes for raw provider-response logging in the mounted notification helper and noted an OAuth base-URL startup log. Both were fixed: notification failure logging now contains only a fixed event and numeric status, and OAuth startup logging contains no configured URL. Mocked sentinel tests verify provider body/status text and credential-like URL values do not appear in logs. No notification was sent.

The review also traced the client principal/cache issue addressed above. Other regression fixes include the preflight duplicate-submit race, private/reserved IPv4/IPv6 import URLs, semantic duplicate equality under MySQL JSON key ordering, strict historical provenance, safe plain-text rejected candidates, and trusted public-source snapshot text remaining readable after persistence. The final 180-test run includes the logging and cache fixes. This is an implementation review and automated proof, not a production security assessment or compliance certificate.

Repository auditing found no credential-shape matches or injected-secret values in tracked/untracked source candidates. Only blank onboarding `.env.example` files are tracked. Future `.env*` and `*.env` names are ignored. No injected secret was duplicated and no extra secret-bearing env file was created. The active server bundle contains no care engine/worker/seed import.

## Explicitly not run

No browser acceptance, screenshot inspection, authenticated user save/refresh exercise, actual legacy database import, paid model completion or live model benchmark was run for this increment. No seed, care activation, worker, external operational connector, email setup, outbound notification, first-user promotion or owner grant was performed. The controlled migration above is the only schema application; it was not a destructive reset.

Manus publication remains off (`publishing.auto_publish:false`, rechecked in managed configuration). No publish operation was requested. GitHub repository visibility is a separate boundary: the owner explicitly authorized public-source storage and this hardening push, without authorizing Manus publication. No repository visibility mutation was performed. Use Manus Preview to inspect the implementation; saving source is not Manus publication.

## Follow-up — 4 December 2026

This section records new work against accepted baseline `c9ad5672a8a51ae45a762b9a9102f419b8f17362`. The 3 December sections above remain historical evidence and were not rewritten as new checks. The six requested follow-up outcomes are **partially complete**, not full browser/owner acceptance. Hosting, OAuth, UI design and operational activation were not changed.

### Owner secret: cancelled, not set

A read-only prerequisite check again found exactly one existing positive-ID non-Cron ordinary user and zero administrators. The protected Manus input for `OWNER_OPEN_ID` was opened, then cancelled by the user. It was not reopened. Subsequent managed configuration reads show no user-secret declaration or stored value; the runtime presence check is false. No identifier/value was printed or copied into source, documentation or a replacement environment file. No first-visitor promotion, role update or fabricated session was used.

Paid web search therefore remains fail-closed. Live proof of owner `canSpend:true`, another user's `canSpend:false`, and an ungranted user's successful direct-source browser request was **not run**. Automated permission tests still cover those boundaries; they are not a live owner-grant demonstration. No paid completion was made on 4 December.

### New commands actually run

| Command / check | Actual result |
| --- | --- |
| `pnpm check` | PASS after the final source-error fix, TypeScript `tsc --noEmit` |
| `pnpm test` | PASS, **197 passed / 1 skipped**, 28 files; the managed mutation test is opt-in and skipped in this ordinary run |
| `pnpm build` | PASS, Vite frontend and esbuild server |
| `pnpm verify:http` | PASS against the existing Manus-managed process; dependency readiness, actual paused care procedure, anonymous research/planning/access denials and route manifest |
| `pnpm test:mysql-planning -- --reporter=dot` | PASS separately, 3 tests: 2 non-mutating safety-helper tests plus 1 actual managed-MySQL integration test |
| `CAREOPS_MANAGED_DB_TEST=0 pnpm exec vitest run server/planning/managed-db.test.ts --reporter=dot` | PASS, 2 helpers passed and the single managed mutation test skipped |
| `pnpm exec vitest run server/research/source-errors.test.ts server/research/service.test.ts server/research/admission.test.ts server/planning/managed-db.test.ts` | PASS after the review fix, 32 passed / 1 opt-in managed test skipped |
| `git diff --check` | PASS |

The final full check/test/build/HTTP sequence completed at about 15:01 IST. Logs are retained outside Git in `/tmp/careops-dec04-{check,test,build,http}.txt`. The separate successful actual-MySQL receipt is `/tmp/careops-dec04-managed-mysql.txt`. The unchanged non-fatal build warnings are the non-module runtime config script and approximately 510.40 kB frontend chunk. No redesign or broad dependency changes were made to remove them.

### Actual managed-MySQL planning result and its limits

The initial opt-in attempt timed out at its initial user read before mutation; it did not establish database unavailability. Subsequent read-only probes succeeded both through the application's own fresh pool and through runtime readiness. The corrected integration harness uses an integration-only 90-second test deadline rather than Vitest's default five seconds, semantic deep equality rather than JSON key-order equality, and the actual mysql2/Drizzle tuple-or-header deletion count. Two ordinary helper regressions cover those serialization/result-shape guards. Application connection pooling, idle cleanup and read-only retry behavior are unchanged; the new `closeDatabase()` helper releases this finite test's pool.

The successful actual integration took about 7.53 seconds and recorded:

```text
ordinaryUsers=1 initialPlanningRows=0 createdItems=1 createdRevision=1
staleRejected=1 storedResultUnchanged=1 cleanupRows=1 finalPlanningRows=0
scope-only-isolation; limitation=no-second-unused-real-user
```

It uses the existing planning store, creates one explicitly authorized temporary non-sensitive test task under the existing empty account aggregate, rereads it from managed MySQL, rejects a revision-zero stale command, verifies the stored result is unchanged, checks that a different unused positive owner scope reads an empty aggregate, and deletes its own row. Cleanup locks and verifies the exact expected revision and complete single-item contents before deleting, requires exactly one affected row, and rereads the final empty result. It never creates a user or writes another scope. Existing mocked store tests were retained unchanged.

**This is store-level owner-scope isolation, not a second authenticated-user/browser isolation proof.** There is only one ordinary user; no second user was invented. A separate read-only final inspection found ordinary users 1, administrators 0, planning rows 0, research receipts 0 and operational care tables 0. No test task remains.

The test is also **not a concurrent-writer stress test**. Its precondition requires the selected account to have no existing planning row, but the whole create/read/cleanup sequence is not held under one application-wide lock. Do not run it while that account is being used. If another actor changes the row, guarded cleanup refuses to delete changed data and the test fails rather than erasing another actor's work. The successful isolated run does not prove race-free cleanup under concurrent account use.

### Real Preview browser actions actually performed

The real Sandbox browser opened existing CareOps Preview. It was logged out. A same-origin browser request recorded this sanitized health result at `2026-12-04T09:20:05.627Z`:

```json
{
  "status": "ok",
  "mode": "live-public-research",
  "operationsEnabled": false,
  "database": {
    "status": "ready",
    "message": "Database reachable; research accounting table available."
  },
  "search": {
    "status": "ready",
    "message": "Native web-search capability advertised. Credits and source availability are not benchmarked."
  }
}
```

The browser observed health HTTP **200**, `auth.me` with no authenticated user, anonymous `research.answer` POST HTTP **401**, and actual `care.bootstrap` HTTP **403**. Clicking the existing **Sign in with Manus** button reached the genuine Manus OAuth login screen; there was no active account session to complete sign-in automatically. No credentials, tokens or user identifiers were extracted. The browser was returned to CareOps in its real anonymous state.

**Not run:** signed-in public-HTTPS source inspection, browser task creation, refresh persistence, logout/private-task/export hiding, or a signed-in paid question. The automated cache/logout regressions and the actual store test above are not substitutes for these browser steps. No screen-reader or mobile-device audit was run.

The final non-destructive HTTP script separately passed health 200 with DB/catalog ready and operations false, care 403 with its paused message, anonymous raw and metadata-emulated research 401, anonymous planning read/import 401, anonymous access with no spend grant/token, and six actual routes as JSON. Research attempt totals were unchanged, so these checks did not admit a research attempt or call a model.

### Genuine planning JSON: available, not imported

The genuine preserved `careops-work.json` is still available outside the repository, **2,559 bytes**. It was **not imported**. The owner-secret input was cancelled and a real authenticated owner session was not established; ownership was not guessed from the existence of one ordinary database user. No direct database import, substitute JSON, synthetic user or invented legacy task was used. Its historical dry-validation remains the separate 3 December result above, not a 4 December UI-import claim.

### Documentation, safe errors and independent review

Current governance and the compatibility-named `prompts/public-source-extract-v1.md` now identify runtime `public-source-extract-v2` and current multi-industry scope. Governance distinguishes memory-only UI research history from durable verified receipts and planning snapshots, and states actual authentication and 20/app/day, 4/principal/hour, 2-concurrent caps. The dated `IMPLEMENTATION_REVIEW.md` correction describes database plus catalog readiness without replacing the historical 61-test evidence.

Limits, missing explicit spend permission, blocked direct sources, provider outage, accounting failure and unknown failures have distinct controlled response categories/messages. Daily/hourly/concurrent limits remain separate and failed admitted attempts still count. Arbitrary exception messages, provider bodies and stacks are not copied into public research errors. Candidate rejection reasons use an explicit safe allowlist.

An independent read-only review found that the initial new source-blocked type was only thrown by mocks, not the real service. This was fixed: direct-source retrieval/validation failures with no usable evidence now reach the typed blocked-source mapping. Accessible sources with no matching passage still return an honest no-answer result; partial verified evidence and web-search no-answer behavior remain. Nine new router-through-real-service regressions mock only external boundaries and cover access denial, private-address retrieval denial, unsupported format, timeout, unknown secret-sentinel failure, actual private-URL input validation, no-match results, partial evidence and service-level provider rejection. These are deterministic tests, not live network/browser acceptance. The final full suite includes them.

The review also identified the second-account and concurrent-writer limits of the managed test; those limits remain explicitly open above. No independent approval of a complete signed-in acceptance pass is claimed.

### Source safety and checkpoint boundary

A final source-candidate scan found no injected secret values in 266 tracked/untracked non-ignored files. Final whitespace/diff checks also passed. Future `.env`, `.env.*` and `*.env` files remain ignored. No extra secret-bearing environment file was created. No database migration, db:push, seed, care activation, worker, second login, team tenancy, reviewer role, SLA calendar or alternate hosting was introduced in this follow-up.

Managed configuration was rechecked: `publishing.auto_publish:false`, no configured owner secret, existing canonical `Omkarchaithanya/careops` source storage. The public repository remains owner-authorized source storage only; visibility was not changed. This report and updated TODO travel with the source-only checkpoint after the passing commands. Version history identifies the accepted SHA. No Manus publication action was taken.

## Proof-only follow-up — 4 December 2026, 15:07–15:10 IST

Against checkpoint `dc5c7ff`, the following actions were actually completed:

- Opened CareOps Preview in the available Sandbox browser and queried `auth.access`: HTTP 200, `signedIn:false`, `canSpend:false`. At inspection, managed secret metadata had no owner-secret declaration and a fresh process reported its presence as false; no value or identifier was printed.
- Opened the existing Manus sign-in flow. The user declined continuation, so no authenticated owner, signed-in browser workflow or JSON-import result is claimed.
- Confirmed the preserved `careops-work.json` exists and is 2,559 bytes. It was left untouched and was not imported.
- Reran `pnpm check` — PASS; `pnpm test` — PASS, 197 passed / 1 opt-in managed test skipped across 28 files; `pnpm build` — PASS. Logs are `/tmp/careops-owner-proof-{check,test,build}.txt`, outside Git. Existing build warnings remain unchanged.
- Rechecked `publishing.auto_publish:false`. No application code, scope, users, roles, care operations, seeds or publication were changed, and no paid completion was made. This follow-up commits only this evidence note.
