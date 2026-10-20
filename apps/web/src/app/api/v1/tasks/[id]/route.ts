import { NextRequest } from "next/server";
import { TASK_ASSIGNEE_ROLES, hasPermission, taskUpdateSchema } from "@uln/shared";
import { prisma } from "@/lib/prisma";
import { getRequestUser } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, requireUser } from "@/lib/api";
import { notifyUser } from "@/lib/notifications";
import { recordTaskAudit } from "@/lib/task-audit";
import {
  displayName,
  isTaskAssigneeRole,
  parseDueAt,
  serializeTask,
  userSelect,
} from "@/lib/tasks";

async function loadTask(id: string) {
  return prisma.task.findFirst({
    where: { id, deletedAt: null },
    include: {
      createdBy: { select: userSelect },
      assignee: { select: userSelect },
      project: { select: { projectNumber: true } },
    },
  });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = requireUser(await getRequestUser(_request));
    if (!hasPermission(user.role, "tasks:read")) {
      return jsonError("Forbidden", 403);
    }

    const { id } = await params;
    const task = await loadTask(id);
    if (!task) return jsonError("Task not found", 404);

    const canAssign = hasPermission(user.role, "tasks:assign");
    if (!canAssign && task.assigneeId !== user.id && task.createdById !== user.id) {
      return jsonError("Forbidden", 403);
    }

    const audit = await prisma.taskAuditEvent.findMany({
      where: { taskId: id },
      orderBy: { createdAt: "asc" },
    });

    return jsonOk({
      task: serializeTask(task),
      audit: audit.map((e) => ({
        id: e.id,
        action: e.action,
        actorEmail: e.actorEmail,
        actorName: e.actorName,
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        fromAssigneeName: e.fromAssigneeName,
        toAssigneeName: e.toAssigneeName,
        fromPriority: e.fromPriority,
        toPriority: e.toPriority,
        detail: e.detail,
        createdAt: e.createdAt.toISOString(),
        taskTitle: e.taskTitle,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = requireUser(await getRequestUser(request));
    if (!hasPermission(user.role, "tasks:read")) {
      return jsonError("Forbidden", 403);
    }

    const { id } = await params;
    const existing = await loadTask(id);
    if (!existing) return jsonError("Task not found", 404);

    const canAssign = hasPermission(user.role, "tasks:assign");
    const isAssignee = existing.assigneeId === user.id;
    if (!canAssign && !isAssignee) {
      return jsonError("Forbidden", 403);
    }

    const body = await request.json();
    const parsed = taskUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.errors[0]?.message || "Invalid input", 400);
    }

    const data = parsed.data;
    if (!canAssign) {
      if (
        data.title !== undefined ||
        data.description !== undefined ||
        data.assigneeId !== undefined ||
        data.priority !== undefined ||
        data.dueAt !== undefined ||
        data.projectId !== undefined
      ) {
        return jsonError("You can only update task status", 403);
      }
    }

    let nextAssignee = existing.assignee;
    if (data.assigneeId && data.assigneeId !== existing.assigneeId) {
      const assignee = await prisma.user.findFirst({
        where: {
          id: data.assigneeId,
          isActive: true,
          role: { in: [...TASK_ASSIGNEE_ROLES] },
        },
        select: userSelect,
      });
      if (!assignee || !isTaskAssigneeRole(assignee.role)) {
        return jsonError(
          "Assignee must be an active office user (admin, dispatcher, accountant, or coordinator)",
          400
        );
      }
      nextAssignee = assignee;
    }

    if (data.projectId) {
      const project = await prisma.project.findFirst({
        where: { id: data.projectId, deletedAt: null },
        select: { id: true },
      });
      if (!project) return jsonError("Project not found", 404);
    }

    const nextStatus = data.status ?? existing.status;
    const becomingDone = nextStatus === "done" && existing.status !== "done";
    const leavingDone = nextStatus !== "done" && existing.status === "done";

    const actor = await prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, email: true, firstName: true, lastName: true },
    });
    if (!actor) return jsonError("Unauthorized", 401);

    const task = await prisma.task.update({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description || null } : {}),
        ...(data.assigneeId !== undefined ? { assigneeId: data.assigneeId } : {}),
        ...(data.priority !== undefined ? { priority: data.priority } : {}),
        ...(data.dueAt !== undefined ? { dueAt: parseDueAt(data.dueAt) } : {}),
        ...(data.projectId !== undefined ? { projectId: data.projectId || null } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        completedAt: becomingDone ? new Date() : leavingDone ? null : undefined,
      },
      include: {
        createdBy: { select: userSelect },
        assignee: { select: userSelect },
        project: { select: { projectNumber: true } },
      },
    });

    if (data.status !== undefined && data.status !== existing.status) {
      await recordTaskAudit({
        taskId: task.id,
        taskTitle: task.title,
        action: "status_changed",
        actor,
        fromStatus: existing.status,
        toStatus: data.status,
      });
    }

    if (data.assigneeId && data.assigneeId !== existing.assigneeId) {
      await recordTaskAudit({
        taskId: task.id,
        taskTitle: task.title,
        action: "reassigned",
        actor,
        fromAssignee: existing.assignee,
        toAssignee: nextAssignee,
      });
      if (data.assigneeId !== user.id) {
        await notifyUser({
          userId: data.assigneeId,
          type: "task_assigned",
          title: "Task assigned to you",
          body: task.title,
          href: `/tasks?highlight=${task.id}`,
          entityType: "task",
          entityId: task.id,
        });
      }
    }

    if (data.priority !== undefined && data.priority !== existing.priority) {
      await recordTaskAudit({
        taskId: task.id,
        taskTitle: task.title,
        action: "priority_changed",
        actor,
        fromPriority: existing.priority,
        toPriority: data.priority,
      });
    }

    if (
      data.title !== undefined ||
      data.description !== undefined ||
      data.dueAt !== undefined ||
      data.projectId !== undefined
    ) {
      const bits: string[] = [];
      if (data.title !== undefined && data.title !== existing.title) {
        bits.push(`title → ${data.title}`);
      }
      if (data.description !== undefined) bits.push("description updated");
      if (data.dueAt !== undefined) bits.push("due date updated");
      if (data.projectId !== undefined) bits.push("project link updated");
      if (bits.length) {
        await recordTaskAudit({
          taskId: task.id,
          taskTitle: task.title,
          action: "updated",
          actor,
          detail: bits.join("; "),
        });
      }
    }

    if (becomingDone && existing.createdById !== user.id) {
      await notifyUser({
        userId: existing.createdById,
        type: "task_completed",
        title: "Task completed",
        body: `${displayName(task.assignee)} finished: ${task.title}`,
        href: `/tasks?highlight=${task.id}`,
        entityType: "task",
        entityId: task.id,
      });
    }

    return jsonOk(serializeTask(task));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = requireUser(await getRequestUser(request));
    if (!hasPermission(user.role, "tasks:assign")) {
      return jsonError("Forbidden", 403);
    }

    const { id } = await params;
    const existing = await loadTask(id);
    if (!existing) return jsonError("Task not found", 404);

    if (existing.status === "done") {
      return jsonError(
        "Completed tasks cannot be deleted. The audit trail keeps the record.",
        400
      );
    }

    const actor = await prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, email: true, firstName: true, lastName: true },
    });
    if (!actor) return jsonError("Unauthorized", 401);

    await recordTaskAudit({
      taskId: existing.id,
      taskTitle: existing.title,
      action: "deleted",
      actor,
      fromStatus: existing.status,
      fromAssignee: existing.assignee,
      fromPriority: existing.priority,
      detail: "Task soft-deleted; history retained",
    });

    await prisma.task.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
