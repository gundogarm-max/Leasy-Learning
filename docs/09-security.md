# Security and multi-tenant isolation

## Enforcement model

- Derive identity from a verified Supabase session. Resolve tenant membership from live database state. Treat slugs, IDs, client filters and cached claims as untrusted inputs. Active company, membership and relevant grants are prerequisites on each tenant request.
- Enable RLS and deny by default on all exposed tables and storage objects. Assign explicit operation-specific policies for select, insert, update and delete, including write-side checks. Restrict sensitive tables and transactional functions to intended roles. Use security-invoker views or restricted functions for reports. Bind aggregate queries to the same scope as detail reads.
- Scope records by company, property and self as the role matrix requires. Enforce tenant FK integrity independently of authorization. Platform catalog and CRM use distinct policies. Ticket-scoped staff support must pass capability, approval, MFA and expiry checks.
- Use an authenticated user-context client for routine access. Keep service-role access in narrowly scoped worker paths. Workers load canonical records and verify ownership before acting. Restrict privileged function execution, pin search paths, qualify names and review grants.
- Keep private storage for resources, certificates and reports. Authorize every signed URL issuance against the database record and use a short expiry. Bind playback tokens to the entitled asset and session as supported by the vendor. Never publicly cache private pages, responses or documents. Shared data caching requires an explicit public scope or authorization-aware keys and invalidation.

## Identity, integrity and privacy

- Require MFA for platform staff and for privileged support actions. Use secure session cookies and validate action origins. Rate-limit sign-in, invitations, playback token issuance, grading and exports. Prevent invitation enumeration and store only invitation token digests.
- Treat provider webhook requests as untrusted until verified with the provider SDK. Validate payload and event type. Use idempotency for conversions, webhook processing, assignment issuance, completions and notifications. Keep answer keys, scoring and authoritative completion outside browser control.
- Keep service-role keys, Stripe secrets, Resend credentials, video keys and signing material in server-only environment configuration. Use distinct credentials per environment, scoped access, rotation procedures and secret scanning. Only deliberately public identifiers belong in browser configuration.
- Audit invitations, grants and revocations, support access, assignments, publication, completion corrections, certificate actions, exports and billing changes. Include actor, tenant, resource, outcome and request identifier. Restrict audit readers and omit tokens, answers and sensitive payloads from telemetry.
- Minimize collected employee data. Protect transport and managed storage with encryption. Define retention windows for PII, operational logs, learning evidence, exports and backups. Apply legal hold and redaction rules through an authorized workflow with audit records. Test data uses synthetic identities.
- Sanitize rendered author content. Validate upload size and content type, scan supporting files before release, and constrain content security policy to needed origins. Keep dependencies patched and apply least privilege across GitHub, Vercel, Supabase and vendor accounts.

## Verification

At each phase, run RLS tests with actual application database roles and seeded unauthenticated, staff, manager and employee actors. Test cross-company identifiers, missing and revoked grants, out-of-scope properties, inference via counts and filters, direct action calls, expired links and cache reuse after account switching. Exercise storage policies and worker ownership checks. Release evidence includes migration validation, backup restore, secret scanning and a review of privileged queries and roles.
