# CareOps research-desk redesign validation — 3 December 2026

This increment replaces the public client interface and adds research organization tools. It builds on live-source checkpoint `5ea561ad33a38405678fa432102e0132b693aef5`. The accepted redesign commit is available in project Version history; a saved checkpoint is not a publication. Earlier model/source integration evidence remains in `VALIDATION.md` and `evals/`, and is not represented as a new redesign benchmark.

## Checks actually run

`pnpm check` passed the application TypeScript no-emit check. `pnpm test` passed **89 tests across 13 files**. `pnpm build` passed both the Vite client build and the active esbuild server build. `git diff --check` passed. TypeScript diagnostics remain registered with the managed runtime. The existing project TypeScript configuration excludes test files; Vitest transforms and executes them separately.

The new client coverage consists of eleven pure-helper tests, five controller tests, two evidence-label static-render tests and three session DOM tests. Controller tests isolate the actual controller with mocked children, navigation and research transport; they cover preserved question/mode/URLs/requested scope, duplicate-submit suppression, pending completion across page changes, errors without automatic retry, pending-aware new research and memory-only content. They are not a full real-network UI test.

The session tests mount the actual session and evidence components in JSDOM. They confirm that changing selected answers resets domain filters and review tabs; rejected candidate addresses remain text, not links; scope filtering retains a clearly labelled out-of-filter detail selection; Reset filters restores the list; and unsaving an answer while Saved is active produces the same explicit selection feedback. Pure tests also cover trailing-slash route resolution, real history filtering, the twelve-answer cap, comparison selection, complete exports and safe Markdown destinations.

Non-destructive HTTP GET checks returned 200 for `/api/health`, `/`, `/sources`, `/history`, `/setup`, all three secondary routes with trailing slashes, `/manus-routes.json`, and both `/onboarding/` downloads. The manifest parsed as JSON rather than SPA fallback HTML. Download bytes matched the checked-in source files. Health establishes process liveness, not successful research-provider readiness. These GET checks did not call the research mutation.

## Independent review and repairs

An independent read-only code review traced the redesign against the live-only requirements. Its request-changes findings were addressed in this increment:

- Selected evidence is keyed by answer ID, preventing a prior answer's domain/tab state from hiding the next answer. Session DOM regressions pass.
- The route resolver normalizes trailing slashes. Pure route tests and the corresponding HTTP GET checks pass; unknown nested paths still remain unknown.
- Dominant evidence labels now distinguish **Exact source match** from **Direct source extract**, with passing static-render tests for both contract values.
- A retained selected answer outside active filters is explicitly labelled and offers Reset filters. Scope and saved-marker regressions pass.

Earlier self-review fixes also remove a nonfunctional shortcut hint, avoid nested main landmarks, clear the open comparison view on page changes, discard evicted comparison IDs from active selection, and reset the research detail view by answer ID. There was no repeated full independent acceptance pass after these targeted repairs.

## Measured bundle change

Before secondary-page splitting, this redesign's initial JavaScript chunk was **523.54 kB, 158.00 kB gzip** using `pnpm build`. The final build is **497.96 kB, 152.76 kB gzip** with the same command. Session and information pages now load as separate chunks: **16.90 kB / 4.30 kB gzip** and **12.15 kB / 3.08 kB gzip** respectively. Final CSS is **147.16 kB / 24.67 kB gzip**; the active server bundle is **65.6 kB**.

This supports keeping page-level lazy loading to reduce initial transfer. It is not an LCP, INP, CLS, Lighthouse, mobile-network or real-user measurement. No performance score or end-user speed percentage is claimed. The platform configuration script still produces Vite's existing non-module-script notice because it is served separately; the build succeeds. The negative-session server test retains its expected rejected-auth warning.

## Visual observations and unperformed checks

The reported poor-interface defect was inspected in My Browser at one desktop viewport. The new evergreen navigation, warm canvas, research composer and empty evidence state rendered, and a harmless public question was typed without submission. Desktop headline spacing and short-viewport sidebar spacing were subsequently refined in code. HMR invalidated element indexes during attempted follow-up navigation, and console execution is unsupported by this browser. Those attempts do not count as successful browser interaction checks.

Draft/pending preservation and the concrete session regressions were verified through component tests, not a completed end-to-end browser flow. No full browser acceptance, cross-viewport visual regression, mobile-device exercise, clipboard/download browser acceptance, screen-reader audit, dark-theme visual acceptance, live-model HTTP-to-UI benchmark or production container rollout was performed. Responsive rules, focus-managed Radix dialogs, accessible names, skip navigation, reduced motion, theme/density controls and command navigation were code-inspected. Existing boundaries remain visible rather than being presented as certification.

## Preserved product boundaries and delivery

No server, shared research contract, migration or worker code changed in this redesign. No extra paid model request, source-retrieval pilot, database migration/seed, destructive data operation, account grant, email configuration or healthcare connector was run. Research organization uses only actual returned answers in tab memory, with original retrieval timestamps. Only appearance and density preferences may persist locally. The UI has no runtime fixture or fabricated answer fallback.

Requested US/India/BOTH scope is not verified source jurisdiction, and BOTH does not guarantee both-market evidence. Source quotation matching establishes provenance, not truth, authority, completeness or legal applicability. Unsupported, inaccessible or unmatched evidence must still produce an honest missing-evidence response. Request caps and single-call/no-retry behavior are unchanged.

The sign-in instructions and blank onboarding configuration remain byte-identical across the documentation, public downloads and separate delivered files. Publication is disabled (`publishing.auto_publish: false`), as confirmed from the managed configuration. The refreshed source archive is generated with `git archive` from the accepted redesign HEAD, not from dependency/build directories. Archive integrity, expected new source/tests/docs and absence of environment secrets, Git internals, dependencies, build output and platform logs are checked before handoff. Original operations code remains inactive reference material, not completed BPO operations.
