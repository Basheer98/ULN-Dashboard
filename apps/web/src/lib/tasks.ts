import type { Prisma, Task, TaskPriority, TaskStatus, User, UserRole } from "@uln/database";
import { TASK_ASSIGNEE_ROLES, taskDoneCutoff, taskPriorityRank } from "@uln/shared";

const userSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
} as const;

export type TaskUser = Pick<User, "id" | "email" | "firstName" | "lastName" | "role">;

export type SerializedTask = {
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

export function isTaskAssigneeRole(role: UserRole): boolean {
  return (TASK_ASSIGNEE_ROLES as string[]).includes(role);
}

export function serializeTask(
  task: Task & {
    createdBy: TaskUser;
    assignee: TaskUser;
    project?: { projectNumber: string } | null;
  }
): SerializedTask {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueAt: task.dueAt?.toISOString() ?? null,
    projectId: task.projectId,
    projectNumber: task.project?.projectNumber ?? null,
    completedAt: task.completedAt?.toISOString() ?? null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    createdBy: task.createdBy,
    assignee: task.assignee,
  };
}

export function sortTasks<T extends { priority: TaskPriority; dueAt: string | null; createdAt: string }>(
  tasks: T[]
): T[] {
  return [...tasks].sort((a, b) => {
    const pr = taskPriorityRank(a.priority) - taskPriorityRank(b.priority);
    if (pr !== 0) return pr;
    const aDue = a.dueAt ? Date.parse(a.dueAt) : Number.POSITIVE_INFINITY;
    const bDue = b.dueAt ? Date.parse(b.dueAt) : Number.POSITIVE_INFINITY;
    if (aDue !== bDue) return aDue - bDue;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

export function parseDueAt(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function displayName(user: TaskUser): string {
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ").trim();
  return name || user.email;
}

/** Active Kanban cards: open work + Done completed within the last 24 hours. */
export function boardTasksWhere(base: Prisma.TaskWhereInput = {}): Prisma.TaskWhereInput {
  const cutoff = taskDoneCutoff();
  return {
    AND: [
      base,
      { deletedAt: null },
      {
        OR: [
          { status: { not: "done" } },
          { status: "done", completedAt: { gte: cutoff } },
          { status: "done", completedAt: null, updatedAt: { gte: cutoff } },
        ],
      },
    ],
  };
}

/** Completed tasks older than 24 hours (History). */
export function historyTasksWhere(base: Prisma.TaskWhereInput = {}): Prisma.TaskWhereInput {
  const cutoff = taskDoneCutoff();
  return {
    AND: [
      base,
      { deletedAt: null, status: "done" },
      {
        OR: [
          { completedAt: { lt: cutoff } },
          { completedAt: null, updatedAt: { lt: cutoff } },
        ],
      },
    ],
  };
}

export { userSelect };
