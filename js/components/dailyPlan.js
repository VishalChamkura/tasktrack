import { escapeHtml } from "../utils/dom.js";
import { formatDuration, todayKey } from "../utils/formatters.js";

// ============================================================
// Daily Focus: Morning Plan -> Evening Review.
// Plan data lives in user_settings.settings.dailyPlans[date]:
// { focus, taskIds, top3Ids, reflection, reviewedAt }
// No extra database table needed; syncs like theme settings.
// ============================================================

export function emptyPlan() {
  return { focus: "", taskIds: [], top3Ids: [], reflection: "", reviewedAt: null };
}

export function planFor(dailyPlans, dateKey) {
  return { ...emptyPlan(), ...((dailyPlans || {})[dateKey] || {}) };
}

export function taskState(task) {
  if (!task) return "missing";
  if (task.status === "completed") return "done";
  if ((task.trackedSeconds || 0) > 0 || task.status === "in_progress" || task.status === "paused") return "partial";
  return "not_done";
}

// Score: done=1, partial=0.5, weighted x2 for Top 3 tasks.
export function computeDayScore(plan, tasksById) {
  const ids = plan.taskIds || [];
  if (!ids.length) return { percent: 0, done: 0, partial: 0, notDone: 0, total: 0, top3Done: 0, top3Total: 0 };
  let points = 0, weight = 0, done = 0, partial = 0, notDone = 0, top3Done = 0;
  for (const id of ids) {
    const state = taskState(tasksById.get(id));
    const isTop = (plan.top3Ids || []).includes(id);
    const w = isTop ? 2 : 1;
    weight += w;
    if (state === "done") { points += w; done += 1; if (isTop) top3Done += 1; }
    else if (state === "partial") { points += w * 0.5; partial += 1; }
    else notDone += 1;
  }
  return {
    percent: weight ? Math.round((points / weight) * 100) : 0,
    done, partial, notDone, total: ids.length,
    top3Done, top3Total: (plan.top3Ids || []).length,
  };
}

export function computeStreak(dailyPlans, tasksById, today = todayKey()) {
  let streak = 0;
  const cursor = new Date(`${today}T12:00:00`);
  // Today counts only if already reviewed/scored; otherwise start yesterday.
  const todayPlan = planFor(dailyPlans, today);
  if (!todayPlan.reviewedAt && computeDayScore(todayPlan, tasksById).percent < 50) {
    cursor.setDate(cursor.getDate() - 1);
  }
  for (let i = 0; i < 365; i += 1) {
    const key = cursor.toISOString().slice(0, 10);
    const plan = planFor(dailyPlans, key);
    if (!plan.taskIds.length) break;
    if (computeDayScore(plan, tasksById).percent >= 50) { streak += 1; cursor.setDate(cursor.getDate() - 1); }
    else break;
  }
  return streak;
}

function dateLabel(key) {
  return new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

export function renderDailyPlan(element, { tasks, dailyPlans, callbacks }) {
  const today = todayKey();
  const plan = planFor(dailyPlans, today);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const planned = plan.taskIds.map((id) => byId.get(id)).filter(Boolean);
  const available = tasks.filter((t) => t.status !== "completed" && !plan.taskIds.includes(t.id));
  const score = computeDayScore(plan, byId);
  const streak = computeStreak(dailyPlans, byId, today);
  const plannedMinutes = planned.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
  const trackedSeconds = planned.reduce((sum, t) => sum + (t.trackedSeconds || 0), 0);
  const hour = new Date().getHours();
  const phase = hour < 12 ? "🌅 Morning Plan" : hour < 18 ? "☀️ Today's Focus" : "🌙 Evening Review";
  const verdict = !plan.taskIds.length ? "Assign your day in the morning, review it at night."
    : score.percent >= 90 ? "🏆 Outstanding day!" : score.percent >= 70 ? "⭐ Great day"
    : score.percent >= 50 ? "👍 Solid progress" : score.percent > 0 ? "🌱 Started — keep going" : "🎯 Plan set. Start with a Top 3.";

  const history = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const p = planFor(dailyPlans, key);
    const s = computeDayScore(p, byId);
    history.push({ key, percent: p.taskIds.length ? s.percent : null });
  }

  element.innerHTML = `
    <div class="daily-head">
      <div>
        <h2>${phase}</h2>
        <p class="muted-text">${dateLabel(today)} · ${verdict}</p>
      </div>
      <div class="daily-score" title="Day score">
        <strong>${score.percent}%</strong><span>day score</span>
      </div>
    </div>
    <div class="daily-progress"><div style="width:${score.percent}%"></div></div>
    <div class="daily-stats">
      <span>✅ ${score.done}/${score.total} done</span>
      <span>⭐ Top 3: ${score.top3Done}/${score.top3Total}</span>
      <span>⏱ Planned ${plannedMinutes}m · Tracked ${formatDuration(trackedSeconds)}</span>
      <span>🔥 ${streak}-day streak</span>
    </div>

    <label class="form-field"><span>🎯 Today's focus (one line)</span>
      <input id="dailyFocus" maxlength="120" placeholder="Example: Finish report + 1 hour study" value="${escapeHtml(plan.focus)}" />
    </label>

    <h3>Assigned for today</h3>
    <div class="daily-list">
      ${planned.length ? planned.map((task) => {
        const state = taskState(task);
        const isTop = plan.top3Ids.includes(task.id);
        const carries = task.metadata?.carryCount || 0;
        return `<div class="daily-item ${state}">
          <span class="daily-state">${state === "done" ? "✅" : state === "partial" ? "⏳" : "⬜"}</span>
          <div class="daily-item__body">
            <strong>${escapeHtml(task.title)}</strong>
            <small>${task.estimatedMinutes || 0}m planned · ${formatDuration(task.trackedSeconds || 0)} tracked${carries >= 3 ? ` · ⚠️ carried ${carries}× — break it smaller or drop it` : carries ? ` · carried ${carries}×` : ""}</small>
          </div>
          <button type="button" class="button button--small ${isTop ? "button--primary" : ""}" data-daily-top="${task.id}" title="Toggle Top 3">${isTop ? "⭐ Top 3" : "☆ Top 3"}</button>
          <button type="button" class="button button--small" data-daily-remove="${task.id}">Remove</button>
        </div>`;
      }).join("") : `<p class="muted-text">Nothing assigned yet. Pick tasks below or quick-add — morning-you decides, evening-you reviews.</p>`}
    </div>

    <div class="daily-quickadd">
      <input id="dailyQuickTitle" maxlength="120" placeholder="Quick add for today… e.g. Revise thermodynamics 45m" />
      <button type="button" class="button button--primary" id="dailyQuickAdd">＋ Add to today</button>
    </div>

    ${available.length ? `<h3>Add from my tasks</h3><div class="daily-available">
      ${available.slice(0, 12).map((task) => `<button type="button" class="button button--small" data-daily-add="${task.id}">＋ ${escapeHtml(task.title)}</button>`).join("")}
    </div>` : ""}

    <h3>🌙 Evening review</h3>
    <label class="form-field"><span>Reflection — what went well / what blocked me?</span>
      <textarea id="dailyReflection" rows="2" maxlength="600" placeholder="One honest line is enough.">${escapeHtml(plan.reflection)}</textarea>
    </label>
    <div class="daily-actions">
      <button type="button" class="button button--primary" id="dailyReviewDone">${plan.reviewedAt ? "✓ Reviewed — update review" : "✓ Finish evening review"}</button>
      <button type="button" class="button" id="dailyCarry" ${score.notDone + score.partial ? "" : "disabled"}>↪ Carry unfinished to tomorrow (${score.notDone + score.partial})</button>
    </div>
    ${plan.reviewedAt ? `<p class="muted-text">Reviewed ${new Date(plan.reviewedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · Score ${score.percent}%</p>` : ""}

    <h3>Last 7 days</h3>
    <div class="daily-history">
      ${history.map((h) => `<div class="daily-history__day ${h.percent === null ? "empty" : h.percent >= 70 ? "great" : h.percent >= 50 ? "ok" : "low"}">
        <span>${dateLabel(h.key).split(" ")[0]}</span><strong>${h.percent === null ? "—" : `${h.percent}%`}</strong>
      </div>`).join("")}
    </div>`;

  element.querySelector("#dailyFocus").addEventListener("change", (e) => callbacks.onFocus(e.target.value.trim()));
  element.querySelector("#dailyReflection").addEventListener("change", (e) => callbacks.onReflection(e.target.value.trim()));
  element.querySelector("#dailyQuickAdd").addEventListener("click", () => {
    const input = element.querySelector("#dailyQuickTitle");
    if (input.value.trim()) callbacks.onQuickAdd(input.value.trim());
  });
  element.querySelector("#dailyQuickTitle").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.value.trim()) callbacks.onQuickAdd(e.target.value.trim());
  });
  element.querySelector("#dailyReviewDone").addEventListener("click", () => callbacks.onReview());
  element.querySelector("#dailyCarry").addEventListener("click", () => callbacks.onCarry());
  element.querySelectorAll("[data-daily-add]").forEach((b) => b.addEventListener("click", () => callbacks.onAdd(b.dataset.dailyAdd)));
  element.querySelectorAll("[data-daily-remove]").forEach((b) => b.addEventListener("click", () => callbacks.onRemove(b.dataset.dailyRemove)));
  element.querySelectorAll("[data-daily-top]").forEach((b) => b.addEventListener("click", () => callbacks.onToggleTop(b.dataset.dailyTop)));
}
