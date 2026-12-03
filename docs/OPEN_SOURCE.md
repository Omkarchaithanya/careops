# Open-source reuse in CareOps

CareOps reuses established infrastructure rather than cloning a complete EHR or hospital information system. The domain control plane, country packs and interface are original project code. The repository research was checked on 2 December 2026 UTC.

## Medplum: used narrowly

The installed `@medplum/fhirtypes` package is pinned to **5.2.18**, licensed Apache-2.0. `server/careops/fhir.ts` uses its `Bundle` and resource definitions for a synthetic adapter payload. This is real dependency reuse, but it is **not** a Medplum server deployment, real FHIR integration or conformance validation. The upstream repository documents its full TypeScript/React/Express/PostgreSQL/Redis platform; deploying that whole platform would be a different architectural decision. [1]

The GitHub API observation reported 2,836 stars, non-archived status and a push on 2 December 2026. Those are maintenance observations, not a security assessment, healthcare certification or service guarantee. [1]

## Marley / Frappe Health: integration reference, not copied

Marley Health is an ERPNext/Frappe hospital information system with patient, inpatient/outpatient, laboratory and related modules. Its repository identifies GPL-3.0 licensing. It is a useful India hospital integration reference, but its HIS scope and deployment stack are not a drop-in match for this independent BPO operations control plane. No Marley code, branding or interface is copied into CareOps. The GitHub API observation reported 564 stars, non-archived status and activity on 2 December 2026. Any future adoption needs licensing and architectural review. [2]

## OpenEMR: integration reference, not copied

OpenEMR documents electronic health records, practice management and billing, with PHP and its own database/application stack. Its repository identifies GPL licensing. CareOps is not an EHR replacement, so this MVP does not fork or rebrand OpenEMR. Its APIs/FHIR boundary may become a future authorized connector target. The GitHub API observation reported 5,647 stars, non-archived status and activity on 2 December 2026. No OpenEMR code is used here. [3]

## Reused application libraries

The managed starter provides React, Express, tRPC, Drizzle, MySQL2, Zod, Radix/shadcn-style UI primitives, TanStack Query, date-fns, Lucide and Vitest. CareOps uses those libraries for standard authentication/API/UI/database/validation/testing work rather than rebuilding them. The lockfile records the resolved versions; `docs/dependency-licenses.json` is the actual package-manager license inventory. That inventory is not legal approval or a vulnerability scan. The interface uses Manrope from Google Fonts and a small original geometric project mark.

The current package installation reported a deprecated Recharts branch and other transitive warnings plus an existing Vite plugin peer mismatch. CareOps uses lightweight source-backed CSS bars rather than Recharts for its intake chart; the unused starter dependency warnings are tracked as release-hardening work, not suppressed as a clean security result.

## References

[1]: https://github.com/medplum/medplum "Medplum repository, README and Apache-2.0 license"
[2]: https://github.com/earthians/marley "Marley Health repository, README and GPL-3.0 license"
[3]: https://github.com/openemr/openemr "OpenEMR repository, README and license"
