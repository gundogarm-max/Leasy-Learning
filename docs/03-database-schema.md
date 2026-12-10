# Relational schema

Proposed PostgreSQL logical schema. Every relation has a UUID primary key `id` unless a composite primary key is specified. Add `created_at timestamptz` to mutable roots and event records, and `updated_at timestamptz` to mutable roots. Times below are `timestamptz`, ordinals and counts are integers, grades are integer basis points, and status fields use constrained enums or checks. Foreign keys are written as `column → table`. Fields default to required unless marked optional. Historical records use restricted deletes. Short-lived dependents may cascade only after lifecycle review.

## Identity, organization and sales

| Relation | Columns and constraints |
|---|---|
| profiles | `id → auth.users` as PK, display_name, locale, status |
| companies | slug unique, legal_name, display_name, timezone (IANA), status pending/active/suspended/archived |
| properties | company_id → companies, code, name, optional address fields, status. Unique company/code. |
| company_memberships | company_id → companies, user_id → profiles, status pending/active/deactivated. Unique company/user. |
| company_roles | company_id, membership_id → company_memberships, role corporate_admin/employee. Unique company/membership/role. |
| property_grants | company_id, membership_id → company_memberships, property_id → properties, role regional_manager/property_manager/employee. Unique company/membership/property/role. |
| staff_grants | user_id → profiles, role super_admin/content_admin/sales_rep, status. Unique user/role. |
| invitations | company_id, email_normalized, token_digest unique, intended_role, optional issued_by_user_id → profiles, expires_at, status, optional accepted_at and accepted_membership_id → company_memberships. Partial unique on company/email/role while pending, with replacement performed in one transaction. |
| invitation_properties | PK invitation_id/property_id, company_id, invitation_id → invitations, property_id → properties |
| support_grants | company_id, staff_user_id → profiles, approver_user_id → profiles, capability, case_reference, expires_at, optional revoked_at. Approver differs from grantee. |
| crm_accounts | owner_user_id → profiles, name, status, optional company_id → companies unique after conversion |
| crm_contacts | account_id → crm_accounts, name, normalized_email, optional phone and title |
| crm_opportunities | account_id → crm_accounts, owner_user_id → profiles, stage, optional amount_minor and ISO currency, optional converted_company_id → companies unique |
| crm_activities | opportunity_id → crm_opportunities, actor_user_id → profiles, type, occurred_at, optional notes |

## Versioned catalog

Catalog roots carry optional `owner_company_id → companies`, where null means platform-owned. Version descendants inherit their root's scope. Database policies allow published platform content to eligible company users. Writes by company administrators remain disabled until custom content ships.

| Relation | Columns and constraints |
|---|---|
| categories | unique slug, display_name, sort_index |
| courses | owner_company_id optional, category_id → categories, stable slug, status. Unique owner/slug with a separate platform uniqueness constraint. |
| course_versions | course_id → courses, version_no, locale, optional translation_of_id → course_versions, title, summary, state draft/published/retired, optional published_at, optional certificate_validity_days. Unique course/version/locale, one current published revision per course/locale. |
| lessons | course_version_id → course_versions, position, title, kind video/review/resource, required, watch_threshold_bps for video only. Unique version/position. |
| media_assets | lesson_id → lessons, kind video/caption/document, provider, provider_asset_key, optional locale, metadata such as duration or MIME type, status |
| question_banks | course_id → courses, title |
| question_revisions | bank_id → question_banks, stable_question_key, revision_no, prompt, type, optional explanation. Unique bank/key/revision. |
| question_options | question_revision_id → question_revisions, position, option_text. Unique revision/position. |
| question_answer_keys | PK question_revision_id/option_id, question_revision_id → question_revisions, option_id → question_options constrained to the same revision. Restricted schema. |
| assessments | course_version_id → course_versions, optional lesson_id → lessons in same version, kind review/graded, required, draw_count, pass_score_bps, max_attempts, cooldown_seconds |
| assessment_pool | PK assessment_id/question_revision_id, FKs to assessments and question_revisions, with both bound to the same course |
| learning_paths | optional owner_company_id → companies, slug, lifecycle status, unique within owner scope |
| path_versions | path_id → learning_paths, version_no, locale, title, state, optional published_at. Unique path/version/locale. One current published revision per path/locale. |
| path_courses | path_version_id → path_versions, position, course_version_id → course_versions. Unique path version/position and path version/course version. Validate compatible ownership and published references. |

## Assignments, delivery and evidence

Each row in this section carries required `company_id → companies`. Use composite tenant FKs on all references between tenant-owned relations. A path obligation is a parent record with course obligations as children. The server validates that children match the published path version and that each assignment's target and version type agree.

| Relation | Columns and constraints |
|---|---|
| assignments | created_by_membership_id → company_memberships, exactly one course_id or path_id, status, target_type company/property/individual, recurrence_type none/calendar/completion_relative, validated recurrence settings, start_at and due rule |
| assignment_targets | assignment_id → assignments, exactly one property_id or membership_id. Partial unique per assignment and target type/ID. Company-wide assignments have zero target rows. |
| assignment_cycles | assignment_id → assignments, occurrence_key, opens_at, optional scheduled_due_at. Unique assignment/occurrence. Per-person recurrence includes the membership in the stable occurrence key. |
| obligations | cycle_id → assignment_cycles, membership_id → company_memberships, optional reporting_property_id → properties, optional parent_obligation_id → obligations, exactly one course_version_id/path_version_id, due_at, status assigned/completed/exempted/cancelled, optional resolved_at. Unique issuance key across cycle/member/version identity with null-safe equality. |
| enrollments | membership_id → company_memberships, course_version_id → course_versions, optional obligation_id → obligations unique, status, started_at. One elective enrollment per member/version. |
| lesson_progress | enrollment_id → enrollments, lesson_id → lessons, watched_ranges as a PostgreSQL multirange, last_position_ms, optional completed_at. Unique enrollment/lesson. |
| playback_events | enrollment_id → enrollments, lesson_id → lessons, event_key, playback_session_id, start_ms, end_ms, received_at. Unique enrollment/event_key. Apply retention or compaction. |
| assessment_attempts | enrollment_id → enrollments, assessment_id → assessments, attempt_no, status, optional score_bps, optional passed and submitted_at. Unique enrollment/assessment/attempt_no. |
| attempt_questions | attempt_id → assessment_attempts, question_revision_id → question_revisions, ordinal. Unique attempt/ordinal and attempt/revision. |
| attempt_question_options | attempt_question_id → attempt_questions, option_id → question_options, ordinal. Unique question/option and question/ordinal. |
| attempt_responses | PK attempt_question_id/option_id, composite FK to the presented attempt_question_options. Submitted selections are immutable. |
| completions | enrollment_id → enrollments unique, completed_at, evidence_summary |
| certificates | completion_id → completions, serial globally unique, revision, issuer_snapshot, issued_at, optional expires_at, optional revoked_at and reason, optional object_key while PDF is pending. Unique completion/revision and one unrevoked credential per completion. |
| exemptions | obligation_id → obligations unique, approved_by_membership_id → company_memberships, reason, granted_at |
| report_exports | requested_by_membership_id → company_memberships, format, validated filters, as_of, status, optional object_key, expires_at |

## Commercial and operational records

| Relation | Columns and constraints |
|---|---|
| plans | unique plan_key, display_name, entitlement configuration, status |
| billing_accounts | company_id → companies unique, stripe_customer_id unique |
| subscriptions | company_id, billing_account_id → billing_accounts, plan_id → plans, stripe_subscription_id unique, status, current_period_end, seat_quantity. Partial unique for current subscription per tenant. |
| notification_preferences | company_id, membership_id → company_memberships, event_type, channel, enabled. Unique company/member/event/channel. |
| notifications | company_id, membership_id → company_memberships, event_type, dedupe_key, payload, optional read_at. Unique company/member/dedupe_key. |
| notification_deliveries | company_id, notification_id → notifications, channel, status, optional provider_message_id, attempt_count. Unique notification/channel. |
| provider_events | provider, external_id, verified_received_at, minimized payload, status. Unique provider/external_id. Restricted operational schema. |
| outbox_jobs | optional company_id, job_type, idempotency_key unique, validated payload, available_at, status, attempts, optional lease_until and error_code |
| audit_events | optional company_id, optional actor_user_id, event_type, resource_type and ID, result, occurred_at, request_id, redacted metadata. Append-only. |

## Invariants and migration order

- Add `UNIQUE(company_id, id)` to tenant roots and descendants that serve as FK targets. Child FKs use `(company_id, parent_id)`. Use composite same-version FKs or transactional validations for lessons, assessments, attempts and path items where ownership follows a version chain. Test both cross-tenant and cross-version mismatches.
- Keep retired versions readable for eligible historical enrollments, obligations and path references. Validate tenant eligibility when a shared catalog reference is created. For supporting assets, bind each record and storage key to its immutable lesson version after publication.
- Index referencing FK columns plus memberships by user/status, grants by member/property, obligations by company/property/due/status and company/member/status, audit by company/time and job polling by availability/state. Check representative reporting queries with query plans.
- Enforce bounds for durations, thresholds and counts, allowed transitions, restricted role assignment and publication immutability. Prevent scoring against a question revision outside the attempt pool. Lock enrollment/assessment state when starting or submitting an attempt.
- Add Auth links, tenancy, staff, invitations, audit and the outbox in Phase 1, then content and delivery, evidence, compliance/reporting and commercial tables in roadmap order. Phase 2 creates the enrollment table with elective delivery. Phase 4 adds obligation links and their constraints.
- Reserve locale and translation links for future localization. New integration and simulation tables should carry company ownership, immutable version references and restricted vendor identifiers. Keep custom content ownership on course and path roots.
