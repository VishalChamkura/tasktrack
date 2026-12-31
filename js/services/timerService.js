// Timer rules in one place.
// Key idea: only ACTIVE time counts. Paused breaks are never counted,
// because each work session is recorded as { startedAt, endedAt }.
export function activeSeconds(task, now = Date.now()) {
  let total = task.trackedSeconds || 0;
  if (task.status === "in_progress" && task.lastStartedAt) {
    total += Math.max(0, Math.floor((now - task.lastStartedAt) / 1000));
  }
  return total;
}

export function startSession(task, now = Date.now()) {
  task.status = "in_progress";
  task.lastStartedAt = now;
  if (!task.startedAt) task.startedAt = now;
  task.completedAt = null;
  return task;
}

export function closeSession(task, nextStatus, now = Date.now()) {
  if (task.status === "in_progress" && task.lastStartedAt) {
    task.trackedSeconds = activeSeconds(task, now);
    task.sessions = [...(task.sessions || []), { startedAt: task.lastStartedAt, endedAt: now }];
  }
  task.status = nextStatus;
  task.lastStartedAt = null;
  if (nextStatus === "completed") task.completedAt = now;
  return task;
}

export function sessionCount(task) {
  return (task.sessions?.length || 0) + (task.status === "in_progress" ? 1 : 0);
}
