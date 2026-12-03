# CareOps BPO Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver authenticated, persisted US and India synthetic healthcare administrative workflows with evidence, review, mock responses and traceable outcomes.

**Architecture:** Preserve the initialized managed React/Express/tRPC app and real Manus OAuth. Persist typed tenant aggregates with transactional/optimistic revisions, normalized memberships, audit events and durable jobs; server validation is the permission boundary, not the UI or prompt.

**Tech Stack:** React, TypeScript, tRPC, Zod, Drizzle/MySQL, private managed storage, Vitest, Medplum FHIR types.

**Spec:** `docs/specs/master-build.md`, `docs/specs/operations-agent.md`, `plan.md`.

## Global Constraints

Synthetic data only. Both US and India. No real healthcare connector, clinical/coverage/payment decisions or compliance claims. Real validated OAuth sessions; no invented Preview user. Browser-supplied roles/actors are never authoritative. Tenant-scoped resources, evidence versions, exact draft/policy/prompt/model approval binding, no own high-risk approval, integer minor-unit ledger reversals and idempotency. Visible banner: “Synthetic-data demonstration only; not for production healthcare use.”

The current harness does not expose the named superpowers execution helpers. Use native implementation with bounded domain workers and an independent read-only reviewer, without claiming those unavailable helpers were executed. Routine approval questions are skipped pursuant to the user's explicit instruction to proceed with documented defaults.

## Review Focus

Expired or revoked India consent must fail closed even with an ABHA identifier. A stale tenant revision must fail without partial mutation. A repeated idempotency key with different content must be a conflict, not a silent substitute. Currency aggregates must remain separate and exact. A new authenticated visitor must not receive membership merely by opening the app.

## File ownership

Parent: `shared/careops.ts`, frontend, configuration, migrations execution, final documentation and checkpoint. Backend worker: `server/careops/*`, additive `drizzle/schema.ts`, router integration and backend tests, no frontend/config/Git transitions. Prompt worker: `agents/*`, `prompts/*`, `evals/*`, `docs/AI_GOVERNANCE.md`, no runtime backend changes. Read-only final reviewer does not edit files or databases.

## Task 1: Authentication and persistent tenant foundation

Files: `shared/careops.ts`, `server/careops/repository.ts`, `server/careops/seed.ts`, `server/careops/router.ts`, `drizzle/schema.ts`, `server/routers.ts`, `server/careops/repository.test.ts`.

Interfaces: `care.bootstrap(): {user:{id,name}, memberships: Membership[]}`; `care.snapshot({tenantId}): CareSnapshot`; `care.detail({tenantId,itemId}): WorkItem`. Existing `protectedProcedure` supplies validated `ctx.user`. `Actor` is derived server-side from a membership, never request role/actor fields. Only the verified platform owner may receive initial explicit synthetic tenant memberships.

- [ ] Write negative tests for unauthenticated access, non-member visitor, another tenant's ID and stale revisions; assert denied/no data and no mutation.
- [ ] Run `pnpm test server/careops` to observe the missing foundation fail.
- [ ] Implement owner-safe versioned seed, tenant-scoped persistence, membership resolution and append-only audit. Preserve pool idle settings and existing user schema.
- [ ] Run the focused tests; apply additive migration with `pnpm db:push`; run idempotent seed twice without overwriting modifications.
- [ ] Save the tested source with the foundation checkpoint; never force push.

## Task 2: Country-aware work engine and review binding

Files: `server/careops/engine.ts`, `server/careops/engine.test.ts`, `server/careops/agents.ts`, `server/careops/agents.test.ts`.

Interfaces: `executeCommand(state: TenantState, actor: Actor, command: CareCommand): CommandResult`; `buildProposal(item: WorkItem, tenant: Tenant, actor: Actor): Proposal`. The command envelope is `{tenantId,expectedRevision,action,itemId?,data?,idempotencyKey?}`; each action's data is separately strict-validated. `CommandResult` is `{revision,itemId?,message}`. The repository owns transaction/audit persistence around the pure engine.

- [ ] Write tests for invalid transition, missing/contradictory evidence, own approval denial, exact input-hash binding and changed evidence/draft invalidation.
- [ ] Run focused tests to verify failure.
- [ ] Implement valid transitions, evidence-grounded proposals/nulls, maker-checker review, assignments, policy/version changes, notes, queries and intake. No clinical facts are synthesized.
- [ ] Run focused tests to verify both country packs and stale/expired inputs.
- [ ] Save tested work with the next checkpoint.

## Task 3: Mock integrations, ledger and durable SLA work

Files: `server/careops/engine.ts`, `server/careops/worker.ts`, `server/careops/fhir.ts`, `server/careops/integrations.test.ts`, `server/_core/index.ts`.

Interfaces: command actions `simulate`, `reconcile`, `query`, `response`, `ledger`, `reverse`, `consent`; `startCareWorker(): void` starts bounded database-backed synthetic timers after the application starts. Typed `toSyntheticBundle(item: WorkItem): Bundle` uses `@medplum/fhirtypes`, without claiming conformance.

- [ ] Write tests for send/ack replay, same-key different-content conflict, rejected/malformed/timeout recovery, expired India authorization, scoped/revoked consent, exact ledger variance and reversals, one-hour/three-hour clock anchors and calendar exceptions.
- [ ] Run focused tests to verify failure.
- [ ] Implement mock-only actions and persistent bounded retries/escalation; separate internal and external states. Import remains explicit and idempotent. Use integer amounts and visible variance exceptions.
- [ ] Run focused tests; show queued/dead-letter status and integrity checks without sending anything externally.
- [ ] Save the tested implementation.

## Task 4: Operational frontend

Files: `client/src/App.tsx`, `client/src/index.css`, `client/src/careops/{Shell,Overview,Queue,Workspace,OperationsPages}.tsx`, `client/public/manus-routes.json`.

Consumes `CareSnapshot`, `WorkItem`, `CareCommand` and the `care` procedures from Tasks 1–3. Frontend mutations send expected revision and invalidate queries after success; stale-data errors explain reload rather than hide conflict. Tenant selector only offers server-returned memberships. Logged-out and no-membership screens are real states.

- [ ] Add the queue-first shell, declared tokens, synthetic banner, validated tenant selector and distinct country navigation.
- [ ] Connect overview, queue filters, item detail/evidence/draft/review/query/ledger/history and operational pages to actual persisted API data; no fabricated business KPIs.
- [ ] Connect onboarding, policy, membership, import, QA, incident, SLA, audit, integrations, report exports and settings where supported. Mark unavailable capabilities explicitly.
- [ ] Run `pnpm check` and `pnpm build`; inspect HTTP responses and route manifest before delivery.
- [ ] Use explicit browser/API/database acceptance from the user's specification; record observed results, not inferred accessibility certification.

## Task 5: Restricted agents and mixed evaluation pack

Files: `agents/{us-denial-assistant,india-dossier-assistant,quality-review-assistant}.md`, `prompts/operations-supervisor-v1.md`, `evals/operations-cases.json`, `evals/README.md`, `docs/AI_GOVERNANCE.md`.

Agent Markdown has least-privilege read-only tools and versioned purpose/boundaries. Runtime proposals conform to shared `Proposal`; no credentials or execution tools. Ten cases retain mixed API/database versus model evaluation distinctions.

- [ ] Create the restricted templates, two-to-four trigger examples and source-grounding/null rules.
- [ ] Validate agent metadata and proposal JSON structure.
- [ ] Execute the implemented deterministic cases and record commands/results. Real-model behavior and Claude trigger accuracy remain explicitly unevaluated; do not score those by assertion.
- [ ] Document release gates, rollback and exact implemented/mocked/deferred status.

## Task 6: Handoff, integrity and independent review

Files: `README.md`, `docs/{ARCHITECTURE,API,SECURITY,DEMO,KNOWN_LIMITATIONS,OPEN_SOURCE,TEST_REPORT,BACKUP_RESTORE,INCIDENT_RESPONSE,PRODUCTION_READINESS}.md`, `.env.example`, `app.config.ts`.

- [ ] Record actual install/migration/seed/test/build commands, versions and scope; include permission matrix and complete synthetic catalog.
- [ ] Execute a non-destructive export/restore integrity exercise against an isolated test fixture; do not overwrite shared managed data.
- [ ] Have a read-only reviewer trace implementation against `plan.md`/`TODO.md` and existing evidence; fix confirmed issues and keep unresolved outcomes open.
- [ ] Set durable project logo metadata, fetch/integrate remote main, run affected checks, commit and push the intended source to `origin/main` for a recorded checkpoint.
- [ ] Deliver Preview instructions, source package and truthful blockers. Saving is not publishing; do not enable auto-publication.
