import { CONFIG } from "../config.js";

// Feature registry — how TaskTrack grows without rewrites.
// To add a feature in future:
//   1. Add its flag to CONFIG.features in js/config.js
//   2. Add a row here describing it
//   3. Build its UI as a new file in js/components/
//   4. If it needs data, add a table/column via a new SQL file in db/
//      (tasks.metadata JSONB already holds extra fields with no migration)
//   5. If it needs saving, extend the storage provider interface in
//      js/services/storageService.js — components never call the DB directly.
export const FEATURES = [
  { id: "tasks",       name: "Task management",      status: "live" },
  { id: "timer",       name: "Active-time timer",    status: "live" },
  { id: "reports",     name: "Time reports",         status: "live" },
  { id: "themes",      name: "Light/dark/system",    status: "live" },
  { id: "exportImport",name: "Export / import JSON", status: "live" },
  { id: "auth",        name: "Email login (Supabase)", status: "live" },
  { id: "cloudSync",   name: "Cloud sync all devices", status: "live" },
  { id: "telegramMiniApp", name: "Telegram Mini App shell", status: "live" },
  { id: "projects",    name: "Projects / categories", status: "planned" },
  { id: "subtasks",    name: "Subtasks & checklists", status: "planned" },
  { id: "recurring",   name: "Recurring tasks",       status: "planned" },
  { id: "reminders",   name: "Reminders / notifications", status: "planned" },
  { id: "telegramLogin", name: "Login with Telegram (verified initData)", status: "planned" },
  { id: "charts",      name: "Charts & CSV/PDF export", status: "planned" },
];

export const featureEnabled = (id) => CONFIG.features[id] !== false;
