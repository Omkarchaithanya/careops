# CareOps — BPO research & process planning

CareOps is a public-source research and local planning workspace for the US and India. It now supports healthcare, finance/accounting back office, retail/e-commerce, customer support and logistics. One shared planning workflow serves these five research scopes; the application is not five disconnected operational dashboards. It never populates a missing answer with a dummy case, metric, citation or canned response. It is not an EHR, insurer/TPA, accounting system, contact center or production BPO delivery platform.

## Run

Install with `pnpm install --frozen-lockfile`. The managed runtime supplies server-side database and service credentials. For a fresh authorized environment, prepare only the research budget table with `pnpm exec tsx scripts/migrate-research.ts`; no synthetic seed or workspace is created. No migration, seed, account setup or database write is needed for the multi-industry UI/planning increment. Use `pnpm dev` for development, `pnpm build` / `pnpm start` for the production build, and `pnpm check` / `pnpm test` for checks. The declared server port is 3000 and health is `/api/health`.

Search uses the catalog-verified native `web_search` tool. Direct-source mode fetches public HTTPS URLs without an AI call. Both return exact text evidence with source URLs and retrieval times, not invented summaries. Public HTML/plain text only is supported. Read [live mode and limitations](docs/LIVE_MODE.md) before relying on a result or activating a future workflow.

## Research desk

The approved evergreen/warm-white interface retains explicit web/direct-source modes, a draft and running request that survive in-app navigation, Ctrl/Cmd+Enter submission, a Ctrl/Cmd+K command palette, actual recent answers, light/dark appearance and comfortable/compact evidence density. Secondary pages load on demand. Industry selection accompanies requested US, India or BOTH scope through validation, search context, returned records, session filters and exports. A requested industry does not verify source classification; a requested market does not establish jurisdiction.

Exact quotations have copy/citation actions, source-domain filtering, expandable context/provenance and complete Markdown/JSON downloads. Session research supports local text/industry/requested-scope/status filters, in-memory saved markers, comparison of two actual returned answers, confirmed clear with undo, and session JSON export. Organization actions do not perform a paid search or silently revalidate evidence. Older records without an industry field retain the healthcare compatibility default in the UI and exports. Source content and other provenance fields are preserved.

## Service playbooks and planning queue

**Service playbooks** offers five authored process-planning recommendations with first-party references, explicit boundaries, suggested stages and editable quality checks. These are not verified client SOPs or live answer cards. Some references are historical or PDFs; a reference link is not a promise that the live HTML/text extractor supports it. **Research this service** fills a draft for review; **Plan this service** opens a blank task form. Neither action submits a search or creates work automatically. See the [cited expansion research and prioritized roadmap](docs/BPO_EXPANSION_RESEARCH.md).

**Planning queue** is empty until the user explicitly creates non-sensitive work. Tasks include industry, market, service, priority, optional owner label/target date and notes. Counts derive only from those records and the browser clock. The local limit is 40 tasks, eight checks per task, three complete verified research snapshots per task and 100 retained activity events per task. This is bounded tab planning, not a durable operations system.

The workflow is queued → in-progress → in-review → done, with controlled backward transitions. Completion requires every check and a substantive self-review note. Reopening resets checks and review; task edits, check changes and new evidence invalidate a recorded review. Completed tasks are locked until reopened. Evidence attachments preserve actual answers, including quotations, URLs, retrieval times, warnings and hashes, without another source fetch or model call. Owner labels are not verified users, a self-review is not authenticated independent approval, due dates are user targets rather than contracted SLAs, and local events are not a tamper-evident audit trail.

Research, bookmarks and tasks live only in memory and disappear on refresh or tab closure. Export important work first. The complete JSON planning export is not a server backup; there is no import/restore feature. Only theme/density preferences may persist locally. Do not enter patient, customer, employee, financial-account or other private data. Obvious-pattern guards are limited and are not comprehensive data-loss prevention.

## Sign-in later; production later

Public research and local planning do not require login. Existing Manus OAuth is preserved; no account or email is provisioned. [Deferred setup instructions](docs/onboarding/sign-in-setup.md) and [blank onboarding configuration](docs/onboarding/onboarding.env.example) remain separate and unchanged. Operational APIs, workers and automatic seeding remain disabled. The original implementation and backlog are reference scaffolding, not active patient-data capability. No email, payment, refund, claim, merchant, accounting, shipment or customer-support connector is activated.

Built-in AI uses the owner's monthly allowance and then paid Webdev balance. All research attempts share caps of 20/app/UTC day, 4/connection/UTC hour and two concurrent requests; there are no completion retries. Failed/direct attempts still count. These are request limits, not a guaranteed dollar-spend cap. Source verification establishes provenance, not factual truth, compliance or applicability.

The next production milestone is authenticated roles, tenant isolation, durable server-side tasks, access/retention controls and a real reviewer roster—followed by client-prioritized, authorized integrations. See [expansion validation and remaining limits](docs/EXPANSION_VALIDATION.md). Earlier [design research](docs/DESIGN_RESEARCH.md), [redesign validation](docs/REDESIGN_VALIDATION.md), source integration receipts under `evals/`, `plan.md` and `TODO.md` remain available. Auto-publication is off; a saved checkpoint is not publication.
