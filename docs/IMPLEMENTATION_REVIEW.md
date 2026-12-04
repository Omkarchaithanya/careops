# Live-mode independent implementation review — 2026-12-03

A read-only independent review traced the active question, request-budget, catalog/search, source retrieval, quotation matching and UI paths. It confirmed no material synthetic-record import or source-fetch SSRF/redirect/body-bound bypass in the active implementation. It reran typecheck, the then-current 61 unit tests and the build successfully.

Three concrete findings were repaired. Raw unverified candidate URLs are escaped text, never browser links. Requested country is now explicitly a requested research scope, not a verified jurisdiction; a mandatory warning also says a BOTH request does not establish coverage of both markets. Model, catalog and error bodies now use a streaming byte-limit reader before JSON parsing: 256,000 bytes for successful/catalog bodies and 16,384 bytes for error bodies. Oversize responses fail closed without a substitute answer.

Parent fixes also preserve session history through SPA navigation, keep whitespace between HTML blocks, unwrap harmless ASP.NET form containers while removing controls/scripts, avoid invented model metadata, label source dates unknown unless established by the extractor, remove public error stacks, fix nested main landmarks and keep concurrency leases independent of UTC-day boundaries. Targeted provider-size, form-preservation, unsafe-candidate and jurisdiction-warning regressions were added and passed.

The single real model pilot returned two CMS quotations; both were freshly verified. The US direct-source HTTP API returned a real cited passage. Initial Indian NHA/ABDM website denials remain genuine access limits. The initial PIB extraction failure was traced to deletion of an ASP.NET form container and repaired. A fresh server download of the official PIB share page subsequently returned a verified NHCX quotation, recorded in `evals/india-source-extractor-2026-12-03.json`. The PIB page is a July 2024 publication; no historical adoption numbers are claimed as current 2026 metrics.

Unperformed checks remain unperformed: full browser acceptance, empirical multi-market model benchmarks, a complete live model-to-UI HTTP run, an adversarial network fixture suite and multi-instance concurrent MySQL stress testing. Direct-source HTTP operation and actual persisted request accounting were exercised, but they are not substitutes for those unperformed checks. The research table must be prepared explicitly.

## Current correction — 2026-12-04

The active `/api/health` endpoint now reports database and search-catalog readiness through the research readiness check; it is not only process liveness. This dated correction updates the endpoint description without changing the evidence above: the prior review’s successful typecheck, 61 unit tests and build remain historical results, and no rerun of those checks is claimed here.

This is a saved-source research increment, not production healthcare readiness or a compliance certificate. Final executed commands and results are recorded in `VALIDATION.md`.
