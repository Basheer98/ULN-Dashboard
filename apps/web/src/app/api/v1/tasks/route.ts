import { NextRequest } from "next/server";
import {
  TASK_ASSIGNEE_ROLES,
  hasPermission,
  taskCreateSchema,
} from "@uln/shared";
import { prisma } from "@/lib/prisma";
import { getRequestUser } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, requireUser } from "@/lib/api";
import { notifyUser } from "@/lib/notifications";
import { recordTaskAudit } from "@/lib/task-audit";
import {
  boardTasksWhere,
  displayName,
  historyTasksWhere,
  isTaskAssigneeRole,
  parseDueAt,
  serializeTask,
  sortTasks,
  userSelect,
} from "@/lib/tasks";

function scopeBase(
  userId: string,
  canAssign: boolean,
  scope: string,
  assigneeId: string | null
) {
  if (scope === "assigned_by_me" && canAssign) return { createdById: userId };
  if (scope === "all" && canAssign) return {};
  if (assigneeId && canAssign) return { assigneeId };
  return { assigneeId: userId };
}

export async function GET(request: NextRequest) {
  try {
    const user = requireUser(await getRequestUser(request));
    if (!hasPermission(user.role, "tasks:read")) {
      return jsonError("Forbidden", 403);
    }

    const { searchParams } = request.nextUrl;
    const scope = searchParams.get("scope") ?? "mine";
    const view = searchParams.get("view") === "history" ? "history" : "board";
    const assigneeId = searchParams.get("assigneeId");
    const canAssign = hasPermission(user.role, "tasks:assign");

    const base = scopeBase(user.id, canAssign, scope, assigneeId);
    const where =
      view === "history" ? historyTasksWhere(base) : boardTasksWhere(base);

    const tasks = await prisma.task.findMany({
      where,
      include: {
        createdBy: { select: userSelect },
        assignee: { select: userSelect },
        project: { select: { projectNumber: true } },
      },
      orderBy:
        view === "history"
          ? [{ completedAt: "desc" }, { updatedAt: "desc" }]
          : { createdAt: "desc" },
      take: view === "history" ? 300 : 200,
    });

    const payload =
      view === "history"
        ? tasks.map(serializeTask)
        : sortTasks(tasks.map(serializeTask));

    return jsonOk(payload);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireUser(await getRequestUser(request));
    if (!hasPermission(user.role, "tasks:assign")) {
      return jsonError("Forbidden", 403);
    }

    const body = await request.json();
    const parsed = taskCreateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.errors[0]?.message || "Invalid input", 400);
    }

    if (!parsed.data.assigneeId?.trim()) {
      return jsonError("Choose who to assign this task to", 400);
    }

    const [actor, assignee] = await Promise.all([
      prisma.user.findUnique({
        where: { id: user.id },
        select: { id: true, email: true, firstName: true, lastName: true, role: true },
      }),
      prisma.user.findFirst({
        where: {
          id: parsed.data.assigneeId,
          isActive: true,
          role: { in: [...TASK_ASSIGNEE_ROLES] },
        },
        select: userSelect,
      }),
    ]);

    if (!actor) return jsonError("Unauthorized", 401);
    if (!assignee || !isTaskAssigneeRole(assignee.role)) {
      return jsonError(
        "Assignee must be an active office user (admin, dispatcher, accountant, or coordinator)",
        400
      );
    }

    if (parsed.data.projectId) {
      const project = await prisma.project.findFirst({
        where: { id: parsed.data.projectId, deletedAt: null },
        select: { id: true },
      });
      if (!project) return jsonError("Project not found", 404);
    }

    const task = await prisma.task.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        assigneeId: assignee.id,
        createdById: user.id,
        priority: parsed.data.priority,
        status: parsed.data.status ?? "todo",
        dueAt: parseDueAt(parsed.data.dueAt),
        projectId: parsed.data.projectId || null,
      },
      include: {
        createdBy: { select: userSelect },
        assignee: { select: userSelect },
        project: { select: { projectNumber: true } },
      },
    });

    await recordTaskAudit({
      taskId: task.id,
      taskTitle: task.title,
      action: "created",
      actor,
      toStatus: task.status,
      toAssignee: task.assignee,
      toPriority: task.priority,
      detail: task.description,
    });

    if (assignee.id !== user.id) {
      await notifyUser({
        userId: assignee.id,
        type: "task_assigned",
        title: "New task assigned",
        body: `${displayName(task.createdBy)} assigned you: ${task.title}`,
        href: `/tasks?highlight=${task.id}`,
        entityType: "task",
        entityId: task.id,
      });
    }

    return jsonOk(serializeTask(task), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
