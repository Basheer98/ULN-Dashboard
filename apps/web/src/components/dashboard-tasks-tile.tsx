import Link from "next/link";
import {
  TASK_PRIORITY_LABELS,
  isTaskOnDoneBoard,
  type TaskPriority,
  type TaskStatus,
} from "@uln/shared";

export type DashboardTask = {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: string | null;
  completedAt?: string | null;
  updatedAt?: string;
};

function priorityClass(priority: TaskPriority) {
  if (priority === "critical") return "badge badge-danger";
  if (priority === "important") return "badge badge-warning";
  return "";
}

export function DashboardTasksTile({ tasks }: { tasks: DashboardTask[] }) {
  const open = tasks.filter((t) => t.status !== "done");
  const done = tasks
    .filter((t) =>
      isTaskOnDoneBoard({
        status: t.status,
        completedAt: t.completedAt ?? null,
        updatedAt: t.updatedAt ?? t.dueAt ?? new Date().toISOString(),
      })
    )
    .slice(0, 3);
  const shown = [...open.slice(0, 6), ...done];

  return (
    <section className="bento-tile">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-foreground">My tasks</h2>
        <Link href="/tasks" className="link text-sm">
          Open board
        </Link>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">No tasks assigned to you yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {shown.map((task) => {
            const isDone = task.status === "done";
            return (
              <li key={task.id}>
                <Link
                  href={`/tasks?highlight=${task.id}`}
                  className="flex items-start justify-between gap-3 py-2.5 text-sm hover:text-accent"
                >
                  <span className="min-w-0">
                    <span
                      className={`block ${
                        isDone ? "text-muted-foreground line-through" : "text-foreground"
                      }`}
                    >
                      {task.title}
                    </span>
                    {task.dueAt && !isDone ? (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        Due {new Date(task.dueAt).toLocaleDateString()}
                      </span>
                    ) : null}
                  </span>
                  {task.priority !== "normal" && !isDone ? (
                    <span className={`${priorityClass(task.priority)} shrink-0`}>
                      {TASK_PRIORITY_LABELS[task.priority]}
                    </span>
                  ) : isDone ? (
                    <span className="badge badge-success shrink-0">Done</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {open.length > 6 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          +{open.length - 6} more open — view the board
        </p>
      ) : null}
    </section>
  );
}
