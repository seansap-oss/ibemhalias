import { canManageCourses } from "@/lib/course-admin";
import { canViewDirector } from "@/lib/director-access";
import { hasOwnerSession } from "@/lib/super-admin";

export async function canAccessErp() {
  if (await hasOwnerSession()) return true;
  if (await canViewDirector()) return true;
  return await canManageCourses();
}
