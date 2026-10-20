import { NextRequest } from "next/server";
import {
  ALLOWED_ATTACHMENT_MIMES,
  MAX_ATTACHMENT_SIZE,
  hasPermission,
} from "@uln/shared";
import { prisma } from "@/lib/prisma";
import { getRequestUser } from "@/lib/auth";
import { handleApiError, jsonError, jsonOk } from "@/lib/api";
import { assertCanAccessProjectFiles, requireAuthUser } from "@/lib/finance-auth";
import { saveFile } from "@/lib/storage";
import { serializeProject } from "@/lib/projects";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = requireAuthUser(await getRequestUser(request));
    const { id: projectId } = await params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
      select: { id: true },
    });
    if (!project) return jsonError("Project not found", 404);
    await assertCanAccessProjectFiles(user, projectId);

    const attachments = await prisma.attachment.findMany({
      where: { projectId },
      orderBy: { createdAt: "desc" },
    });
    return jsonOk(serializeProject(attachments));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = requireAuthUser(await getRequestUser(request));
    const { id: projectId } = await params;

    const project = await prisma.project.findFirst({
      where: { id: projectId, deletedAt: null },
    });
    if (!project) return jsonError("Project not found", 404);
    await assertCanAccessProjectFiles(user, projectId);
    if (user.role !== "fielder" && !hasPermission(user.role, "attachments:write")) {
      return jsonError("Forbidden", 403);
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) return jsonError("No file provided", 400);

    if (!ALLOWED_ATTACHMENT_MIMES.includes(file.type)) {
      return jsonError(
        `Invalid file type. Allowed: ${ALLOWED_ATTACHMENT_MIMES.join(", ")}`,
        400
      );
    }
    if (file.size > MAX_ATTACHMENT_SIZE) {
      return jsonError(
        `File too large. Max size: ${MAX_ATTACHMENT_SIZE / 1024 / 1024}MB`,
        400
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const { fileKey, url } = await saveFile(buffer, file.name, file.type);

    const attachment = await prisma.attachment.create({
      data: {
        projectId,
        uploadedById: user.id,
        fileKey,
        fileName: file.name,
        mimeType: file.type,
        size: buffer.length,
        type: "photo",
      },
    });

    return jsonOk(serializeProject({ ...attachment, url }), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
