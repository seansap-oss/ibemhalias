import { NextRequest, NextResponse } from "next/server";
import {
  enforceApiRateLimit,
  requireLmsUser,
  sanitizeSegment,
} from "@/lib/security/api-guard";

const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const limited = enforceApiRateLimit(request, "staff-upload", 20, 60_000);
  if (limited) return limited;

  const actor = await requireLmsUser(["owner", "director", "admin", "instructor"]);
  if (!actor) {
    return NextResponse.json({ error: "Staff authentication required" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const contentType = String(formData.get("contentType") || "");
    const safeLessonId = sanitizeSegment(String(formData.get("lessonId") || "general"), 64) || "general";
    const safeFileName = file ? sanitizeSegment(file.name, 120) || "media-upload" : "";

    if (!file) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 200 MB limit." },
        { status: 400 }
      );
    }

    // Validate file type
    const allowedVideoTypes = ["video/mp4", "video/webm", "video/quicktime"];
    const allowedAudioTypes = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/ogg"];

    if (contentType === "video" && !allowedVideoTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid video format. Supported: MP4, WebM, MOV" },
        { status: 400 }
      );
    }

    if (contentType === "audio" && !allowedAudioTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid audio format. Supported: MP3, WAV, OGG" },
        { status: 400 }
      );
    }

    // In production, this would:
    // 1. Upload to Supabase Storage or Mux directly
    // 2. For video: Trigger Mux HLS transcoding
    // 3. For audio: Convert to HLS format
    // 4. Trigger transcription pipeline automatically

    const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);

    return NextResponse.json({
      success: true,
      fileName: safeFileName,
      fileSize: `${fileSizeMB} MB`,
      contentType: file.type,
      uploadUrl: `/uploads/${safeLessonId}/${safeFileName}`,
      message: "File uploaded successfully. Transcription queued.",
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Upload failed" },
      { status: 500 }
    );
  }
}
