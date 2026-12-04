import { canManageCourses } from "@/lib/course-admin";
import { hasOwnerSession } from "@/lib/super-admin";
import { getAdminCookieName, verifyAdminSessionToken } from "@/lib/admin-session";
import { cookies } from "next/headers";

/**
 * Verifies cryptographic admin/owner session OR non-paused Supabase Admin role.
 * Replaces legacy raw cookie existence checks across all mock-test & CMS APIs.
 */
export async function requireMockAdmin() {
  if (await hasOwnerSession()) {
    return { email: "owner@avit-solutions", identity: "owner:avit-solutions" };
  }

  const store = await cookies();
  const token = store.get(getAdminCookieName())?.value;
  const verified = await verifyAdminSessionToken(token);
  if (verified) return verified;

  if (await canManageCourses()) {
    return { email: "supabase-admin@ibemhal.ias", identity: "supabase-admin" };
  }

  return null;
}
