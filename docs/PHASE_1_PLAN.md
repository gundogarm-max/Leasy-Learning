# Phase 1 implementation plan

The workspace contains a Next.js and Supabase scaffold, proven RLS fixtures, email-link login, invitation delivery and preliminary staff and tenant shells. Git metadata has no usable checkout. Preserve the existing migration as a baseline and extend it with a forward migration. Search for the reported script library before making assumptions about its contents.

1. Add password and verification flows, secure registration, persistent onboarding, trial lifecycle, tenant organization and historical seat records.
2. Expose the requested public and protected routes, with explicit future-module states. Retain the scoped company switching infrastructure.
3. Apply the provisional tokens and shared UI patterns. Add test commands, permanent documentation and an evidence-based completion checklist.
4. Run database, UI, build and static checks. Use development-only authentication services when available.

The revised eight-phase roadmap supersedes the six-phase draft. The existing extensive CRM and management pages predate this specification. Keep their code and expose only the minimum onboarding functionality at the new canonical entry points. The existing platform staff MFA remains an implementation choice. The Cloud environment has no configured Supabase or Resend credentials. The full local Supabase image previously exceeded Docker storage. Verify lightweight alternatives without contacting real recipients. Billing, commissions and the course engine remain future work.
