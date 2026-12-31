# TaskTrack v2 Architecture — built to grow

```
tasktrack-v2/
├── index.html                  App shell: auth screen, sidebar, panels, dialogs
├── css/                        reset · variables (themes) · layout · components
│                               modal · responsive · auth
├── js/
│   ├── app.js                  Wiring: auth flow, views, theme, export/import
│   ├── config.js               ★ Supabase keys + feature flags (only file to edit)
│   ├── features/registry.js    Feature list + how to add new ones
│   ├── state/taskState.js      Single source of truth (optimistic updates)
│   ├── services/
│   │   ├── authService.js      Login/signup/logout (provider-swappable)
│   │   ├── storageService.js   ★ Pluggable storage: Local | Supabase | future…
│   │   ├── supabaseClient.js   Lazy CDN load of Supabase JS
│   │   ├── timerService.js     Active-time rules, sessions
│   │   └── telegramService.js  Telegram Mini App detection + theme
│   ├── components/             dashboard · taskList · taskCard · timerPanel
│   │                           taskModal · authPanel
│   └── utils/                  formatters · dom
├── db/schema.sql               Postgres tables + Row Level Security
├── telegram/README.md          Mini App paths (BotFather / Serverless)
└── docs/                       DEPLOY-FREE.md · this file
```

## Data model — all parameters stored

- **tasks**: id, user_id, title, description, priority, status, due_date,
  estimated_minutes, tracked_seconds, tags[], project_id (future),
  metadata JSONB (any future extra fields — no migration needed),
  started_at, last_started_at, completed_at, created_at, updated_at
- **task_sessions**: every work session (started_at, ended_at) per task —
  this is how active time excludes breaks and reports stay accurate
- **user_settings**: theme and future preferences, synced per user
- **profiles**: one row per user, auto-created on sign-up

Security: Row Level Security on every table — a user can only read/write
rows where `user_id = auth.uid()`. The published anon key cannot bypass it.

## How to add a feature later (example: Projects)

1. Flag: add `projects: true` in `js/config.js` features
2. Registry: flip its status in `js/features/registry.js`
3. Database: add `db/002-projects.sql` (new table + RLS), run it in
   Supabase SQL Editor. `tasks.project_id` already exists.
4. Storage: add `loadProjects/saveProject` to the providers in
   `storageService.js` (interface stays the same shape)
5. UI: new `js/components/projectPanel.js`, wire one nav item in `app.js`

No existing file needs rewriting. Same recipe for subtasks, recurring
tasks, reminders, charts, Telegram verified login (new auth provider in
`authService.js` + a server endpoint that verifies Telegram initData).

## Modes

- **Demo mode** (no keys in config): no login, localStorage, sample tasks.
  Good for trying the UI.
- **Cloud mode** (keys added): login required, all data in Supabase,
  same tasks on every device, settings synced.
