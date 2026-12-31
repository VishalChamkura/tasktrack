import { escapeHtml } from "../utils/dom.js";
import { formatClock, formatTime, formatDuration } from "../utils/formatters.js";
import { activeSeconds } from "../services/timerService.js";

export function renderTimerPanel(element, task, now = Date.now()) {
  if (!task) {
    element.innerHTML = `
      <div class="timer-panel__label">CURRENT TASK</div>
      <h3 class="timer-panel__name">No task running</h3>
      <div class="timer-panel__clock">00:00:00</div>
      <p class="muted-text">Start a task to track your time.</p>`;
    return;
  }
  const estimate = task.estimatedMinutes ? ` · est. ${task.estimatedMinutes}m` : "";
  element.innerHTML = `
    <div class="timer-panel__label">CURRENT TASK</div>
    <h3 class="timer-panel__name">${escapeHtml(task.title)}</h3>
    <div class="timer-panel__clock" data-live-clock>${formatClock(activeSeconds(task, now))}</div>
    <p class="muted-text">This session started ${formatTime(task.lastStartedAt)}${estimate}<br>
    Total active: ${formatDuration(activeSeconds(task, now))} (breaks excluded)</p>
    <div class="timer-panel__buttons">
      <button type="button" class="button button--primary" data-action="pause" data-id="${task.id}">⏸ Pause</button>
      <button type="button" class="button" data-action="complete" data-id="${task.id}">✓ Finish</button>
    </div>`;
}
