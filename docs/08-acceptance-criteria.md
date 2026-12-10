# Phase acceptance criteria

Evidence for each phase includes linked CI results, migration results where applicable and a walkthrough of the affected workflows. Run new tenant-owned features against at least two companies with overlapping data labels and at least two properties in one company.

## Phase 1

- CI passes lint, strict type checks, unit and migration tests. A clean environment can apply all migrations, load fixtures and run the Auth and onboarding walkthrough.
- A sales rep can convert an owned opportunity into one pending tenant and invite its initial admin. Repeated or concurrent conversion returns the same tenant, with a single active invitation for the intended email. A second sales rep is denied the owned opportunity.
- The invited admin can verify identity and activate the company. Wrong-email, expired, revoked and reused tokens fail. The admin can create properties and delegate roles. The last active corporate admin and super admin are protected.
- A property manager can invite staff to a granted property. A regional manager can access only assigned properties. A deactivated member loses access on the next protected request.
- Tests exercise page and direct database access for all seven roles, cross-tenant and same-tenant wrong-property access, composite FK mismatches and support-grant scope and expiry. Privilege changes and denied support access are auditable.

## Phase 2

- Publish a course with multiple videos, captions and a supporting resource. The draft is visible in authorized preview. Published content is immutable and existing enrollment remains pinned after a new version publishes.
- A learner can find a course, enroll, play it with captions, and resume at the saved position after reloading. An unauthorized viewer cannot receive a playback token or document URL.
- Replay of a progress event does not increase watched coverage. Seeking past unwatched segments does not satisfy the required coverage. Expired tokens renew after a valid entitlement check.

## Phase 3

- Formative reviews show feedback. A graded attempt persists its question and option order across reloads. Network responses exclude answer keys before submission.
- Grade calculations pass threshold-boundary tests. Concurrent submissions record one result. Attempts at the configured cap or during cooldown are denied.
- The completion transaction requires all versioned conditions. Replayed completion requests create one certificate. The entitled learner can download a readable PDF. Corporate revocation and reissue preserve credential history.

## Phase 4

- Authorized managers can assign a course and an ordered path within scope. The employee sees due dates and progress, and the path completes once required children are satisfied.
- Repeated schedule execution creates one issuance per occurrence. Tests cover fixed and completion-relative recurrences, daylight-saving changes and preservation of history after transfers.
- Corporate exemption requires a reason and audit record. A known fixture yields the expected dashboard and export metrics with matching filters and timestamps. Cross-property export requests are denied and revoked access prevents later downloads.
- Invitation, assignment and due notifications are delivered once per configured channel after simulated retry. Optional notification preferences suppress the corresponding optional messages.

## Phase 5

- Authorized corporate admins can complete Stripe sandbox checkout and use the hosted billing portal. Seat usage follows the approved active-seat definition.
- Forged webhook events fail. Duplicate and reordered events converge to current provider state. Tests cover plan changes, grace periods, cancellation and server-side enforcement with preserved billing access.
- Operators can see and reconcile failed deliveries and billing events through authorized tooling.

## Phase 6

- Two pilot tenants complete onboarding, training, certification, compliance and billing flows using documented support steps.
- Validate WCAG 2.2 AA with keyboard and screen-reader walkthroughs and automated checks at desktop and narrow widths. Resolve critical accessibility, security and workflow findings before launch.
- Test scoped queries and progress writes under the agreed workload. Record measured latency and any approved exceptions. Restore an isolated backup and measure recovery against approved objectives.
- Complete privacy, retention, content and operational reviews. Release owner signs off on runbooks, alert routing and rollback readiness.
