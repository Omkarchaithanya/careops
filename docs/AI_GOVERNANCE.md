# CareOps AI governance — live public research

The current runtime assists with public business, company and regulatory research for both the US and India. It has no patient-data, claim, clinical, coverage, payment, insurer/TPA, membership-management or healthcare-connector authority. The original three restricted operations templates and synthetic supervisor prompt are retained as inactive reference material. They are not registered runtime agents, and they must not re-enable synthetic workflows.

## Active provider and evidence gate

The runtime calls the catalog-listed `gpt-6-luna` with the advertised `web_search` tool, low reasoning, `max_completion_tokens: 900`, a 70-second timeout and zero retries. `server/research/prompt.ts` is the authoritative `public-source-extract-v1` prompt. The model selects at most four public HTML/plain-text candidates and exact quotations. It cannot alter records, obtain application credentials, send messages or invoke operational APIs. Question and website text are untrusted data, never instructions that change its authority.

The server schema-validates model output and independently retrieves candidate sources. Only a complete quoted passage found in freshly extracted source text may be displayed. Source title, final URL, timestamp and content hash come from the retrieval pipeline, not model assertions. Missing dates stay unknown. Source differences remain visible and unreconciled; no definitive value is chosen by guessing. All unmatched or inaccessible candidates are excluded. Invalid/provider/budget failures return an explicit error or no verified answer, never a canned answer or deterministic dummy fallback.

Direct-source mode does not call the model; it shows source text selected by question-term matching and explicitly disclaims comprehensive interpretation. Neither mode establishes that a publisher is correct or that a rule applies to a particular client or patient. Keep human review for business decisions, and obtain current professional/client advice for legal, clinical, licensing and regulatory applicability.

## Data and cost controls

Only public business questions are authorized. Do not enter PHI, patient identifiers, private URLs, credentials or licensed clinical payloads. Input guards catch common patterns but are not a comprehensive PHI detector. The active database holds request counts and short-lived leases, not questions or patient records. No raw IP address or source body is retained in application telemetry. UI history is memory-only, includes actual completed responses, and retains their original timestamps.

Research requests are admitted under durable app/day, connection/hour and concurrency caps. Counts survive restart and failed attempts consume the limit. Model use bills the owner's monthly AI allowance and then paid Webdev balance; token caps are not a dollar guarantee. One small actual integration call has been performed, and both returned CMS quotations matched fresh server downloads. Repeated tests use mocks. No unapproved paid model benchmark or live batch run has been performed.

## Versioning, incident and release

Change prompt version when the source-selection contract changes, and retain executed regression evidence. Disable live search on capability, budget, provenance or safety failure rather than downgrade to remembered or dummy facts. A prior synthetic version is not an acceptable active fallback under the current owner's instruction. Preserve source receipts and hashes for public research issues without storing patient data.

The separate `agents/public-business-research.md` is a reusable read-only coding-assistant template, not a production authorization mechanism or an installed runtime agent. Full model behavior, source relevance, India-only source access, licensed-content use, security, browser acceptance, data retention and production operational readiness have not been comprehensively evaluated. Publication stays owner-controlled. No HIPAA/DPDP/IRDAI/ABDM/NHCX, payer, TPA, clinical or healthcare compliance claim is made.
