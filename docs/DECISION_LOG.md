# Decision log

| Decision | Rationale and follow-up |
|---|---|
| Add a forward migration | Preserve the original database migration and isolation test suite. Security-invoker views expose the requested assignment terminology alongside the baseline tables. |
| One direct registration receipt per verified user | Prevent retries from issuing extra trial tenants. Separate assisted onboarding still permits multiple company memberships. Confirm the policy for operators who want to self-register several independent businesses. |
| Confirm activation explicitly after email verification | Allows the verified user to correct a workspace name conflict before starting the trial. |
| Store a 336-hour trial | Represents fourteen elapsed days even across timezone and daylight-saving transitions. |
| Separate account access and training eligibility | Expired or past-due tenants can keep permitted history. Future training services must enforce the centralized entitlement decision. |
| Keep staff TOTP MFA now | Retain the existing safeguard for staff privileges. Customer MFA, OAuth and enterprise SSO are future integrations. |
| Begin billing evidence with employee history | Billing formulas, differing employment transitions and negotiated seat rules need Phase 7 approval. |
| Use typed provider boundaries | Stripe, Bunny Stream and OpenAI have no configured phase-one adapters. Resend's adapter requires deployment credentials. |
| Preserve pre-existing onboarding components | Canonical routes use guarded compatibility pages for early sales conversion and initial staff invitations. Rich CRM and property administration remain scheduled later. |
| Regulated training review | Confirm review authority, trainer interaction evidence, statutory wording, retention and jurisdictions before designing publication gates. |
| Public contacts and branding | Approved original Leasy logo recreation and navy/violet/blue palette on December 24, 2026. External contact channel and pricing remain to be confirmed before launch. |

The workspace lacked a Git checkout, source scripts and provider credentials. Docker storage blocked the full local Supabase image and a smaller PostgreSQL image. Native PostgreSQL, Supabase Auth, PostgREST and Mailpit supported a passing local walkthrough. Resend delivery verification remains a release gate.


## Phase 2 kickoff — December 24, 2026

- Owner approved starting Phase 2 after invitation delivery was confirmed and the new branding was deployed. Actual password-recovery/acceptance walkthrough and hosted verification email branding remain follow-ups.
- Keep the catalog platform-scoped and MFA-gated until learner entitlements ship. Require independent general-content review. Fail closed for regulated publication pending qualified expert authority and evidence design.
- Keep the new migration on a feature branch and validate in isolation before production rollout; do not send invitations or import unreviewed scripts automatically.
