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
