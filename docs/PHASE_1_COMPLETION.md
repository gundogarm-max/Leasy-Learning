# Phase 1 completion report

## Delivered

- Password authentication, verification and recovery actions, protected route shells, company selection and staff MFA.
- SQL-backed direct activation, sales-assisted invitations, resumable wizard and server-managed 14-day trials.
- Tenant and regional/property role scope, employment history, trial history, sales attribution and audited privilege changes.
- Provisional wordmark and palette, shared responsive navigation and forms, and explicitly labeled future modules.
- Permanent project specifications, provider contracts, local development configuration, CI, automated tests and screenshots.

The [repository structure](ARCHITECTURE.md), [database schema](DATABASE_SCHEMA.md), [role permissions](ROLE_PERMISSION_MATRIX.md), [routes](ROUTE_MAP.md), [setup and environment configuration](../README.md), and [open decisions](DECISION_LOG.md) are in their respective documents.

## Evidence and remaining acceptance

| Acceptance area | Evidence |
|---|---|
| Local app and production build | Passed. Next.js production server served the application on port 3000. |
| Migrations | Passed in embedded PostgreSQL and a disposable native PostgreSQL instance. No remote production database was modified. |
| Tenant and role isolation | Passed database checks against two fictional companies and seven roles, including same-tenant property scope, regional grants, company switching and suspension. |
| Registration, trial, onboarding and invitations at the database layer | Passed for verified activation, duplicate requests, 14-day trial duration and expiry, persisted onboarding, sales conversion, wrong email, expired invites, replays, and outbox leasing. |
| Responsive public routes and protected shells | Playwright passed public routes, anonymous redirects and 320 px keyboard and layout checks. See the [landing screenshot](screenshots/landing.png), [mobile registration](screenshots/registration-mobile.png) and [fictional company dashboard](screenshots/management.png). |
| Authentication and email verification end to end | Passed in a disposable native PostgreSQL, Supabase Auth, PostgREST and Mailpit environment. Two browser scenarios covered signup, email confirmation, direct activation, onboarding, invalid login, password reset, valid login, role redirects, sales-assisted redemption and replay rejection. |
| Resend invitation delivery | Incomplete. No verified sender or development Resend credential was provided. Queue leasing and password-authenticated browser redemption passed separately. The test seeded a token digest for an invitation created through sales conversion. |
| Static quality gates | Lint, strict type checking, the production build, three unit tests, seven database tests, two public browser tests and two Auth browser tests passed. |
| Documentation | Required documents and repository instructions exist. |

Phase 1 implementation and local verification are complete. Provider delivery acceptance remains open for Resend. Configure the development sender and verify the outbox with an authorized test recipient. The Cloud preview has no connected Auth project and is available for interface review. The full Supabase Docker stack exceeded local image storage, so the provider tests used native processes. Test the migration upgrade in staging before a release. Pricing, commissions, finished videos and catalog publication remain in their assigned phases.

Once the Phase 1 gate receives approval, Phase 2 should start with versioned catalog schema, regulated-content review gates and a script-library inventory. No Phase 2 work has started.
