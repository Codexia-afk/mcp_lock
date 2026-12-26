import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function GET(request: Request) {
  const session = await getSessionUser({ headers: request.headers });
  if (!session) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const { queryOne } = await import("@/lib/db");
  const user = await queryOne<any>("SELECT id, name, email, email_verified AS emailVerified, image, created_at AS createdAt, updated_at AS updatedAt FROM users WHERE id = ?", session.userId);
  return NextResponse.json({ user: user ? { ...user, emailVerified: !!user.emailVerified } : null }, { status: 200 });
}
