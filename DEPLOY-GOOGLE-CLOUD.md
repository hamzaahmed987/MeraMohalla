# Deploy MeraMohalla on Google Cloud (Cloud Run)

Repo is Cloud Run-ready: `Dockerfile`, `.dockerignore`, `cloudbuild.yaml`,
Next.js `output: 'standalone'`, listens on `PORT` (8080).

## One-time setup (Google Cloud Console / gcloud)
1. Claim the GDG benefit, then create/select a Google Cloud project with
   billing linked (credits apply to that billing account).
2. Enable APIs: Cloud Run, Cloud Build, Artifact Registry, Secret Manager.
3. Create the image repo:
   `gcloud artifacts repositories create mera-mohalla --repository-format=docker --location=asia-south1`
4. Store server secrets (never commit them):
   `printf %s "$SUPABASE_SECRET_KEY" | gcloud secrets create supabase-secret-key --data-file=-`
   `printf %s "$GOOGLE_VERTEX_API_KEY" | gcloud secrets create google-vertex-api-key --data-file=-`
   Grant the Cloud Run service account `roles/secretmanager.secretAccessor`.

## Deploy from GitHub (recommended)
Cloud Build → Triggers → Connect repository → `hamzaahmed987/MeraMohalla`,
branch `main`, config `cloudbuild.yaml`. Set trigger substitutions:
`_NEXT_PUBLIC_SUPABASE_URL`, `_NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
(public values; they are baked into the client bundle at build time).
Every push to `main` then builds + deploys automatically.

## Or deploy manually
`gcloud builds submit --config cloudbuild.yaml --substitutions=_NEXT_PUBLIC_SUPABASE_URL=...,_NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...`

## Notes
- Region `asia-south1` (Mumbai) is closest to Karachi; change `_REGION` if needed.
- `min-instances 0` = pay only when used (cold start on first request).
- Supabase stays the database/auth; only the Next.js app moves to Cloud Run.
- Rotate any key that was ever committed to GitHub before reusing it here.
