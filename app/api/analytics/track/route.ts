import { NextRequest, NextResponse } from "next/server";
import { hasOwnerSession } from "@/lib/super-admin";
import { canAccessErp } from "@/lib/erp-access";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { verifyAdminSessionToken, getAdminCookieName } from "@/lib/admin-session";
import { checkRateLimit, getClientIp, recordRateLimitHit } from "@/lib/rate-limit";
import { createSessionClient } from "@/lib/supabase/server-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ANALYTICS_SECTION = "site-click-analytics";
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  // Super Admin stays 100% invisible and never pollutes analytics
  if (await hasOwnerSession()) {
    return NextResponse.json({ ok: true, stealth: true });
  }

  const ip = getClientIp(request);
  const rlKey = `click-track:${ip}`;
  const rl = checkRateLimit(rlKey, 180, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ ok: true, throttled: true });
  }
  recordRateLimitHit(rlKey, 60_000);

  try {
    const body = await request.json().catch(() => ({}));
    const rawEvents = Array.isArray(body.events) ? body.events.slice(0, 15) : [body];
    if (!rawEvents.length) return NextResponse.json({ ok: true });

    let actorRole = "visitor";
    const adminToken = request.cookies.get(getAdminCookieName())?.value;
    if (adminToken && (await verifyAdminSessionToken(adminToken))) {
      actorRole = "admin";
    } else {
      try {
        const session = await createSessionClient();
        const { data } = await session.auth.getUser();
        if (data?.user) actorRole = "student";
      } catch {
        // visitor
      }
    }

    const db = createCmsServiceClient();
    const rows = rawEvents
      .map((ev: Record<string, unknown>) => {
        const code = String(ev.trackingCode || "")
          .trim()
          .toUpperCase()
          .slice(0, 80);
        if (!code) return null;
        const kind = ["button", "course", "hero", "video", "url", "resource"].includes(
          String(ev.elementKind || "")
        )
          ? String(ev.elementKind)
          : "button";
        const courseIdRaw = String(ev.courseId || "").trim();
        const courseId = uuidRegex.test(courseIdRaw) ? courseIdRaw : null;

        return {
          section_path: ANALYTICS_SECTION,
          asset_number: code,
          title: code,
          month_label: kind,
          date_label: actorRole,
          course_id: courseId,
          external_url: ev.targetUrl ? String(ev.targetUrl).slice(0, 400) : null,
          description: JSON.stringify({
            label: String(ev.label || "").slice(0, 160),
            pagePath: String(ev.pagePath || "/").slice(0, 200),
            visitorId: String(ev.visitorId || "").slice(0, 64),
          }),
          media_type: "file",
          is_published: false,
          access_level: "premium",
          access_key: "general_premium",
        };
      })
      .filter(Boolean);

    if (rows.length > 0) {
      await db.from("cms_content").insert(rows);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}

export async function GET() {
  if (!(await canAccessErp())) {
    return NextResponse.json({ error: "Admin, Director, or Super Admin access required." }, { status: 403 });
  }

  const db = createCmsServiceClient();
  const [eventsRes, coursesRes, paidItemsRes] = await Promise.all([
    db
      .from("cms_content")
      .select("id,asset_number,title,month_label,date_label,course_id,external_url,description,created_at")
      .eq("section_path", ANALYTICS_SECTION)
      .order("created_at", { ascending: false })
      .limit(2000),
    db.from("courses").select("id,course_code,title,slug,price_inr,discounted_price_inr").limit(300),
    db.from("course_purchase_order_items").select("course_id,title_snapshot,amount_paise").limit(2000),
  ]);

  const events = eventsRes.data || [];
  const courses = coursesRes.data || [];
  const paidItems = paidItemsRes.data || [];

  const codeMap = new Map<
    string,
    {
      trackingCode: string;
      elementKind: string;
      label: string;
      targetUrl: string;
      pagePath: string;
      clicks: number;
      visitors: Set<string>;
      lastClickedAt: string;
    }
  >();

  const roleCounts: Record<string, number> = { visitor: 0, student: 0, instructor: 0, admin: 0 };
  const allVisitors = new Set<string>();
  const courseClickMap = new Map<string, number>();

  for (const row of events) {
    const code = String(row.asset_number || row.title || "BTN-UNKNOWN");
    const kind = String(row.month_label || "button");
    const role = String(row.date_label || "visitor");
    let meta: { label?: string; pagePath?: string; visitorId?: string } = {};
    try {
      meta = row.description ? JSON.parse(row.description) : {};
    } catch {
      meta = {};
    }

    roleCounts[role] = (roleCounts[role] || 0) + 1;
    if (meta.visitorId) allVisitors.add(meta.visitorId);

    const existing = codeMap.get(code) || {
      trackingCode: code,
      elementKind: kind,
      label: meta.label || code,
      targetUrl: row.external_url || "",
      pagePath: meta.pagePath || "/",
      clicks: 0,
      visitors: new Set<string>(),
      lastClickedAt: row.created_at,
    };
    existing.clicks += 1;
    if (meta.visitorId) existing.visitors.add(meta.visitorId);
    if (!existing.label && meta.label) existing.label = meta.label;
    codeMap.set(code, existing);

    if (kind === "course" || code.startsWith("CRS-")) {
      const courseKey = row.course_id ? String(row.course_id) : code;
      courseClickMap.set(courseKey, (courseClickMap.get(courseKey) || 0) + 1);
    }
  }

  const salesByCourseId = new Map<string, { soldCount: number; revenuePaise: number; title: string }>();
  for (const item of paidItems) {
    const cid = String(item.course_id || "");
    if (!cid) continue;
    const curr = salesByCourseId.get(cid) || {
      soldCount: 0,
      revenuePaise: 0,
      title: String(item.title_snapshot || "Course"),
    };
    curr.soldCount += 1;
    curr.revenuePaise += Number(item.amount_paise || 0);
    salesByCourseId.set(cid, curr);
  }

  const courseLeaderboard = courses
    .map((c) => {
      const slugCode = `CRS-${String(c.slug || "").toUpperCase().slice(0, 32)}`;
      const courseCodeTag = c.course_code ? `CRS-${String(c.course_code).toUpperCase()}` : "";
      const clicks =
        (courseClickMap.get(String(c.id)) || 0) +
        (codeMap.get(slugCode)?.clicks || 0) +
        (courseCodeTag ? codeMap.get(courseCodeTag)?.clicks || 0 : 0);
      const sales = salesByCourseId.get(String(c.id));
      return {
        id: c.id,
        code: c.course_code || slugCode,
        title: c.title,
        clicks,
        soldCount: sales?.soldCount || 0,
        revenuePaise: sales?.revenuePaise || 0,
      };
    })
    .filter((c) => c.clicks > 0 || c.soldCount > 0)
    .sort((a, b) => b.soldCount - a.soldCount || b.clicks - a.clicks)
    .slice(0, 20);

  const topCodes = [...codeMap.values()]
    .map((x) => ({
      trackingCode: x.trackingCode,
      elementKind: x.elementKind,
      label: x.label,
      targetUrl: x.targetUrl,
      pagePath: x.pagePath,
      clicks: x.clicks,
      uniqueVisitors: x.visitors.size,
      lastClickedAt: x.lastClickedAt,
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 100);

  return NextResponse.json(
    {
      totalClicks: events.length,
      uniqueVisitors: allVisitors.size,
      roleCounts,
      topCodes,
      courseLeaderboard,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
