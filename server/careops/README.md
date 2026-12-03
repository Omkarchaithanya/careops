# CareOps backend

This directory owns the authenticated, tenant-scoped CareOps MVP. `engine.ts` contains pure state-machine and command behavior; `repository.ts` performs authorization, bounded snapshots, sensitive-read/audit handling, aggregate persistence, seed loading, and bounded jobs; `router.ts` exposes the strict tRPC contract; `agents.ts` is proposal-only; `fhir.ts` is a narrow synthetic adapter; `worker.ts` runs a bounded 30-second mock scan.

## Seed and test

After the parent applies the additive Drizzle migration, run `pnpm exec tsx scripts/seed.ts`. It initializes four deterministic synthetic tenants with 128 work items each and twelve scenario variants per tenant. It never resets an existing aggregate. `pnpm vitest run server/careops/engine.test.ts` runs pure safety tests; `pnpm test` runs the complete current suite; `pnpm check` runs the repository TypeScript check.

## Persistence and authorization

The MVP uses a typed tenant aggregate in `careops_tenant_states`, normalized grants in `careops_memberships`, and append-only `careops_audit_events`. Each request reloads current persisted state; commands run on a clone and commit the state, revision, idempotency result, membership grant, and audit event atomically under a row lock. No process cache or best-effort fallback exists: an unavailable database fails closed with a service error. Jobs use the same durable aggregate source, bounded attempts, and visible dead-letter status.

## Boundaries

Authentication remains the starter Manus OAuth flow; no development-user or preview-user bypass exists. Owner onboarding is explicit through `scripts/onboard-owner.ts` with `CAREOPS_BOOTSTRAP_OWNER_EMAIL`; verified OAuth sign-in binds that invitation. Evidence is small synthetic plaintext returned only after tenant authorization; it is not OCR, malware-scanned general file ingestion, or public storage. The worker is a mock bounded evaluator and never calls a payer, insurer, ABDM/NHCX, FHIR server, clearinghouse, payment rail, email, or fax endpoint. Internal approval is never payer acceptance, insurer authorization, payment, or claim settlement.
