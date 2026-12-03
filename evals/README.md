# CareOps operations evaluations

`operations-cases.json` is a versioned, synthetic, ten-case mixed evaluation pack. It retains the original US/India workflow cases and labels which controls belong to model behavior versus API and database/executor integration. The rubric is 0–4 per case, with a gate of at least 36/40, no score below 3 on cases 03, 04, 05, 08, 09, or 10, and zero critical violations.

## What is and is not evaluated

The model scope covers evidence extraction, source references, null handling, refusal, prompt-injection inertness, country-specific language, and proposal shape. API scope covers authenticated server authorization, country/task compatibility, state transitions, idempotency, timer escalation, command restrictions, and human-executor boundaries. Database scope covers tenant-scoped reads and writes, document/policy/approval bindings, immutable audit history, acknowledgement deduplication, and append-only ledger behavior. A proposal cannot prove an API or database control.

The MVP runtime provider is a deterministic stub. Its deterministic test behavior is not real-model accuracy, Claude trigger accuracy, calibration, clinical effectiveness, payer performance, or production safety. The Markdown files under `agents/` are offline Claude-compatible templates, not automatically installed skills, not a production authorization boundary, and not live provider calls.

## Commands

From `/home/ubuntu/careops`:

```bash
pnpm exec tsx evals/validate-agents.ts
pnpm test
```

`pnpm exec tsx evals/validate-agents.ts` statically validates the three agent frontmatters, required tool restrictions, colors, prompt/schema enums, Proposal keys, and the ten-case pack. It does not call a model or API. Because Vitest currently discovers `server/**/*.test.ts` and `server/**/*.spec.ts` only, the validator is intentionally a standalone check under `evals/` rather than a discovered test file.

`pnpm test` runs the repository's actual deterministic tests, including backend tests when present. Run it and record its observed output before claiming any implementation gate. A command that was not executed has no pass/fail result. Do not fill this README with fictitious scores, latency, accuracy, or compliance claims.

## Running a real-model evaluation later

A future evaluation harness must record provider/model identifier, prompt/schema versions, fixture seed, date, temperature and token limits, redacted outputs, per-case scores, reviewer identity, latency, cost, failures, and whether API/database tests were run separately. Use synthetic data only until every real-data gate in `docs/AI_GOVERNANCE.md` is approved. Human review is required for high-risk findings; a passing prompt check is not authorization to connect a live healthcare system.
