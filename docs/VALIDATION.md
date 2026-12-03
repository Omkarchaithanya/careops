# CareOps live-source validation — 3 December 2026

## Executed checks

| Check | Observed result |
| --- | --- |
| `pnpm check` | Passed, TypeScript no-emit check |
| `pnpm test` | Passed: 68 tests across 9 files; includes 45 active research tests and preserved inactive operations/platform tests |
| `pnpm build` | Passed; Vite client and esbuild active server compiled |
| `pnpm exec vitest run server/research` after the form fix | Passed: all 45 tests |
| `pnpm exec tsx scripts/verify-source-retrieval.ts` | Fresh source verification accepted both real CMS quotations; zero rejected |
| Fresh `retrieveSource` plus `directPassage` for the official PIB share view | Returned actual NHCX gateway quotation; no model call |
| HTTP GET health, four active pages, route manifest, sign-in instructions and blank configuration | All HTTP 200; manifest parsed as JSON, not SPA fallback |
| HTTP POST research mutation with an unknown input field | HTTP 400; recursively checked response contained no stack key; no research admission or model call |
| Earlier direct-source US HTTP mutation | Returned a genuine CMS quotation; saved receipt |
| Earlier private-URL / paused care API checks | HTTP 400 / 403 respectively; no operational execution |
| Active client and server bundle marker check | No selected original fake-tenant or synthetic-patient markers found |
| `git diff --check` | Passed |
| `git fetch origin main`, compare `HEAD...origin/main` before checkpoint | Zero divergence; no remote changes required integration |

Vite emits a notice that the platform runtime configuration script is not a module; this script is intentionally served separately. The build succeeded. A platform negative-auth unit test emits its expected rejected-session warning.

## Actual live evidence, not benchmark data

Only one small paid model integration request was made: the runtime-advertised `gpt-6-luna` with native `web_search`, low reasoning, 900 visible-output tokens and zero completion retries. Its actual receipt is `evals/live-search-pilot-2026-12-03.json`. Two CMS candidate quotations were independently matched against fresh server downloads, including a final replay. No synthetic answer is used at runtime, and these receipts are not runtime fallback records. No dollar-cost estimate or model-accuracy score is invented.

The official PIB share URL `https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2037634` now returns a source-derived passage: “The Government of India has built the National Health Claims Exchange (NHCX) gateway under the Ayushman Bharat Digital Mission (ABDM).” The fresh helper-level receipt is `evals/india-source-extractor-2026-12-03.json`, retrieved 2026-12-03T03:21:46.940Z. The page itself is a historical July 2024 publication. This demonstrates India extraction, not complete India coverage or current adoption counts. Initial PIB API failure evidence is preserved separately; the corrected path was checked at helper level to avoid spending another shared request admission. NHA PM-JAY and ABDM homepage requests were denied during this run and are not represented as successfully verified.

`evals/final-http-checks-2026-12-03.json` records the final non-destructive HTTP checks. Real HTTP calls and source downloads were bounded and performed without patient data or protected portals.

## Boundaries and unperformed checks

No browser acceptance, screenshots, full live-model HTTP-to-UI benchmark, adversarial network fixture suite, cross-instance concurrent MySQL stress test or production container rollout was performed. Responsive/keyboard behavior is implemented and code-inspected, not empirically verified across browsers. No clinical processing, payer submission, real operational seeding, account/email provisioning, external credentials or production publication occurred.

The managed database is shared. Only the additive `careops_research_budgets` table preparation and actual research counters/leases were written; no blanket operational migration or destructive cleanup was run. Research counters are durable; history and source bodies are not persisted. Health indicates process liveness, not full research readiness. A fresh installation must explicitly prepare the research table before admitting requests.

The assistant-selected defaults limit all admitted research attempts, including direct-source requests: 20 app-wide/UTC day, 4/connection/UTC hour, two concurrently. Proxied visitors can share a connection limit. Web search spends the owner's AI allowance and then paid Webdev balance. These are usage guardrails, not production security assurance.

Source verification establishes that a quotation matches a freshly fetched page, not that a publisher is correct, current, complete, authoritative or legally applicable. Country is the requested scope; BOTH does not guarantee both-market evidence. HTML/plain-text sources are supported; PDF-only, protected, scanned or blocked websites produce no verified answer rather than invented facts.

The source ZIP omits credentials, environment files, Git internals, dependencies, build artifacts and platform logs. Inactive original operations reference code and its unfinished backlog remain clearly labelled. Sign-in files are blank instructions/configuration for later use; they do not provision an email account.
