# Design system

The approved Leasy identity (December 24, 2026) uses the lowercase wordmark and geometric building icon. The approved outlined SVGs live in `public/brand/` with a dark and light version, standalone mark and PNG for email clients. The favicon is generated from the icon. Tokens are defined in `src/app/globals.css`. The system uses Tailwind and source-owned shadcn-style components built with Radix Slot and Class Variance Authority.

| Token | Value |
|---|---|
| Electric violet (primary) | `#7945F5` |
| Midnight navy | `#061139` |
| Deep navy | `#0C2452` |
| Digital blue | `#397CFF` |
| Page and surface | `#F5F7FC` and `#FFFFFF` |
| Primary and secondary type | `#172033` and `#64748B` |
| Focus | `#397CFF` with visible outline |

Use Inter when available with a modern system sans-serif fallback. Forms use persistent labels and the shared button. Workspaces use a responsive sidebar, context switcher, account link, notification placeholder, status notices, breadcrumb and cards. Provide visible focus, skip links, short labels and status messages independent of color. Use white wordmark and high-contrast navigation on midnight navy; use the navy wordmark on light backgrounds. Maintain semantic green and red for success and errors. The approved tagline is “From onboarding to ongoing.” Assess contrast, zoom, keyboard access and mobile navigation as modules expand.
