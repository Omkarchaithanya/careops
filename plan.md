# CareOps — live-source evidence workspace

## Product contract

The active product serves public healthcare BPO research across US and India. It searches the live web or inspects supplied public URLs, and displays exact source quotations freshly verified by the server. No dummy records, generated factual summaries or invented fallback is allowed. Existing OAuth stays intact, sign-in/email configuration remains deferred in separate files, and operational APIs/workers/seeding remain disabled. The unfinished original operations plan remains under `docs/reference/`.

The managed React/TypeScript/Express/tRPC/MySQL architecture remains. `server/research/` owns strict input, durable request accounting, one native web-search completion at most, safe HTTPS downloads, bounded extraction and quotation verification. `shared/research.ts` remains the answer contract. No new model calls, external accounts, data connectors, bulk database writes or publication are required for the redesign.

All admitted research attempts, including direct sources, retain assistant-selected limits of 20/app/UTC day, 4/connection/UTC hour and two concurrently. Database failures close admission. Requested country is search scope, not verified source jurisdiction; BOTH does not guarantee both-market evidence. HTML/plain-text coverage remains explicit; verification proves source provenance, not truth or legal applicability.

## December 2026 redesign increment

The user authorizes improving the poor UI and useful features autonomously. Apply a redesign-overhaul of visual hierarchy, not a rewrite of server verification. See `docs/DESIGN_RESEARCH.md` for actual first-party references. Retain the four page routes and navigation labels; add comparison as an in-page workspace rather than a new route. Do not introduce fake dashboard analytics or pretend the operations platform is complete.

Lift draft, mutation/pending state and errors into the persistent workspace controller so route navigation does not strand a request or discard draft controls. Completion records one actual answer; no automatic retry or unsafe cancellation. Keep questions, returned evidence, bookmarks, history and comparison selection in browser memory only. Route navigation, prompt selection, bookmarking, sorting and comparison do not make a network request.

Build a clearer question composer with explicit web/direct-source modes, market scope, optional actual URLs, contextual validation, Ctrl/Cmd+Enter submission and transparent cost notice. Keep an empty evidence desk until a real response returns. Template cards for company intelligence, public regulations and operational references fill the draft only.

Recompose evidence into quote-first cards with copy quotation/citation, source links, collapsible source context and technical provenance. Retain complete Markdown/JSON exports, safe Markdown URL escaping, source-domain filters and a tab for warnings/rejected candidates that never turns unverified URLs into links. No inferred source jurisdiction or unsupported paraphrase.

Organize up to twelve actual session answers with text search, requested-scope/status filters, in-memory saved markers and selected-result inspection. Allow comparison of up to two actual answers side by side, preserving original retrieval timestamps and all relevant warnings. Add explicit clear confirmation with undo and an honest memory-only notice. Exports are complete source records, not a new source verification.

Add an accessible command palette for route navigation and actual recent answers, a working appearance switch, a compact/comfortable evidence-density preference, skip navigation and accessible mobile navigation with focus containment. No notifications, decorative charts, upload affordances, collaboration controls or disconnected actions.

## Project structure

- `client/src/research/Research.tsx`: persistent workspace controller and page composition.
- `client/src/research/WorkspaceShell.tsx`: navigation, command palette and consistent workspace header.
- `client/src/research/ResearchComposer.tsx`: controlled draft and form behavior.
- `client/src/research/EvidenceView.tsx`: evidence, citations, review notes and comparison.
- `client/src/research/SessionPage.tsx`: search/filter/save/compare/clear session tools.
- `client/src/research/workspace-utils.ts`: pure export, history and selection helpers with unit tests.
- `client/src/research/research.css`: scoped design system, responsive layouts and both themes.
- `docs/DESIGN_RESEARCH.md`, `brand-spec.md`: design rationale, reference URLs and actual assets.
- `docs/REDESIGN_VALIDATION.md`: actual checks and known limits for this increment.

## Visual system

Editorial intelligence desk. Preserve the original CareOps mark and signature teal; change the small-print white-on-white dashboard into a dark-evergreen navigation spine with warm-white canvas and readable typography. Deep evergreen `#143D35`, teal `#087D72`, paper `#F7F8F5`, white, charcoal `#22352F`, muted sage `#61736B`, lime `#DCECBA`. Manrope headings, DM Sans body. Asymmetric primary work area plus concise context rail; mobile becomes one column. 4/8px spacing, 12–20px corners, subtle shadows. Animations 160–220ms, no simulated progress; reduced-motion support.

Design dials: variance 6, motion 3, density 6, asset dependence 2, brand fidelity 6. The evidence itself supplies meaningful content, not decoration. Brand voice is direct and reassuring: “Research with a clearer view.” and “If the source cannot be verified, no answer is invented.”

## Delivery

Use independent read-only implementation review, affected unit tests, typecheck, build and non-destructive HTTP checks. The user reports a visual defect; targeted browser inspection may be used to diagnose it, without paid searches or fabricated runtime answers. Do not claim a comprehensive automated browser acceptance suite unless actually run. Fetch/integrate canonical main, push a managed checkpoint with auto-publication off, and refresh the requested source archive. Continue to ask only critical blocking questions.

## Multi-industry BPO expansion — 3 December 2026

The user likes the redesigned UI and explicitly requests further research, implementation and expansion beyond healthcare. Extend the approved visual system rather than replace it. Keep all four existing routes and add `/industries` (service playbooks) and `/work` (planning queue). Retain CareOps as the brand, with a broader BPO workspace descriptor. Five service packs cover healthcare, finance/accounting back office, commerce, customer support and logistics. First-party research is saved under `docs/research/expansion/` and synthesized in `docs/BPO_EXPANSION_RESEARCH.md`; provider claims and our recommended planning templates must remain distinct.

A shared industry registry provides stable IDs `healthcare`, `finance`, `commerce`, `customer`, `logistics` and display labels. Add optional industry to research input/answer, defaulting legacy requests and records to healthcare. The server's strict schema accepts only those IDs; the versioned search prompt includes the requested industry rather than forcing every question into healthcare. Keep exact quotation verification, request accounting, safe retrieval, one model call maximum and no completion retry unchanged. No paid search pilot is necessary for this increment. The composer and answer/export/history labels must make requested industry explicit, without implying source classification has been verified.

Add an empty-by-default, client-memory work queue for public/non-sensitive planning tasks the user explicitly creates. It is not a newly activated healthcare operations API. Tasks have a real user-entered title, chosen industry/market/service, optional unverified owner label, priority, optional user-entered due date, notes, quality checks and actual local event times. Nothing preloads fictional clients, tickets, revenue, agents, outcomes or SLA values. Counts derive only from those user-created items. Due labels use the browser clock and a supplied target, not a contracted SLA. Queue state is `queued -> in-progress -> in-review -> done`; completion requires checklist completion and a substantive self-recorded review note. Reopening invalidates the prior review. This is a self-check, not authenticated approval or segregation of duties.

Attach up to three actual verified research answer snapshots to a planning item without any source re-fetch or model request; retain complete source provenance and warnings. Referenced publications can become stale. Local activity is not a tamper-evident server audit log. Export complete planning records as JSON for explicit user preservation; all work and research content disappears on refresh, while theme/density preferences may remain. No new database writes/migrations, uploads, protected integrations, customer email, production record processing or publishing are required. Keep deferred setup files intact.

Service playbooks are authored recommendations, not live operational records or automatically verified SOPs. Each pack provides a focused service example, suggested stages and quality checks, data boundaries, a prefilled public research question and manually checked first-party references with dates labelled honestly. Actions fill a research draft or open a blank task form; they never submit paid research or create work records automatically. A readiness section distinguishes this planning foundation from future authenticated tenant-isolated queues, durable audit, roster/roles, reviewed connectors and real contractual SLA calendars.

### Structure and integration

- `shared/industries.ts`: industry IDs, labels and shared compatibility helpers.
- `server/research/{router,prompt,service}.ts`, `shared/research.ts`: explicit requested industry, safe backward compatibility and unchanged source-verification path.
- `client/src/operations/operations-core.ts`: pure planning types, validation, state transitions, quality/review/evidence operations, filtering, due counts and export; unit tests beside it.
- `client/src/operations/WorkPage.tsx` and focused child components: controlled queue, create form, detail/review and local event view. The persistent research controller owns the actual work array so navigation preserves it.
- `client/src/operations/service-packs.ts` and `IndustriesPage.tsx`: clearly authored planning playbooks with verified external references; no runtime samples.
- Existing research controller/shell/composer/evidence/session modules: integrate two lazy pages, industry selection, honest activity counts, related draft actions and complete exports. Keep route manifest in sync.

### Design extension

Mode: extension with light preserve-mode polish. Preserve the real mark, evergreen sidebar, warm paper, signature teal/lime, Manrope/DM Sans, focus states and evidence hierarchy. Design dials remain variance 6, motion 3, density 6, asset dependence 2; fidelity increases to 10 for the added screens. New operational views use an organized queue/list and progressive detail panel, not fabricated charts. Add a restrained workspace overview/quick action strip, compact industry context and readable empty states; do not add decorative images or a new visual identity. The primary risk is implying production readiness: always distinguish local planning, self-recorded review and public evidence from verified client operations. Rollback baseline is checkpoint `057342bae1690333ab6777776e7851585a525b88`.

## Manus-only hardening — overriding increment, 3 December 2026

This supersedes public paid-search access and memory-only planning. Keep Manus OAuth, Manus API transport, managed MySQL pooling, approved UI and exact live quotations. No hosting portability, second login, synthetic seed, worker, paid benchmark or publication.

Implement in order: dependency readiness, paid-search authorization, durable planning, unified additive migrations, actual proof. `server/research/readiness.ts` owns bounded single-flight DB/table and catalog checks with sanitized public status and HTTP 503 on failure. Catalog GET is not a paid completion or proof of available credits.

`server/_core/browserGuard.ts` requires a real positive-ID Manus principal, same-origin browser metadata and a short-lived principal-and-session-bound CSRF token signed with the existing Manus secret. Paid web search requires an explicit existing admin/owner grant; direct-source inspection requires a signed-in browser but no spend grant. Never promote the first user. Preserve limits of 20/app/UTC day, 4/authenticated principal/UTC hour and 2 concurrent; failed admitted attempts still count. Browser-CSRF protection is not proof of a physical browser against a client possessing a stolen valid session and spoofing metadata; authorization and durable caps remain the spend boundary.

`shared/planning.ts` becomes the canonical pure workflow with a client compatibility re-export. `server/planning/` provides per-user MySQL aggregates, transactional revision-checked commands, strict bounded version-1 JSON import and server-authored IDs/times. Attach full answers by resolving user-scoped server research receipts, not a submitted answer. Imported historical snapshots retain full data but are explicitly labelled untrusted imports, never freshly reverified evidence. UI saves through the API, with explicit auth/storage errors, conflict refresh and no memory-only success fallback. Keep 40 tasks, 8 checks, 3 snapshots/task, 100 events and 2 MiB aggregate/import bounds. Self-review is not independent approval.

One Drizzle journal adopts the already-existing budget table without resetting counters and adds planning/receipt tables. Exclude paused operational tables from active migration generation. No blanket db:push, seeds or care activation. Import the genuine prior export only when an existing authenticated owner is positively resolved; otherwise provide explicit authenticated import and report ownership unresolved. Ignore future `.env*` files without duplicating injected credentials; sanitize raw provider/DB/auth error logging.

Client access and planning queries use a verified-user cache partition; supplied scope is checked against the server session and never selects an owner. Planning commands carry that expected scope to reject account switches during access preflight. Hide aggregates on logout/loading/read errors, clear private query and CSRF caches on logout, and key work forms by principal so one account cannot inherit another account's draft. Late responses remain confined to their original cache key. Preserve drafts on ordinary save failures, not across account changes.

## Ordered acceptance follow-up — 4 December 2026

Continue from c9ad567 without UI redesign, hosting changes, synthetic users, operations activation, seeds, workers, db:push, team roles or SLA calendars. Keep Manus OAuth/API transport, managed MySQL, exact public HTML/plain-text quotes, the existing caps and failed-attempt accounting. Source remains in the owner-approved public GitHub repository; Manus auto-publication stays off.

First count existing non-Cron ordinary users without printing identifiers. Only if exactly one exists, configure its owner grant through Manus protected secret input, never source files, logs or docs. Recheck effective canSpend for the owner and deny other ordinary scopes while retaining ungranted direct-source access. No first-visitor promotion or alternate login.

Next add an explicit opt-in actual-managed-MySQL test around the existing planning store. Establish exclusive ownership of a newly created test aggregate, reread it, reject a stale revision, verify a different read scope cannot see it, and remove only that test row in finally. Never overwrite/delete existing planning or insert a synthetic user; mocked tests remain intact.

Then perform the requested signed-in Manus Preview flow: health JSON, one real direct public source, one non-sensitive task and refresh, logout hiding task/export, anonymous research 401 and paused care 403. Do not claim mobile/screen-reader coverage or paid completion. At most one paid question is permitted only after the owner grant is effective; it is not required. Reauthenticate as the same verified owner and import the preserved genuine export only through Import JSON; if unavailable, report not run.

Finally align AI-governance/current prompt documentation with public-source-extract-v2 and correct the stale implementation-review health description without rewriting historical validation results. Preserve distinct safe research errors for limits, missing grants, blocked sources and provider outages, with no stacks/provider bodies/secrets. Run check/test/build, record exact real-DB/browser/import/secret outcomes in HARDENING_VALIDATION.md, and checkpoint main only after those commands pass, without publishing.

Acceptance limitation recorded on 4 December: protected owner-secret input was cancelled by the user; it was not reopened and no grant was set. Paid search remains fail-closed and no paid completion is allowed in this pass. The real Sandbox browser has no existing Manus session and reaches the normal OAuth login page, so signed-in source/task-refresh/logout acceptance and genuine JSON UI import are not claimed. Continue the independent code, actual managed-MySQL test and documentation work, recording the partial result rather than bypassing authentication or guessing ownership.
