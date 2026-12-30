<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Vizara structure (adopted 2026-12-30)

MeraMohalla follows the Vizara project (github.com/hamzaahmed987/Vizara) for structure and
approaches. The product, features, routes and database stay MeraMohalla's; how code is built
follows Vizara. When the two differ and Vizara's way is better, change MeraMohalla.

- **Styling:** Tailwind v4 utilities. Colours, fonts, radii and shadows are tokens in
  `app/theme.css` (the only stylesheet); add a token there instead of hard-coding a colour
  twice (no raw hex in components). Shared pieces (Button, Chip, Notice, field styles,
  PageHeader) live in `app/ui/`. Public fonts Bricolage Grotesque + Figtree via `next/font`;
  admin uses `.admin-theme` (DM Sans + Manrope) from `app/admin/layout.tsx`.
- **Clean UI:** neat and understandable, never filled-up. Simple header, one stat strip,
  tabs instead of long stacked panels, remove redundant sections.
- **Data fetching:** pages are Server Components; seed the first screen on the server and
  pass data to the client view. Independent queries run with `Promise.all`. Lists select
  only the columns a row shows, with a bounded row count. Writes go through route handlers
  that verify session and role on the server; never rely on UI hiding.
- **UX:** server first, `"use client"` only on the smallest interactive leaf. One pane at a
  time on phones (list, then detail with a back bar). Status always has a text label, never
  colour alone. 44px touch targets, visible focus rings, `prefers-reduced-motion` respected,
  text 12px or larger, no horizontal page scroll.
- **Errors:** every failure a person can meet shows a short, friendly message in the UI.
  Nothing raw reaches the screen: no stack traces, provider error text, or endless spinners.
- **Check before finishing:** `npm run lint`, `npm run typecheck`, production `npm run build`,
  then verify the live routes after deploy.
