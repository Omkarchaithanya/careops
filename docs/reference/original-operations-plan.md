# CareOps BPO — implementation and design

## Product and execution

Build a working synthetic-data operations application for **both the US and India**, not an EHR, insurer, TPA, medical website, or autonomous billing agent. The latest dual-country specification takes precedence over the older report's US-first assumption. The user has instructed us to ask only critical blocking questions and proceed with documented defaults; routine design and implementation choices will therefore not introduce additional approval gates.

This increment implements one shared operations engine and two separately configured country packs. US: denial/AR intake, evidence, appeal preparation, human review, simulated acknowledgement, reconciliation. India: hospital insurance-desk intake, preauthorization dossier, missing documents and insurer queries, human review, simulated insurer response, discharge/final-claim coordination and reconciliation.

Use the initialized managed React/TypeScript/Express/tRPC/Drizzle application. The managed database is **MySQL-compatible, not PostgreSQL**. This is an explicit infrastructure adaptation to the suggested defaults, not a claim of stack equivalence. PostgreSQL and a production workflow platform can be evaluated at a later controlled migration. Preserve existing Manus OAuth and its validated project session; do not invent demo authentication or browser-controlled roles. The owner may receive explicit memberships in the four seeded synthetic tenants; other accounts require an authorized membership. Initial reviewer-ready fixtures are authored by a synthetic seed actor so the authenticated owner can demonstrate review without weakening the prohibition on approving their own new drafts.

## Structure and responsibilities

- `shared/careops.ts`: browser-safe DTOs, country/status/action enums and exact API contract.
- `server/careops/engine.ts`: pure country-aware commands, transition rules, evidence/approval hashes, ledger reversals, idempotency, QA and incidents.
- `server/careops/seed.ts`: four synthetic tenants, versioned seed and case scenarios; never reset on startup.
- `server/careops/repository.ts`: persistent tenant-scoped state, memberships, transaction/optimistic-concurrency boundary, append-only audit records and durable jobs.
- `server/careops/router.ts`: authenticated and authorized tRPC procedures; strict action-specific validation and redacted errors.
- `server/careops/worker.ts`: bounded durable timer/retry evaluation; no external healthcare communications.
- `server/careops/agents.ts`: deterministic proposal-only provider and evidence validation.
- `server/careops/fhir.ts`: typed synthetic adapter payload using Medplum's Apache-2.0 FHIR definitions. It is not a conformance implementation.
- `drizzle/schema.ts` and `drizzle/*.sql`: additive schema and committed migrations.
- `client/src/careops/`: shell, queue, detail workspace, administrative and analytical screens.
- `agents/`, `prompts/`, `evals/`: versioned restricted agent definitions, output schema and ten mixed evaluation scenarios.
- `docs/`: architecture, API contract, permission matrix, threat model, runbooks, demonstration and honest known gaps.

The initial persistence model can use typed tenant aggregates in MySQL JSON, with normalized memberships, audit and durable-job tables. Record this trade-off explicitly: serialized tenant-level writes and optimistic revisions simplify a small demonstration but are not a proven high-volume RCM database design. All nested entities are persistent and tenant-bound; no local-storage business-data substitute. A read must verify membership before loading the aggregate. Security-auditor/client views minimize fields rather than returning the complete operational record.

## Domain and workflow

Persist Tenant, Client, Jurisdiction, Membership, PolicyVersion, Skill, BusinessCalendar, SLAProfile, WorkItem, Claim, DenialEvent, AppealDraft, HospitalCase, Preauthorization, InsurerQuery, Document, EvidenceReference, ExternalAction, Acknowledgement, FinancialLedgerEntry, QAReview, Incident, Assignment, AuditEvent and ReportDefinition as explicit typed entities/records, whether nested in the initial aggregate or normalized. Use synthetic references and UTC timestamps. Show each tenant's timezone. Money is integer minor units, not binary floating-point totals. Never combine USD and INR into a single financial total.

Work states: new, triaged, assigned, in-progress, blocked, pending-review, approved, awaiting-external-response, resolved, reopened, cancelled. Claim and India preauthorization/query states are separate. Require reasons and expected revisions; invalid transitions fail without mutation. Approvals bind draft text hash, document IDs/versions/checksums, policy version, prompt/model version and author/reviewer. Changed evidence, draft or policy invalidates the approval. Internal approval never means payer acceptance or payment.

Send/import/ack/job idempotency is tenant-scoped. Accepted, rejected, timeout, malformed and duplicate fixtures remain visible. US TA1/999/277CA-like layers are explicitly simulations. India dossier receipt is not insurer authorization. Insurer decision fixtures are stored as external-source events, not BPO decisions. ABHA is optional; an identifier is not consent. Mock ABDM retrieval requires purpose, record types, date range, expiry and revocation checks. India one-hour and three-hour clocks begin from the seeded insurer-receipt/discharge-request events. They are separate from the contract's internal SLA. US CMS-scope decision clocks are only explicitly scoped fixtures, never universal commercial-plan rules.

Documents are versioned with checksum and ownership. Support small synthetic text evidence first; reject unsupported file types and oversized content. Keep document bytes under private storage and authorize short-lived links, or provide an authenticated text viewer for seeded database evidence. Do not pretend text-only upload is OCR, malware scanning or general PDF ingestion. Maintain append-only recovery/adjustment entries; corrections use reversals. Unbalanced reconciliation becomes a visible exception.

## API surface

- `care.bootstrap()` returns the authenticated user's tenant memberships and display identity.
- `care.snapshot({tenantId})` returns a minimized tenant-scoped operations snapshot and revision.
- `care.detail({tenantId,itemId})` returns an authorized work-item workspace and records a sensitive read.
- `care.command({tenantId,expectedRevision,action,itemId?,data?,idempotencyKey?})` executes a strictly validated human command; returns `{revision,itemId?,message}`. The browser never supplies authoritative actor IDs/roles.
- `care.export({tenantId})` returns a scoped, permissioned, audited report with no document bytes.

Actions cover transition, assignment, evidence-grounded draft, draft edit, request review, approval, mock send, reconciliation, note, document version, insurer query, external mock response, ledger entry/reversal, QA, incident, client onboarding, policy draft/publish, membership and synthetic intake. Agents only create proposal objects; they cannot invoke these mutation procedures.

## Pages and interactions

Routes: `/` control center; `/queue`; `/work/:id`; `/claims`; `/india`; `/review`; `/quality`; `/analytics`; `/knowledge`; `/integrations`; `/sla`; `/incidents`; `/audit`; `/clients`; `/administration`; `/settings`; `/404`. The shared shell has a validated tenant selector, country label, signed-in identity and role, synthetic banner, search and navigation. A work detail screen contains the claim or hospital dossier, evidence viewer, draft/review controls, query tracker, external acknowledgements, ledger and event timeline instead of duplicating generic pages.

Use loading, empty, error/retry, permission-denied and stale-revision feedback. Queue search and filters cover jurisdiction, client, status, skill, priority, deadline, owner and evidence completeness. Keyboard-accessible buttons and forms have labels and visible focus. Use stable table/list structures and responsive overflow rather than hiding critical data on mobile. Analytics reconcile to persisted source rows and label all metrics synthetic.

## Design system

The supplied report calls for a clean, dense-but-readable, professional, queue-first and evidence-first operational interface; use that direction rather than competitor UI. Alternative readings considered: institutional data-first (0.07), warm editorial workspace (0.04), dark technical cockpit (0.06). Choose **institutional data-first**, with original branding.

Design read: greenfield operations dashboard for BPO associates, supervisors and client managers. Visual variance 3 (stable shell), motion 2 (state feedback only), density 8 (tables and detail panes), asset dependence 2 (no decorative photography), brand fidelity 3 (new working identity).

Positioning: the control center establishes operational priorities; the queue supports scanning; detail provides evidence and action; analytics provides explainable source-backed totals. Designed primarily for a laptop at ordinary viewing distance, with mobile progressive disclosure. Temperature is calm and authoritative. Wide tables use pagination/overflow, not cramped text.

Design movement: Swiss information design adapted to a clinical operations console. Principles: clear hierarchy, evidence before action, restrained color, transparent status. Palette: deep slate `#152A31`, signature teal `#087D72`, muted sage `#E7F2EE`, warm off-white `#F5F7F6`, white panels and slate-gray secondary text. Amber is reserved for overdue/blocked states, red for exceptions, never decoration. Typography: Manrope for headings and UI; monospace for synthetic references. Base spacing 4px with 8/12/16/24/32 multiples; corners 6–10px; hairline borders and near-flat elevation. Sidebar and a persistent header form the spine; work uses a queue-to-detail split. Signature motifs: a linked two-path operations mark, small country/workflow chips, compact evidence-completeness rails. Interactions use short verb labels and disclose the reason when action is blocked. Motion is 120–180ms opacity/color feedback; reduced-motion removes transitions. Brand essence: CareOps organizes healthcare administrative work across two markets with evidence and accountable review. Personality: precise, dependable, transparent. Voice examples: “12 cases need your attention.” and “Internal review complete. Insurer decision still pending.”

## Open-source decisions

Reuse Medplum FHIR TypeScript definitions for a narrow synthetic adapter boundary; do not deploy or rebrand Medplum's complete clinical platform. Keep the starter's React, Radix/shadcn components, tRPC, Drizzle, Zod, date-fns and Vitest foundations. OpenEMR and Marley/Frappe Health are useful future integration references, not drop-in BPO products; their GPL licenses and broader EHR/HIS scope make a blind fork unsuitable for this first control plane. Record repository URLs, license and actual dependency versions in `docs/OPEN_SOURCE.md`. Repository activity and stars do not establish healthcare compliance.

## Release boundary

Deliver a functioning Preview and saved source checkpoint, with migration/seed commands, API/domain documentation, executed test evidence and a US/India demo script. Do not publish separately, connect live endpoints, ingest real patient data, procure services or claim certification. Production gates remain legal/client/contractual authorization, hosting/subprocessor assessment, risk analysis, licensing, connector conformance, workforce controls, penetration testing, monitoring, retention, DR and rollback. Unimplemented requirements must remain visible in TODO and known limitations rather than being marked complete because a screen exists.
