# Application route map

Patterns use Next.js dynamic segment syntax. Tenant pages share `/app/[companySlug]`; the table uses paths relative to that prefix. Company switching validates current membership. Direct URLs and mutations require the same capability as their page. Return 404 for resources outside the viewer's scope and 403 for insufficient capabilities on an otherwise visible resource. Preserve a validated relative destination through sign-in.

## Public and account

| Path | Behavior |
|---|---|
| `/`, `/privacy`, `/terms`, `/accessibility` | Product entry and policy information |
| `/sign-in`, `/auth/callback`, `/forgot-password`, `/reset-password` | Session entry and recovery |
| `/invite/accept` | Validate and redeem invitation after identity verification |
| `/app` | Choose an authorized company or enter the sole active company |
| `/account`, `/account/security` | Profile and account security |
| `/access-denied` | Explain missing or inactive access and provide a way back |

## Tenant pages

| Relative path | Behavior and audience |
|---|---|
| `/`, `/learn`, `/learn/assignments`, `/learn/catalog` | Company entry, learner home, assigned obligations and searchable catalog |
| `/learn/courses/[courseVersionId]`, `/learn/enrollments/[enrollmentId]/lessons/[lessonId]` | Eligible course details and owned lesson player |
| `/learn/enrollments/[enrollmentId]/assessments/[assessmentId]`, `/learn/attempts/[attemptId]`, `/learn/attempts/[attemptId]/results` | Rules, active attempt and submitted result |
| `/learn/paths/[pathVersionId]`, `/learn/history`, `/learn/certificates`, `/learn/certificates/[certificateId]` | Path progress, completion history and credential detail |
| `/notifications`, `/settings/notifications` | Own inbox and preferences |
| `/manage`, `/manage/properties`, `/manage/properties/[propertyId]` | Manager overview, scoped properties and property detail |
| `/manage/properties/new`, `/manage/properties/[propertyId]/edit` | Corporate property operations |
| `/manage/people`, `/manage/people/[membershipId]`, `/manage/invitations`, `/manage/invitations/new` | Scoped roster and eligible invite operations |
| `/manage/roles`, `/manage/settings`, `/manage/audit` | Corporate role delegation, company settings and audit |
| `/manage/assignments`, `/manage/assignments/new`, `/manage/assignments/[assignmentId]` | Scoped rule list, creation, details and cycle history |
| `/manage/compliance`, `/manage/compliance/obligations/[obligationId]` | Due status and evidence, including corporate exemption action |
| `/manage/certificates`, `/manage/certificates/[certificateId]` | Scoped credentials and corporate revocation or reissue |
| `/manage/reports`, `/manage/reports/exports`, `/manage/reports/exports/[exportId]` | Scoped filters, export history and job detail |
| `/manage/billing`, `/manage/billing/return` | Corporate plan, invoices and provider return status |

## Staff pages

| Path | Behavior and audience |
|---|---|
| `/platform`, `/platform/staff`, `/platform/companies`, `/platform/companies/[companyId]` | Staff home and super admin operations |
| `/platform/audit`, `/platform/support`, `/platform/support/[grantId]`, `/platform/jobs` | Super admin audit, grant workflow and job health |
| `/platform/crm`, `/platform/crm/accounts/new`, `/platform/crm/accounts/[accountId]` | Sales accounts, contact details and sales pipeline |
| `/platform/crm/opportunities/new`, `/platform/crm/opportunities/[opportunityId]`, `/platform/crm/opportunities/[opportunityId]/onboard` | Owned opportunities, activities and tenant conversion |
| `/platform/content`, `/platform/content/categories`, `/platform/content/courses/new`, `/platform/content/courses/[courseId]` | Catalog overview and course lifecycle |
| `/platform/content/courses/[courseId]/versions/[versionId]`, `/platform/content/courses/[courseId]/versions/[versionId]/preview` | Version editor for lessons, assets and assessment configuration, plus preview |
| `/platform/content/courses/[courseId]/question-banks`, `/platform/content/paths/new`, `/platform/content/paths/[pathId]`, `/platform/content/paths/[pathId]/versions/[versionId]` | Question and path editing and publication |

## HTTP boundaries

| Method and path | Authorization and purpose |
|---|---|
| `POST /api/tenants/[companySlug]/learning/playback` | Active learner, entitled enrollment and visible lesson. Issue playback token. |
| `POST /api/tenants/[companySlug]/learning/progress` | Same learner and signed playback session. Accept bounded, deduplicated progress. |
| `GET /api/tenants/[companySlug]/downloads/[kind]/[id]` | Allowlisted kind resource/certificate/export. Resolve record and scope before signing. |
| `POST /api/webhooks/stripe`, `POST /api/webhooks/resend` | Verify signature and deduplicate provider event. |
| `GET /api/internal/jobs/dispatch` | Scheduler-authenticated bounded job dispatch. Responses prevent caching. |
| `GET /api/health/live` | Return minimal process health. |

Remaining application mutations use server actions with an operation-specific capability, including invitation acceptance, tenant switching, publish, assessment start and submit, checkout and billing portal creation. Validate action inputs and origin, and reauthorize reads and writes independently.
