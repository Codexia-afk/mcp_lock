import { NextResponse } from "next/server";
import { createUserSession, logAudit, verifyPassword } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { signInSchema } from "@/lib/validations";
import { errorResponse, requireCsrf } from "@/lib/api-utils";

export async function POST(request: Request) {
  const blocked = requireCsrf(request);
  if (blocked) return blocked;
  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = signInSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(400, "validation_failed", parsed.error.issues[0]?.message ?? "Invalid sign-in payload");
  }
  const { email, password } = parsed.data;
  const user = await queryOne<any>("SELECT * FROM users WHERE email = ?", email);
  if (!user || !user.password_hash) {
    return errorResponse(401, "invalid_credentials", "Invalid email or password");
  }
  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    return errorResponse(401, "invalid_credentials", "Invalid email or password");
  }
  const token = await createUserSession(user.id);
  await logAudit({ userId: user.id, action: "auth.sign_in", targetType: "user", targetId: user.id, metadata: { email } });
  const fresh = await queryOne<any>("SELECT id, name, email, email_verified AS emailVerified, image, created_at AS createdAt, updated_at AS updatedAt FROM users WHERE id = ?", user.id);
  const response = NextResponse.json({ user: { ...fresh, emailVerified: !!fresh.emailVerified } }, { status: 200 });
  const isHttps = request.headers.get("x-forwarded-proto") === "https" || new URL(request.url).protocol === "https:";
  response.cookies.set("mcp_lock_session", token, { httpOnly: true, sameSite: "lax", path: "/", secure: isHttps, maxAge: 60 * 60 * 24 * 14 });
  return response;
}
