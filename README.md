# Competitor Intelligence for Vercel

The workspace opens the most recently updated saved channel. Use the handle field to scan another channel, or refresh the current report. Each newly saved brief records the videos used in its analysis. The thumbnail inspector runs on the selected image.

Gemini 3.1 Flash-Lite handles reports, images and questions using the server-side `GEMINI_API_KEY`. Set `GEMINI_ANALYSIS_MODEL` to override the primary model. The optional `GEMINI_MODEL` supplies a backup for temporary provider failures. Add an OpenAI Platform `OPENAI_API_KEY` in Vercel and redeploy to use GPT-6.1 Terra for analyst questions. `OPENAI_MODEL` overrides its model ID. When only OpenAI is configured, it also analyzes reports and thumbnails. Each provider meters API requests against its API project. Keep keys in server environment variables.

AI-powered competitor intelligence for YouTube channels. This rebuild is a single full-stack Next.js app designed for Vercel, with API routes for ingestion, Gemini analysis, Supabase storage, thumbnail analysis, and AI analyst chat.

## What It Does

- Accepts YouTube handles such as `@MrBeast`
- Fetches recent videos from YouTube Data API v3
- Calculates views, likes, comments, and engagement rate
- Uses Gemini 3.1 Flash-Lite for strategic competitor analysis
- Uses Gemini vision input to analyze top video thumbnails on demand
- Stores competitors, videos, insights, thumbnail reports, and chat history in Supabase Postgres
- Shows an interactive SaaS-style dashboard with functional tabs:
  - Brief
  - Videos
  - Thumbnails
  - Trends
  - Analyst

This is a shared workspace. Without access controls, anyone who can visit the site can read saved reports and recent questions, and can use the site's API quota. Avoid confidential inputs. Protect the deployment before connecting a paid API key or sharing it with an untrusted audience.

## Architecture

```mermaid
flowchart LR
  User["User"] --> Next["Next.js app on Vercel"]
  Next --> API["Next.js API routes"]
  API --> YouTube["YouTube Data API v3"]
  API --> Gemini["Gemini 3.1 Flash-Lite"]
  API --> OpenAI["OpenAI Responses API (optional)"]
  API --> Supabase["Supabase Postgres"]
  Supabase --> API
  API --> Next
```

## Environment Variables

Create `.env.local` locally and add the same variables in Vercel.

```env
DATABASE_URL=postgresql://postgres.PROJECT_REF:YOUR_PASSWORD@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres
YOUTUBE_API_KEY=your_youtube_data_api_v3_key
GEMINI_API_KEY=your_gemini_api_key
GEMINI_ANALYSIS_MODEL=gemini-3.1-flash-lite
GEMINI_MODEL=gemini-flash-lite-latest
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6.1-terra
DEFAULT_VIDEO_LIMIT=12
```

Copy the **Transaction pooler** URI from your Supabase project's **Connect** panel. Use your project's own host and region. The server automatically uses port 6543 for older Supabase shared pooler URLs on port 5432. It limits each instance to one client and disables prepared statements and pipelining. Direct database and non-Supabase URLs keep their original port.

## Local Run

```bash
npm ci
npm run dev
```

Open:

```text
http://localhost:3000
```

Health check:

```text
http://localhost:3000/api/health
```

You want:

```json
{
  "database": "ready"
}
```

## Supabase Tables

The app automatically creates these tables on first API use:

- `ci_competitors`
- `ci_posts`
- `ci_insights`
- `ci_thumbnail_analyses`
- `ci_chat_messages`

The `ci_` prefix avoids conflicts with any older tables already in your Supabase project.

The SQL is also available in:

```text
database/schema.sql
```

## Deploy To Vercel

For the connected project, pushing to `main` starts a production build. For a fresh deployment:

1. Push the tracked files to GitHub. Keep `.env.local`, `.next` and `node_modules` out of Git.
2. On Vercel, choose **Add New Project** and import the repository.
3. Select **Next.js**. Leave the root directory as `./` for this repo, where `package.json` is located. Use the default install, build and output settings.
4. Under **Environment Variables**, add `DATABASE_URL`, `YOUTUBE_API_KEY` and `GEMINI_API_KEY` for **Production**. The model names and video limit above are optional overrides.
5. Choose **Deploy**. Check that `/api/health` reports `"database": "ready"`, run an analysis, then reload to verify that the report was saved.
6. Optional: enable API billing for an OpenAI project and create an API key. In the Vercel project's **Settings > Environment Variables**, add `OPENAI_API_KEY` for Production. Redeploy from the latest main commit. A ChatGPT subscription is separate from API billing.

## API Routes

Analyze core strategy:

```bash
curl -X POST https://your-app.vercel.app/api/analyze \
  -H "Content-Type: application/json" \
  -d "{\"handle\":\"@MrBeast\",\"maxResults\":12}"
```

Analyze stored thumbnails:

```bash
curl -X POST https://your-app.vercel.app/api/thumbnails \
  -H "Content-Type: application/json" \
  -d "{\"handle\":\"@MrBeast\",\"limit\":4,\"refresh\":true}"
```

Load stored insights:

```text
GET /api/insights/MrBeast
```

Ask AI Analyst:

```bash
curl -X POST https://your-app.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d "{\"handle\":\"@MrBeast\",\"question\":\"Why is this creator growing?\"}"
```

## Deployment Notes

- Do not commit `.env.local`.
- Keep all provider and database keys server-side. Never prefix them with `NEXT_PUBLIC_`.
- If a long competitor scan times out, lower `DEFAULT_VIDEO_LIMIT` to `8`.
- Thumbnail analysis runs from its own dashboard button/API route so the core scan stays fast on Vercel.
