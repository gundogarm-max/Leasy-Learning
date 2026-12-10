# Product requirements

## Purpose and users

Leasy Learning is a B2B training and compliance platform for US multifamily residential operators. It gives employees a clear training queue, managers a property-level view of overdue requirements, and corporate leaders records they can use to demonstrate completed training.

| User | Primary job |
|---|---|
| Platform super administrator | Operate the service, administer platform staff, investigate service incidents and manage tenant lifecycle |
| Content administrator | Build, preview, publish and retire platform courses and learning paths |
| Sales representative | Qualify prospects, track opportunities and onboard new companies |
| Client corporate administrator | Configure company, properties, roles, assignments, reporting and billing |
| Regional manager | Coordinate training and view results across explicitly assigned properties |
| Property manager | Invite staff, assign training and track compliance at assigned properties |
| Employee | Complete training, track progress and retrieve credentials |

## Product requirements

| ID | Module | Required behavior |
|---|---|---|
| PR-01 | Master administration | Provision, activate, suspend and archive tenants. Manage platform staff roles, view service health and review administrative audit records. Sensitive support access is time-limited and audited. |
| PR-02 | Clients and properties | Create a company, configure its timezone and settings, and create or archive properties. Grant access to one or multiple properties, and preserve historical attribution after staff transfers. |
| PR-03 | Employee management | Send, resend and revoke invitations. Accept an invitation into the intended tenant and role after verifying email. Deactivate access while preserving training records. Show roster, property affiliations, assignment status and relevant dates. |
| PR-04 | Sales CRM | Track owned accounts, contacts, opportunities, activity and stages from lead to won or lost. Convert a won opportunity once into a company with an initial corporate admin invite. Preserve the conversion link and onboarding status. |
| PR-05 | Content management | Create courses and ordered learning paths. Support draft, preview, publish and retire, with immutable published versions. Include Leasing and Sales, Fair Housing, Property Management, Maintenance, Customer Service, Safety and Compliance, and Leadership and Professional Development. |
| PR-06 | Video learning | Surface assigned and available training, due dates and resume positions. Play multiple lessons with captions, supporting documents and knowledge reviews. Record qualifying watch progress, resume reliably, and provide clear recovery for playback failures. |
| PR-07 | Assessment | Use question banks, per-attempt randomized selection, configurable passing scores and retake rules. Show grades and next steps. Staff reporting exposes outcomes within their scope. Knowledge reviews are formative and can give explanations. |
| PR-08 | Certification | Issue a downloadable PDF after all eligible requirements are satisfied. Store issuer, version, completion date and expiry when configured. Support authorized revocation and reissue with history and a clear display state. |
| PR-09 | Assignments and paths | Assign a course or path to individuals, properties or the entire company within the actor's scope. Define due dates and recurrence. Preserve past cycles and due dates. Display a path's ordered courses and aggregate progress. |
| PR-10 | Compliance | Show required, due soon, overdue, completed, expired and exempted obligations, with property and date filters. Exemptions require a reason and audit entry. Preserve prior cycles and record the date used to evaluate an exported result. |
| PR-11 | Reporting | Show assigned, completed, on-time and overdue counts. Filter by tenant-scoped property, training and date. Export authorized data with the same filters and an as-of timestamp. |
| PR-12 | Subscription | Show plan, seat usage, subscription state and billing history. Corporate administrators reach Stripe-hosted checkout and billing management. Apply entitlements from verified billing state. |
| PR-13 | Notifications | Show in-app notifications and send email for invitations, assignments, deadline reminders, expiring credentials and completion where configured. Retry transient failures, deduplicate and expose preferences for optional reminders. |

## Workflow rules

- A sales conversion leaves a company pending until its corporate admin accepts. The admin adds properties and invites managers and staff. A person may belong to several companies and chooses a company explicitly after sign-in.
- An assignment resolves its target population into individual obligations. Property transfers leave existing obligations and their reporting attribution intact. Each recurrence creates a separate cycle and uses the then-published course or path version. Each path version pins its constituent course versions. In-progress records remain bound to their original content.
- The learner resumes at the last saved position. Completion checks the configured watch threshold, required reviews, assessments and any other published requirements. The server computes grades, checks retake eligibility and records attempts before issuing credentials.
- For the selected due-date cohort, completion rate is completed required obligations divided by all required obligations. On-time rate uses the same denominator and counts completions at or before the due timestamp. Exempted and cancelled obligations are excluded and reported separately. An empty denominator displays an em dash. Each obligation has one reporting property or a company-level bucket.
- Dashboard and email copy identifies deadlines in the company's configured timezone and shows the timezone when relevant. Events and historical snapshots store UTC instants.
- Course content owners review Fair Housing and safety materials before publication. Documents, video captions, quizzes, certificates and critical workflows have accessible equivalents or accessible rendering.

## Proposed outcome measures

Track invite acceptance within seven days, first assignment completion within 30 days, on-time compliance by obligation cohort, assessment completion and time from sales conversion to first assignment. Validate pilot targets against observed baselines. Design for WCAG 2.2 AA and prepare a load baseline of 100 concurrent learner sessions and 10,000 active employees in a tenant before pilot expansion.

## Open product decisions

| Decision | Proposed assumption | Resolve by |
|---|---|---|
| Multiple properties and regional rights | Explicit property grants, with one reporting property per obligation. Regional managers can assign and report within scope, while corporate admins own delegation. | Phase 1 schema |
| Vendor and staff access | Corporate roles manage company data. Platform personnel use case-based access to company records. Require MFA for platform staff. | Phase 1 authorization |
| Identity and invitations | Email-first sign-in, email-bound expiring invitations, optional customer SSO in a later release. | Phase 1 auth |
| Retention and deletion | Establish contractual schedules before pilot. Keep compliance history through staff deactivation, and define lawful export, deletion and backup expiry separately. | Phase 1 policy design, final before pilot |
| Publication and custom content | Only platform content at launch. Keep tenant ownership in schema for future tenant-authored courses. New versions apply to new obligations. | Phase 2 |
| Media and lesson completion | Pick a signed-playback provider with caption support. Propose 90% unique watch coverage by default, configurable by lesson. | Phase 2 procurement |
| Test and certificate policy | Propose 80% passing score and three attempts by default. Expiry, cooldown and issuance are course-configurable. Certificate verification is authenticated unless public verification is approved. | Phase 3 |
| Recurrence, timezone and transfers | Fixed-calendar and completion-relative schedules. Corporate approval for exemptions. Track reporting property at assignment time. Confirm handling of late hires, transferred staff and missed cycles. | Phase 4 |
| CRM ownership and imports | One assigned sales owner per account and opportunity. Corporate roster starts with invitations. Confirm bulk import and CRM integration during pilot planning. | Phase 1 |
| Pricing and delinquency | Per active seat, with commercial terms and grace period to confirm. Preserve administrative access to billing and applicable records. | Phase 5 |
| Legal and accessibility obligations | Content review, applicable privacy terms, evidence retention and assessment accommodations require operator and legal input. | Before pilot |

Future product scope includes AI training simulations, multilingual variants, SSO and provisioning, enterprise integrations and client-authored content.
