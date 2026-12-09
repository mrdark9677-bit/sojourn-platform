# Deploying SOJOURN to Vercel (Permanent Shareable URL)

SOJOURN is pre-configured for zero-friction Vercel deployment (`vercel.json`, `next.config.ts` with `pg` externalized, dual SQLite/PostgreSQL driver in `src/lib/db-driver.ts`).

## 1. Push Code to GitHub
```bash
cd C:\Users\Ayush\.gemini\antigravity\scratch\sojourn
git init
git add .
git commit -m "SOJOURN production platform with Gemini AI Concierge & Vercel Postgres"
git branch -M main
# Create an empty repository on GitHub (e.g., sojourn-platform), then:
git remote add origin https://github.com/<your-username>/sojourn-platform.git
git push -u origin main
```
*(`.gitignore` automatically excludes `node_modules/`, `.next/`, `.env.local`, and `data/` local SQLite files.)*

## 2. Import into Vercel & Attach Free Persistent Postgres
1. Go to [vercel.com/new](https://vercel.com/new) and **Import** your `sojourn-platform` GitHub repository.
2. In Vercel **Project -> Storage -> Create Database**, add a **Neon Serverless Postgres** (or **Supabase Postgres** — both have generous free tiers). Connect it to your project so `DATABASE_URL` / `POSTGRES_URL` is populated automatically.
3. In **Project -> Settings -> Environment Variables**, verify/add:
   - `DATABASE_URL` (auto-added when connecting Neon/Vercel Postgres)
   - `SOJOURN_SESSION_SECRET` (any long random secret string, e.g. 32+ characters)
   - `GEMINI_API_KEY` (your Google AI Studio Gemini API key — also configurable later inside **Admin -> Settings -> AI Configuration**)
   - `GEMINI_MODEL` = `gemini-2.5-flash` *(optional default)*
   - `GOOGLE_MAPS_API_KEY` *(optional — enables live external Google Places hotel lookup alongside Sojourn's participating properties)*
4. Click **Deploy** (or Redeploy after saving Environment Variables).

Vercel will assign a permanent production URL (such as `https://sojourn-platform.vercel.app`) that persists across deploys and works 24/7 independently of your local machine.
