# MeraMohalla

> **Report it. Track it. Fix it.** A civic reporting and transparency platform for Karachi.

MeraMohalla lets Karachi residents report civic problems—snatching, theft, broken roads, dead streetlights, open manholes, garbage, and water/sewage issues—in **Roman Urdu or English**. An AI triage agent categorizes and sanitizes each report, checks for duplicates within 200 m via PostGIS, nearby citizens confirm it, admins, area councilors, and department officers update its status from the Admin Panel, and everyone sees progress live on the map and scorecard.

> **Not an emergency service.** For emergencies in Karachi, call Police on **15**.  
> Staff accounts (admin / councilor / officer) are **assigned by an admin** — they cannot be self-selected at sign-up.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, `proxy.ts`), Node.js 22+, `"type": "module"`
- **AI Agents:** Vercel AI SDK 7 (`ai`, `ToolLoopAgent`, `Output.object`, `createAgentUIStreamResponse`), `@ai-sdk/react` (`useChat`), Gemini via `@ai-sdk/google` / `@ai-sdk/google-vertex`
- **Database & Backend Services:** Supabase Postgres + PostGIS, Auth (Anonymous + Email/Password), Private Storage (`report-photos`), Realtime (`public.issues`)
- **Map & UI:** Leaflet + `react-leaflet` + OpenStreetMap tiles, Tailwind CSS v4
- **Structure & design:** follows the Vizara project — `app/theme.css` design tokens (ink/teal-dark/cloud/saffron), Bricolage Grotesque + Figtree public fonts, DM Sans + Manrope admin theme, shared primitives in `app/ui/`, screen components in their `app/<screen>/` folders, server-seeded pages with SWR revalidation for staff data

---

## Local Setup

1. **Install dependencies** (Node.js 22+):
   ```bash
   npm install
   ```

2. **Configure Supabase**:
   - Create a Supabase project.
   - Enable **Anonymous Sign-Ins** under **Authentication → Sign In / Providers**.
   - Run `supabase/migrations/20261225000001_initial_schema.sql` in the SQL Editor.
   - Run `supabase/migrations/20261230000002_admin_roles.sql` in the SQL Editor (adds admin/councilor roles + councilor area assignment).
   - Run `supabase/seed.sql` in the SQL Editor to load 30 realistic Karachi demo issues (`is_demo = true`, including 4 SQL Police + Power hotspot pairs).
   - **First admin (once):** create a normal account on the website (`/auth`) with your email, then promote it in the SQL Editor:
     ```sql
     update public.profiles
     set role = 'admin', display_name = 'Your Name'
     where id = (select id from auth.users where email = 'you@example.com');
     ```
   - After that, assign everyone else inside **`/admin` → Team & Area Assignments**: councilors get an assigned area (they only see/update that area), officers get a department. Councilors/officers first create a normal resident account, then the admin upgrades their role.

3. **Environment variables**:
   Copy `.env.example` to `.env.local` and fill in:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_SECRET_KEY=sb_secret_...
   GOOGLE_VERTEX_API_KEY=...
   GEMINI_MODEL=gemini-3.5-flash
   ```
   - Uses a free Google AI Studio Gemini API key by default. To route through Google Cloud Vertex AI instead, also set `USE_VERTEX_AI=true` (or `GOOGLE_VERTEX_PROJECT`).

4. **Run locally**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (or check `/api/health`).

---

## Admin Panel (`/admin`)

Staff sign in at **`/admin`** (also linked in the header/footer on every device; old `/dashboard` redirects there):

- **Admin** — all Karachi issues, open-by-area overview, status stamps, private photo evidence, and **Team & Area Assignments** to promote councilors/officers.
- **Area Councilor** — only their assigned area's queue (enforced server-side), exact issue location with Google Maps directions, status stamps + public notes for their area.
- **Department Officer** — issue queue filtered by their department, status stamps + public notes.

Public sign-up always creates a resident account. Staff roles are assigned, never self-selected.

---

## Deploying to Vercel

1. Push the repository to GitHub (`.env.local` is gitignored).
2. Import the repo in Vercel and add all environment variables from `.env.local`.
3. Deploy — Next.js 16 `proxy.ts`, API routes, streaming chat, and Leaflet map run seamlessly with zero separate backend.

---

## 2-Minute Demo Script

1. Open `/` — show the live Karachi map, filters, and 4 **Priority: police + power** hotspot zones; note the **Demo dataset active** banner.
2. Open `/report` on a phone — sign in anonymously in one tap and submit `"Gulshan block 5 mein street light 2 hafte se band hai"` (or `"Yahan khula manhole hai, bachay girr sakte hain"`).
3. Show the new pin appearing live on `/` via Realtime and prioritized in `/admin`.
4. Confirm the issue from two additional incognito/mobile sessions on `/issues/[id]` — watch it auto-promote to **Confirmed** at 3.
5. Sign in as an admin/councilor/officer on `/admin`, add a public note, and stamp **Fixed** — watch `/` and `/scorecard` update live.
6. Open `/assistant` ("Ask MeraMohalla") and ask `"What is open in Gulshan-e-Iqbal?"` or `"Saddar mein kya maslay open hain?"`.
