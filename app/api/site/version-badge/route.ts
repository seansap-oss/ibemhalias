import { NextRequest, NextResponse } from "next/server";
import { hasOwnerSession } from "@/lib/super-admin";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { SITE_BUILD_DATE, SITE_VERSION } from "@/lib/site-version";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SECTION_PATH = "site_version_badge";

export async function GET() {
  try {
    const db = createCmsServiceClient();
    const { data, error } = await db
      .from("cms_content")
      .select("is_active")
      .eq("section_path", SECTION_PATH)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { visible: true, version: SITE_VERSION, buildDate: SITE_BUILD_DATE },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const visible = data ? Boolean(data.is_active) : true;
    return NextResponse.json(
      { visible, version: SITE_VERSION, buildDate: SITE_BUILD_DATE },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { visible: true, version: SITE_VERSION, buildDate: SITE_BUILD_DATE },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(request: NextRequest) {
  if (!(await hasOwnerSession())) {
    return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const visible = Boolean(body?.visible);
    const db = createCmsServiceClient();

    const { data: existing } = await db
      .from("cms_content")
      .select("id")
      .eq("section_path", SECTION_PATH)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing?.id) {
      const { error } = await db
        .from("cms_content")
        .update({
          is_active: visible,
          title: `Version ${SITE_VERSION}`,
          date_label: SITE_BUILD_DATE,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    } else {
      const { error } = await db.from("cms_content").insert({
        section_path: SECTION_PATH,
        title: `Version ${SITE_VERSION}`,
        date_label: SITE_BUILD_DATE,
        is_active: visible,
        sort_order: 0,
      });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json(
      { ok: true, visible, version: SITE_VERSION, buildDate: SITE_BUILD_DATE },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to update version badge setting." },
      { status: 500 }
    );
  }
}
