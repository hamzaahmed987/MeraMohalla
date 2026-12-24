# MeraMohalla

> **Report it. Track it. Fix it.** A civic reporting and transparency platform for Karachi.

MeraMohalla lets Karachi residents report civic problems—snatching, theft, broken roads, dead streetlights, open manholes, garbage, and water/sewage issues—in **Urdu, Roman Urdu, or English**. An AI triage agent categorizes and sanitizes each report, checks for duplicates within 200 m via PostGIS, nearby citizens confirm it, simulated authorities update its status, and everyone sees progress live on the map and scorecard.

> **Not an emergency service.** For emergencies in Karachi, call Police on **15**.  
> Authority accounts are **simulated** for hackathon demonstration and labeled in the UI.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, `proxy.ts`), Node.js 22+, `"type": "module"`
- **AI Agents:** Vercel AI SDK 7 (`ai`, `ToolLoopAgent`, `Output.object`, `createAgentUIStreamResponse`), `@ai-sdk/react` (`useChat`), Gemini via `@ai-sdk/google` / `@ai-sdk/google-vertex`
- **Database & Backend Services:** Supabase Postgres + PostGIS, Auth (Anonymous + Email/Password), Private Storage (`report-photos`), Realtime (`public.issues`)
- **Map & UI:** Leaflet + `react-leaflet` + OpenStreetMap tiles, Tailwind CSS v4, shadcn/ui primitives, Zod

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
   - Run `supabase/seed.sql` in the SQL Editor to load 30 realistic Karachi demo issues (`is_demo = true`, including 4 SQL Police + Power hotspot pairs).
   - Create one simulated authority user under **Authentication → Users** (check *Auto Confirm User*) and promote them in `public.profiles`:
     ```sql
     update public.profiles
     set role = 'authority', department = 'roads'
     where id = (select id from auth.users where email = 'authority@meramohalla.demo');
     ```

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

## Deploying to Vercel

1. Push the repository to GitHub (`.env.local` is gitignored).
2. Import the repo in Vercel and add all environment variables from `.env.local`.
3. Deploy — Next.js 16 `proxy.ts`, API routes, streaming chat, and Leaflet map run seamlessly with zero separate backend.

---

## 2-Minute Demo Script

1. Open `/` — show the live Karachi map, filters, and 4 **Priority: police + power** hotspot zones; note the **Demo dataset active** banner.
2. Open `/report` on a phone — sign in anonymously in one tap and submit `"Gulshan block 5 mein street light 2 hafte se band hai"` (or `"Yahan khula manhole hai, bachay girr sakte hain"`).
3. Show the new pin appearing live on `/` via Realtime and prioritized in `/dashboard`.
4. Confirm the issue from two additional incognito/mobile sessions on `/issues/[id]` — watch it auto-promote to **Confirmed** at 3.
5. Sign in as the simulated authority on `/dashboard`, add a department note, and click **Mark Fixed** — watch `/` and `/scorecard` update live.
6. Open `/assistant` ("Ask MeraMohalla") and ask `"What is open in Gulshan-e-Iqbal?"` or `"Saddar mein kya maslay open hain?"`.
