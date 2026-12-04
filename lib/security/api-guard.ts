import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAdminCookieName, verifyAdminSessionToken } from "@/lib/admin-session";
import { hasOwnerSession } from "@/lib/super-admin";
import { createSessionClient } from "@/lib/supabase/server-session";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { checkRateLimit, getClientIp, recordRateLimitHit } from "@/lib/rate-limit";
export { isSafeExternalUrl, sanitizeSegment } from "@/lib/security/sanitize";

export type LmsSecurityRole =
  | "owner"
  | "director"
  | "admin"
  | "instructor"
  | "student";

export interface AuthenticatedLmsUser {
  id: string;
  email: string;
  role: LmsSecurityRole;
  isStaff: boolean;
}

/**
 * Verifies an active server-side LMS session (Owner HMAC cookie, Admin HMAC
 * cookie, or non-paused Supabase user with verified profiles.role).
 * Never trusts client-writable user_metadata or raw cookie presence.
 */
export async function requireLmsUser(
  allowedRoles?: LmsSecurityRole[]
): Promise<AuthenticatedLmsUser | null> {
  if (await hasOwnerSession()) {
    const user: AuthenticatedLmsUser = {
      id: "owner:avit-solutions",
      email: "owner@avit-solutions",
      role: "owner",
      isStaff: true,
    };
    if (!allowedRoles || allowedRoles.includes("owner") || allowedRoles.includes("admin")) {
      return user;
    }
  }

  const jar = await cookies();
  const adminToken = jar.get(getAdminCookieName())?.value;
  const adminSession = await verifyAdminSessionToken(adminToken);
  if (adminSession) {
    const user: AuthenticatedLmsUser = {
      id: `admin:${adminSession.email}`,
      email: adminSession.email,
      role: "admin",
      isStaff: true,
    };
    if (!allowedRoles || allowedRoles.includes("admin")) {
      return user;
    }
  }

  try {
    const supabase = await createSessionClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;
    if (user.app_metadata?.paused === true) return null;

    const service = createCmsServiceClient();
    const [{ data: authRecord, error: authErr }, { data: profile }] =
      await Promise.all([
        service.auth.admin.getUserById(user.id),
        service.from("profiles").select("role, email").eq("id", user.id).maybeSingle(),
      ]);

    if (authErr || !authRecord.user || authRecord.user.app_metadata?.paused === true) {
      return null;
    }

    const rawRole = String(profile?.role || "student").toLowerCase();
    const role: LmsSecurityRole =
      rawRole === "director"
        ? "director"
        : rawRole === "admin" || rawRole === "content_admin"
          ? "admin"
          : rawRole === "instructor"
            ? "instructor"
            : "student";

    if (allowedRoles && !allowedRoles.includes(role)) {
      return null;
    }

    return {
      id: user.id,
      email: String(profile?.email || user.email || ""),
      role,
      isStaff: role !== "student",
    };
  } catch {
    return null;
  }
}

/**
 * Enforces fixed-window IP + bucket rate limiting for sensitive or expensive
 * API routes (AI endpoints, TTS, uploads, authentication).
 */
export function enforceApiRateLimit(
  request: NextRequest,
  bucket: string,
  maxRequests: number,
  windowMs = 60_000
): NextResponse | null {
  const key = `${bucket}:${getClientIp(request)}`;
  const status = checkRateLimit(key, maxRequests, windowMs);
  if (!status.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Rate limit exceeded. Please retry in ${status.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(status.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      }
    );
  }
  recordRateLimitHit(key, windowMs);
  return null;
}

/**
 * Returns an error response that hides internal DB/stack details in production.
 */
export function safeJsonError(
  error: unknown,
  fallbackMessage: string,
  status = 500
): NextResponse {
  const message =
    process.env.NODE_ENV === "production"
      ? fallbackMessage
      : error instanceof Error && error.message
        ? error.message
        : fallbackMessage;

  return NextResponse.json(
    { ok: false, error: message },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}
