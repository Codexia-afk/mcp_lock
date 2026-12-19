import { NextResponse } from "next/server";
import { revokeApiKey } from "@/lib/queries";
import { getAuthContext } from "@/lib/api-context";
import { handleError } from "@/lib/api-helpers";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const auth = await getAuthContext(_request);
    const db = (await import("@/lib/db")).getDb();
    const owned = db.prepare("SELECT id FROM api_keys WHERE id = ? AND user_id = ? AND workspace_id = ?").get(id, auth.userId, auth.workspaceId);
    if (!owned) {
      return NextResponse.json({ error: { code: "not_found", message: "API key not found" } }, { status: 404 });
    }
    revokeApiKey(id);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    return handleError(error);
  }
}
