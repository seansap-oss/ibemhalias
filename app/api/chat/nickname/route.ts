import { NextRequest, NextResponse } from "next/server";
import { chatActor, chatService } from "@/lib/chat/server";

export async function POST(request: NextRequest) {
  try {
    const actor = await chatActor(request);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const body = await request.json();
    const rawNickname = String(body.nickname || "").trim();
    const targetUserId = body.userId ? String(body.userId) : actor.userId;

    // Only Admin / Director can edit or reset someone else's nickname
    if (targetUserId !== actor.userId && !actor.isAdmin) {
      return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    }

    // Short nickname validation (2 to 12 letters/spaces/digits, no duplicate accounts)
    const cleaned = rawNickname.replace(/[^a-zA-Z0-9 _.-]/g, "").trim().slice(0, 12);
    if (cleaned.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Short nickname must be 2 to 12 characters." },
        { status: 400 }
      );
    }

    const client = chatService();
    const { error } = await client
      .from("profiles")
      .update({ chat_username: cleaned })
      .eq("id", targetUserId);

    if (error) throw error;
    return NextResponse.json({ ok: true, nickname: cleaned });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || "Unable to update nickname." },
      { status: 500 }
    );
  }
}
