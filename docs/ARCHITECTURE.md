# Application architecture

Next.js App Router serves public pages, protected workspaces and server actions. Supabase Auth verifies user identity and provides cookie-backed sessions. The Next.js proxy refreshes session cookies. PostgreSQL owns tenant membership, capabilities, invitations, onboarding receipts and account state. Request-scoped Supabase clients send the current user identity to RLS. A separate worker client handles delivery and account expiry using private configuration.

| Path | Responsibility |
|---|---|
| `src/app` | Public and private routes, form actions, verification callback and job endpoint |
| `src/components` | Shared UI, forms and onboarding |
| `src/lib` | Authorization, tenant context, validation, database types and worker adapter |
| `src/lib/integrations` | Provider contracts for later phases |
| `supabase/migrations` | Baseline schema and forward Phase 1 additions |
| `supabase/tests` and `tests` | Embedded PostgreSQL, unit and browser checks |
| `.github/workflows` | CI checks |

The user verifies email with a PKCE callback and completes account activation with a transactional RPC. A registration receipt and a per-user transaction lock make repeated self-activation idempotent. Sales conversion uses an opportunity row lock, records attribution, and queues an email through the durable outbox. The CRM pages inherited from the prototype support that conversion. Phase 7 owns a full pipeline and financial workflows.

Use separate Supabase projects and secrets for development, staging and production. Vercel remains the proposed host. The scheduler must call the guarded dispatch route and report failures. Server time drives lifecycle decisions. External integrations live behind typed contracts and only the invitation email adapter is active.
