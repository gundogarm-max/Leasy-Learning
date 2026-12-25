# Database schema

The [baseline migration](../supabase/migrations/202612080001_foundation.sql) defines roles, memberships, properties, invitations, audit, support grants and sales-onboarding records. The [forward migration](../supabase/migrations/202612080002_phase_one.sql) adds Phase 1 registration, lifecycle and organization data. Foreign keys across tenant records use the company ID in the key where a reference could otherwise point outside the tenant.

| Group | Implemented relations |
|---|---|
| Identity | `profiles`, Supabase `auth.users`, `staff_grants`, `memberships`, `tenant_grants`, `region_assignments`, `invitations`, `support_grants` |
| Role definitions | `platform_roles`, `company_roles`, `permissions`, `role_permissions` |
| Compatibility views | `platform_role_assignments`, `company_memberships`, `property_assignments`, `audit_logs` |
| Organization | `companies`, `company_settings`, `regions`, `properties`, `departments`, `job_titles` |
| Employment | `employee_profiles`, `employment_history` monitor membership and property affiliation independently of Auth |
| Onboarding | `registration_receipts`, `crm_accounts`, `crm_opportunities`, `crm_activities`, `sales_attributions`, `invitation_outbox` |
| Administration | `account_status_history`, `audit_events`, `system_settings`, `notification_preferences`, `feature_flags`, `auth_rate_windows` |

The compatibility views use invoker security and preserve deployed identifiers. Audit events retain the baseline bigint key. New business entities generally use UUIDs. Status and employment history are append-only for application actors. Cross-tenant organization relationships are constrained even for a privileged writer.

## Phase 2 catalog foundation (proposed migration on feature branch)

The new forward migration defines categories, stable courses, locale versions, ordered modules and lessons, version-bound scripts and video metadata, editor identities and review events. Every catalog table uses staff-only RLS; all mutations use role-checking transactional RPCs. Learner entitlement access is not introduced yet. Regulated publication remains blocked pending qualified review policy. See [Phase 2 plan](PHASE_2_PLAN.md).

## Proposed later relations

- **Catalog.** `course_categories → courses → course_versions → course_modules → lessons`. Bind `video_assets` and `course_scripts` to immutable versioned lessons. Each locale version supports transcripts, captions, downloads, microlearning, minimum duration, trainer interaction and federal, state and local jurisdiction tags. Version states are draft, review, approved, published and archived. Require signed expert review with identity, review scope and date for regulated publication.
- **Learning.** `learning_paths → learning_path_courses` reference published versions. `training_assignments` target jobs, members or scoped properties and retain recurrence and due dates. `course_enrollments → lesson_progress` retain tenant/member, version pins and evidence after transfer, suspension or deactivation.
- **Assessment.** `assessments → assessment_questions → assessment_answer_options`. `assessment_attempts → assessment_responses` bind to the displayed item revision and order. Support multiple choice, true/false and scenarios, configurable pass marks and retakes. `certificates` reference versioned completion evidence. `compliance_requirements` record jurisdiction, renewal and expert approval. A completion certificate records completed training without asserting government accreditation or statutory compliance.
- **Sales and billing.** `sales_representatives → sales_leads → sales_opportunities → sales_activities/sales_proposals` extend the onboarding data. `client_sales_attributions` carries conversion attribution. `commission_plans → commission_records` use effective dates, configurable rates and currency. `subscription_plans → subscriptions → subscription_seats` derive historical billable counts from seat policy and activity. `billing_events` deduplicate provider events and `invoices` retain billing-period evidence. Support enterprise overrides, discounts and promotional codes without hardcoded rates.

See the [earlier relational design](03-database-schema.md) for additional proposed detail. The eight-phase roadmap supersedes its original sequencing.
