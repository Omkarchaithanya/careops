# CareOps — BPO research & process planning

CareOps is a public-source research and non-sensitive planning workspace for US and India across healthcare, finance/accounting, commerce, customer support and logistics. It displays exact live-source quotations, never dummy cases, metrics, invented citations or canned factual answers. It is not a production BPO delivery platform, EHR, insurer/TPA, accounting system or contact center.

## Manus-only runtime

Use Manus Preview and the managed MySQL/server runtime. Existing Manus OAuth and injected Manus API credentials are preserved; no second login or off-Manus hosting is added. GitHub stores source, with repository visibility managed separately from Manus publication. Auto-publication remains off; a saved checkpoint is not publication.

Install with `pnpm install --frozen-lockfile`. Apply only the reviewed committed history using `pnpm db:migrate` when schema preparation is authorized. Do not run blanket `db:push`, `scripts/seed.ts`, the paused care engine or its worker. Startup does not migrate or seed. The managed dev command is `pnpm dev`, port 3000; build/start use `pnpm build` and `pnpm start`. Validate with `pnpm check`, `pnpm test` and `pnpm build`.

`/api/health` returns success only after database/budget-table readiness and advertised native search capability checks. Dependency failures return 503 with sanitized visible status; a live process is insufficient. Catalog checks are GETs, not paid model benchmarks or credit-balance guarantees. Every health request rechecks the database; catalog status is cached for at most 15 seconds.

## Sign-in and allowance authorization

Use the existing **Manus sign-in**. Research and durable planning require a verified real Manus user; paid web search additionally requires an explicit existing owner/admin grant. No first/only-user administrator promotion exists. Without a grant, paid search is disabled rather than silently spending the owner's allowance. Signed-in direct-source inspection needs no paid grant.

Mutations require same-origin browser metadata and a short-lived session/principal-bound request token. Anonymous calls, missing browser metadata, invalid origins and absent/altered tokens are rejected before provider work. These are browser-CSRF protections, not physical-browser attestation against a client possessing stolen authorized session credentials. Durable caps remain 20 attempts/app/UTC day, 4/authenticated principal/UTC hour and 2 concurrent requests. Failed admitted attempts and direct inspection still count; no completion retry. Limits are not a dollar-spend ceiling.

Never commit API keys, database connection strings, signing secrets or completed onboarding values. Future provider env files are gitignored; do not duplicate Manus-injected credentials. Blank [deferred setup instructions](docs/onboarding/sign-in-setup.md) and [configuration example](docs/onboarding/onboarding.env.example) remain separate; current OAuth access control overrides their older public-access assumptions. Email provisioning remains deferred.

## Research desk

The approved evergreen/warm-white UI keeps explicit web/direct-source modes, in-app draft/pending preservation, keyboard shortcuts, command navigation, light/dark appearance and evidence density. Choose an industry and US, India or BOTH research scope; these do not prove source classification or jurisdiction.

Web search uses at most one catalog-verified native `web_search` completion. The server independently retrieves bounded public HTTPS HTML/plain-text sources and displays only matched quotations. Direct-source inspection fetches up to two public URLs without a model call. Missing evidence yields no verified answer. PDFs, protected/script-only pages and private destinations are unsupported. Quotation/context, fetched URL/title, hashes, dates and warnings remain inspectable and exportable. Provenance is not factual truth, applicability or compliance.

Unattached session history, bookmarks, comparisons and drafts remain in browser memory. Filtering, saving, comparison and playbook draft actions do not perform paid searches or silently refresh evidence. See [the complete operator contract](docs/LIVE_MODE.md).

## Durable planning queue

Authenticated planning records are stored per user in managed MySQL. Tasks, checks, self-review, full attached evidence snapshots and recent events survive refresh and process restart. Server commands enforce transitions and revision conflicts; a stale tab cannot silently overwrite a newer save. Storage failure never reports a memory-only save as success.

The queue begins empty unless real work has been explicitly created/imported. Limits are 40 tasks, eight checks, three complete snapshots per task, 100 recent task events and 2 MiB per aggregate/import. Counts derive only from actual tasks; targets use the browser clock and are not contractual SLAs. Do not enter private patient/customer/employee/account data. Obvious-pattern guards are not comprehensive data-loss prevention.

Workflow: queued → in-progress → in-review → done. Completion requires every quality check and a substantive self-review. Reopening resets checks/review; edits, checks and evidence additions invalidate review. Owner labels are unverified, **self-review is not independent approval**, and activity is not a tamper-evident audit trail.

New evidence attachments resolve the signed-in user's server-stored verified research receipt; a client cannot submit a fabricated answer as a new server-verified snapshot. Full task snapshots retain quotations, hashes, URLs, dates, context and warnings without another fetch or model request. Old evidence is not silently revalidated.

**Import planning JSON** accepts the existing version-1 planning export, validates the full bounded file and atomically merges it. Identical records skip; conflicting IDs reject without overwrite. Imported historical snapshots retain their data but are clearly labelled not independently reverified. Export remains a complete planning JSON copy, not a database-level backup or certified audit.

## Playbooks and remaining boundaries

Five service playbooks are authored planning recommendations informed by first-party references, not verified client SOPs. **Research this service** fills a draft; **Plan this service** opens a blank task form. Neither action submits or creates automatically. See [cited expansion research](docs/BPO_EXPANSION_RESEARCH.md).

Operational care APIs remain paused. No healthcare, payment, refund, email, merchant, accounting, carrier or customer-support connector is activated. Shared team tenancy, independent reviewer roles, retention policies, real contractual SLA calendars and production integrations remain future reviewed work. Current proof and unrun activities are in [hardening validation](docs/HARDENING_VALIDATION.md); earlier reports document earlier increments only.
