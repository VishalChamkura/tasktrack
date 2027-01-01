import { CONFIG, isCloudConfigured } from "../config.js";
import { todayKey } from "../utils/formatters.js";
import { getSupabase } from "./supabaseClient.js";

// ============================================================
// Storage layer with pluggable providers.
//   Demo mode  -> LocalProvider   (browser localStorage, no login)
//   Cloud mode -> SupabaseProvider (Postgres + Row Level Security)
// Both implement the same interface, so the rest of the app never
// knows or cares where data lives:
//   loadTasks(user) · saveTask(user, task) · deleteTask(user, id)
//   loadSettings(user) · saveSettings(user, settings)
// Adding a future provider (Telegram Serverless, Firebase, own API)
// = write one more class here. Nothing else changes.
// ============================================================

export function sampleTasks() {
  const now = Date.now();
  const base = {
    description: "", dueDate: "", estimatedMinutes: 30, tags: [], metadata: {},
    trackedSeconds: 0, sessions: [], createdAt: now,
    startedAt: null, lastStartedAt: null, completedAt: null,
  };
  return [
    { ...base, id: crypto.randomUUID(), title: "Prepare monthly report", priority: "high",
      dueDate: todayKey(), estimatedMinutes: 70, status: "pending" },
    { ...base, id: crypto.randomUUID(), title: "Learn JavaScript modules", priority: "medium",
      estimatedMinutes: 60, status: "pending" },
    { ...base, id: crypto.randomUUID(), title: "Update website content (sample)", priority: "low",
      estimatedMinutes: 60, status: "completed", trackedSeconds: 78 * 60,
      startedAt: now - 2 * 3600 * 1000, completedAt: now - 3600 * 1000,
      sessions: [{ startedAt: now - 2 * 3600 * 1000, endedAt: now - 3600 * 1000 }] },
  ];
}

// --- App task <-> database row mapping (all parameters stored) ---
const toIso = (ms) => (ms ? new Date(ms).toISOString() : null);
const toMs = (iso) => (iso ? new Date(iso).getTime() : null);

export function taskToRow(task, userId) {
  return {
    id: task.id, user_id: userId,
    title: task.title, description: task.description || "",
    priority: task.priority, status: task.status,
    due_date: task.dueDate || null,
    estimated_minutes: task.estimatedMinutes || 0,
    tracked_seconds: task.trackedSeconds || 0,
    tags: task.tags || [],
    metadata: task.metadata || {},   // future extra fields, no migration needed
    started_at: toIso(task.startedAt),
    last_started_at: toIso(task.lastStartedAt),
    completed_at: toIso(task.completedAt),
  };
}

export function rowToTask(row, sessions = []) {
  return {
    id: row.id, title: row.title, description: row.description || "",
    priority: row.priority, status: row.status,
    dueDate: row.due_date || "", estimatedMinutes: row.estimated_minutes || 0,
    trackedSeconds: row.tracked_seconds || 0,
    tags: row.tags || [], metadata: row.metadata || {},
    createdAt: toMs(row.created_at) || Date.now(),
    startedAt: toMs(row.started_at), lastStartedAt: toMs(row.last_started_at),
    completedAt: toMs(row.completed_at),
    sessions: sessions.map((s) => ({ startedAt: toMs(s.started_at), endedAt: toMs(s.ended_at) })),
  };
}

class LocalProvider {
  async loadTasks() {
    try {
      const raw = localStorage.getItem(CONFIG.tasksStorageKey);
      if (raw === null) {
        const seeded = sampleTasks();
        localStorage.setItem(CONFIG.tasksStorageKey, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }
  async saveAll(tasks) {
    try { localStorage.setItem(CONFIG.tasksStorageKey, JSON.stringify(tasks)); } catch { /* full/blocked */ }
  }
  async saveTask(_user, _task, allTasks) { return this.saveAll(allTasks); }
  async deleteTask(_user, _id, allTasks) { return this.saveAll(allTasks); }
  async loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem("tasktrack_settings_v2") || "{}");
      return { theme: localStorage.getItem(CONFIG.themeStorageKey) || "system", ...saved };
    } catch { return { theme: "system" }; }
  }
  async saveSettings(_user, settings) {
    try {
      const current = await this.loadSettings();
      localStorage.setItem("tasktrack_settings_v2", JSON.stringify({ ...current, ...settings }));
      if (settings.theme) localStorage.setItem(CONFIG.themeStorageKey, settings.theme);
    } catch { /* ignore */ }
  }
}

class SupabaseProvider {
  async loadTasks(user) {
    const supabase = await getSupabase();
    const [{ data: taskRows, error: taskError }, { data: sessionRows, error: sessionError }] =
      await Promise.all([
        supabase.from("tasks").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("task_sessions").select("*").eq("user_id", user.id).order("started_at"),
      ]);
    if (taskError) throw taskError;
    if (sessionError) throw sessionError;
    const byTask = new Map();
    for (const session of sessionRows || []) {
      if (!byTask.has(session.task_id)) byTask.set(session.task_id, []);
      byTask.get(session.task_id).push(session);
    }
    return (taskRows || []).map((row) => rowToTask(row, byTask.get(row.id) || []));
  }

  async saveTask(user, task) {
    const supabase = await getSupabase();
    const { error } = await supabase.from("tasks").upsert(taskToRow(task, user.id));
    if (error) throw error;
    // Sessions are stored as their own rows: replace this task's set.
    const { error: deleteError } = await supabase.from("task_sessions")
      .delete().eq("task_id", task.id).eq("user_id", user.id);
    if (deleteError) throw deleteError;
    if (task.sessions?.length) {
      const { error: insertError } = await supabase.from("task_sessions").insert(
        task.sessions.map((s) => ({
          task_id: task.id, user_id: user.id,
          started_at: toIso(s.startedAt), ended_at: toIso(s.endedAt),
        })),
      );
      if (insertError) throw insertError;
    }
  }

  async deleteTask(user, id) {
    const supabase = await getSupabase();
    const { error } = await supabase.from("tasks").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error; // sessions cascade-delete via foreign key
  }

  async loadSettings(user) {
    const supabase = await getSupabase();
    const { data, error } = await supabase.from("user_settings")
      .select("*").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    return data?.settings || { theme: "system" };
  }

  async saveSettings(user, settings) {
    const supabase = await getSupabase();
    // Merge so saving theme never wipes dailyPlans (and vice versa).
    const current = await this.loadSettings(user);
    const { error } = await supabase.from("user_settings")
      .upsert({ user_id: user.id, settings: { ...current, ...settings } });
    if (error) throw error;
  }
}

const localProvider = new LocalProvider();
const supabaseProvider = new SupabaseProvider();

export const storageService = {
  providerFor(user) {
    return isCloudConfigured() && user ? supabaseProvider : localProvider;
  },
  isCloud: (user) => Boolean(isCloudConfigured() && user),
  loadTasks: (user) => storageService.providerFor(user).loadTasks(user),
  saveTask: (user, task, allTasks) => storageService.providerFor(user).saveTask(user, task, allTasks),
  deleteTask: (user, id, allTasks) => storageService.providerFor(user).deleteTask(user, id, allTasks),
  loadSettings: (user) => storageService.providerFor(user).loadSettings(user),
  saveSettings: (user, settings) => storageService.providerFor(user).saveSettings(user, settings),
  // Theme must apply instantly before login resolves, so keep a local copy too.
  loadThemeLocal() {
    try { return localStorage.getItem(CONFIG.themeStorageKey) || "system"; } catch { return "system"; }
  },
  saveThemeLocal(theme) {
    try { localStorage.setItem(CONFIG.themeStorageKey, theme); } catch { /* ignore */ }
  },
};
