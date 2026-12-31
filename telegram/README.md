# TaskTrack as a Telegram Mini App

## Path A — Mini App → your deployed website (recommended, works today)

1. Deploy TaskTrack free first (see `../docs/DEPLOY-FREE.md`):
   Cloudflare Pages hosting + Supabase login/database.
2. Telegram → **@BotFather** → `/newbot` → e.g. name `TaskTrack`,
   username `vishal_tasktrack_bot` (must end in `bot`).
3. @BotFather → `/mybots` → your bot → **Bot Settings → Menu Button** →
   set the URL to your deployed site (e.g. `https://tasktrack.pages.dev`).
4. Open the bot, tap the menu button — TaskTrack runs inside Telegram.
   The app auto-detects Telegram (`js/services/telegramService.js`),
   expands full-screen and follows Telegram's theme.
5. Keep the bot token private. It is NOT needed by the website.

Login inside the Mini App is the normal email login, and data syncs
through Supabase — so phone Telegram, laptop browser and tablet all
show the same tasks.

## Path B — Telegram Serverless (tgcloud)

Telegram's own serverless platform: JavaScript endpoints + handlers,
built-in SQLite database, Mini App front-end hosting at
`app<id>.tgcloud.ai`, managed from @BotFather or the `tgcloud` CLI.
Announced as free (2 Dec 2026 keynote reports); official docs publish
no pricing/quotas/release date yet, and access rolls out per account —
check @BotFather → your bot for a **Serverless** entry.

If you get access and want it:
```bash
npm create @tgcloud/bot tasktrack_bot   # scaffold (Node 18+)
npx tgcloud login                       # paste CLI token from BotFather
npx tgcloud push                        # deploy handlers/endpoints
npx tgcloud migrate                     # apply schema.js database changes
```
Project shape: `tgcloud/endpoints/` (Mini App API functions),
`tgcloud/handlers/` (bot update handlers), `tgcloud/lib/`,
`tgcloud/schema.js` (tables). Endpoints get verified Telegram user
identity automatically (invalid initData is rejected before your code
runs), so no email login is needed inside Telegram.

To use it with TaskTrack, add a `TelegramProvider` class in
`js/services/storageService.js` implementing the same interface
(loadTasks/saveTask/deleteTask/loadSettings/saveSettings) by calling
`Telegram.WebApp.Serverless.call(...)`. UI and state code stay untouched.

Trade-offs vs Supabase: data lives only in Telegram, quotas/export are
undocumented, and the app only works inside Telegram. Best setup for
now: **Supabase + Cloudflare Pages as the home, Telegram Path A as an
extra front door**, revisit Path B when quotas are published.
