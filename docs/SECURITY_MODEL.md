# Security model

Supabase Auth owns passwords, email verification and recovery. The application uses PKCE, safe relative return paths, server-side user verification and secure refresh cookies. Sensitive pages carry private no-store and no-referrer headers. Public sign-in, registration and recovery requests use a service-only distributed email bucket in PostgreSQL in addition to Supabase Auth rate limits. Configure CAPTCHA and deployment-edge rate limits for production abuse resistance.

All tenant records have explicit ownership or a constrained tenant relationship. RLS is deny-by-default. User requests run with user credentials. Privileged writes use role-validating transactional RPCs with pinned search paths, scoped grants and no direct client write rights. The verified user can activate only a fresh self-registration tenant or redeem an email-bound invitation. Platform and company grants are separate. Staff require MFA. Time-boxed support requires independent approval.

Invitations retain SHA-256 digests, expiry, state, intended role and property. Replays and wrong recipients fail. The private job worker generates deterministic invitation signatures with a server secret, leases jobs and uses a Resend idempotency key. Neither SMTP nor provider secrets belong in browser configuration. Treat session and invitation URLs as sensitive in infrastructure telemetry.

Audit records cover privilege changes, invitations, onboarding, company lifecycle and scoped support. Events omit passwords, answer data and raw tokens. Use scoped retention and backup policies. No production accounts are seeded. Test fixtures run in isolated PostgreSQL and use fictional identities.

Review CSP, penetration testing, provider rate limits, retention, restore and incident response in the launch review. Phase 1 security verification is tracked in [the completion report](PHASE_1_COMPLETION.md).
