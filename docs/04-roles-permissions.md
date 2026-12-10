# Roles and permissions

A user may hold multiple grants. Resolve applicable permissions from current active grants at request time. Platform grants and tenant grants are evaluated in their respective contexts. Employee capabilities also apply to tenant managers for their own training when they have a learner membership.

| Capability | Super admin | Content admin | Sales rep | Corporate admin | Regional manager | Property manager | Employee |
|---|---|---|---|---|---|---|---|
| Platform staff and tenant lifecycle | All | — | Convert owned opportunity and view onboarding state | — | — | — | — |
| Sales CRM | All | — | Owned accounts and opportunities | — | — | — | — |
| Create, publish, retire platform catalog | All | All | — | — | — | — | — |
| Read eligible published catalog | Platform preview | Platform preview | — | Company | Granted properties | Granted properties | Eligible catalog |
| Configure company and billing | Support grant for permitted actions | — | — | Company | — | — | — |
| Create or archive property | Support grant for permitted actions | — | — | Company | — | — | — |
| Read property and roster | Support grant | — | — | Company | Granted properties | Granted properties | Own affiliation |
| Invite employee | Support grant for permitted actions | — | Initial corporate admin via conversion only | Company | — | Granted properties | — |
| Revoke employee invitation or remove affiliation | Support grant for permitted actions | — | — | Company | — | Granted properties | — |
| Delegate manager or corporate roles, deactivate member | Support grant for permitted actions | — | — | Company | — | — | — |
| Create assignments | Support grant for permitted actions | — | — | Company | Granted properties | Granted properties | — |
| View compliance, results and export | Support grant | — | — | Company | Granted properties | Granted properties | Own records |
| Grant exemptions or revoke credentials | Support grant for permitted actions | — | — | Company | — | — | — |
| Access learning, scores and credential downloads | Support scope if needed | Preview fixtures | — | Own as learner | Own as learner | Own as learner | Own |
| Read audit records | Platform plus scoped support | Own content activity | Own CRM activity | Company | — | — | — |

A dash means the role provides no grant. Property-scoped mutations require every selected target to be in scope, including the property of an individually targeted assignment. Property access to historical reports follows the recorded reporting property and the viewer's current grant. A property manager can remove an employee's affiliation at their own property, with other affiliations and company membership preserved. The system blocks removal of the last active corporate administrator and last active super administrator. Initial corporate creation, acceptance and privilege changes are audited. A person with a corporate grant may exercise company-wide permissions even when another grant is property-scoped.

Support access requires independent approval, an expiry, explicit capabilities and an audit record. Read-only access is the default. Future integrations and background workers use purpose-specific service principals. Billing updates and learning state changes still require the corresponding domain checks.
