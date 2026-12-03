# CareOps backend API

All procedures are authenticated through the starter Manus OAuth session and `protectedProcedure`; the browser never supplies an authoritative actor ID, role, or user identity. `tenantId` and `itemId` are validated and then checked against the authenticated owner/admin membership. Unknown top-level or action-data fields are rejected by strict Zod schemas.

## Procedures

- `care.bootstrap()` — query returning `{user:{id:number,name:string}, memberships: Membership[]}`. Memberships come only from normalized persisted grants matched to the verified OAuth user ID or normalized email; ordinary authenticated visitors receive none. The legacy platform-user role is not a tenant bypass.
- `care.snapshot({tenantId:string})` — query returning `CareSnapshot`. The response is bounded to the first 250 queue items and the most recent 500 audit events. Auditor/client-manager views redact document text, patient references, and notes.
- `care.detail({tenantId:string,itemId:string})` — query returning one tenant-scoped `WorkItem`; the sensitive read is appended to the audit chain. Cross-tenant IDs return a generic authorization failure.
- `care.command(input)` — mutation returning `{revision,itemId?,message}`. `input` is strict: `{tenantId,expectedRevision,action,itemId?,data?,idempotencyKey?}`. Idempotency is checked before stale revision; the same key with changed content conflicts.
- `care.export({tenantId:string})` — **mutation** returning `{filename,content,exportId,contentType,expiresAt}`. It emits a scoped audit event and returns an actual CSV export only; evidence bytes are never included.

## Action data

`transition {to,reason}`; `assign {ownerId,reason}`; `draft {text?}`; `edit-draft {text}`; `request-review {reason?}`; `approve {reason}`; `simulate {scenario: accepted|rejected|timeout|malformed|duplicate}`; `reconcile {}`; `note {text}`; `document {title,content,type:"text/plain",documentId?}`; `query {text,missingDocuments?}`; `response {status: approved|rejected|query|timeout,reference,expiresAt?}`; `ledger {type: payment|adjustment,amountMinor,reason}`; `reverse {entryId,reason}`; `qa {score,verdict,comment}`; `incident {title,severity,description}`; `client {name,contact}`; `policy {operation:"draft",title,content}` or `{operation:"publish",policyId}`; `membership {email,role,skills?,clientIds?}`; `import {reference,title,payer,amountMinor,clientId,priority?}`; `consent {purpose,recordTypes,startDate,endDate,expiresAt,revoked?}`; `evaluate-sla {}`.

## Safety behavior

Commands enforce tenant scope, optimistic revision, valid work-state transitions, reviewer-only non-self approval, approval binding to draft/evidence/policy hashes, approval invalidation when evidence or policy changes, append-only ledger reversals, integer minor-unit amounts, scoped India consent, separate US acknowledgement layers and India insurer-receipt responses, and visible timeout/malformed/rejected/duplicate simulations. Synthetic proposal generation is proposal-only and always `review_required:true`.

## Persistence and authorization

`careops_tenant_states` is the durable aggregate source, `careops_memberships` is the normalized grant source, and `careops_audit_events` is append-only with a tenant/sequence unique constraint. Every command reloads state and the audit tail under a database transaction, applies a cloned state, and commits state, revision, idempotency result, membership grant, and audit event together. Sensitive reads and CSV exports are audited. Jobs are claimed and completed in the same persisted aggregate transaction with bounded retries; database errors are service errors and never fall back to memory.

## Known limitations

The MVP supports small synthetic plaintext evidence through an authenticated API response; it does not claim OCR, malware scanning, PDF ingestion, signed object-storage links, FHIR/X12 conformance, real payer/insurer/ABDM connectors, or regulatory/legal authorization. Export expiry is represented in the response and audit record; revocation storage is not yet an object-store policy. Database API/integration tests require parent-applied additive migrations and are separate from pure engine tests.
