# Live research API

`research.answer` is a public tRPC mutation. Input is a strict object: `{question: string, country: "US" | "IN" | "BOTH", sourceUrls: string[]}`. The trimmed question is 10–600 characters; at most two actual public HTTPS source URLs are accepted. URLs belong in sourceUrls, not question text. Common personal/patient identifier patterns, private/placeholder destinations and unknown input fields are rejected. Country is a requested search scope, not independently verified source jurisdiction.

No URLs selects one native live web-search call; supplied URLs select source-only retrieval without an AI call. All research requests share durable attempt/concurrency limits. Unsafe cross-site browser requests, exhausted caps, missing database accounting, missing model capability or unusable provider evidence fail without invented results.

Returns the browser-safe `ResearchAnswer` in `shared/research.ts`: actual question/requested scope, unique request ID, mode, status, request/retrieval/completion timestamps, reported model or null, prompt version, verified evidence, unverified candidate failures and warnings. Status is `verified-excerpts` only when at least one passage matches freshly fetched source text. It does not assert full question coverage, both-market coverage, source authority, publisher truth or applicability. Otherwise status is `no-verified-answer`, with no dummy facts.

Evidence includes fetched title, final URL/domain, exact whitespace-normalized quotation, surrounding source text, retrieval timestamp, SHA-256 extracted-text hash, source date only if established, and exact-match/direct-extract verification method. Unverified candidates are diagnostics, never citation links. Public error responses omit stack traces, credentials, model bodies and patient records.

The active `care.*` routes always return FORBIDDEN, including for an authenticated administrator. The server does not import the old mock workflow implementation. OAuth is preserved separately, never used to invent an anonymous identity or automatically grant administration.
