# 🧠 mind. — Second Brain App

A minimal, AI-powered "save everything" app. Paste URLs or write notes — Claude auto-tags and summarizes everything.

## Stack
- **Next.js 14** (App Router)
- **Tailwind CSS**
- **Supabase** (PostgreSQL)
- **Claude AI** (Haiku for speed)

---

## Setup in 5 Steps

### 1. Install dependencies
```bash
npm install
```

### 2. Create Supabase project
1. Go to [supabase.com](https://supabase.com) → New Project
2. Open **SQL Editor** → paste contents of `supabase-schema.sql` → Run
3. Go to **Settings → API** → copy:
   - `Project URL`
   - `service_role` key (under "Project API keys")

### 3. Get Anthropic API key
1. Go to [console.anthropic.com](https://console.anthropic.com)
2. Create API key → copy it

### 4. Set environment variables
```bash
cp .env.local.example .env.local
```
Edit `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
ANTHROPIC_API_KEY=sk-ant-...
```

### 5. Run locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000)

---

## Deploy to Vercel

```bash
npm i -g vercel
vercel

# Add env vars:
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel env add ANTHROPIC_API_KEY

# Redeploy:
vercel --prod
```

---

## Features
- ✅ Paste any URL (YouTube, Instagram, articles)
- ✅ Write plain text notes
- ✅ AI extracts title, summary, tags via Claude
- ✅ Masonry card grid layout
- ✅ Filter by type (YouTube / Articles / Reels / Notes)
- ✅ Full-text search across title, summary, tags
- ✅ Mobile responsive
- ✅ Dark theme

## Roadmap
- [ ] Auth (Supabase Auth)
- [ ] Semantic search (pgvector embeddings)
- [ ] Image uploads
- [ ] Collections / folders
- [ ] Browser extension
