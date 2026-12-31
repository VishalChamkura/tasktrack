# TaskTrack v2 — Task & Time Tracker with Login + Cloud Sync

Personal task tracker: what is pending, what is running, and **exactly how
long a completed task took** (active work time only, breaks excluded).
v2 adds **email login, cloud storage of all parameters, and sync across
every device** — deployable completely free.

## Quick start

**Try it (demo mode, no setup):**
```bash
python3 -m http.server 8000   # then open http://localhost:8000
```
No login, data in your browser, sample tasks included.

**Go live free (login + sync, ~10 minutes):**
Follow **[docs/DEPLOY-FREE.md](docs/DEPLOY-FREE.md)**:
Supabase free (login + Postgres) → paste 2 keys into `js/config.js` →
GitHub → Cloudflare Pages free hosting. Optional Telegram Mini App
front door via @BotFather (see [telegram/README.md](telegram/README.md)).

## What's new in v2

- 🔐 Email sign-up / login / logout (Supabase Auth)
- ☁️ All parameters stored in Postgres: tasks, every work session,
  tags, metadata, settings — synced phone ↔ laptop ↔ tablet
- 🛡️ Row Level Security: each user only ever sees their own data
- ⬇⬆ Export / import tasks as JSON (backup + moving between versions)
- ✈️ Telegram Mini App ready: auto-detects Telegram, full-screen, theme sync
- 🧩 Extensible architecture: pluggable storage/auth providers, feature
  flags + registry, `metadata` JSONB for future fields without migrations
- Everything from v1: dashboard, timer (start/pause/resume/complete,
  one running at a time), completed history with time taken, search +
  filters, time reports, light/dark/system themes, responsive layout

## Docs

- [docs/DEPLOY-FREE.md](docs/DEPLOY-FREE.md) — free deployment, step by step,
  including the Telegram Serverless situation
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — structure, data model,
  how to add future features (projects, subtasks, reminders…)
- [db/schema.sql](db/schema.sql) — run once in Supabase SQL Editor
- [telegram/README.md](telegram/README.md) — Mini App paths A and B

## Security notes

- The Supabase **anon key** in `js/config.js` is public by design; RLS
  protects the data. Never commit the `service_role` key or a Telegram
  bot token.
- Free Supabase projects pause after ~1 week idle (resume free in the
  dashboard) and have no automatic backups — export JSON regularly.
