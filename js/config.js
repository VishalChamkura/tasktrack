// ============================================================
// TaskTrack v2 configuration — the ONLY file you edit to go live.
// ============================================================
// 1. Create a free Supabase project (supabase.com)
// 2. Run db/schema.sql in Supabase → SQL Editor
// 3. Paste your Project URL + anon (public) key below
// 4. Deploy this folder to Cloudflare Pages / Vercel / GitHub Pages
//
// The anon key is SAFE to publish: Row Level Security in
// db/schema.sql ensures each user can only read/write their own rows.
// NEVER put the service_role key here or anywhere in frontend code.
//
// While both values are empty the app runs in DEMO MODE:
// no login, data stored in this browser only (same as v1).
export const CONFIG = {
  appName: "TaskTrack",
  version: "2.0.0",
  supabase: {
    url: "https://ayksnaerstuyahlniiwy.supabase.co",      // e.g. "https://ayksnaerstuyahlniiwy.supabase.co"
    anonKey: "sb_publishable_XCL-rnsLMlEa8IqtxpSPIQ_AllSteOR",  // e.g. "sb_publishable_XCL-rnsLMlEa8IqtxpSPIQ_AllSteOR"
  },
  tasksStorageKey: "tasktrack_tasks_v1",
  themeStorageKey: "tasktrack_theme_v1",
  statuses: ["pending", "in_progress", "paused", "completed"],
  priorities: ["high", "medium", "low"],
  // Feature flags: turn future features on/off without deleting code.
  features: {
    reports: true,
    themes: true,
    exportImport: true,
    telegramMiniApp: true,
    projects: false,     // planned
    subtasks: false,     // planned
    recurring: false,    // planned
    reminders: false,    // planned
  },
};

export const isCloudConfigured = () =>
  Boolean(CONFIG.supabase.url && CONFIG.supabase.anonKey);

