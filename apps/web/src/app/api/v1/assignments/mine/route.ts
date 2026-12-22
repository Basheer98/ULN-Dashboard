import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestUser } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk, requireUser } from "@/lib/api";
import { serializeProject } from "@/lib/projects";
import { rebalanceProjectAssignedSqft } from "@/lib/assignments";

export async function GET(request: NextRequest) {
  try {
    const user = requireUser(await getRequestUser(request));
    if (user.role !== "fielder" || !user.fielderId) {
      return jsonError("Forbidden", 403);
    }

    const assigned = await prisma.assignment.findMany({
      where: { fielderId: user.fielderId },
      select: { projectId: true },
    });
    const projectIds = [...new Set(assigned.map((row) => row.projectId))];
    await Promise.all(projectIds.map((projectId) => rebalanceProjectAssignedSqft(projectId)));

    const assignments = await prisma.assignment.findMany({
      where: { fielderId: user.fielderId },
      orderBy: { assignedAt: "desc" },
      include: {
        project: { include: { client: true } },
      },
    });

    return jsonOk(serializeProject(assignments));
  } catch (error) {
    return handleApiError(error);
  }
}
