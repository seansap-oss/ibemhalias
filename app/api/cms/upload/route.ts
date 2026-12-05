import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { canManageCourses } from "@/lib/course-admin";
import { hasOwnerSession } from "@/lib/super-admin";
import { resolveActorIdentity } from "@/lib/admin-audit";
import { getClientIp } from "@/lib/rate-limit";
import {
  PAYMENT_QR_SECTION,
  triggerSuperAdminSecurityAlert,
} from "@/lib/commerce/upi-integrity";

const BUCKET = "cms-content";
const MAX_FILE_BYTES = 200 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "mp3",
  "wav",
  "m4a",
  "mp4",
  "mov",
  "webm",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
]);

function safeName(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[^\w.\-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(request: NextRequest) {
  try {
    if (!(await canManageCourses())) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "file is required" }, { status: 400 });
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 200 MB upload limit." },
        { status: 400 }
      );
    }

    const extension = file.name.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      return NextResponse.json(
        { error: `.${extension || "unknown"} files are not allowed.` },
        { status: 400 }
      );
    }

    const sectionPath = String(
      formData.get("section_path") || formData.get("sectionPath") || "general"
    )
      .replace(/^\/+/, "")
      .replace(/[^\w\-\/]+/g, "-");

    if (sectionPath === PAYMENT_QR_SECTION && !(await hasOwnerSession())) {
      const db = createCmsServiceClient();
      await triggerSuperAdminSecurityAlert(db, {
        title: "SECURITY ALERT: Unauthorized QR image upload attempt",
        actor: await resolveActorIdentity(),
        source: `/api/cms/upload (${getClientIp(request)})`,
        reason: "Non-Super-Admin attempted to upload a replacement payment QR image.",
        freezeCheckout: true,
      });
      return NextResponse.json(
        {
          error:
            "Only Super Admin or Developer can upload or replace the Checkout QR Code. This attempt triggered a Super Admin alert and paused checkout.",
        },
        { status: 403 }
      );
    }

    const path = `${sectionPath}/${Date.now()}-${randomUUID()}-${safeName(file.name)}`;

    const supabase = createCmsServiceClient();

    const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: file.type || undefined,
      upsert: false,
    });

    if (error) throw error;

    let url: string | null = null;
    if (sectionPath === PAYMENT_QR_SECTION) {
      const { data: signed } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
      url = signed?.signedUrl || null;
    }

    return NextResponse.json({
      storage_path: path,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || null,
      ...(url ? { url } : {}),
    });
  } catch (error: any) {
    const message = error?.message || "Upload failed";
    const status =
      message === "UNAUTHENTICATED" ? 401 : message === "FORBIDDEN" ? 403 : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
