# Leasy Learning

Phase 1 implements password-authenticated, multi-tenant onboarding for multifamily property management companies. See the [project documentation](docs/README.md) and [Phase 1 status](docs/PHASE_1_COMPLETION.md).

## Local setup

1. Use Node.js 24 and run `npm ci`.
2. Run `supabase start` for local development or use an isolated development Supabase project. The repository config enables confirmation and sends local Auth mail to port 54324. Apply both migrations in `supabase/migrations/` in order. Use `supabase db push` for a linked project or run the SQL files in the development database as the migration owner. Use PostgreSQL 15 or newer.
3. Copy `.env.example` to `.env.local`. Set the Supabase URL, publishable key, server-only credentials and `APP_URL=http://127.0.0.1:3000`. Configure Supabase email/password auth, enable email confirmation and allow `http://127.0.0.1:3000/auth/callback` in its redirect settings. Match the browser origin to `APP_URL`. Use the default verification and recovery links (PKCE) and a local mail catcher or isolated development SMTP sender.
4. Run `npm run dev` and open `http://127.0.0.1:3000`. Register and verify the initial staff identity using a development email. In the development database, grant platform access to its verified Auth UUID.

   ```sql
   insert into public.staff_grants(user_id,role)
   values ('REPLACE_WITH_VERIFIED_AUTH_USER_ID','super_admin');
   ```

5. Sign in and enroll in TOTP for platform access. Use **Admin → Internal users** to grant subsequent staff roles. Independent support approvals require a second super administrator. CI fixtures never grant roles in the configured project.

| Environment variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Auth and user-scoped PostgreSQL requests |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only rate limiting and background jobs |
| `APP_URL` | Allowed origin for email verification, recovery and invitations |
| `INVITATION_SIGNING_KEY` | Random server-only key of at least 32 characters |
| `CRON_SECRET` | Bearer authentication for scheduled dispatch |
| `RESEND_API_KEY` and `INVITATION_FROM` | Development or staging Resend key and verified sender |

Schedule `GET /api/internal/jobs/dispatch` with `Authorization: Bearer <CRON_SECRET>` to process expired trials and queued invitations. Track successful runs and terminal failures. Enable Supabase rate limits and CAPTCHA for a public deployment. Keep production credentials separated from local or CI configuration.

## Walkthrough

- **Direct**. Register, open the verification email in the same browser, activate the company and progress through company, first property and team setup. Reload or return to onboarding to verify resume behavior.
- **Sales-assisted**. Sign in as a development sales representative, complete MFA, open Sales → Client onboarding, create a lead, mark it won and create the client tenant. When the invitation arrives, use the same email to register or sign in. Accept the invitation, verify the trial dates and complete the wizard.
- **Isolation**. Run the database tests to create two fictional companies and representative role accounts in disposable PostgreSQL. Check cross-tenant reads, role mutations and scoped company switching.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`. For an existing app, set `E2E_BASE_URL`. To use an installed Chromium, set `E2E_CHROMIUM`. Set `E2E_MAILPIT_URL=http://127.0.0.1:54324` only for a disposable development project to enable the Auth and recovery browser test. The [testing strategy](docs/TESTING_STRATEGY.md) distinguishes embedded PostgreSQL and browser smoke checks from real provider verification.
