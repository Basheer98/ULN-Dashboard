import type { AssignmentInput } from "@uln/shared";
import { splitSqftEqually, toNumber } from "@uln/shared";
import type { Prisma } from "@uln/database";
import { ApiError } from "./api";
import { prisma } from "./prisma";
import { notifyFielderAssignment } from "./push";

type AssignmentDb = Prisma.TransactionClient | typeof prisma;

/** Keep each fielder's assigned SQFT equal to project SQFT / fielder count. */
export async function rebalanceProjectAssignedSqft(
  projectId: string,
  db: AssignmentDb = prisma
) {
  const project = await db.project.findFirst({
    where: { id: projectId, deletedAt: null },
    select: {
      sqft: true,
      assignments: { select: { id: true, assignedSqft: true }, orderBy: { assignedAt: "asc" } },
    },
  });
  if (!project || project.assignments.length === 0) return;

  const shares = splitSqftEqually(toNumber(project.sqft), project.assignments.length);
  await Promise.all(
    project.assignments.map((assignment, index) => {
      const next = shares[index] ?? 0;
      if (toNumber(assignment.assignedSqft) === next) return Promise.resolve();
      return db.assignment.update({
        where: { id: assignment.id },
        data: { assignedSqft: next },
      });
    })
  );
}

export async function assignFielderToProject(
  projectId: string,
  data: AssignmentInput
) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, deletedAt: null },
    include: { assignments: true },
  });
  if (!project) throw new ApiError("Project not found", 404);

  const fielder = await prisma.fielder.findUnique({
    where: { id: data.fielderId },
    include: { user: true },
  });
  if (!fielder) throw new ApiError("Fielder not found", 404);

  const existing = await prisma.assignment.findUnique({
    where: { projectId_fielderId: { projectId, fielderId: data.fielderId } },
  });
  if (existing) throw new ApiError("Fielder already assigned to this project", 400);

  if (data.fielderSqftRate === undefined) {
    throw new ApiError("fielderSqftRate is required", 400);
  }

  const nextCount = project.assignments.length + 1;
  const assignedSqft = splitSqftEqually(toNumber(project.sqft), nextCount)[0] ?? 0;

  const assignment = await prisma.assignment.create({
    data: {
      projectId,
      fielderId: data.fielderId,
      fielderSqftRate: data.fielderSqftRate,
      assignedSqft,
      notes: data.notes,
      status: "assigned",
    },
    include: { fielder: true, project: { include: { client: true } } },
  });

  await rebalanceProjectAssignedSqft(projectId);

  if (project.status === "draft") {
    await prisma.project.update({
      where: { id: projectId },
      data: { status: "assigned" },
    });
  }

  await notifyFielderAssignment(
    data.fielderId,
    project.projectNumber,
    project.title,
    assignment.id
  );

  const refreshed = await prisma.assignment.findUniqueOrThrow({
    where: { id: assignment.id },
    include: { fielder: true, project: { include: { client: true } } },
  });

  return refreshed;
}
