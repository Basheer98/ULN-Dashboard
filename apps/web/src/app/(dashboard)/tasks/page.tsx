import { redirect } from "next/navigation";
import { Suspense } from "react";
import { hasPermission } from "@uln/shared";
import { Header } from "@/components/layout";
import { TasksBoard } from "@/components/tasks-board";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { boardTasksWhere, serializeTask, sortTasks, userSelect } from "@/lib/tasks";

export default async function TasksPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!hasPermission(user.role, "tasks:read")) redirect("/dashboard");

  const canAssign = hasPermission(user.role, "tasks:assign");

  const tasks = await prisma.task.findMany({
    where: boardTasksWhere(
      canAssign ? {} : { assigneeId: user.id }
    ),
    include: {
      createdBy: { select: userSelect },
      assignee: { select: userSelect },
      project: { select: { projectNumber: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <>
      <Header
        title="Tasks"
        subtitle={
          canAssign
            ? "Assign work to the office team and track it on the board"
            : "Your assigned work — move cards as you progress"
        }
      />
      <main className="page-main">
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading board…</p>}>
          <TasksBoard
            initialTasks={sortTasks(tasks.map(serializeTask))}
            canAssign={canAssign}
            currentUserId={user.id}
          />
        </Suspense>
      </main>
    </>
  );
}
