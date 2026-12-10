# Implementation roadmap

Sequence is dependency-based. Estimate durations after the repository and delivery team are confirmed. Build each phase against its [acceptance criteria](08-acceptance-criteria.md).

| Phase | Scope and deliverables | Dependencies |
|---|---|---|
| 1. Foundation and onboarding | Next.js scaffold, strict types, shared shells, Supabase migrations, Auth, tenant resolution, RLS, roles, support grants, platform administration, CRM conversion, properties and Resend invitation delivery. CI, test fixtures and audit trail. | Explicit approval, checkout and identity/access decisions |
| 2. Catalog and video learning | Categories, versioned courses, publishing, asset and caption integration, learn catalog, elective enrollment, video player, resume, progress recording and review placeholders. | Phase 1, video provider and watch policy |
| 3. Assessment and certificates | Question banks, formative reviews, graded attempts, randomization, retakes, completion and accessible PDF credentials. | Phase 2, grading and issuance rules |
| 4. Assignments and compliance | Paths, assignments, individual obligations, recurrence, exemptions, properties and reports, export jobs, in-app inbox and training email reminders. | Phase 3, recurrence, reporting and transfer rules |
| 5. Subscription and integration readiness | Stripe checkout, portal, plan and seat entitlements, mail delivery reconciliation and operator workflows. | Phase 4, pricing and delinquency rules |
| 6. Pilot and production readiness | Two-tenant pilot, accessibility, performance, recovery exercise, observability, support documentation and content approval. | Phase 5, legal and retention decisions, pilot partners |

After pilot, prioritize tenant content, localization, enterprise integrations and AI simulations using separate discovery and release gates.
