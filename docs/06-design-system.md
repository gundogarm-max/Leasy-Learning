# UI design system

Use a warm, restrained employee experience with editorial course imagery and a bright, structured management workspace. Keep high-frequency tasks such as Resume training, Invite employee and Assign training prominent. Display labels and help text when they support a decision or action.

## Foundations

| Token | Proposed value |
|---|---|
| Canvas / surface / subtle background | `#F6F7F9` / `#FFFFFF` / `#EEF1F5` |
| Text / muted text | `#172033` / `#4B566B` |
| Brand / hover / focus | `#145B50` / `#104940` / `#126DCE` |
| Success / warning / danger / info | `#166534` / `#854D0E` / `#991B1B` / `#1E40AF` on corresponding pale backgrounds |
| Border | `#D8DFE8` for separators, with higher-contrast borders for controls where required |
| Typography | Inter with system fallback. Body 16/24, secondary 14/20, headings 24/32 to 40/48. Use tabular numerals for metrics. |
| Spacing and corners | Spacing 4/8/12/16/24/32/48 px. Radius 8 px for controls, 12 px for panels and 16 px for learner cards. |
| Breakpoints | Mobile first. Adapt navigation at 768 px and expand management sidebar at 1024 px. |

Define semantic CSS custom properties and map them into Tailwind utilities. Validate text and control contrast for default, hover, focus and selected states. Respect reduced-motion settings.

## Components and patterns

- **Shared shell** provides a skip link, scoped navigation, tenant switcher, breadcrumbs where helpful, notifications and account actions. Mobile navigation opens as a keyboard-accessible sheet. Company and property scope are visible on management pages.
- **Learner shell** offers Continue learning, assigned training and category rows. Course cards include title, category, progress and due date where applicable. Use responsive image crops and descriptive text. The lesson player pairs a caption-enabled player with an ordered playlist, resources and a resume affordance. Captions and accessible controls remain available at narrow widths.
- **Management shell** provides an action header, filter bar, summary metrics, status legend when needed and drill-down lists. Tables support semantic headers, pagination and scoped selection. At narrow widths, use labeled list views or deliberate horizontal scrolling for comparative data. Charts have equivalent data tables.
- **Assessment pattern** uses labeled answer groups, a question navigator, validation summary and a clear submit action. Move focus to the first error or results heading after transitions. Attempt state survives navigation or reload within the active attempt.
- **Reusable controls** include Button, Input, Select, Checkbox, Dialog, Sheet, Tabs, Tooltip, Badge, DataTable, Pagination, Progress, EmptyState and Alert. Reuse shadcn/ui interaction primitives and add domain components such as CourseCard, StatusBadge and CertificateCard.
- **System states** cover initial loading, no data, no filter matches, recoverable errors, pending changes, saved changes, restricted access and pending exports. Status combines text with an icon or shape where helpful. Use live announcements for asynchronous feedback while keeping action-relevant messages inline.

Target WCAG 2.2 AA. Verify keyboard navigation, visible focus, screen-reader names and landmarks, modal focus return, layout at 320 CSS pixels, zoom, contrast and captions. Use 44 px targets for primary touch interactions where feasible. Document component states in a shared catalog before pilot.
