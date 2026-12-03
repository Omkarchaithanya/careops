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
