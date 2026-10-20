import type { TaskAuditAction, TaskPriority, TaskStatus } from "@uln/database";
import { prisma } from "@/lib/prisma";
import { displayName, type TaskUser } from "@/lib/tasks";

type Actor = {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
};

export async function recordTaskAudit(params: {
  taskId: string;
  taskTitle: string;
  action: TaskAuditAction;
  actor: Actor;
  fromStatus?: TaskStatus | null;
  toStatus?: TaskStatus | null;
  fromAssignee?: TaskUser | null;
  toAssignee?: TaskUser | null;
  fromPriority?: TaskPriority | null;
  toPriority?: TaskPriority | null;
  detail?: string | null;
}) {
  const actorName = [params.actor.firstName, params.actor.lastName]
    .filter(Boolean)
    .join(" ")
    .trim() || null;

  await prisma.taskAuditEvent.create({
    data: {
      taskId: params.taskId,
      taskTitle: params.taskTitle,
      action: params.action,
      actorId: params.actor.id,
      actorEmail: params.actor.email,
      actorName,
      fromStatus: params.fromStatus ?? null,
      toStatus: params.toStatus ?? null,
      fromAssigneeId: params.fromAssignee?.id ?? null,
      toAssigneeId: params.toAssignee?.id ?? null,
      fromAssigneeName: params.fromAssignee ? displayName(params.fromAssignee) : null,
      toAssigneeName: params.toAssignee ? displayName(params.toAssignee) : null,
      fromPriority: params.fromPriority ?? null,
      toPriority: params.toPriority ?? null,
      detail: params.detail ?? null,
    },
  });
}

export function serializeAuditEvent(e: {
  id: string;
  taskId: string;
  taskTitle: string;
  action: TaskAuditAction;
  actorEmail: string;
  actorName: string | null;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus | null;
  fromAssigneeName: string | null;
  toAssigneeName: string | null;
  fromPriority: TaskPriority | null;
  toPriority: TaskPriority | null;
  detail: string | null;
  createdAt: Date;
}) {
  return {
    id: e.id,
    taskId: e.taskId,
    taskTitle: e.taskTitle,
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
  };
}
