# Deferred sign-in and real-workspace setup

This is a future operator checklist, separate from the live runtime. Sign-in email setup is intentionally deferred. Nothing in this document provisions an account, sends an email, creates a tenant, grants first-visitor administration, or claims that onboarding is complete.

## Current boundary

- Browsing public playbooks does not require sign-in. Research requests and durable planning now require the existing Manus sign-in; paid web search additionally requires an explicit owner/admin grant. Ordinary sign-in is not allowance authorization, and the first/only user is never automatically promoted.
- The existing real Manus OAuth flow remains unchanged. Do not replace it with email/password login, a dummy user, or a development bypass.
- No user email, company, tenant, API credential, SMTP account, or other identity is supplied here. Use only values belonging to an actual authorized operator and an actual existing workspace.
- Current planning is per-user and supports requested US/India scopes. Future operational memberships must remain explicitly scoped; this is not permission to combine country data or invent either country's organization details.
- Legacy care APIs and the worker remain paused in the live-only build. Enabling them is a separate, reviewed milestone.

## Configure later, when a real workspace is ready

1. **Confirm the platform settings in Manus Dashboard.** Set the intended Preview/published domain and verify the OAuth redirect policy for the actual frontend callback URL. Do not paste platform-injected auth values into shared documentation. The application continues to use the platform-provided Manus auth contract.
2. **Prepare the existing managed MySQL database first.** Have the reviewed, additive migrations for the actual workspace model applied and verified before creating any invitation. Development and publication share this managed database. Do not run the synthetic seed path and do not use blanket `db:push` as a substitute for a reviewed migration.
3. **Copy the separate example privately.** Use [`onboarding.env.example`](./onboarding.env.example) as a template in an operator-controlled, untracked environment file. Fill it only with the actual verified OAuth email and the exact actual non-synthetic tenant/workspace ID. Keep the completed file out of commits and public/download packages.
4. **Use only the reviewed owner-onboarding script when a real workspace is ready.** `scripts/onboard-owner.ts` accepts `CAREOPS_BOOTSTRAP_OWNER_EMAIL` and `CAREOPS_REAL_TENANT_ID`. It invites only that explicitly selected existing non-synthetic workspace, rejects synthetic state, and never overwrites an existing role. It has not been executed or live-onboarding-tested in this increment. Operational activation and real-workspace migration remain separate milestones.
5. **Verify manually after the operator performs real OAuth sign-in.** Confirm that the OAuth identity's verified email is the intended actual account, that the invitation is bound to that later authorized login, and that memberships are explicitly scoped to the intended workspace, country, role, and client data. Check US and India memberships separately where both are authorized. Stop on any mismatch; do not repair it by granting a broad or first-visitor role.

An OAuth invitation is an application membership record; it does **not** send a transactional email. No SMTP setup is included or implied. The verified email is bound when the invited person later completes the authorized Manus OAuth login.

## Preview and session safety

Keep the existing application session behavior: `webdev_app_session` is the application cookie name, and Preview cookies remain `httpOnly`, `SameSite=None`, and `Secure` because Preview can be embedded cross-site over HTTPS even when the development server receives HTTP internally. Do not infer cookie security from `NODE_ENV` or the internal request scheme, and do not invent a replacement login session.

## Do not do as part of deferred setup

- Do not create synthetic tenants, seed data, placeholder owners, dummy emails, or fabricated company/workspace IDs.
- Do not run the invitation flow until the managed database contains the reviewed actual-workspace schema and the future script has the non-synthetic-state rejection described above.
- Do not paste `DATABASE_URL`, Manus auth variables, JWT secrets, API keys, or completed operator values into this file, the example file, a shared package, or a public issue.
- Do not claim that sign-in, domain configuration, email delivery, membership provisioning, or any healthcare/operational integration is complete until an authorized operator has verified the real account and scoped membership manually.
