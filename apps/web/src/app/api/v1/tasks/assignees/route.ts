import { NextRequest } from "next/server";
import { TASK_ASSIGNEE_ROLES, hasPermission } from "@uln/shared";
import { prisma } from "@/lib/prisma";
import { getRequestUser } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, requireUser } from "@/lib/api";
import { displayName, userSelect } from "@/lib/tasks";

/** Office users that can be assigned tasks (includes admin for reverse assignment). */
export async function GET(request: NextRequest) {
  try {
    const user = requireUser(await getRequestUser(request));
    if (!hasPermission(user.role, "tasks:assign")) {
      return jsonError("Only admins, dispatchers, and coordinators can assign tasks", 403);
    }

    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        role: { in: [...TASK_ASSIGNEE_ROLES] },
      },
      select: userSelect,
      orderBy: [{ role: "asc" }, { lastName: "asc" }, { firstName: "asc" }, { email: "asc" }],
    });

    return jsonOk(
      users.map((u) => ({
        ...u,
        displayName: displayName(u),
      }))
    );
  } catch (error) {
    return handleApiError(error);
  }
}
