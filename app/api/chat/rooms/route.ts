import { NextRequest, NextResponse } from "next/server";
import {
  canAccessChatRoom,
  chatActor,
  chatService,
  ensureLiveClassChatRoom,
} from "@/lib/chat/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const actor = await chatActor(request);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
    }
    const client = chatService();
    const classId = request.nextUrl.searchParams.get("classId");
    const includeDms = request.nextUrl.searchParams.get("includeDms") === "1";
    let rows: any[] = [];

    if (classId) {
      const room = await ensureLiveClassChatRoom(client, classId);
      if (!(await canAccessChatRoom(client, actor, room))) {
        return NextResponse.json({ ok: false, error: "ACCESS_DENIED" }, { status: 403 });
      }
      rows = [room];
    } else {
      const types = includeDms ? ["community", "dm"] : ["community"];
      const { data, error } = await client
        .from("chat_rooms")
        .select("*")
        .in("room_type", types)
        .order("sort_order");
      if (error) throw error;
      rows = data || [];
    }

    let receipts: any[] = [];
    if (!actor.isAdmin) {
      const { data } = await client
        .from("chat_read_receipts")
        .select("room_id,last_read_at")
        .eq("user_id", actor.userId);
      receipts = data || [];
    }
    const readMap = new Map(receipts.map((x: any) => [x.room_id, x.last_read_at]));

    const rooms = [];
    for (const room of rows) {
      if (!(await canAccessChatRoom(client, actor, room))) continue;
      let unread = 0;
      if (!actor.isAdmin) {
        const last = readMap.get(room.id) || "1970-01-01T00:00:00.000Z";
        const { count } = await client
          .from("chat_messages")
          .select("id", { count: "exact", head: true })
          .eq("room_id", room.id)
          .eq("is_deleted", false)
          .gt("created_at", last);
        unread = count || 0;
      }
      rooms.push({ ...room, unread });
    }

    return NextResponse.json({ ok: true, actor, rooms });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || "Unable to load chat rooms." },
      { status: Number(error?.status || 500) }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await chatActor(request);
    if (!actor) {
      return NextResponse.json({ ok: false, error: "UNAUTHENTICATED" }, { status: 401 });
    }

    const body = await request.json();
    const name = String(body.name || "").trim().slice(0, 48);
    const description = String(body.description || "").trim().slice(0, 140);
    const roomType = body.roomType === "dm" ? "dm" : "community";
    if (!name) {
      return NextResponse.json({ ok: false, error: "Topic name is required." }, { status: 400 });
    }

    const slug =
      roomType === "dm" && body.dmSlug
        ? String(body.dmSlug)
        : name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "") +
          "-" +
          Date.now().toString(36).slice(-4);

    const client = chatService();
    const { data, error } = await client
      .from("chat_rooms")
      .insert({
        slug,
        name,
        description: description || `Created by ${actor.fullName}`,
        room_type: roomType,
        sort_order: 50,
      })
      .select("*")
      .single();

    if (error) throw error;
    return NextResponse.json({ ok: true, room: data });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || "Unable to create topic." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const actor = await chatActor(request);
    if (!actor || !actor.isAdmin) {
      return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
    }

    const roomId = request.nextUrl.searchParams.get("roomId") || "";
    if (!roomId) {
      return NextResponse.json({ ok: false, error: "roomId required" }, { status: 400 });
    }

    const client = chatService();
    const { error } = await client.from("chat_rooms").delete().eq("id", roomId);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json(
      { ok: false, error: error?.message || "Unable to delete topic." },
      { status: 500 }
    );
  }
}
