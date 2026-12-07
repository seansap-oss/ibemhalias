import { NextRequest, NextResponse } from "next/server";
import { canAccessErp } from "@/lib/erp-access";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { logAdminWork } from "@/lib/admin-audit";
import { PRELOADED_HOLIDAYS, type PublicHoliday } from "@/lib/payroll/holidays";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SHIFT_SECTION = "erp-payroll-calendar-shifts";
const HOLIDAY_SECTION = "erp-payroll-holidays";

export type ShiftWorkType =
  | "regular_class"
  | "extra_session"
  | "office_duty"
  | "task_deliverable"
  | "paid_leave"
  | "unpaid_lop";

export interface CalendarShift {
  id: string;
  date: string; // YYYY-MM-DD
  staffId: string;
  staffName: string;
  staffRole: string;
  staffType: string;
  payModel: string;
  rateInr: number;
  startTime: string;
  endTime: string;
  units: number;
  workType: ShiftWorkType;
  estimatedPayInr: number;
  note: string;
  createdAt: string;
}

function safeJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  if (!(await canAccessErp())) {
    return NextResponse.json({ error: "Admin, Director, or Super Admin access required." }, { status: 403 });
  }

  const from = request.nextUrl.searchParams.get("from");
  const to = request.nextUrl.searchParams.get("to");
  const staffIdFilter = request.nextUrl.searchParams.get("staffId");

  const db = createCmsServiceClient();
  const [shiftsRes, holidaysRes] = await Promise.all([
    db
      .from("cms_content")
      .select("id,title,month_label,date_label,description,asset_number,sort_order,created_at")
      .eq("section_path", SHIFT_SECTION)
      .order("date_label", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(2000),
    db
      .from("cms_content")
      .select("id,title,month_label,date_label,description,created_at")
      .eq("section_path", HOLIDAY_SECTION)
      .order("date_label", { ascending: true })
      .limit(500),
  ]);

  let shifts: CalendarShift[] = (shiftsRes.data || []).map((row) => {
    const meta = safeJson<Record<string, unknown>>(row.description) || {};
    return {
      id: row.id,
      date: String(row.date_label || meta.date || ""),
      staffId: String(row.asset_number || meta.staffId || ""),
      staffName: String(meta.staffName || row.title || "Staff"),
      staffRole: String(meta.staffRole || "instructor"),
      staffType: String(meta.staffType || "casual"),
      payModel: String(meta.payModel || "hourly"),
      rateInr: Number(meta.rateInr || 0),
      startTime: String(meta.startTime || "09:00"),
      endTime: String(meta.endTime || "11:00"),
      units: Number(meta.units || 0),
      workType: (meta.workType as ShiftWorkType) || "regular_class",
      estimatedPayInr: Number(meta.estimatedPayInr ?? Number(row.sort_order || 0) / 100),
      note: String(meta.note || ""),
      createdAt: row.created_at,
    };
  });

  if (from) shifts = shifts.filter((s) => s.date >= from);
  if (to) shifts = shifts.filter((s) => s.date <= to);
  if (staffIdFilter && staffIdFilter !== "all") {
    shifts = shifts.filter((s) => s.staffId === staffIdFilter);
  }

  const customHolidays: PublicHoliday[] = (holidaysRes.data || []).map((row) => {
    const meta = safeJson<Record<string, unknown>>(row.description) || {};
    return {
      id: row.id,
      date: String(row.date_label || ""),
      title: String(row.title || "Holiday"),
      region: "Custom",
      category: (row.month_label as PublicHoliday["category"]) || "bandh",
      paidDayOff: meta.paidDayOff !== false,
      isCustom: true,
    };
  });

  // Merge custom holidays over preloaded India & Manipur holidays
  const holidayByDate = new Map<string, PublicHoliday[]>();
  for (const h of [...PRELOADED_HOLIDAYS, ...customHolidays]) {
    if (from && h.date < from) continue;
    if (to && h.date > to) continue;
    const list = holidayByDate.get(h.date) || [];
    list.push(h);
    holidayByDate.set(h.date, list);
  }

  const holidays = [...holidayByDate.values()].flat().sort((a, b) => a.date.localeCompare(b.date));

  return NextResponse.json(
    { shifts, holidays },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: NextRequest) {
  if (!(await canAccessErp())) {
    return NextResponse.json({ error: "Admin, Director, or Super Admin access required." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const db = createCmsServiceClient();

  if (body.action === "assign_shift") {
    const date = String(body.date || "").trim();
    const staffId = String(body.staffId || "").trim();
    const staffName = String(body.staffName || "").trim();
    const workType = (body.workType || "regular_class") as ShiftWorkType;
    const units = Math.max(0, Number(body.units || 0));
    const rateInr = Math.max(0, Number(body.rateInr || 0));
    const payModel = String(body.payModel || "hourly");

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !staffId || !staffName) {
      return NextResponse.json({ error: "Valid date and staff member are required." }, { status: 400 });
    }

    let estimatedPayInr = 0;
    if (workType !== "paid_leave" && workType !== "unpaid_lop") {
      if (payModel === "monthly") {
        // Monthly pro-rata estimate per day (26-day base)
        estimatedPayInr = Number((rateInr / 26).toFixed(2));
      } else {
        estimatedPayInr = Number((units * rateInr).toFixed(2));
      }
    }

    const meta = {
      date,
      staffId,
      staffName,
      staffRole: String(body.staffRole || "instructor"),
      staffType: String(body.staffType || "casual"),
      payModel,
      rateInr,
      startTime: String(body.startTime || "09:00"),
      endTime: String(body.endTime || "11:00"),
      units,
      workType,
      estimatedPayInr,
      note: String(body.note || "").trim(),
    };

    const { data, error } = await db
      .from("cms_content")
      .insert({
        section_path: SHIFT_SECTION,
        asset_number: staffId,
        title: staffName,
        month_label: workType,
        date_label: date,
        sort_order: Math.round(estimatedPayInr * 100),
        description: JSON.stringify(meta),
        media_type: "file",
        is_published: false,
        access_level: "premium",
        access_key: "general_premium",
      })
      .select("id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAdminWork("Assigned Staff Shift", `${staffName} (${date})`, `${units} units · ${workType}`);
    return NextResponse.json({ ok: true, id: data?.id });
  }

  if (body.action === "delete_shift" && body.id) {
    const { error } = await db
      .from("cms_content")
      .delete()
      .eq("id", String(body.id))
      .eq("section_path", SHIFT_SECTION);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await logAdminWork("Removed Staff Shift", String(body.id));
    return NextResponse.json({ ok: true });
  }

  if (body.action === "save_holiday") {
    const date = String(body.date || "").trim();
    const title = String(body.title || "").trim();
    const category = ["bandh", "manipur_holiday", "india_holiday", "institute_off"].includes(
      String(body.category)
    )
      ? String(body.category)
      : "bandh";
    const paidDayOff = body.paidDayOff !== false;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) {
      return NextResponse.json({ error: "Date and Holiday / Bandh name required." }, { status: 400 });
    }

    const { data, error } = await db
      .from("cms_content")
      .insert({
        section_path: HOLIDAY_SECTION,
        title,
        month_label: category,
        date_label: date,
        description: JSON.stringify({ paidDayOff }),
        media_type: "file",
        is_published: false,
        access_level: "premium",
        access_key: "general_premium",
      })
      .select("id")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logAdminWork("Marked Holiday / Bandh", `${title} (${date})`, paidDayOff ? "Paid Off" : "Unpaid Off");
    return NextResponse.json({ ok: true, id: data?.id });
  }

  if (body.action === "delete_holiday" && body.id) {
    const { error } = await db
      .from("cms_content")
      .delete()
      .eq("id", String(body.id))
      .eq("section_path", HOLIDAY_SECTION);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown calendar action." }, { status: 400 });
}
