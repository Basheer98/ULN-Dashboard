import { z } from "zod";

export const TASK_STATUSES = ["todo", "in_progress", "done"] as const;
export const TASK_PRIORITIES = ["normal", "important", "critical"] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const taskStatusSchema = z.enum(TASK_STATUSES);
export const taskPrioritySchema = z.enum(TASK_PRIORITIES);

/** Empty/null clears due date; omitted key stays undefined (no update). */
const dueAtSchema = z
  .string()
  .optional()
  .nullable()
  .transform((v) => {
    if (v === undefined) return undefined;
    if (!v || v === "") return null;
    return v;
  })
  .refine(
    (v) => v === undefined || v === null || !Number.isNaN(Date.parse(v)),
    "Invalid due date"
  );

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(4000).optional().nullable(),
  assigneeId: z.string().min(1, "Assignee is required"),
  priority: taskPrioritySchema.optional().default("normal"),
  dueAt: dueAtSchema,
  projectId: z.string().min(1).optional().nullable(),
  status: taskStatusSchema.optional().default("todo"),
});

export const taskUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(4000).optional().nullable(),
  assigneeId: z.string().min(1).optional(),
  priority: taskPrioritySchema.optional(),
  dueAt: dueAtSchema,
  projectId: z.string().min(1).optional().nullable(),
  status: taskStatusSchema.optional(),
});

export type TaskCreateInput = z.infer<typeof taskCreateSchema>;
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  normal: "Normal",
  important: "Important",
  critical: "Critical",
};

/** Sort: critical first, then important, then normal; then due date. */
export function taskPriorityRank(priority: TaskPriority): number {
  switch (priority) {
    case "critical":
      return 0;
    case "important":
      return 1;
    default:
      return 2;
  }
}

/** Done cards stay on the Kanban Done column this long, then move to History. */
export const TASK_DONE_ON_BOARD_MS = 24 * 60 * 60 * 1000;

export function taskDoneCutoff(now = new Date()): Date {
  return new Date(now.getTime() - TASK_DONE_ON_BOARD_MS);
}

/** Effective completion time (completedAt, else updatedAt for legacy rows). */
export function taskCompletedAtMs(task: {
  status: string;
  completedAt?: string | Date | null;
  updatedAt: string | Date;
}): number | null {
  if (task.status !== "done") return null;
  const raw = task.completedAt ?? task.updatedAt;
  const ms = raw instanceof Date ? raw.getTime() : Date.parse(String(raw));
  return Number.isNaN(ms) ? null : ms;
}

/** Still visible in the Done column (< 24h). */
export function isTaskOnDoneBoard(
  task: {
    status: string;
    completedAt?: string | Date | null;
    updatedAt: string | Date;
  },
  now = Date.now()
): boolean {
  const completed = taskCompletedAtMs(task);
  if (completed == null) return false;
  return now - completed < TASK_DONE_ON_BOARD_MS;
}

/** Completed long enough ago to live in History only. */
export function isTaskInDoneHistory(
  task: {
    status: string;
    completedAt?: string | Date | null;
    updatedAt: string | Date;
  },
  now = Date.now()
): boolean {
  const completed = taskCompletedAtMs(task);
  if (completed == null) return false;
  return now - completed >= TASK_DONE_ON_BOARD_MS;
}
