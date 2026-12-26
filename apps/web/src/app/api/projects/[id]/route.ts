import { NextResponse } from "next/server";
import { deleteProject } from "@/lib/queries";
import { getAuthContext } from "@/lib/api-context";
import { handleError } from "@/lib/api-helpers";

export async function DELETE(request: Request, routeContext: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await routeContext.params;
    const context = await getAuthContext(request);
    const body = (await request.json().catch(() => null)) as { id?: string } | null;
    const projectId = id || body?.id;
    if (!projectId) {
      return NextResponse.json({ error: { code: "validation_failed", message: "Project id is required" } }, { status: 400 });
    }
    const { queryOne } = await import("@/lib/db");
    const owned = await queryOne("SELECT id FROM projects WHERE id = ? AND workspace_id = ?", projectId, context.workspaceId);
    if (!owned) {
      return NextResponse.json({ error: { code: "not_found", message: "Project not found" } }, { status: 404 });
    }
    const result = await deleteProject(projectId);
    return NextResponse.json({ ok: result }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}
