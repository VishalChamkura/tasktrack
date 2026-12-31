import { storageService } from "../services/storageService.js";
import { startSession, closeSession } from "../services/timerService.js";

// Single source of truth for tasks. UI components read from here
// and call these methods; they never touch storage directly.
// Updates are optimistic: the UI changes instantly, saving happens
// in the background, and sync errors are reported via onSyncError.
class TaskStore {
  constructor() {
    this.tasks = [];
    this.user = null;
    this.listeners = new Set();
    this.onSyncError = null;
  }
  subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  emit() { this.listeners.forEach((listener) => listener(this.tasks)); }

  async load(user) {
    this.user = user;
    this.tasks = await storageService.loadTasks(user);
    this.emit();
    return this.tasks;
  }

  persist(task) {
    if (!task) return;
    storageService.saveTask(this.user, task, this.tasks)
      .catch((error) => this.onSyncError?.(error));
  }
  persistDelete(id) {
    storageService.deleteTask(this.user, id, this.tasks)
      .catch((error) => this.onSyncError?.(error));
  }

  getAll() { return this.tasks; }
  getById(id) { return this.tasks.find((task) => task.id === id); }
  running() { return this.tasks.find((task) => task.status === "in_progress"); }

  add(data) {
    const task = {
      id: crypto.randomUUID(),
      title: data.title, description: data.description || "",
      priority: data.priority || "medium", dueDate: data.dueDate || "",
      estimatedMinutes: Number(data.estimatedMinutes) || 0,
      tags: data.tags || [], metadata: data.metadata || {},
      status: "pending", trackedSeconds: 0, sessions: [],
      createdAt: Date.now(), startedAt: null, lastStartedAt: null, completedAt: null,
    };
    this.tasks = [task, ...this.tasks];
    this.emit(); this.persist(task);
    return task;
  }
  update(id, data) {
    const task = this.getById(id);
    if (!task) return;
    Object.assign(task, {
      title: data.title, description: data.description || "",
      priority: data.priority || "medium", dueDate: data.dueDate || "",
      estimatedMinutes: Number(data.estimatedMinutes) || 0,
    });
    this.emit(); this.persist(task);
  }
  remove(id) {
    this.tasks = this.tasks.filter((task) => task.id !== id);
    this.emit(); this.persistDelete(id);
  }
  importTasks(imported) {
    const existing = new Set(this.tasks.map((t) => t.id));
    const fresh = imported.filter((t) => t && t.title && !existing.has(t.id))
      .map((t) => ({ tags: [], metadata: {}, sessions: [], trackedSeconds: 0, ...t }));
    this.tasks = [...fresh, ...this.tasks];
    this.emit();
    fresh.forEach((task) => this.persist(task));
    return fresh.length;
  }

  start(id) {
    // Only one timer runs at a time: starting a task pauses the current one.
    const current = this.running();
    if (current && current.id !== id) { closeSession(current, "paused"); this.persist(current); }
    const task = this.getById(id);
    if (task && task.status !== "in_progress") startSession(task);
    this.emit(); this.persist(task);
  }
  pause(id) { const task = this.getById(id); if (task) closeSession(task, "paused"); this.emit(); this.persist(task); }
  complete(id) { const task = this.getById(id); if (task) closeSession(task, "completed"); this.emit(); this.persist(task); }
  restore(id) {
    const task = this.getById(id);
    if (task) { task.status = "paused"; task.completedAt = null; }
    this.emit(); this.persist(task);
  }
}

export const taskStore = new TaskStore();
