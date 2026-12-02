# Orbit Mind — Android app

Your private "save everything" app. Save links, notes, quotes and images (or share them to Orbit Mind from any app), and AI gives each one a title, summary, tags and colour.

**Stack:** Vite (web UI) → Capacitor (Android app) · Supabase (sign-in, database, image storage, AI function) · Claude (tagging)

---

## Setup (about 15 minutes, once)

### 1. Supabase project
1. Go to **supabase.com** → New project. Any name; region **Mumbai (ap-south-1)**.
2. **SQL Editor** → New query → paste all of `supabase/schema.sql` → **Run**.
3. **Authentication → Sign In / Providers → Email** → turn **off** "Confirm email" (it's your personal app, so you can sign up instantly).
4. **Project Settings → API** → keep the **Project URL** and the **anon / publishable key** handy.

### 2. AI function
1. Get a Claude API key at **console.anthropic.com** → API Keys. Add a little credit; each saved item costs a fraction of a rupee.
2. Supabase → **Edge Functions → Secrets** → add `ANTHROPIC_API_KEY` = your key.
3. **Edge Functions → Deploy a new function → Via Editor** → name it exactly **`enrich`** → replace the sample code with all of `supabase/functions/enrich/index.ts` → **Deploy**.

### 3. Build the APK on GitHub
1. On github.com, create a **new repository** (e.g. `orbit-mind`; private is fine).
2. Click **"uploading an existing file"** and drag in **everything inside this folder**, including the hidden `.github` folder. (On a Mac, press Cmd + Shift + . in Finder to show hidden folders.) Commit.
3. Open the **Actions** tab. "Build Android APK" runs on its own and takes about 6–8 minutes.
4. When it turns green, open **Releases** (right side of the repo page) → **OrbitMind.apk**. Open that page on your phone, download, and install. Android will ask you to allow installs from your browser once.

### 4. First launch
Paste your Supabase **Project URL** and **anon key** → Connect → create your account. That's it.

> Optional: add repository secrets `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions) and the app will skip the Connect screen.

---

## Using it
- **Share → Orbit Mind** works for anything: links, text, photos, videos, PDFs, documents, audio and more, from Instagram, YouTube, Chrome, Gallery, WhatsApp or Files. It saves and closes, and AI finishes the tagging in the background.
- **Every save gets a thumbnail:** photos show themselves, videos get a frame with a ▶ badge and duration, PDFs show page one with the page count, YouTube links show the video thumbnail, and other links show the site's cover image. Other files get a coloured tile with the file type and size.
- **50 MB per file** (Supabase free plan). For anything bigger, the thumbnail and details are saved, marked "preview only".
- Small PDFs are read by the AI, so the summary and tags describe what's inside.
- Search by word, tag or colour, filter by type, star items for **Top of mind**, and tap **Serendipity** to bring back something old.

## Updating the app
Change any file on GitHub → a new APK appears in Releases → install it over the old one. Your data stays, because it lives in Supabase.

When an update changes `supabase/schema.sql` or the `enrich` function, run the SQL again and redeploy the function. Both are safe to repeat.

## Local development (optional)
```
npm install
npm run dev          # web version in the browser
npm run sync         # build + copy into android/ (then open android/ in Android Studio)
```

## Files
| Path | What it is |
|---|---|
| `src/main.js`, `src/style.css`, `index.html` | The app |
| `supabase/schema.sql` | Database table, privacy rules and image bucket |
| `supabase/functions/enrich/index.ts` | AI tagging + link previews |
| `android/` | Android project (share target, icons, signing key) |
| `.github/workflows/android.yml` | Builds the APK automatically |
| `assets/` | Source images for the icon and splash screen |

The signing key in `android/app/orbit-mind.jks` keeps updates installable over each other. Keep the repo private if you ever publish to the Play Store; for that, make a new key.
