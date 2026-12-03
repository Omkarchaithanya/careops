# CareOps: Manus-only research and durable planning

## Active scope

CareOps serves public BPO research and non-sensitive process planning for US and India across healthcare, finance/accounting, commerce, customer support and logistics. It is hosted only through Manus Preview/production with managed MySQL, existing Manus OAuth and the injected Manus service API contract. GitHub is source storage, not a hosting migration; its repository visibility is separate from Manus publication and must be checked before a private-source handoff. Manus publication is off unless the owner explicitly authorizes it.

No patient processing, synthetic cases, invented clients, fake metrics or fabricated answers are active. The old operational implementation remains paused reference/test scaffolding. The active root router mounts rejecting `care` procedures, not the care engine, seed or worker. A real `care.bootstrap` tRPC request returns FORBIDDEN with a paused message.

## Readiness, not just process liveness

`GET /api/health` checks database connectivity and an actual query against `careops_research_budgets`. Every request rechecks the database; concurrent checks coalesce. Driver connection/query deadlines and an outer six-second deadline bound readiness. A live process alone cannot report ready. The native search model/capability is checked using the Manus catalog GET, with no completion, no retry and a five-second deadline. Catalog status is cached for at most 15 seconds and failures are visible in health and the workspace. Overall failure returns HTTP 503, with sanitized dependency messages and `operationsEnabled:false`.

A successful catalog check proves advertised capability, not credit availability or a successful paid search. Direct-source inspection can remain available to an authenticated browser when DB is ready even if catalog search is unavailable. Planning reports its own storage errors and never substitutes a memory-only successful save.

## Existing Manus sign-in and paid-search authorization

Manus OAuth, `webdev_app_session`, HS256/project-bound JWT validation and Preview Bearer fallback are retained. No second login, fabricated Preview identity, first-visitor promotion or new authentication secret is introduced. Synthetic Cron principals cannot use research or planning.

Research requires a verified positive-ID Manus user. Paid web search additionally requires an explicit existing administrator role or the configured owner identity. When no such grant exists, paid search fails closed; ordinary sign-in is not spend authorization. Direct-source inspection requires sign-in but not the paid grant. The application never automatically promotes the only or first user. Any future access grant must be an explicit owner-authorized administrative change, not a client-side role assertion.

Browser mutations require same-origin Fetch Metadata, the actual Origin matching the browser-facing host, and a short-lived CSRF token bound to the verified user, project, current session and origin. The authenticated same-origin access query issues this token using the existing Manus signing secret. The client refreshes access status and forwards the token along with the existing cookie/Preview session. Missing metadata, raw unauthenticated clients, cross-site requests and missing/altered/expired tokens are rejected before research accounting or provider work. No reliance on `Sec-Fetch-Site` alone.

This is a browser-CSRF boundary, not remote attestation of a physical browser. A non-browser client holding a stolen valid authorized session can emulate browser headers and obtain a request token. Protect session credentials; explicit spend grants and durable request caps remain the authorization boundary. No new CAPTCHA or unrelated login service is added.

## Exact live-source evidence

A question without source URLs triggers at most one configured model completion with native `web_search`, low reasoning, a 900-token visible-output cap, a 70-second deadline and zero completion retries. Catalog validation precedes the completion. The model proposes candidate URLs and passages, never the displayed factual summary. The server independently fetches each candidate and accepts only an entire normalized quotation actually found in fresh source text. Missing evidence returns no verified answer; no remembered or invented answer is substituted.

One or two direct HTTPS URLs bypass the model and select source sentences by question-term matching. This is not wider-web search or proof of complete coverage. Both modes support public HTML/plain text only. PDFs, scans, protected portals, paywalls and script-only pages are unsupported. Retrieval screens public DNS addresses, pins a screened IP, rechecks redirects, rejects credentials/private destinations, permits at most three redirects, uses a 15-second total source deadline and a one-megabyte body limit, and never executes page scripts or supplies cookies.

Answers retain exact quotation, context, fetched title/final URL, retrieval time, extracted-text hash, source date when actually available, rejected candidates and all warnings. Retrieval time is not publication time. Requested country and industry are scope, not independently verified source jurisdiction/classification. BOTH does not establish both-market coverage. Numeric differences remain unreconciled. Provenance is not factual truth, legal applicability or a compliance certificate.

## Durable request limits and cost

Built-in AI uses the owner's monthly AI allowance and then shared paid Webdev balance. It does not use task credits. The existing limits remain **20 attempts/app/UTC day, 4 attempts/authenticated principal/UTC hour, 2 concurrent requests** with crash-expiring leases. The rate key hashes the authenticated principal, not just a shared proxy IP. All admitted attempts, including direct inspection and provider failures, count. Admission failures do not call the provider. No completion retries. These are request limits, not a guaranteed dollar-spend ceiling.

The accounting table retains counts and leases, not questions, source bodies or raw IPs. Verified results eligible for attachment are separately retained as bounded per-user research receipts; they are not another source fetch or a fresh verification on later viewing.

## Durable planning and historical import

Planning is per-authenticated-user MySQL storage, not shared team operations. Tasks, checks, self-review notes, full attached answer snapshots and recent task events survive refresh and process restart. Server commands generate new IDs/timestamps, validate inputs and transitions, lock one user aggregate and compare revisions. A stale tab receives a conflict instead of silently overwriting a newer save. A failed or ambiguous save is not reported as success; reload the durable record before retrying. Nothing writes patients, client cases or synthetic records.

Access and planning query caches are partitioned by the verified user's ID. A supplied scope is checked against the server session; it cannot select another user's data. Commands also include the expected scope to reject a session switch during access refresh. Logout clears cached planning/access state and the request token. Work forms remount on principal change, and cached task rows/details/exports are hidden on logout, initial loading or read failure. An old response remains in its original principal's cache partition, never the next user's view.

Limits: 40 tasks including done tasks, 1–8 unique quality checks, 3 full snapshots/task, 100 retained events/task and a 2 MiB aggregate/import bound. Public planning guards catch some obvious sensitive patterns; they are not comprehensive data-loss prevention. Do not enter private patient, employee, customer, account or financial data. Optional owner labels are unverified labels, not assigned user accounts. Due dates are user targets, not contracted SLAs.

Transitions remain queued → in-progress; in-progress → queued/in-review; in-review → in-progress/done; done → in-progress. Completion requires every check and a substantive self-review. Edits/check/evidence changes invalidate review; reopening done resets checks and review. Completed tasks are otherwise locked. A self-review is **not independent approval** or segregation of duties. Persisted activity is not a tamper-evident audit trail.

New attachments resolve an answer ID against the same user's server-stored verified receipt. A client cannot supply an invented full answer and call it new server-verified evidence. The task stores a deep full copy, retaining source text, hashes, dates and warnings even after receipt retention expires. A retained historical snapshot is not silently re-fetched.

The explicit JSON file import accepts the prior `version:1`, `kind:careops-planning-export` shape. It validates the whole bounded payload before an atomic merge, skips identical records, rejects conflicting IDs without overwrite, and retains task/check/review/event history. Imported evidence is explicitly marked **historical import, not independently reverified**, regardless of its submitted label. It is not promoted to a new server receipt or independent approval. Import makes no source/model request. JSON export remains a portable copy of planning records, not a database-level backup or certified audit.

Unattached research history/bookmarks/comparison and composer/form drafts may remain in browser memory. Clearing research history does not delete attached durable snapshots. Theme/density preferences may persist locally. Playbook actions only fill a draft/open a task form; they never create tasks or spend automatically.

## One migration history and secrets

Use `pnpm install --frozen-lockfile`, then the reviewed committed `pnpm db:migrate` history when preparation is authorized. One Drizzle journal includes users, adoption of the existing research budget table without resetting counters, and additive planning/receipt tables. Do not run blanket `db:push`, operational table generation, `scripts/seed.ts` or a worker. Application startup does not automatically migrate or seed. Managed development and production share the database; schema changes and writes affect the same data.

Future provider secrets may use a gitignored env file. Do not duplicate Manus-injected keys or commit credentials, connection strings, completed onboarding values or raw auth/database/provider errors. Blank deferred onboarding examples remain separate; outbound email and operational integrations are not configured by this increment.

Use `pnpm check`, `pnpm test`, `pnpm build` and non-destructive HTTP proof. The managed dev command remains `pnpm dev` on port 3000. Checkpointing to the private canonical repository and publishing are separate. Current evidence and explicitly unrun activities are recorded in `HARDENING_VALIDATION.md`; older validation reports describe earlier increments, not fresh proof of this change.
