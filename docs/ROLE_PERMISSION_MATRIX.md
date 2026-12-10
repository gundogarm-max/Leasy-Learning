# Role and permission matrix

All roles are mapped separately through platform grants and company/property/region assignments. Platform operations require verified staff identity and an MFA session. Database RPC and policy checks remain authoritative.

| Capability | Super admin | Content admin | Sales rep | Corporate admin | Regional manager | Property manager | Employee |
|---|---|---|---|---|---|---|---|
| Platform users, lifecycle and audit | Yes | — | — | — | — | — | — |
| Approved temporary support | Read access with case and expiry | — | — | — | — | — | — |
| Content workspace | Yes | Yes | — | — | — | — | — |
| Sales onboarding | Yes | — | Owned accounts | — | — | — | — |
| Company setup and initial property | Support inspection | — | Attribution only | Own company | — | — | — |
| Employee invites | — | — | Initial corporate invite | Own company | — | Assigned properties | — |
| Initial manager invites | — | — | — | Own company | — | — | — |
| Property context | Temporary support | — | — | Own company | Assigned regions and properties | Assigned properties | Own affiliations |
| Personal learning shell and profile | As tenant member | As tenant member | As tenant member | Own | Own | Own | Own |

Future intended grants include property-scoped assignments, evidence, authorized certificates and reports for managers, organization-wide reports for corporate admins, catalog authoring for content admins, personal commission records for sales and configuration for authorized platform staff. Those abilities do not appear as working actions in Phase 1.
