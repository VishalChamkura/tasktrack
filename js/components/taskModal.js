import { $ } from "../utils/dom.js";
import { escapeHtml } from "../utils/dom.js";
import { formatDuration, formatDateTime, statusLabel, priorityLabel, dueLabel } from "../utils/formatters.js";
import { activeSeconds, sessionCount } from "../services/timerService.js";

// Add / edit form dialog.
export function openTaskForm(task = null) {
  $("#taskDialogTitle").textContent = task ? "Edit task" : "Create task";
  $("#taskId").value = task?.id || "";
  $("#taskTitle").value = task?.title || "";
  $("#taskDescription").value = task?.description || "";
  $("#taskPriority").value = task?.priority || "medium";
  $("#taskDueDate").value = task?.dueDate || "";
  $("#taskEstimatedMinutes").value = task?.estimatedMinutes ?? 30;
  $("#taskFormError").hidden = true;
  $("#taskDialog").showModal();
  $("#taskTitle").focus();
}

export function closeTaskForm() { $("#taskDialog").close(); }

export function readTaskForm() {
  return {
    id: $("#taskId").value,
    title: $("#taskTitle").value.trim(),
    description: $("#taskDescription").value.trim(),
    priority: $("#taskPriority").value,
    dueDate: $("#taskDueDate").value,
    estimatedMinutes: Number($("#taskEstimatedMinutes").value) || 0,
  };
}

export function showTaskFormError(message) {
  const error = $("#taskFormError");
  error.textContent = message;
  error.hidden = false;
}

// Read-only detail dialog: status, times, estimate vs actual, sessions.
export function openTaskDetails(task) {
  const seconds = activeSeconds(task);
  const estimateSeconds = (task.estimatedMinutes || 0) * 60;
  const sessions = (task.sessions || []).map((s, i) =>
    `<li>Session ${i + 1}: ${formatDateTime(s.startedAt)} → ${formatDateTime(s.endedAt)} (${formatDuration((s.endedAt - s.startedAt) / 1000)})</li>`,
  ).join("");
  $("#detailTitle").textContent = task.title;
  $("#detailBody").innerHTML = `
    ${task.description ? `<p class="muted-text">${escapeHtml(task.description)}</p>` : ""}
    <dl class="detail-grid">
      <div><dt>Status</dt><dd>${statusLabel(task.status)}</dd></div>
      <div><dt>Priority</dt><dd>${priorityLabel(task.priority)}</dd></div>
      <div><dt>Due</dt><dd>${dueLabel(task).text}</dd></div>
      <div><dt>Sessions</dt><dd>${sessionCount(task)}</dd></div>
      <div><dt>Active time taken</dt><dd>${formatDuration(seconds)}</dd></div>
      <div><dt>Estimated</dt><dd>${estimateSeconds ? `${task.estimatedMinutes}m` : "—"}</dd></div>
      <div><dt>First started</dt><dd>${formatDateTime(task.startedAt)}</dd></div>
      <div><dt>Completed</dt><dd>${formatDateTime(task.completedAt)}</dd></div>
    </dl>
    ${sessions ? `<h3>Work sessions</h3><ul class="session-list">${sessions}</ul>` : "<p class='muted-text'>No finished sessions yet.</p>"}
    <div class="modal-actions">
      <button type="button" class="button" data-action="edit" data-id="${task.id}">Edit task</button>
    </div>`;
  $("#detailDialog").showModal();
}

export function closeTaskDetails() { $("#detailDialog").close(); }
