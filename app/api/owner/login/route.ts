import { NextRequest, NextResponse } from "next/server";
import {
  getSuperAdminVault,
  issueOwnerToken,
  OWNER_COOKIE,
  ownerConfigured,
  verifyOwnerCredentials,
} from "@/lib/super-admin";
import { createAdminSessionToken, getAdminCookieName } from "@/lib/admin-session";
import { checkRateLimit, clearRateLimit, getClientIp, recordRateLimitHit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET() {
  const vault = await getSuperAdminVault();
  return NextResponse.json(
    {
      vaultConfigured: Boolean(vault),
      usernameRequired: Boolean(vault || process.env.AVIT_OWNER_USERNAME),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  if (!ownerConfigured()) {
    return NextResponse.json({ error: "Owner session secret is not configured." }, { status: 503 });
  }
  const ip = getClientIp(request);
  const rlKey = `owner-login:${ip}`;
  const rl = checkRateLimit(rlKey, 5, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many failed attempts. Try again in ${Math.ceil(rl.retryAfterSeconds / 60)} minute(s).` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const body = await request.json().catch(() => ({}));
  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  const ok = await verifyOwnerCredentials(username, password);
  if (!ok) {
    recordRateLimitHit(rlKey, 15 * 60_000);
    return NextResponse.json({ error: "Invalid Super Admin credentials." }, { status: 401 });
  }

  clearRateLimit(rlKey);
  const adminToken = await createAdminSessionToken("owner:avit-solutions").catch(() => null);

  // Stealth / Radar-Free: Do NOT insert into activity_sessions so Director never sees Super Admin.
  const response = NextResponse.json({ ok: true, stealth: true });
  response.cookies.set(OWNER_COOKIE, issueOwnerToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 3600,
  });
  if (adminToken) {
    response.cookies.set(getAdminCookieName(), adminToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 8 * 3600,
    });
  }
  response.cookies.delete("avit_activity_session");
  response.headers.set("Cache-Control", "no-store");
  return response;
}
