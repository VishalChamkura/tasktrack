import { renderTaskCard } from "./taskCard.js";

export function renderTaskList(element, tasks, emptyMessage) {
  element.innerHTML = tasks.length
    ? tasks.map((task) => renderTaskCard(task)).join("")
    : `<div class="empty-state">${emptyMessage}</div>`;
}
