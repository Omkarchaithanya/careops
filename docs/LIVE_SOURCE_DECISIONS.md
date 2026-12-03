# Live-source implementation decisions — 2026-12-03

The project runtime `/v1/models` catalog advertised `capabilities.builtin_tools.web_search` with `enabled: true` and `type: web_search` for `gpt-6-luna`. One small actual `POST /v1/chat/completions` call with that exact tool, low reasoning and `max_completion_tokens: 900` returned HTTP 200 and two official CMS URLs with quotations. Raw integration output is retained for test evidence only; it is not an app fallback. Usage reported prompt_tokens 9928 and completion_tokens 308, with additional provider cache/token detail. This is not a model benchmark or a dollar-cost calculation.

Returned URLs requiring server-side verification:

- https://www.cms.gov/initiatives/burden-reduction/overview/interoperability/frequently-asked-questions/improving-prior-authorization-processes
- https://www.cms.gov/newsroom/fact-sheets/cms-interoperability-prior-authorization-final-rule-cms-0057-f

Mozilla Readability's primary repository documents Node extraction with jsdom, Apache-2.0 licensing, optional element limits and the need not to execute untrusted scripts. CareOps consumes textContent only, never rendered article HTML. Source: https://github.com/mozilla/readability . DNS/IP validation is delegated to ipaddr.js plus Node DNS, rather than a hand-written private-network regex. Source: https://github.com/whitequark/ipaddr.js . Dependency versions are pinned in package.json/pnpm-lock.yaml.

Bing's official RSS blog calls the feature experimental and says not to recreate its search engine from RSS. A public RSS request responded HTTP 200, while the DuckDuckGo HTML request returned HTTP 202/challenge content; neither is used as the active runtime provider. Source: https://blogs.bing.com/search/2005/1/RSS-Feeds-for-Search-Results/ . Search-index results also surfaced DuckDuckGo libraries, but no unverified scraper was selected or represented as reliable.

Model search results are candidate leads, not accepted facts. The server must download the candidate page over a screened public HTTPS connection and locate the exact quotation in extracted source text. Quotes that cannot be located are discarded. Fetched source title, final URL, retrieval time and hash are recorded by the application. No fabricated source title, timestamp, answer or metric may replace missing evidence.

## India access observations

The official PIB source https://www.pib.gov.in/PressReleasePage.aspx?PRID=2037634 was independently opened with the research fetch tool. It is dated 26 July 2024, 6:02 PM, PIB Delhi, and describes NHCX as a gateway under ABDM to streamline/standardize claims information exchange. Its dated historical numbers must not be represented as current 2026 adoption metrics. The public share view is https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2037634 . Ordinary live HTTPS requests returned readable HTML for both, with region/language redirects.

The initial runtime extractor removed all HTML forms, incorrectly removing the whole ASP.NET page body. It now removes interactive controls and unwraps harmless form containers while retaining source text; scripts/resources remain disabled. The form-preservation regression passes. A fresh server download and direct passage selection returned an exact source-derived NHCX gateway quotation at 2026-12-03T03:21:46.940Z, recorded in `evals/india-source-extractor-2026-12-03.json`. This required no additional model call and establishes extraction, not complete India coverage or current adoption metrics.

Fresh source requests to https://nha.gov.in/PM-JAY and https://abdm.gov.in/ were denied by the websites during this run. The system must report those failures rather than infer their contents. No protected portal or patient data was accessed.
