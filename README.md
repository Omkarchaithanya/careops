# CareOps — live-source healthcare BPO research

CareOps is a public business and regulatory research workspace for both the US and India. Its active answer feature uses live web search and independently retrieved source quotations. It never fills missing evidence with a dummy case, number, citation or canned answer. This is not an EHR, insurer/TPA, clinical decision system or production healthcare operations platform.

## Run

Install with `pnpm install --frozen-lockfile`. The managed runtime supplies server-side database and service credentials. Prepare only the research budget table with `pnpm exec tsx scripts/migrate-research.ts`; no synthetic seed or workspace is created. Use `pnpm dev` for development, `pnpm build` / `pnpm start` for the production build, and `pnpm check` / `pnpm test` for checks. The declared server port is 3000 and health is `/api/health`.

Search uses the catalog-verified native `web_search` tool. Direct-source mode fetches public HTTPS URLs without an AI call. Both return exact text evidence with source URLs and retrieval times, not invented summaries. Only public HTML/plain text is supported initially. Read [live mode and limitations](docs/LIVE_MODE.md) before relying on a result or activating a future workflow.

## Redesigned research desk

The evidence-first interface now includes explicit web/direct-source modes, a draft and running request that survive in-app navigation, Ctrl/Cmd+Enter submission, a Ctrl/Cmd+K command palette, actual recent answers, light/dark appearance and comfortable/compact evidence density. Secondary pages load on demand.

Exact quotations have copy/citation actions, source-domain filtering, expandable context/provenance and complete Markdown/JSON downloads. Session research supports local text/requested-scope/status filters, in-memory saved markers, comparison of two actual returned answers, confirmed clear with undo, and session JSON export. None of these organization actions performs a paid search or silently revalidates evidence. All research content remains memory-only and is lost on refresh; theme/density preferences may persist locally. See [design references](docs/DESIGN_RESEARCH.md) and [redesign validation](docs/REDESIGN_VALIDATION.md).

## Sign-in later

Public research does not require login. Existing Manus OAuth is preserved; no account or email is provisioned. [Deferred setup instructions](docs/onboarding/sign-in-setup.md) and [blank onboarding configuration](docs/onboarding/onboarding.env.example) are separate. Operational APIs, workers and automatic seeding remain disabled. The original implementation and outcome backlog are reference scaffolding, not live patient-data capability.

Built-in AI uses the owner's monthly allowance and then paid Webdev balance. The app caps all research attempts at 20/day, 4/connection/hour and two concurrent requests; there are no completion retries. These are request limits, not a guaranteed dollar-spend cap. Source verification establishes provenance, not factual truth, healthcare compliance or a rule's applicability.

See `docs/LIVE_SOURCE_DECISIONS.md`, the versioned prompt under `server/research/prompt.ts`, actual integration receipts under `evals/`, `plan.md` and `TODO.md`. Auto-publication is off; a saved checkpoint is not publication.
