import { queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getMembership } from "@/lib/queries";
import { ApiError } from "@/lib/errors";

export interface AuthContext {
  userId: string;
  workspaceId: string;
  role: string;
}

export async function getAuthContext(request: Request, options?: { workspaceId?: string; allowNoWorkspace?: boolean }): Promise<AuthContext> {
  const session = await getSessionUser({ headers: request.headers });
  if (!session) {
    throw new ApiError(401, "unauthorized", "Authentication required");
  }
  const url = new URL(request.url);
  const workspaceIdParam = options?.workspaceId ?? url.searchParams.get("workspaceId");
  const membershipRow = await queryOne<{ workspaceId: string; userId: string; role: string }>(
    "SELECT workspace_id AS workspaceId, user_id AS userId, role FROM memberships WHERE user_id = ? AND workspace_id = ?",
    session.userId,
    workspaceIdParam ?? "",
  );
  let workspaceId = workspaceIdParam ?? "";
  if (!membershipRow && !workspaceIdParam) {
    const first = await queryOne<{ workspaceId: string }>(
      "SELECT workspace_id AS workspaceId FROM memberships WHERE user_id = ? ORDER BY created_at ASC LIMIT 1",
      session.userId,
    );
    workspaceId = first?.workspaceId ?? "";
  }
  const membership = membershipRow ?? (await getMembership(session.userId, workspaceId));
  if (!membership) {
    if (options?.allowNoWorkspace) {
      return { userId: session.userId, workspaceId: "", role: "user" };
    }
    throw new ApiError(403, "forbidden", "Workspace access denied");
  }
  return { userId: session.userId, workspaceId, role: membership.role };
}
