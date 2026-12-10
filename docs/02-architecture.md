# Application architecture

## System and modules

Next.js App Router hosts the employee, management and platform surfaces. Use strict TypeScript, Tailwind CSS and reusable shadcn/ui primitives. Supabase Auth supplies identity and PostgreSQL stores durable state with row-level security (RLS). Vercel runs the web app and scheduled job dispatch. Stripe hosts payment flows, Resend delivers email and a secure video provider serves captions and signed playback.

| Module | Owns |
|---|---|
| Identity and tenancy | Session, active tenant, membership, invitations, role/grant checks and property scope |
| Platform and CRM | Staff administration, prospect lifecycle, conversion, tenant operations and support access |
| Catalog | Categories, courses, immutable versions, lessons, resources, questions and paths |
| Learning | Enrollment, playback sessions, progress, reviews, attempts and completions |
| Compliance | Assignment targets, cycles, due dates, exemptions, certificates and reporting inputs |
| Reporting | Scoped dashboard queries, asynchronous exports and access-controlled downloads |
| Commercial and communications | Subscription projections, entitlement evaluation, notifications and preferences |
| Operations | Audit, provider event inbox, transactional outbox, job leases, telemetry and reconciliation |

Keep route code thin. Pages call server-side query services and mutations through server actions or route handlers. Domain modules implement policy and transactions. Integration adapters encapsulate vendor-specific APIs. Keep database access and credentialed adapters in server-only modules. Validate external inputs at boundaries and use generated database types. Common contracts include IDs, capability checks, error codes and paginated query types.

## Request and event flows

1. Validate the session server-side. Resolve tenant slug to a company ID and load current membership and property grants. Authorize the action against its resource and use a user-context database client so RLS enforces the same boundary. Staff workflows use staff policies and explicit support grants.
2. For state changes spanning records, use a database transaction with unique keys or locking. Persist domain state, audit entries and outbox jobs together. The worker claims leased jobs, retries with backoff and records terminal failure for operator replay.
3. For video playback, authorize the learner against a versioned lesson and issue short-lived playback access. Record bounded, deduplicated progress events and merge watched intervals. Use document and certificate storage policies with short-lived signed downloads. Expired playback can be renewed after a fresh authorization check.
4. For scoring, save question and choice order at attempt creation. Keep answer keys on the server. Submit once, compute the score transactionally and evaluate completion. Create a credential record once and render its PDF asynchronously.
5. For billing and mail webhooks, verify provider signatures and persist event IDs before acknowledging. Workers reconcile Stripe state against the provider to handle out-of-order updates. The entitlement policy lives behind one domain interface. Access to a direct URL goes through that policy.
6. For recurring work, evaluate due schedule occurrences in tenant timezone, store UTC deadlines and use stable occurrence keys. Use the same obligation queries for dashboards and exports. Recheck export download permission and expire export objects.

## Delivery and operations

Use separate development, preview, staging and production data and credentials. CI runs formatting and lint, strict type checking, unit tests for grading and deadlines, database migration/RLS tests, and Playwright workflows for employee and management. Validate migrations on fresh and representative prior schemas. Deploy additive changes first, backfill and verify before enforcing new constraints or removing old fields. Maintain recovery and rollback runbooks, provider sandboxes, synthetic fixtures, restricted logs and monitors for app errors, job lag, mail delivery, webhook failures and backup health.

Proposed pilot targets are p95 under 750 ms for representative authenticated dashboard reads, p95 under 500 ms for progress writes excluding provider time, 99.9% monthly availability, a 24-hour recovery point objective and a four-hour recovery time objective. Validate targets, workloads and backup options in Phase 6. Keep locale, content version and integration interfaces extensible for future translation, custom content and simulation modules.
