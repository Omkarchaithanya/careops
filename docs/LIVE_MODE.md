# CareOps live public-source research

The active product now researches public healthcare BPO, company and regulatory information for the US and India. It does not create patients, claims, sample companies, financial metrics or payer decisions. Earlier synthetic operations code is retained as reference/test scaffolding only; neither the browser nor active server imports those workflow implementations. Legacy care API routes always reject, automatic seeding is disabled and no worker starts.

## How an answer is produced

A question without source URLs triggers one `gpt-6-luna` request with the runtime's live `web_search` tool. The current catalog is checked before using this capability. The model returns candidate URLs and exact passages, not a free-form answer. Zod rejects malformed or unexpected output. The server independently downloads each candidate page, extracts its text and accepts a quotation only if the entire normalized passage occurs in that text. Unmatched quotations and inaccessible sources are excluded and identified.

The answer contains source quotations, context, the source's fetched title and final URL, retrieval timestamp and a SHA-256 hash of extracted text. A publication date is shown only if a supported source metadata field supplies one; otherwise it is unknown. Retrieval time does not establish when the publisher wrote or updated a page. Different numeric values in returned passages trigger an explicit unreconciled-differences warning; no value is selected by guessing.

US, India and BOTH are requested research scopes, not independently verified source jurisdictions. A verified excerpt does not establish complete question coverage, and BOTH does not guarantee evidence for both markets.

Providing one or two public HTTPS URLs selects direct-source mode. It freshly downloads those pages and extracts a sentence matching question terms without an AI call. This mode does not search the wider web and may not find or fully answer the question. It shares the request limits with live search. If no acceptable passage is found, the response says no verified answer. There is no stored sample answer, fabricated fallback, source-score percentage or guarantee of truth.

## Safety and source coverage

This version handles public HTML and plain text only. PDF-only circulars, scans, protected portals, paywalls, inaccessible pages and script-only applications are not supported. Search examines a bounded set of sources, not literally every website. Official and first-party sources are preferred by the search prompt, but page provenance is not a legal applicability or authority determination.

The source fetcher allows HTTPS without URL credentials, validates public DNS addresses, pins a screened address for the connection, checks every redirect, permits at most three redirects, enforces a 15-second total source deadline and limits a response to one megabyte. It does not execute scripts, load external page resources, use cookies or render source HTML. Compressed responses that ignore the identity-encoding request are rejected. Source text can itself be wrong, incomplete, outdated or malicious; a verified quotation is not an instruction or a compliance certificate.

Do not paste patient names, medical-record identifiers, SSNs, ABHA/Aadhaar numbers, clinical records, private URLs, passwords or tokens. Input checks reject common identifier patterns but are not a comprehensive PHI classifier. Only public business research is authorized. No healthcare connector, clinical decision, claim submission, email sending, account grant or first-visitor admin is active.

## Request use and cost

Built-in AI bills the owner's monthly AI allowance and then shared paid Webdev balance; it does not use task credits. No separate search API account is needed for the verified built-in tool. Search makes at most one completion request, with low reasoning, a 900-token visible-output cap and zero retries. Provider failure, insufficient allowance or missing capability returns an explicit error, never remembered facts. A token-output cap is not a dollar-spend ceiling, especially when provider search/context adds input tokens.

All research requests, including direct-source requests, share a durable ceiling of 20 attempts per UTC day and 4 per connection per UTC hour. Two requests may be admitted concurrently; leases expire after a crash. The database stores request counts and leases only, not questions, source text or raw addresses. Connection identities are hashed. Proxied users may share the same connection limit because spoofable forwarded headers are not trusted. Failed attempts still consume the cap. Session history exists in browser memory only and contains actual completed answers with original retrieval times. Historical entries are not fresh until researched again.

## Using the research desk

Choose **Explore the web** for one live AI search, or **Inspect sources** for one or two public HTTPS pages without an AI call. Switching modes does not submit. Prompt cards only fill a draft. Ctrl/Cmd+Enter submits from the composer; validation and a synchronous in-flight guard prevent duplicate admission from repeat actions. Draft, errors and the running request remain above the route pages, so in-app navigation does not cancel or repeat research. Refreshing or closing the tab still loses its research content.

Evidence cards display the exact returned quotation and distinguish an exact source match from a direct-source extract. Filter by source domain, copy the quotation or full citation, inspect context and provenance, or download the complete answer as Markdown/JSON. Review notes expose warnings and rejected candidate addresses as text, not verified links. Copy success is reported only after clipboard access succeeds.

**This session** searches and filters up to twelve actual returned answers by text, requested scope, response status and saved marker. Bookmarks and a two-answer evidence comparison are organizational views, not new research or inferred conclusions. Original retrieval times remain visible; filtering, saving and comparing do not fetch sources again. A retained selected answer outside the active filters is explicitly labelled. Clear requires confirmation and offers undo until another answer completes. Local session export contains complete retained answer records, not a server backup. Theme and density preferences may use local storage; research content does not.

Ctrl/Cmd+K opens workspace navigation and recent answers. Mobile navigation uses a focus-managed drawer. The four existing routes, their trailing-slash equivalents, deferred setup downloads and source policy remain available. Design choices and checked limitations are recorded in `DESIGN_RESEARCH.md` and `REDESIGN_VALIDATION.md`.

## Run and preserve

Use `pnpm install --frozen-lockfile`, then `pnpm exec tsx scripts/migrate-research.ts` to prepare only the additive research budget table. The latter creates no tenants, cases or memberships and closes its connection. The project already has a managed MySQL-compatible database. Do not run `scripts/seed.ts`; it is deliberately disabled. Do not use blanket `db:push` for the deferred operations schema. The standalone research table preparation must be reconciled with any future whole-schema Drizzle migration history before applying those migrations.

Use `pnpm check`, `pnpm test` and `pnpm build` for local checks. `pnpm dev` is declared as the managed dev command on port 3000. Production build uses the existing Dockerfile and `/api/health`; publication remains a separate owner-controlled step. Source and setup instructions are delivered independently. The original operations scope remains unfinished and paused.

Deferred sign-in setup is in `docs/onboarding/sign-in-setup.md` and `onboarding.env.example`. Real OAuth is preserved, but no account/email has been provisioned. The revised owner script requires an actual existing non-synthetic workspace and an explicitly supplied real email; it is not run by this increment. Activation of operational workflows remains a reviewed future milestone.

## Evaluation status

One small real model search integration returned two official CMS candidate URLs. Both proposed quotations were subsequently matched against fresh server downloads. This is a two-source integration check, not a behavioral benchmark across US/India workflows. Repeat automated checks use mocks and test-only fixtures. No live batch benchmark, real patient processing, production healthcare integration, compliance certification or full browser acceptance has been performed.
