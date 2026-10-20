"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  TASK_PRIORITIES,
  TASK_PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  isTaskOnDoneBoard,
  type TaskPriority,
  type TaskStatus,
} from "@uln/shared";

type TaskUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  displayName?: string;
};

type AuditEvent = {
  id: string;
  action: string;
  actorEmail: string;
  actorName: string | null;
  fromStatus: string | null;
  toStatus: string | null;
  fromAssigneeName: string | null;
  toAssigneeName: string | null;
  fromPriority: string | null;
  toPriority: string | null;
  detail: string | null;
  createdAt: string;
  taskTitle: string;
};

export type BoardTask = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: string | null;
  projectId: string | null;
  projectNumber: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: TaskUser;
  assignee: TaskUser;
};

function displayName(user: TaskUser) {
  if (user.displayName) return user.displayName;
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return name || user.email;
}

function roleLabel(role: string) {
  return role.replace(/_/g, " ");
}

function priorityBadge(priority: TaskPriority) {
  if (priority === "critical") return "badge badge-danger";
  if (priority === "important") return "badge badge-warning";
  return "badge badge-neutral";
}

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function auditSummary(e: AuditEvent): string {
  switch (e.action) {
    case "created":
      return `Assigned to ${e.toAssigneeName ?? "someone"}`;
    case "status_changed":
      return `${e.fromStatus?.replace(/_/g, " ") ?? "?"} → ${e.toStatus?.replace(/_/g, " ") ?? "?"}`;
    case "reassigned":
      return `${e.fromAssigneeName ?? "?"} → ${e.toAssigneeName ?? "?"}`;
    case "priority_changed":
      return `${e.fromPriority ?? "?"} → ${e.toPriority ?? "?"}`;
    case "updated":
      return e.detail || "Details updated";
    case "deleted":
      return "Removed from board (history kept)";
    default:
      return e.action;
  }
}

export function TasksBoard({
  initialTasks,
  canAssign,
  currentUserId,
}: {
  initialTasks: BoardTask[];
  canAssign: boolean;
  currentUserId: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlight = searchParams.get("highlight");

  const [tasks, setTasks] = useState(initialTasks);
  const [scope, setScope] = useState<"mine" | "assigned_by_me" | "all">(
    canAssign ? "all" : "mine"
  );
  const [view, setView] = useState<"board" | "history">("board");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  /** Re-evaluate Done→History aging while the page stays open. */
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [assignees, setAssignees] = useState<TaskUser[]>([]);
  const [assigneesError, setAssigneesError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropStatus, setDropStatus] = useState<TaskStatus | null>(null);
  const [detailId, setDetailId] = useState<string | null>(highlight);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditTick, setAuditTick] = useState(0);
  const [form, setForm] = useState({
    title: "",
    description: "",
    assigneeId: "",
    priority: "normal" as TaskPriority,
    dueAt: "",
  });

  const load = useCallback(async (nextScope: typeof scope, nextView: typeof view) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/tasks?scope=${nextScope}&view=${nextView}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load tasks");
      setTasks(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAssignees = useCallback(async () => {
    if (!canAssign) return;
    setAssigneesError("");
    try {
      const res = await fetch("/api/v1/tasks/assignees");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load people");
      if (!Array.isArray(data) || data.length === 0) {
        setAssignees([]);
        setAssigneesError(
          "No office users found to assign. Create a Team user (coordinator, dispatcher, etc.) first."
        );
        return;
      }
      setAssignees(data);
      setForm((f) => ({
        ...f,
        assigneeId: f.assigneeId && data.some((u: TaskUser) => u.id === f.assigneeId)
          ? f.assigneeId
          : data[0].id,
      }));
    } catch (e) {
      setAssigneesError(e instanceof Error ? e.message : "Could not load people");
    }
  }, [canAssign]);

  useEffect(() => {
    void load(scope, view);
  }, [scope, view, load]);

  useEffect(() => {
    void loadAssignees();
  }, [loadAssignees]);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!detailId) {
      setAudit([]);
      return;
    }
    let cancelled = false;
    setAuditLoading(true);
    fetch(`/api/v1/tasks/${detailId}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.audit) setAudit(data.audit);
      })
      .catch(() => {
        if (!cancelled) setAudit([]);
      })
      .finally(() => {
        if (!cancelled) setAuditLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detailId, auditTick]);

  const columns = useMemo(() => {
    const map: Record<TaskStatus, BoardTask[]> = {
      todo: [],
      in_progress: [],
      done: [],
    };
    for (const t of tasks) {
      if (t.status === "done" && !isTaskOnDoneBoard(t, nowTick)) continue;
      map[t.status].push(t);
    }
    return map;
  }, [tasks, nowTick]);

  async function moveTask(id: string, status: TaskStatus) {
    const current = tasks.find((t) => t.id === id);
    if (!current || current.status === status) return;

    setError("");
    const prev = tasks;
    setTasks((list) =>
      list.map((t) =>
        t.id === id
          ? {
              ...t,
              status,
              completedAt: status === "done" ? new Date().toISOString() : null,
            }
          : t
      )
    );
    const res = await fetch(`/api/v1/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setTasks(prev);
      setError(data.error || "Could not update task");
      return;
    }
    setTasks((list) => list.map((t) => (t.id === id ? data : t)));
    if (detailId === id) setAuditTick((n) => n + 1);
    router.refresh();
  }

  async function deleteTask(id: string) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    if (task.status === "done") {
      setError("Completed tasks cannot be deleted — check the audit trail instead.");
      return;
    }
    if (!confirm("Remove this task from the board? The full audit history is kept.")) return;
    const res = await fetch(`/api/v1/tasks/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Could not delete");
      return;
    }
    setTasks((list) => list.filter((t) => t.id !== id));
    if (detailId === id) setDetailId(null);
    router.refresh();
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    if (!form.assigneeId) {
      setError("Choose who to assign this task to.");
      return;
    }
    setCreating(true);
    setError("");
    try {
      const res = await fetch("/api/v1/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          description: form.description || null,
          assigneeId: form.assigneeId,
          priority: form.priority,
          dueAt: form.dueAt ? new Date(`${form.dueAt}T12:00:00`).toISOString() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create task");
      setShowCreate(false);
      setForm((f) => ({
        ...f,
        title: "",
        description: "",
        dueAt: "",
        priority: "normal",
      }));
      await load(scope, view);
      setDetailId(data.id);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create task");
    } finally {
      setCreating(false);
    }
  }

  function canDrag(task: BoardTask) {
    return canAssign || task.assignee.id === currentUserId;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setView("board")}
            className={view === "board" ? "btn-primary" : "btn-secondary"}
          >
            Board
          </button>
          <button
            type="button"
            onClick={() => setView("history")}
            className={view === "history" ? "btn-primary" : "btn-secondary"}
          >
            History
          </button>
          {view === "board" &&
            (canAssign
              ? ([
                  ["mine", "My tasks"],
                  ["assigned_by_me", "Assigned by me"],
                  ["all", "All tasks"],
                ] as const)
              : ([["mine", "My tasks"]] as const)
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setScope(value)}
                className={scope === value ? "btn-primary" : "btn-secondary"}
              >
                {label}
              </button>
            ))}
          {view === "history" &&
            (canAssign
              ? ([
                  ["mine", "Mine"],
                  ["assigned_by_me", "Assigned by me"],
                  ["all", "All"],
                ] as const)
              : ([["mine", "Mine"]] as const)
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setScope(value)}
                className={scope === value ? "btn-primary" : "btn-secondary"}
              >
                {label}
              </button>
            ))}
        </div>
        {canAssign && view === "board" && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              void loadAssignees();
              setShowCreate(true);
            }}
          >
            New task
          </button>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        {view === "board"
          ? "Drag cards between columns. Done cards stay here for 24 hours, then move to History. Completed tasks cannot be deleted."
          : "Completed tasks older than 24 hours. Full audit trail is kept — click a row to open it."}
      </p>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}

      {view === "history" ? (
        <section className="bento-tile">
          {tasks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No completed tasks in history yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {tasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    className="flex w-full flex-col gap-1 py-3 text-left sm:flex-row sm:items-center sm:justify-between"
                    onClick={() => setDetailId(task.id)}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">{task.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {displayName(task.assignee)} · {roleLabel(task.assignee.role)}
                        {task.completedAt ? ` · Completed ${formatWhen(task.completedAt)}` : null}
                      </span>
                    </span>
                    <span className="badge badge-success shrink-0">Done</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
      <div className="bento lg:grid-cols-3">
        {TASK_STATUSES.map((status) => (
          <section
            key={status}
            className={`bento-tile min-h-[22rem] transition ${
              dropStatus === status && draggingId ? "ring-2 ring-accent/40" : ""
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setDropStatus(status);
            }}
            onDragLeave={() => setDropStatus((s) => (s === status ? null : s))}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/task-id") || draggingId;
              setDraggingId(null);
              setDropStatus(null);
              if (id) void moveTask(id, status);
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-sm font-semibold text-foreground">
                  {TASK_STATUS_LABELS[status]}
                </h2>
                {status === "done" ? (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">24 hours, then History</p>
                ) : null}
              </div>
              <span className="font-tech text-xs text-muted-foreground">
                {columns[status].length}
              </span>
            </div>
            <ul className="flex flex-1 flex-col gap-3">
              {columns[status].length === 0 ? (
                <li className="rounded-[var(--radius-md)] border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">
                  Drop tasks here
                </li>
              ) : (
                columns[status].map((task) => {
                  const done = task.status === "done";
                  const isMine = task.assignee.id === currentUserId;
                  const draggable = canDrag(task);
                  return (
                    <li
                      key={task.id}
                      id={`task-${task.id}`}
                      draggable={draggable}
                      onDragStart={(e) => {
                        if (!draggable) return;
                        setDraggingId(task.id);
                        e.dataTransfer.setData("text/task-id", task.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDropStatus(null);
                      }}
                      className={`rounded-[var(--radius-md)] border border-border bg-surface-elevated p-3 ${
                        draggable ? "cursor-grab active:cursor-grabbing" : ""
                      } ${highlight === task.id || detailId === task.id ? "ring-2 ring-accent/50" : ""} ${
                        draggingId === task.id ? "opacity-50" : ""
                      }`}
                    >
                      <button
                        type="button"
                        className="w-full text-left"
                        onClick={() => setDetailId(task.id)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={`text-sm font-medium ${
                              done ? "text-muted-foreground line-through" : "text-foreground"
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.priority !== "normal" && (
                            <span className={priorityBadge(task.priority)}>
                              {TASK_PRIORITY_LABELS[task.priority]}
                            </span>
                          )}
                        </div>
                        {task.description ? (
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                            {task.description}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>
                            {displayName(task.assignee)}{" "}
                            <span className="font-tech">({roleLabel(task.assignee.role)})</span>
                          </span>
                          {task.dueAt ? (
                            <span>Due {new Date(task.dueAt).toLocaleDateString()}</span>
                          ) : null}
                        </div>
                      </button>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {TASK_STATUSES.filter((s) => s !== task.status).map((s) => (
                          <button
                            key={s}
                            type="button"
                            className="btn-ghost px-2 py-1 text-xs"
                            onClick={() => void moveTask(task.id, s)}
                            disabled={!canAssign && !isMine}
                          >
                            → {TASK_STATUS_LABELS[s]}
                          </button>
                        ))}
                        {canAssign && !done && (
                          <button
                            type="button"
                            className="btn-ghost px-2 py-1 text-xs text-danger"
                            onClick={() => void deleteTask(task.id)}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          </section>
        ))}
      </div>
      )}

      {detailId && (
        <section className="bento-tile">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold">Audit trail</h2>
            <button type="button" className="btn-ghost text-sm" onClick={() => setDetailId(null)}>
              Close
            </button>
          </div>
          {auditLoading ? (
            <p className="text-sm text-muted-foreground">Loading history…</p>
          ) : audit.length === 0 ? (
            <p className="text-sm text-muted-foreground">No history yet.</p>
          ) : (
            <ol className="space-y-3">
              {audit.map((e) => (
                <li
                  key={e.id}
                  className="border-l-2 border-accent/40 pl-3 text-sm"
                >
                  <p className="font-tech text-xs text-muted-foreground">
                    {formatWhen(e.createdAt)}
                  </p>
                  <p className="font-medium text-foreground">
                    {e.actorName || e.actorEmail} — {e.action.replace(/_/g, " ")}
                  </p>
                  <p className="text-muted-foreground">{auditSummary(e)}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !creating) setShowCreate(false);
          }}
        >
          <form
            onSubmit={createTask}
            className="w-full max-w-lg space-y-4 border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
            style={{ borderRadius: "var(--radius-lg)" }}
          >
            <h2 className="font-display text-lg font-semibold leading-none">New task</h2>
            <div className="space-y-1.5">
              <label className="label !mb-0" htmlFor="task-title">
                Title
              </label>
              <input
                id="task-title"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Check Utah projects and send a report"
              />
            </div>
            <div className="space-y-1.5">
              <label className="label !mb-0" htmlFor="task-details">
                Details
              </label>
              <textarea
                id="task-details"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <label className="label !mb-0" htmlFor="task-assignee">
                Assign to
              </label>
              {assigneesError ? (
                <p className="text-sm text-danger">{assigneesError}</p>
              ) : (
                <select
                  id="task-assignee"
                  required
                  value={form.assigneeId}
                  onChange={(e) => setForm((f) => ({ ...f, assigneeId: e.target.value }))}
                >
                  <option value="" disabled>
                    Select a person…
                  </option>
                  {assignees.map((u) => (
                    <option key={u.id} value={u.id}>
                      {displayName(u)} — {roleLabel(u.role)}
                    </option>
                  ))}
                </select>
              )}
              <p className="text-xs text-muted-foreground">
                Admin, dispatcher, accountant, or project coordinator.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
              <div className="space-y-1.5">
                <label className="label !mb-0" htmlFor="task-priority">
                  Priority
                </label>
                <select
                  id="task-priority"
                  value={form.priority}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, priority: e.target.value as TaskPriority }))
                  }
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {TASK_PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="label !mb-0" htmlFor="task-due">
                  Due date
                </label>
                <input
                  id="task-due"
                  type="date"
                  value={form.dueAt}
                  onChange={(e) => setForm((f) => ({ ...f, dueAt: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowCreate(false)}
                disabled={creating}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={creating || !form.assigneeId || !!assigneesError}
              >
                {creating ? "Creating…" : "Assign task"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
