# Testing strategy

- `npm run test:unit` runs Vitest validation and safe return-path checks.
- `npm run test:db` executes the migration chain against embedded PostgreSQL with simulated Supabase identities. Two fictional companies and representative users cover the seven roles, company switching plus suspension, region/property scope, tenant FKs, direct RPC authorization, expired and replayed invitations, verified signup, duplicate registration, trial duration and expiration, sales conversion and outbox leasing.
- `npm run test:e2e` runs Playwright public and protected-route smoke coverage and a narrow keyboard/layout walkthrough. Use `E2E_BASE_URL` for an existing app and `E2E_CHROMIUM` for system Chromium. The provider-backed spec runs when `E2E_MAILPIT_URL` points to a disposable Mailpit instance and the application is configured for the matching development Supabase Auth project.
- Run `npm run lint`, `npm run typecheck`, and `npm run build` before releasing a migration. Validate a clean database and the upgrade from the previous migration. Keep test accounts and service keys isolated from production.

The local provider run passed valid and invalid password login, confirmation, recovery, invitation redemption and the company wizard. To repeat the assisted redemption test, supply the fictional recipient and unused invite ID and token through `E2E_INVITE_EMAIL`, `E2E_INVITE_ID` and `E2E_INVITE_TOKEN`. Leave them unset to run only the self-registration scenario. Local development configuration and the outstanding provider evidence are listed in the [setup guide](../README.md) and [completion report](PHASE_1_COMPLETION.md).

Phase 2 foundation adds fictional catalog scenarios for MFA/RLS, direct-write denial, incomplete submissions, missing media readiness, independent review, immutable submitted/published content, version numbering, archiving and fail-closed regulated approvals. Staging upgrade and authenticated content workspace testing remain release gates.
