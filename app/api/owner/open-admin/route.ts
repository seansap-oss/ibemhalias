import { NextResponse } from "next/server";
import { hasOwnerSession } from "@/lib/super-admin";
import { createAdminSessionToken, getAdminCookieName } from "@/lib/admin-session";

export const runtime = "nodejs";

export async function POST() {
  if (!(await hasOwnerSession())) {
    return NextResponse.json({ error: "Owner access required" }, { status: 403 });
  }
  const token = await createAdminSessionToken("owner:avit-solutions");
  // Radar-free: Do NOT insert an activity_sessions row for Super Admin.
  const response = NextResponse.json({ ok: true, stealth: true });
  response.cookies.set(getAdminCookieName(), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 3600,
  });
  response.cookies.delete("avit_activity_session");
  return response;
}
