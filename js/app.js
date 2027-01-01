import { $, $$ } from "./utils/dom.js";
import { greeting, formatClock, formatDuration } from "./utils/formatters.js";
import { isCloudConfigured } from "./config.js";
import { storageService } from "./services/storageService.js";
import { authService } from "./services/authService.js";
import { initTelegram } from "./services/telegramService.js";
import { activeSeconds } from "./services/timerService.js";
import { taskStore } from "./state/taskState.js";
import { renderSummary, renderReport, summarize } from "./components/dashboard.js";
import { renderTaskList } from "./components/taskList.js";
import { renderTimerPanel } from "./components/timerPanel.js";
import { renderAuthScreen, renderUserChip } from "./components/authPanel.js";
import { renderDailyPlan, planFor, computeDayScore, taskState } from "./components/dailyPlan.js";
import { todayKey } from "./utils/formatters.js";
import {
  openTaskForm, closeTaskForm, readTaskForm, showTaskFormError,
  openTaskDetails, closeTaskDetails,
} from "./components/taskModal.js";

const viewState = { view: "dashboard", search: "", status: "all", priority: "all" };
const VIEW_TITLES = {
  dashboard: "Today's tasks", today: "Daily Focus", tasks: "My tasks",
  completed: "Completed tasks", reports: "Time reports",
};
let currentUser = null;
let dailyPlans = {};

function visibleTasks(tasks) {
  let list = tasks;
  if (viewState.view === "dashboard") list = list.filter((t) => t.status !== "completed");
  if (viewState.view === "completed") list = list.filter((t) => t.status === "completed");
  if (viewState.status !== "all") list = list.filter((t) => t.status === viewState.status);
  if (viewState.priority !== "all") list = list.filter((t) => t.priority === viewState.priority);
  if (viewState.search) {
    const query = viewState.search.toLowerCase();
    list = list.filter((t) => `${t.title} ${t.description}`.toLowerCase().includes(query));
  }
  const rank = { in_progress: 0, paused: 1, pending: 2, completed: 3 };
  return [...list].sort((a, b) =>
    (rank[a.status] - rank[b.status]) ||
    String(a.dueDate || "9999").localeCompare(String(b.dueDate || "9999")) ||
    (b.createdAt - a.createdAt));
}

function saveDailyPlans() {
  storageService.saveSettings(currentUser, { dailyPlans })
    .catch((error) => showBanner(`Daily plan sync problem: ${error.message}`, true));
}
function updateTodayPlan(mutator) {
  const key = todayKey();
  const plan = planFor(dailyPlans, key);
  mutator(plan);
  dailyPlans = { ...dailyPlans, [key]: plan };
  saveDailyPlans();
  render();
}
const dailyCallbacks = {
  onFocus: (focus) => updateTodayPlan((plan) => { plan.focus = focus; }),
  onReflection: (reflection) => updateTodayPlan((plan) => { plan.reflection = reflection; }),
  onAdd: (id) => updateTodayPlan((plan) => { if (!plan.taskIds.includes(id)) plan.taskIds.push(id); }),
  onRemove: (id) => updateTodayPlan((plan) => {
    plan.taskIds = plan.taskIds.filter((x) => x !== id);
    plan.top3Ids = plan.top3Ids.filter((x) => x !== id);
  }),
  onToggleTop: (id) => {
    const plan = planFor(dailyPlans, todayKey());
    if (!plan.top3Ids.includes(id) && plan.top3Ids.length >= 3) {
      showBanner("Top 3 is full — unstar one first. Focus means choosing.", true);
      return;
    }
    updateTodayPlan((p) => {
      p.top3Ids = p.top3Ids.includes(id) ? p.top3Ids.filter((x) => x !== id) : [...p.top3Ids, id];
    });
  },
  onQuickAdd: (rawTitle) => {
    const match = rawTitle.match(/^(.*?)\s+(\d+)\s*m(?:in)?$/i);
    const title = match ? match[1].trim() : rawTitle;
    const estimatedMinutes = match ? Number(match[2]) : 30;
    const task = taskStore.add({ title, estimatedMinutes, dueDate: todayKey(), priority: "medium" });
    updateTodayPlan((plan) => { plan.taskIds.push(task.id); });
  },
  onReview: () => {
    updateTodayPlan((plan) => { plan.reviewedAt = Date.now(); });
    const plan = planFor(dailyPlans, todayKey());
    const score = computeDayScore(plan, new Map(taskStore.getAll().map((t) => [t.id, t])));
    showBanner(`🌙 Evening review saved — day score ${score.percent}% (${score.done}/${score.total} done).`);
  },
  onCarry: () => {
    const today = todayKey();
    const tomorrowDate = new Date(`${today}T12:00:00`);
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = tomorrowDate.toISOString().slice(0, 10);
    const plan = planFor(dailyPlans, today);
    const unfinished = plan.taskIds.filter((id) => taskState(taskStore.getById(id)) !== "done");
    if (!unfinished.length) return;
    const tomorrowPlan = planFor(dailyPlans, tomorrow);
    for (const id of unfinished) {
      if (!tomorrowPlan.taskIds.includes(id)) tomorrowPlan.taskIds.push(id);
      const task = taskStore.getById(id);
      if (task) {
        task.metadata = { ...(task.metadata || {}), carryCount: (task.metadata?.carryCount || 0) + 1 };
        task.dueDate = tomorrow;
        taskStore.persist(task);
      }
    }
    dailyPlans = { ...dailyPlans, [tomorrow]: tomorrowPlan };
    saveDailyPlans();
    showBanner(`↪ ${unfinished.length} unfinished task(s) carried to tomorrow. Tomorrow-you has a head start.`);
    render();
  },
};

function render(tasks = taskStore.getAll()) {
  $("#greeting").textContent = greeting();
  $("#todayLine").textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  }) + " · here is your productivity overview.";
  renderSummary($("#summarySection"), tasks);
  const dailyPanel = $("#dailyPanel");
  dailyPanel.hidden = viewState.view !== "today";
  if (viewState.view === "today") {
    renderDailyPlan(dailyPanel, { tasks, dailyPlans, callbacks: dailyCallbacks });
  }
  $("#listTitle").textContent = VIEW_TITLES[viewState.view];
  const isReports = viewState.view === "reports";
  $("#taskList").hidden = isReports;
  $("#reportPanel").hidden = !isReports;
  if (isReports) renderReport($("#reportPanel"), tasks);
  else renderTaskList($("#taskList"), visibleTasks(tasks),
    viewState.view === "completed"
      ? "No completed tasks yet. Finish a task and its time taken will appear here."
      : "No tasks here yet. Click “＋ Add task” to create your first one.");
  renderTimerPanel($("#timerPanel"), taskStore.running());
  const completed = tasks.filter((t) => t.status === "completed")
    .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0)).slice(0, 5);
  renderTaskList($("#completedTaskList"), completed, "Nothing completed yet.");
}

function tick() {
  const running = taskStore.running();
  if (!running) return;
  const seconds = activeSeconds(running);
  const clock = $("[data-live-clock]");
  if (clock) clock.textContent = formatClock(seconds);
  $$(`[data-live-time="${running.id}"]`).forEach((el) => { el.textContent = formatDuration(seconds); });
  const today = $("[data-live-today]");
  if (today) today.textContent = formatDuration(summarize(taskStore.getAll()).todaySeconds);
}

function applyTheme(theme, { save = true } = {}) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.body.classList.toggle("dark", theme === "dark" || (theme === "system" && prefersDark));
  $("#themeSelect").value = theme;
  if (save) {
    storageService.saveThemeLocal(theme);
    storageService.saveSettings(currentUser, { theme }).catch(() => { /* offline: local copy kept */ });
  }
}

function showBanner(message, isError = false) {
  const banner = $("#syncBanner");
  banner.textContent = message;
  banner.className = `sync-banner${isError ? " sync-banner--error" : ""}`;
  banner.hidden = !message;
}

function handleAction(action, id) {
  const task = taskStore.getById(id);
  if (action === "start") taskStore.start(id);
  else if (action === "pause") taskStore.pause(id);
  else if (action === "complete") taskStore.complete(id);
  else if (action === "restore") taskStore.restore(id);
  else if (action === "edit" && task) { closeTaskDetails(); openTaskForm(task); }
  else if (action === "details" && task) openTaskDetails(task);
  else if (action === "delete" && task && confirm(`Delete “${task.title}”? This cannot be undone.`)) taskStore.remove(id);
}

function exportTasks() {
  const payload = JSON.stringify(
    { app: "TaskTrack", version: 2, exportedAt: new Date().toISOString(), tasks: taskStore.getAll() },
    null, 2,
  );
  const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `tasktrack-export-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

async function importTasks(file) {
  try {
    const parsed = JSON.parse(await file.text());
    const tasks = Array.isArray(parsed) ? parsed : parsed.tasks;
    if (!Array.isArray(tasks)) throw new Error("No tasks found in that file.");
    const count = taskStore.importTasks(tasks);
    showBanner(count ? `Imported ${count} task(s).` : "Nothing new to import — those tasks already exist.");
  } catch (error) {
    showBanner(`Import failed: ${error.message}`, true);
  }
}

async function enterApp(user) {
  currentUser = user;
  $("#authScreen").hidden = true;
  $("#app").hidden = false;
  renderUserChip($("#userChip"), user, { onSignOut: () => authService.signOut() });
  $("#storageNote").textContent = storageService.isCloud(user)
    ? "☁ Cloud mode: tasks sync to your account on every device."
    : "Demo mode: tasks are saved in this browser only. Add your free Supabase keys in js/config.js for login + sync (see docs/DEPLOY-FREE.md).";
  showBanner(storageService.isCloud(user) ? "" :
    "Demo mode — no login, data stays in this browser. Follow docs/DEPLOY-FREE.md to enable free cloud sync.");
  try {
    const settings = await storageService.loadSettings(user);
    dailyPlans = settings.dailyPlans || {};
    if (settings.theme) applyTheme(settings.theme, { save: false });
    await taskStore.load(user);
  } catch (error) {
    showBanner(`Could not load your tasks: ${error.message}. Check your Supabase URL/key and that db/schema.sql was run.`, true);
    render([]);
  }
}

function showLogin() {
  currentUser = null;
  $("#app").hidden = true;
  const screen = $("#authScreen");
  screen.hidden = false;
  renderAuthScreen(screen, {
    onSignIn: async (email, password) => {
      const data = await authService.signIn(email, password);
      if (!data.session) throw new Error("Login did not create a session. Confirm your email, or turn off email confirmation in Supabase.");
    },
    onSignUp: async (email, password, showNotice) => {
      const data = await authService.signUp(email, password);
      if (!data.session) showNotice("Account created. Check your email to confirm, then log in. (Or turn off email confirmation in Supabase → Authentication → Providers → Email.)");
    },
  });
}

function wireUi() {
  window.matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", () => applyTheme($("#themeSelect").value, { save: false }));
  $("#themeSelect").addEventListener("change", (e) => applyTheme(e.target.value));

  $$(".navigation__link").forEach((link) => link.addEventListener("click", () => {
    viewState.view = link.dataset.view;
    $$(".navigation__link").forEach((l) => l.classList.toggle("navigation__link--active", l === link));
    render();
  }));
  $("#searchInput").addEventListener("input", (e) => { viewState.search = e.target.value.trim(); render(); });
  $("#statusFilter").addEventListener("change", (e) => { viewState.status = e.target.value; render(); });
  $("#priorityFilter").addEventListener("change", (e) => { viewState.priority = e.target.value; render(); });

  $("#openTaskButton").addEventListener("click", () => openTaskForm());
  $("#openTaskButtonSecondary").addEventListener("click", () => openTaskForm());
  $("#closeTaskButton").addEventListener("click", closeTaskForm);
  $("#cancelTaskButton").addEventListener("click", closeTaskForm);
  $("#closeDetailButton").addEventListener("click", closeTaskDetails);
  $("#taskForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const data = readTaskForm();
    if (!data.title) { showTaskFormError("Please enter a task title."); return; }
    if (data.id) taskStore.update(data.id, data); else taskStore.add(data);
    closeTaskForm();
  });

  $("#exportButton").addEventListener("click", exportTasks);
  $("#importButton").addEventListener("click", () => $("#importFile").click());
  $("#importFile").addEventListener("change", (e) => {
    if (e.target.files[0]) importTasks(e.target.files[0]);
    e.target.value = "";
  });

  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-action]");
    if (button) handleAction(button.dataset.action, button.dataset.id);
  });

  taskStore.onSyncError = (error) =>
    showBanner(`Sync problem: ${error.message}. Your change is kept on screen — check your connection and try again.`, true);
  taskStore.subscribe(render);
  setInterval(tick, 1000);
}

async function init() {
  const telegram = initTelegram();
  applyTheme(
    telegram.inTelegram && telegram.colorScheme ? telegram.colorScheme : storageService.loadThemeLocal(),
    { save: false },
  );
  wireUi();
  if (!isCloudConfigured()) { await enterApp(null); return; }  // demo mode
  // Show login immediately: never leave a blank page while the
  // Supabase library/session loads over the network.
  showLogin();
  // Defer out of Supabase's auth callback: querying Supabase inside
  // onAuthStateChange can deadlock the session lock (login appears
  // to do nothing). setTimeout lets the auth event finish first.
  authService.onChange((user) => {
    setTimeout(() => { user ? enterApp(user) : showLogin(); }, 0);
  });
  try {
    await authService.init();
  } catch (error) {
    showLogin();
    const errorBox = document.querySelector("#authError");
    if (errorBox) {
      errorBox.textContent = `Could not reach the login service: ${error.message}. Check your internet and refresh.`;
      errorBox.hidden = false;
    }
  }
}

init();
