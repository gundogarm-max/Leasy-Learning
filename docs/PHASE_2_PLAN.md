# Phase 2: master administration and course content

**Approved to start:** December 24, 2026. Owner approved after the Phase 1 onboarding and branding walkthrough.
**Status:** In progress. This first increment introduces the catalog database foundation on a feature branch. Do not apply the migration to production until isolated upgrade testing and a release review are complete. The private December 19 technical specification and source manifest remain authoritative inputs for later increments; the new approved branding supersedes its provisional palette.

## Deliverables and exit criteria

| Increment | Scope | Evidence required |
|---|---|---|
| 2A — foundation | Versioned categories, courses, locale versions, modules, lessons, scripts, video metadata, lifecycle evidence, staff-only authoring RPCs | Migration upgrade on an isolated database, staff MFA and tenant isolation tests, no existing rows changed |
| 2B — master content workspace | Replace the planned /admin/content placeholder with protected lists, forms, draft editing and preview; status filters, clear action confirmations, accessible mobile layouts | Verified staff creates a draft, edits/reorders content, submits, requests changes, and reviews an independent author's general course |
| 2C — source intake | Inventory all original training folders, map scripts to lessons, locales, roles and categories; track source ownership, editorial review and filming status | Source register reconciles to actual files; any missing folder or unknown jurisdiction is flagged, never fabricated |
| 2D — compliance review | Agree qualified reviewer authority, review evidence and applicable jurisdictions; add approved expert gate and review evidence | Regulated content cannot be approved or published without the validated evidence; no legal accreditation assertions |
| 2E — publication controls | Complete version workflow, new revision cloning, archive, audit trail, read-only published preview and role checks | Approved version cannot be rewritten; one active publication per course/locale; historical material persists |
| 2F — acceptance | Isolated staging verification, mobile and desktop review, regression checks and owner sign-off | No automatic production email or tenant mutation; Phase 2 sign-off required before Phase 3 |

## First increment decisions

- Use the Phase 1 content-admin and super-admin staff grants and AAL2 MFA; verified email also required. All catalog reads are restricted to those staff. Tenant access (even for published records) is intentionally withheld until Phase 4 entitlement integration.
- Use normalized stable course identities and sequential version numbers per locale. One published version per course and locale. For this increment later revisions are new drafts, not cloned; editing titles/order, removing draft items and cloning are planned for the workspace increment.
- Draft -> review requires a script for every lesson and at least one lesson per module. Review -> draft records rework; review -> approved requires an independent staff reviewer who has never edited the current version; approved -> published -> archived. Approved/published source fields cannot be edited through application RPCs. Archiving retains the content. Publication here is a catalog lifecycle state, not learner visibility or video playback.
- Regulated content needs jurisdiction tags and cannot advance beyond review until a qualified expert-review evidence policy is defined and implemented. The regulated flag requires editorial classification; there is no automated legal determination.
- Video references, transcripts, captions and downloads are draft metadata only. General approval/publication requires all lessons to have ready media metadata (measured duration, rights confirmation, verified captions and transcript); this is an internal readiness assertion, not provider verification. Qualified review evidence, references, quiz drafts, import batches, optimistic editing revisions and snapshot digests remain planned in 2B–2E. No provider access, public playback, signed URL, or video upload is implemented. Store non-secret identifiers, not credentials or expiring URLs. Employee progress and assessments remain in Phases 4 and 5.

See [the source intake status](PHASE_2_SOURCE_INVENTORY.md). No production migrations, scripts, customer records or invitation actions are part of this first increment.

## 2B implementation decisions

- Optional multiple-choice knowledge checks are authorable before production videos exist. Placement can be end of course, end of an individual lesson video, or a timed pause in that video; zero questions is valid. Question timing is validated against verified video duration at approval. Delivery, playback pause/resume, learner feedback and scoring are later-phase work, not present in this editor.
- Staff-only catalog workspace at /admin/content: list/filter, editable drafts, module and lesson order, script and video metadata, question editing/order, and lifecycle decisions. Published and submitted content is read-only; all mutations use the draft lock and RPCs. No source content or generated course data seeded.
- Video-first learner experience should minimize navigation, use a focused player and concise inline knowledge checks, and resume directly after an answer. No forced quiz on lessons without questions. No provider chosen or upload enabled.
- Remaining: revision cloning and optimistic edit conflict checks, authenticated staging and mobile verification, source intake, regulated approval evidence, learner player and scoring.

## 2B learner-experience preview (owner approved)

- Staff can preview a saved course version using the same ordered modules, lessons and optional questions: timed pause, simultaneous questions in authored order, end-of-video and end-of-course. It automatically resumes the same simulated video after a timed knowledge check and omits empty checks.
- Public /demo/lesson is deliberately fictional, noindex and independent of the database. It provides a reproducible desktop/mobile UI walkthrough with absolutely no private catalog, employee records, real video, or recorded answers.
- Both previews use a local simulated clock and a preview-only checkpoint control. Unknown video durations are visibly estimated; invalid known cues produce a staff-visible warning and are omitted from the preview. The actual learner player, entitlement, secure media, progress persistence, captions and assessment rules are later-phase deliverables. No migration or external provider access is added for this increment.
- Acceptance: pure flow tests plus browser tests for mobile, pause/feedback/resume, optional placement, restart and anonymous access protection. Authenticated catalog preview verification still requires isolated staging.

## 2C infrastructure-first increment
Owner confirmed actual content and videos may evolve independently of software. See [content infrastructure](CONTENT_INFRASTRUCTURE.md): browser-only CSV intake validation, disabled signed-upload adapter and private document scope policy. Persisted import, media reservation ledger, tenant-specific knowledge library, browser recording, provider activation and isolated staging remain separate acceptance gates. No curriculum content imported and no production provider changes.

- Owner confirmed no account-tier updates. Added local-only video preparation to the catalog and standalone local demo (screen/camera with optional microphone and explicit consent, video selection, preview/download/discard). No provider setup or production changes. Company sharing, authorization, real-device verification and persisted uploads remain open.
