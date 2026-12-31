import { formatDuration, todayKey } from "../utils/formatters.js";
import { activeSeconds } from "../services/timerService.js";

export function summarize(tasks, now = Date.now()) {
  const today = todayKey();
  const startOfToday = new Date(`${today}T00:00:00`).getTime();
  const startOfWeek = startOfToday - 6 * 24 * 3600 * 1000;
  let todaySeconds = 0, weekSeconds = 0, totalSeconds = 0;
  for (const task of tasks) {
    totalSeconds += activeSeconds(task, now);
    for (const session of task.sessions || []) {
      const seconds = Math.max(0, Math.floor((session.endedAt - session.startedAt) / 1000));
      if (session.endedAt >= startOfToday) todaySeconds += seconds;
      if (session.endedAt >= startOfWeek) weekSeconds += seconds;
    }
    if (task.status === "in_progress" && task.lastStartedAt) {
      const live = Math.max(0, Math.floor((now - task.lastStartedAt) / 1000));
      if (now >= startOfToday) todaySeconds += live;
      weekSeconds += live;
    }
  }
  const completed = tasks.filter((t) => t.status === "completed");
  return {
    pending: tasks.filter((t) => t.status === "pending" || t.status === "paused").length,
    inProgress: tasks.filter((t) => t.status === "in_progress").length,
    completed: completed.length,
    dueToday: tasks.filter((t) => t.dueDate === today && t.status !== "completed").length,
    todaySeconds, weekSeconds, totalSeconds,
    completionRate: tasks.length ? Math.round((completed.length / tasks.length) * 100) : 0,
    avgCompletedSeconds: completed.length
      ? Math.round(completed.reduce((sum, t) => sum + activeSeconds(t, now), 0) / completed.length)
      : 0,
  };
}

export function renderSummary(element, tasks) {
  const s = summarize(tasks);
  const card = (label, value, hint) => `
    <div class="panel stat-card">
      <span class="stat-card__label">${label}</span>
      <strong class="stat-card__value">${value}</strong>
      <span class="stat-card__hint">${hint}</span>
    </div>`;
  element.innerHTML = [
    card("Pending tasks", s.pending, `${s.dueToday} due today`),
    card("In progress", s.inProgress, s.inProgress ? "timer running" : "nothing running"),
    card("Completed", s.completed, `${s.completionRate}% of all tasks`),
    card("Active time today", `<span data-live-today>${formatDuration(s.todaySeconds)}</span>`, `${formatDuration(s.weekSeconds)} this week`),
  ].join("");
}

export function renderReport(element, tasks) {
  const s = summarize(tasks);
  const item = (label, value) => `<div class="report-item"><span class="stat-card__label">${label}</span><strong>${value}</strong></div>`;
  element.innerHTML = `<div class="report-grid">
    ${item("Active time today", formatDuration(s.todaySeconds))}
    ${item("Active time, last 7 days", formatDuration(s.weekSeconds))}
    ${item("Total tracked time", formatDuration(s.totalSeconds))}
    ${item("Completed tasks", s.completed)}
    ${item("Completion rate", `${s.completionRate}%`)}
    ${item("Average time per completed task", s.completed ? formatDuration(s.avgCompletedSeconds) : "—")}
  </div>
  <p class="muted-text" style="margin-top:16px">Paused breaks are not counted — only active work sessions.</p>`;
}
