import { escapeHtml } from "../utils/dom.js";
import { formatDuration, formatDateTime, dueLabel, statusLabel, priorityLabel } from "../utils/formatters.js";
import { activeSeconds, sessionCount } from "../services/timerService.js";

const badgeClass = (task) => ({
  in_progress: "badge--running", paused: "badge--paused",
  completed: "badge--completed", pending: "badge--pending",
}[task.status] || "badge--pending");

function actions(task) {
  const btn = (action, label, cls = "") =>
    `<button type="button" class="small-button ${cls}" data-action="${action}" data-id="${task.id}">${label}</button>`;
  const parts = [];
  if (task.status === "pending") parts.push(btn("start", "▶ Start", "small-button--primary"));
  if (task.status === "paused") parts.push(btn("start", "▶ Resume", "small-button--primary"));
  if (task.status === "in_progress") parts.push(btn("pause", "⏸ Pause"));
  if (task.status !== "completed") parts.push(btn("complete", "✓ Complete"));
  if (task.status === "completed") parts.push(btn("restore", "↩ Restore"));
  parts.push(btn("edit", "Edit"));
  parts.push(btn("delete", "Delete", "small-button--danger"));
  return parts.join("");
}

export function renderTaskCard(task, now = Date.now()) {
  const seconds = activeSeconds(task, now);
  const due = dueLabel(task);
  const estimateSeconds = (task.estimatedMinutes || 0) * 60;
  const progress = estimateSeconds > 0
    ? `<div class="progress" title="Estimated ${task.estimatedMinutes}m">
         <div class="progress__bar ${seconds > estimateSeconds ? "progress__bar--over" : ""}"
              style="width:${Math.min(100, Math.round((seconds / estimateSeconds) * 100))}%"></div>
       </div>`
    : "";
  const completedLine = task.status === "completed"
    ? `<br>Completed ${formatDateTime(task.completedAt)} · took <strong>${formatDuration(seconds)}</strong>`
    : "";
  return `
  <article class="task-card ${task.status === "in_progress" ? "task-card--running" : ""}">
    <div class="task-card__main">
      <h3 class="task-card__title">
        <button type="button" data-action="details" data-id="${task.id}" title="View details">${escapeHtml(task.title)}</button>
      </h3>
      ${task.description ? `<p class="task-card__desc">${escapeHtml(task.description)}</p>` : ""}
      <div class="task-card__meta">
        <span class="${due.overdue ? "overdue" : ""}">${due.text}${due.overdue ? " · overdue" : ""}</span>
        · <span data-live-time="${task.id}">${formatDuration(seconds)}</span> tracked
        ${estimateSeconds ? `· est. ${task.estimatedMinutes}m` : ""}
        · ${sessionCount(task)} session${sessionCount(task) === 1 ? "" : "s"}
        ${completedLine}
      </div>
      ${progress}
      <div class="task-card__actions">${actions(task)}</div>
    </div>
    <div class="task-card__side">
      <span class="badge ${badgeClass(task)}">${statusLabel(task.status)}</span>
      <span class="badge badge--${task.priority}">${priorityLabel(task.priority)}</span>
    </div>
  </article>`;
}
