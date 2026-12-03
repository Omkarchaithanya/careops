# CareOps live public-source research

The active product researches public BPO, company and regulatory information for the US and India across healthcare, finance/accounting, retail/e-commerce, customer support and logistics. A separate tab-memory planning queue holds only non-sensitive tasks the user explicitly creates. It does not create patients, claims, sample companies, financial metrics or payer decisions. Earlier synthetic operations code is retained as reference/test scaffolding only; neither the browser nor active server imports those workflow implementations. Legacy care API routes always reject, automatic seeding is disabled and no worker starts.

## How an answer is produced

A question without source URLs triggers one `gpt-6-luna` request with the runtime's live `web_search` tool. The current catalog is checked before using this capability. The model returns candidate URLs and exact passages, not a free-form answer. Zod rejects malformed or unexpected output. The server independently downloads each candidate page, extracts its text and accepts a quotation only if the entire normalized passage occurs in that text. Unmatched quotations and inaccessible sources are excluded and identified.

The answer contains source quotations, context, the source's fetched title and final URL, retrieval timestamp and a SHA-256 hash of extracted text. A publication date is shown only if a supported source metadata field supplies one; otherwise it is unknown. Retrieval time does not establish when the publisher wrote or updated a page. Different numeric values in returned passages trigger an explicit unreconciled-differences warning; no value is selected by guessing.

US, India and BOTH are requested research scopes, not independently verified source jurisdictions. A verified excerpt does not establish complete question coverage, and BOTH does not guarantee evidence for both markets.

Choose an industry for the question. The strict server input and `public-source-extract-v2` prompt carry the five supported values; the returned record echoes this context. Requested industry does not verify source classification. Older inputs/answers default to healthcare for compatibility, including complete JSON/Markdown exports. This adds no extra completion request or retry.

Providing one or two public HTTPS URLs selects direct-source mode. It freshly downloads those pages and extracts a sentence matching question terms without an AI call. This mode does not search the wider web and may not find or fully answer the question. It shares the request limits with live search. If no acceptable passage is found, the response says no verified answer. There is no stored sample answer, fabricated fallback, source-score percentage or guarantee of truth.

## Safety and source coverage

This version handles public HTML and plain text only. PDF-only circulars, scans, protected portals, paywalls, inaccessible pages and script-only applications are not supported. Search examines a bounded set of sources, not literally every website. Official and first-party sources are preferred by the search prompt, but page provenance is not a legal applicability or authority determination.

The source fetcher allows HTTPS without URL credentials, validates public DNS addresses, pins a screened address for the connection, checks every redirect, permits at most three redirects, enforces a 15-second total source deadline and limits a response to one megabyte. It does not execute scripts, load external page resources, use cookies or render source HTML. Compressed responses that ignore the identity-encoding request are rejected. Source text can itself be wrong, incomplete, outdated or malicious; a verified quotation is not an instruction or a compliance certificate.

Do not paste patient names, medical-record identifiers, SSNs, ABHA/Aadhaar numbers, clinical records, financial-account details, customer records/conversations, private URLs, passwords or tokens. Input checks reject some common identifier patterns, including obvious labeled bank/card/account/IBAN/PAN values, but are not comprehensive sensitive-data prevention. Only public business research is authorized. No healthcare connector, clinical decision, claim submission, email sending, account grant or first-visitor admin is active.

## Request use and cost

Built-in AI bills the owner's monthly AI allowance and then shared paid Webdev balance; it does not use task credits. No separate search API account is needed for the verified built-in tool. Search makes at most one completion request, with low reasoning, a 900-token visible-output cap and zero retries. Provider failure, insufficient allowance or missing capability returns an explicit error, never remembered facts. A token-output cap is not a dollar-spend ceiling, especially when provider search/context adds input tokens.

All research requests, including direct-source requests, share a durable ceiling of 20 attempts per UTC day and 4 per connection per UTC hour. Two requests may be admitted concurrently; leases expire after a crash. The database stores request counts and leases only, not questions, source text or raw addresses. Connection identities are hashed. Proxied users may share the same connection limit because spoofable forwarded headers are not trusted. Failed attempts still consume the cap. Session history exists in browser memory only and contains actual completed answers with original retrieval times. Historical entries are not fresh until researched again.

## Using the research desk

Choose **Explore the web** for one live AI search, or **Inspect sources** for one or two public HTTPS pages without an AI call. Switching modes does not submit. Prompt cards only fill a draft. Ctrl/Cmd+Enter submits from the composer; validation and a synchronous in-flight guard prevent duplicate admission from repeat actions. Draft, errors and the running request remain above the route pages, so in-app navigation does not cancel or repeat research. Refreshing or closing the tab still loses its research content.

Evidence cards display the exact returned quotation and distinguish an exact source match from a direct-source extract. Filter by source domain, copy the quotation or full citation, inspect context and provenance, or download the complete answer as Markdown/JSON. Review notes expose warnings and rejected candidate addresses as text, not verified links. Copy success is reported only after clipboard access succeeds.

**This session** searches and filters up to twelve actual returned answers by text, requested industry/scope, response status and saved marker. Bookmarks and a two-answer evidence comparison are organizational views, not new research or inferred conclusions. Original retrieval times remain visible; filtering, saving and comparing do not fetch sources again. A retained selected answer outside the active filters is explicitly labelled. Clear requires confirmation and offers undo until another answer completes. Clearing research history does not remove snapshots already attached to planning tasks. Local session export contains complete retained answer records, not a server backup. Theme and density preferences may use local storage; research content does not.

Ctrl/Cmd+K opens workspace navigation and recent answers. Mobile navigation uses a focus-managed drawer. The six routes are `/`, `/industries`, `/work`, `/sources`, `/history` and `/setup`, with trailing-slash equivalents. Existing setup downloads and source policy remain available. Design choices and checked limitations are recorded in `DESIGN_RESEARCH.md`, `REDESIGN_VALIDATION.md` and `EXPANSION_VALIDATION.md`.

## Planning a service without activating production work

Service playbooks contain authored recommendations informed by manually checked first-party references. Stages and check suggestions are not verified SOPs or active records. Reference links can lead to historical material or PDFs; the runtime extractor still accepts only public HTML/text. Research actions fill a reviewable question draft. Planning actions open a fresh blank task form with the chosen service and editable suggested checks. Neither action creates a task or submits a search automatically.

Create a non-sensitive planning task explicitly. Its title is required; industry, market, service and priority are selected, while owner label, date and notes are optional. The queue starts empty and derives every count from actual created items. It holds at most 40 tasks (including done tasks), with one to eight checks per task and up to three complete verified research snapshots. Due warnings compare a user-supplied target against the browser clock, refreshed about once a minute. These are not contractual SLA measurements.

The permitted transitions are queued → in-progress; in-progress → queued or in-review; in-review → in-progress or done; and done → in-progress. All checks and a substantive self-review note are required for done. Task edits, checklist changes and evidence additions invalidate review. Reopening done also resets its checks; a completed task cannot otherwise be edited. Owner labels and reviews are not authenticated identities or independent approvals.

Attach only an actual nonempty verified answer already returned in this session. The task retains a deep snapshot of the complete answer with original warnings, retrieval times, URLs and content hashes; it does not fetch or call a model. Source dates can remain unknown and old snapshots are not silently refreshed. Local activity retains the most recent 100 events and is not tamper-evident.

Research, saved markers and planning items survive recognized in-app route changes but disappear on refresh/tab closure. A task-form draft itself is local to the work view; export completed task records before refreshing. The versioned JSON planning export includes full items and evidence snapshots and a local-planning notice. It is not a server backup, import/restore workflow or verified audit. No payments, refunds, external messages, accounting/merchant/carrier actions or production client data processing are active.

## Run and preserve

Use `pnpm install --frozen-lockfile`, then `pnpm exec tsx scripts/migrate-research.ts` to prepare only the additive research budget table. The latter creates no tenants, cases or memberships and closes its connection. The project already has a managed MySQL-compatible database. Do not run `scripts/seed.ts`; it is deliberately disabled. Do not use blanket `db:push` for the deferred operations schema. The standalone research table preparation must be reconciled with any future whole-schema Drizzle migration history before applying those migrations.

Use `pnpm check`, `pnpm test` and `pnpm build` for local checks. `pnpm dev` is declared as the managed dev command on port 3000. Production build uses the existing Dockerfile and `/api/health`; publication remains a separate owner-controlled step. Source and setup instructions are delivered independently. The original operations scope remains unfinished and paused.

Deferred sign-in setup is in `docs/onboarding/sign-in-setup.md` and `onboarding.env.example`. Real OAuth is preserved, but no account/email has been provisioned. The revised owner script requires an actual existing non-synthetic workspace and an explicitly supplied real email; it is not run by this increment. Activation of operational workflows remains a reviewed future milestone.

## Evaluation status

One small real model search integration returned two official CMS candidate URLs. Both proposed quotations were subsequently matched against fresh server downloads. This is a two-source integration check, not a behavioral benchmark across US/India workflows. Repeat automated checks use mocks and test-only fixtures. No live batch benchmark, real patient processing, production healthcare integration, compliance certification or full browser acceptance has been performed.

The expansion uses offline tests and non-destructive HTTP checks; it does not add a paid model pilot for other industries. First-party manual sector research and prioritized next steps are in `BPO_EXPANSION_RESEARCH.md`. Authenticated, tenant-isolated durable team operations and reviewed client-specific integrations remain a future milestone rather than an enabled feature.
