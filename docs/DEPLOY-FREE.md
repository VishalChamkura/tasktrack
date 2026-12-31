# Deploy TaskTrack v2 for FREE

Recommended stack (all free, no card):

| Part | Service | Free limits (checked Dec 2026) |
|---|---|---|
| Website hosting | **Cloudflare Pages** | Unlimited bandwidth/requests for static files, 500 builds/month |
| Login + database | **Supabase Free** | 500 MB Postgres, 50,000 monthly active users, 2 active projects |
| Code | **GitHub** | Free public/private repos |

Alternatives for hosting: Vercel Hobby (100 GB/month, personal use only),
Netlify Free, GitHub Pages (100 GB soft limit). All work — this is a static
site, the database is Supabase either way.

**Supabase free-tier catch:** a project pauses after ~1 week of low activity.
Daily use keeps it awake; if it pauses, resume it free from the Supabase
dashboard (data is kept, restore window 1 year). No automatic backups on
free — use the app's **Export tasks (JSON)** button as your backup.

## Step 1 — Supabase (login + database), ~5 minutes

1. Go to supabase.com → sign up → **New project** (name: `tasktrack`, pick a
   strong database password, region closest to you).
2. Left sidebar → **SQL Editor** → New query → paste all of `db/schema.sql`
   → **Run**. You should see "Success".
3. Optional but easier for personal use: **Authentication → Providers →
   Email** → turn **off** "Confirm email", so sign-up logs you in instantly.
   (Leave it on if other people will use your app.)
4. **Project Settings → API**: copy the **Project URL** and the **anon /
   public** key.
5. Paste both into `js/config.js`:
   ```js
   supabase: {
     url: "https://YOUR-PROJECT.supabase.co",
     anonKey: "eyJhbGciOi...",
   },
   ```
   The anon key is safe to publish — Row Level Security means users only
   ever see their own tasks. **Never** publish the `service_role` key.

## Step 2 — Put the code on GitHub

Create a repo (e.g. `tasktrack`), upload the **contents** of this folder so
`index.html` is at the repo root, commit and push.

## Step 3 — Cloudflare Pages (hosting)

1. dash.cloudflare.com → sign up (free) → **Workers & Pages → Create →
   Pages → Connect to Git** → choose your `tasktrack` repo.
2. Build settings: framework preset **None**, build command **empty**,
   output directory **`/`** (root). Deploy.
3. You get a URL like `https://tasktrack.pages.dev` — open it on phone,
   laptop, any device. Create your account, and your tasks follow you.
4. Every future `git push` redeploys automatically.

(Vercel alternative: vercel.com → Add New Project → import the same repo →
Deploy, no build settings needed.)

## Step 4 — Tell Supabase your site URL

Supabase → **Authentication → URL Configuration** → set **Site URL** to your
deployed URL (e.g. `https://tasktrack.pages.dev`). Needed for email
confirmation / password-reset links to return to your app.

## Test checklist

- [ ] Open the URL on your phone → create account → add a task → Start it
- [ ] Open the same URL on laptop → log in → same task is there, timer state saved
- [ ] Pause on one device, refresh the other → status matches
- [ ] Log out → login screen appears; a second account sees zero of your tasks
- [ ] Export tasks (JSON) downloads a backup file

## Telegram Mini App (optional)

Yes — Telegram now has **Telegram Serverless**: reported free at Durov's
2 Dec 2026 keynote, hosting Mini App front-ends at `app<id>.tgcloud.ai`
with a built-in database and endpoints, switched on per bot in @BotFather.
But Telegram's docs publish **no price, quotas or general-release date** yet,
and access may still be rolling out. Check @BotFather → your bot → look for
a **Serverless** entry — that's the only reliable access test.

You don't need to wait for it. Two paths, both free:

**Path A — Mini App pointing at your deployed site (works today):**
1. In Telegram, message **@BotFather** → `/newbot` → name it e.g.
   `TaskTrack`, username ending in `bot`. Save the token privately.
2. @BotFather → `/mybots` → your bot → **Bot Settings → Menu Button** →
   set URL to your Cloudflare Pages URL.
3. Open your bot in Telegram → tap the menu button → TaskTrack opens inside
   Telegram. This build already detects Telegram, expands full-screen and
   follows Telegram's light/dark theme (`js/services/telegramService.js`).
   Users log in with email as usual; data still syncs via Supabase.

**Path B — Telegram Serverless (when your BotFather shows it):**
Scaffold with `npm create @tgcloud/bot`, deploy with `npx tgcloud push`.
Your project gets `tgcloud/endpoints/`, `handlers/`, `lib/`, `schema.js`
(SQLite database), and Mini App hosting. TaskTrack's storage layer is a
pluggable provider (`js/services/storageService.js`), so a Telegram
provider can be added later without touching the UI. See
`telegram/README.md`. Trade-off: data then lives only inside Telegram,
quotas are unpublished, and there's no documented data export — so for
your main copy, Supabase + Cloudflare Pages is the safer free home, with
Telegram as an extra front door (Path A).

## Costs summary

₹0/month at personal scale. First paid steps if you ever outgrow free:
Supabase Pro ($25/mo, no pausing), Cloudflare Workers Paid ($5/mo),
custom domain (~₹800–1,200/year, optional).
