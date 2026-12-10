# Route map

| Area | Canonical routes | Phase 1 behavior |
|---|---|---|
| Public | `/`, `/about`, `/courses`, `/pricing`, `/contact` | Public information and trial registration |
| Auth | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/accept-invitation`, `/auth/callback` | Password login, verification, recovery and redemptions |
| Platform | `/admin`, `/admin/companies`, `/admin/users`, `/admin/sales`, `/admin/content`, `/admin/settings`, `/admin/audit-logs` | Protected shell, basic company/staff/audit links and future content state |
| Sales | `/sales`, `/sales/leads`, `/sales/clients`, `/sales/proposals`, `/sales/commissions` | Scoped workspace and sales-assisted onboarding entry |
| Management | `/manage`, `/manage/company`, `/manage/regions`, `/manage/properties`, `/manage/employees`, `/manage/training`, `/manage/reports`, `/manage/billing`, `/manage/settings` | Company context, property scope, company setup and future module states |
| Learning | `/learn`, `/learn/library`, `/learn/assigned`, `/learn/progress`, `/learn/certificates`, `/learn/profile` | Protected shell and personal profile editing |
| Onboarding | `/onboarding`, `/onboarding/company`, `/onboarding/properties`, `/onboarding/team` | Activation, saved company details, first property and initial team invitations |
| Account routing | `/app`, `/app/[companySlug]`, `/account`, `/account/security`, `/access-denied` | Company switching, role routing, profile, staff MFA and authorization responses |
| Services | `GET /api/health/live`, `GET /api/internal/jobs/dispatch` | Liveness and secret-authenticated expiry/delivery |
| Compatibility | `/sign-in`, `/invite/accept`, `/platform/…`, `/app/[companySlug]/manage/…` | Legacy entry points and scoped onboarding/admin components |

Canonical tenant routes accept a company context and, where applicable, a permitted property. Server authorization and RLS check both before data is returned.
