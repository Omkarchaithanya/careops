# CareOps — live-source research implementation and design

## Current scope

The owner's latest instruction supersedes the synthetic MVP: the active product must search the live public web, never fill gaps with dummy or fabricated values, and leave sign-in email configuration for later in separate files. Both US and India remain in scope. Public business, regulatory and company research is permitted; patient records, payer logins, clinical decisions and production healthcare connectors are not authorized.

Routine approval gates are skipped under the attached standing instruction to ask only critical blocking questions. This is a research workspace increment, not completion of the full healthcare BPO operations platform. The original operations plan and outcomes are preserved under `docs/reference/`; the pre-change implementation is separately archived.

## Implementation

Use the current React/TypeScript/Express/tRPC/MySQL stack. Preserve real Manus OAuth but remove authentication and tenant-membership prerequisites from public research. Do not invent an identity or grant any visitor administrative rights. Disable legacy care procedures, seed entrypoints, automatic seeding and the synthetic worker.

The runtime model catalog on 2026-12-03 advertises a built-in `web_search` tool. One small live integration call with `gpt-6-luna`, low reasoning, a 900-token visible-output cap and that tool returned two official CMS URLs and quotations. Use that exact verified request family, without a potentially incompatible native JSON mode. Parse a bounded response with Zod; never render raw unvalidated model output. No DuckDuckGo scraper or Bing RSS dependency is needed. The latter is experimental and inappropriate as a production search-engine substitute.

Answers are deliberately extractive: search-selected source quotations must match text freshly downloaded by this server before display. Citation title, final URL, retrieval time and context come from the fetched source, not trusted model metadata. Show missing evidence and rejected/unreachable sources explicitly. Numeric differences between source passages trigger an unreconciled-differences warning, not an invented resolution. An existing source can itself be incomplete or wrong; verification establishes provenance, not regulatory applicability or truth.

`research.answer({question,country,sourceUrls})` is a public mutation returning `ResearchAnswer`. It executes one model search request at most, with no automatic completion retry. Optional user-supplied public HTTPS URLs are fetched directly; an extractive keyword selector provides source passages without a model call for direct-source mode. Empty, nonpublic, patient-identifying or oversized input is rejected. No canned findings or preloaded answer records are returned.

Bound public-source fetches with DNS/IP screening, pinned public-IP connections, HTTPS only, redirect checks, absolute timeouts, maximum body size, no scripts/cookies and text-only rendering. Initial extraction supports HTML and plain text, not protected websites, scans or PDF-only sources. Source access failure means no verified answer, never fallback facts. Search coverage is bounded; this does not search literally every website.

Persist request-budget counters only, not research questions or patient data. The assistant-selected default ceiling is 20 research attempts per UTC day for the whole app and 4 per caller/UTC hour, including direct-source requests, with a two-request global concurrent bound. Counters use database row locks and survive restart; database failure closes research admission. Hash caller connection addresses rather than retain raw IPs; do not trust spoofable forwarded-IP headers. Proxied callers may share a connection limit. Model use bills the owner's monthly AI allowance and then paid Webdev balance. No automatic recharge or publication is configured by this increment.

## Project structure

- `shared/research.ts`: browser-safe query, evidence, rejection and answer DTOs.
- `server/research/prompt.ts`: versioned search-selection prompt and bounded schema.
- `server/research/source.ts`: safe public HTTPS retrieval, HTML extraction and exact quotation verification.
- `server/research/service.ts`: model catalog gate, direct-source selection and evidence assembly.
- `server/research/budget.ts`: transactional durable usage limits.
- `server/research/router.ts`: public research procedures with safe errors and input guards.
- `client/src/research/Research.tsx` and `research.css`: public query/evidence workspace, source policy and session-only history.
- `scripts/migrate-research.ts`: repeatable, additive preparation of the research budget table only; never seed operational cases.
- `docs/onboarding/`: deferred real sign-in and explicit real-workspace membership setup.
- `evals/`: real live integration receipt and mocked negative checks; no invented model scores.

## Design

Classification: redesign-preserve. Keep the original CareOps mark, Manrope, signature teal `#087D72`, deep slate `#152A31`, sage `#E7F2EE`, warm off-white `#F5F7F6`, hairline borders and 4/8px spacing. Calm Swiss information design remains the anchor. The research composer replaces queue metrics; an evidence notebook and source rail replace fake charts. On laptop, an asymmetric reading column with sidebar supports long passages; on mobile it becomes one accessible column.

Design read: BPO owner/business research workspace; variance 3, motion 2, density 5, asset dependence 2, brand fidelity 8. Headline states the task; composer has the strongest action; retrieved quotations and their provenance share priority. No fabricated case counts, live badges implying successful checks before retrieval, stock hero illustrations or dummy testimonials. Motion conveys pending state, never a simulated progress percentage. Inputs retain the question after failure, buttons have pending/disabled states, evidence is plain text, and keyboard targets/focus remain visible.

## Delivery boundary

Save source and the deferred onboarding instructions, verify typecheck/tests/build and non-destructive HTTP/API paths, obtain one read-only implementation review, and push a checkpoint. Auto-publish stays off. Do not claim comprehensive web coverage, zero misinformation, completed sign-in onboarding, clinical/TPA authority, production readiness or a model benchmark that was not run.
