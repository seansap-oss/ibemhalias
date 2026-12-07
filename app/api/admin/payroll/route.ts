import { NextRequest, NextResponse } from "next/server";
import { canAccessErp } from "@/lib/erp-access";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { logAdminWork } from "@/lib/admin-audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STAFF_CONFIG_SECTION = "erp-staff-payroll-config";
const PAYROLL_RUN_SECTION = "erp-payroll-runs";

export type PayModel = "monthly" | "hourly" | "per_lecture" | "daily" | "per_task";
export type StaffType = "full_time" | "casual" | "part_time" | "admin_staff";

export interface StaffPayrollRecord {
  id: string;
  profileId: string | null;
  name: string;
  email: string;
  role: string;
  staffCode: string;
  staffType: StaffType;
  payModel: PayModel;
  rateInr: number;
  tdsPercent: number;
  upiId: string;
  annualPaidLeaveQuota: number;
  paidLeaveUsed: number;
  autoSignInHours: number;
  autoClassesCount: number;
  autoSignInDays: number;
}

function getDateWindow(cycle: string, fromParam?: string | null, toParam?: string | null) {
  const nowIst = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const endDate = toParam && /^\d{4}-\d{2}-\d{2}$/.test(toParam) ? toParam : nowIst;

  let startDate = endDate;
  if (fromParam && /^\d{4}-\d{2}-\d{2}$/.test(fromParam) && cycle === "custom") {
    startDate = fromParam;
  } else if (cycle === "weekly") {
    const d = new Date(`${endDate}T00:00:00+05:30`);
    d.setDate(d.getDate() - 6);
    startDate = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  } else if (cycle === "monthly") {
    startDate = `${endDate.slice(0, 7)}-01`;
  }

  if (startDate > endDate) {
    const tmp = startDate;
    startDate = endDate;
    endDate;
    void tmp;
  }

  const fromIso = new Date(`${startDate}T00:00:00+05:30`).toISOString();
  const endDt = new Date(`${endDate}T00:00:00+05:30`);
  endDt.setDate(endDt.getDate() + 1);
  const toIso = endDt.toISOString();

  return { startDate, endDate, fromIso, toIso };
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

  const cycle = request.nextUrl.searchParams.get("cycle") || "weekly";
  const fromParam = request.nextUrl.searchParams.get("from");
  const toParam = request.nextUrl.searchParams.get("to");
  const { startDate, endDate, fromIso, toIso } = getDateWindow(cycle, fromParam, toParam);

  const db = createCmsServiceClient();

  const [profilesRes, teacherProfilesRes, sessionsRes, classesRes, configRes, runsRes] = await Promise.all([
    db
      .from("profiles")
      .select("id,full_name,email,role,created_at")
      .in("role", ["instructor", "admin", "director"])
      .order("created_at", { ascending: false })
      .limit(200),
    db.from("teacher_profiles").select("teacher_id,staff_code,employment_status").limit(200),
    db
      .from("activity_sessions")
      .select("user_id,identity,role,logged_in_at,active_seconds")
      .in("role", ["instructor", "admin", "director"])
      .gte("logged_in_at", fromIso)
      .lt("logged_in_at", toIso)
      .limit(2000),
    db
      .from("live_classes")
      .select("id,instructor_id,starts_at")
      .gte("starts_at", fromIso)
      .lt("starts_at", toIso)
      .limit(1000),
    db
      .from("cms_content")
      .select("id,title,month_label,date_label,description,asset_number,created_at")
      .eq("section_path", STAFF_CONFIG_SECTION)
      .order("created_at", { ascending: false })
      .limit(300),
    db
      .from("cms_content")
      .select("id,title,month_label,date_label,description,asset_number,sort_order,created_at")
      .eq("section_path", PAYROLL_RUN_SECTION)
      .order("created_at", { ascending: false })
      .limit(300),
  ]);

  const teacherMetaMap = new Map(
    (teacherProfilesRes.data || []).map((t) => [String(t.teacher_id), t])
  );

  // Aggregate auto sign-in hours and unique days per user_id or identity
  const hoursByUserId = new Map<string, { seconds: number; days: Set<string> }>();
  const hoursByIdentity = new Map<string, { seconds: number; days: Set<string> }>();
  for (const s of sessionsRes.data || []) {
    const dayKey = new Date(s.logged_in_at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const secs = Number(s.active_seconds || 0);
    if (s.user_id) {
      const uid = String(s.user_id);
      const curr = hoursByUserId.get(uid) || { seconds: 0, days: new Set<string>() };
      curr.seconds += secs;
      curr.days.add(dayKey);
      hoursByUserId.set(uid, curr);
    }
    if (s.identity) {
      const key = String(s.identity).trim().toLowerCase();
      const curr = hoursByIdentity.get(key) || { seconds: 0, days: new Set<string>() };
      curr.seconds += secs;
      curr.days.add(dayKey);
      hoursByIdentity.set(key, curr);
    }
  }

  const classesByTeacher = new Map<string, number>();
  for (const c of classesRes.data || []) {
    if (c.instructor_id) {
      const tid = String(c.instructor_id);
      classesByTeacher.set(tid, (classesByTeacher.get(tid) || 0) + 1);
    }
  }

  // Parse saved rate configs keyed by asset_number (profileId or custom id)
  const savedConfigMap = new Map<
    string,
    {
      configRowId: string;
      name?: string;
      email?: string;
      role?: string;
      staffCode?: string;
      staffType?: StaffType;
      payModel?: PayModel;
      rateInr?: number;
      tdsPercent?: number;
      upiId?: string;
      annualPaidLeaveQuota?: number;
      paidLeaveUsed?: number;
      isCustomOnly?: boolean;
    }
  >();

  for (const row of configRes.data || []) {
    const key = String(row.asset_number || row.id);
    const meta = safeJson<Record<string, unknown>>(row.description) || {};
    savedConfigMap.set(key, {
      configRowId: row.id,
      name: String(meta.name || row.title || ""),
      email: String(meta.email || ""),
      role: String(meta.role || row.month_label || "instructor"),
      staffCode: String(meta.staffCode || row.date_label || ""),
      staffType: (meta.staffType as StaffType) || "casual",
      payModel: (meta.payModel as PayModel) || "hourly",
      rateInr: Number(meta.rateInr ?? 0),
      tdsPercent: Number(meta.tdsPercent ?? 10),
      upiId: String(meta.upiId || ""),
      annualPaidLeaveQuota: Number(meta.annualPaidLeaveQuota ?? 18),
      paidLeaveUsed: Number(meta.paidLeaveUsed ?? 0),
      isCustomOnly: Boolean(meta.isCustomOnly),
    });
  }

  const staffMap = new Map<string, StaffPayrollRecord>();

  for (const p of profilesRes.data || []) {
    const pid = String(p.id);
    const tMeta = teacherMetaMap.get(pid);
    const cfg = savedConfigMap.get(pid);
    const name = cfg?.name || p.full_name || p.email || "Staff Member";
    const email = cfg?.email || p.email || "";
    const byId = hoursByUserId.get(pid);
    const byName = hoursByIdentity.get(name.trim().toLowerCase());
    const byEmail = hoursByIdentity.get(email.trim().toLowerCase());
    const agg = byId || byEmail || byName;

    const defaultPayModel: PayModel = p.role === "instructor" ? "hourly" : "monthly";
    const defaultStaffType: StaffType = p.role === "instructor" ? "casual" : "admin_staff";

    staffMap.set(pid, {
      id: pid,
      profileId: pid,
      name,
      email,
      role: p.role,
      staffCode: cfg?.staffCode || tMeta?.staff_code || (p.role === "instructor" ? `FAC-${pid.slice(0, 4).toUpperCase()}` : `ADM-${pid.slice(0, 4).toUpperCase()}`),
      staffType: cfg?.staffType || defaultStaffType,
      payModel: cfg?.payModel || defaultPayModel,
      rateInr: cfg?.rateInr ?? (defaultPayModel === "hourly" ? 1000 : 25000),
      tdsPercent: cfg?.tdsPercent ?? (p.role === "instructor" ? 10 : 0),
      upiId: cfg?.upiId || "",
      annualPaidLeaveQuota: cfg?.annualPaidLeaveQuota ?? (p.role === "instructor" ? 0 : 18),
      paidLeaveUsed: cfg?.paidLeaveUsed ?? 0,
      autoSignInHours: Number(((agg?.seconds || 0) / 3600).toFixed(2)),
      autoClassesCount: classesByTeacher.get(pid) || 0,
      autoSignInDays: agg?.days.size || 0,
    });
  }

  // Add manually created casual/guest staff not in profiles table
  for (const [key, cfg] of savedConfigMap.entries()) {
    if (staffMap.has(key)) continue;
    const byName = hoursByIdentity.get((cfg.name || "").trim().toLowerCase());
    staffMap.set(key, {
      id: key,
      profileId: null,
      name: cfg.name || "Casual Faculty",
      email: cfg.email || "",
      role: cfg.role || "instructor",
      staffCode: cfg.staffCode || `GST-${key.slice(-4).toUpperCase()}`,
      staffType: cfg.staffType || "casual",
      payModel: cfg.payModel || "hourly",
      rateInr: cfg.rateInr ?? 1000,
      tdsPercent: cfg.tdsPercent ?? 10,
      upiId: cfg.upiId || "",
      annualPaidLeaveQuota: cfg.annualPaidLeaveQuota ?? 0,
      paidLeaveUsed: cfg.paidLeaveUsed ?? 0,
      autoSignInHours: Number(((byName?.seconds || 0) / 3600).toFixed(2)),
      autoClassesCount: 0,
      autoSignInDays: byName?.days.size || 0,
    });
  }

  const runs = (runsRes.data || []).map((row) => {
    const meta = safeJson<Record<string, unknown>>(row.description) || {};
    return {
      id: row.id,
      voucherNumber: row.asset_number || `PAY-${row.id.slice(0, 6).toUpperCase()}`,
      staffId: String(meta.staffId || ""),
      staffName: String(meta.staffName || row.title || "Staff"),
      staffCode: String(meta.staffCode || ""),
      staffType: String(meta.staffType || "casual"),
      cycle: String(meta.cycle || row.month_label || "weekly"),
      periodLabel: String(meta.periodLabel || row.date_label || ""),
      payModel: String(meta.payModel || "hourly"),
      rateInr: Number(meta.rateInr || 0),
      approvedUnits: Number(meta.approvedUnits || 0),
      grossInr: Number(meta.grossInr || 0),
      lopDeductionInr: Number(meta.lopDeductionInr || 0),
      paidLeaveDays: Number(meta.paidLeaveDays || 0),
      unpaidAbsentDays: Number(meta.unpaidAbsentDays || 0),
      workingDaysInMonth: Number(meta.workingDaysInMonth || 26),
      taskNote: String(meta.taskNote || ""),
      tdsInr: Number(meta.tdsInr || 0),
      bonusInr: Number(meta.bonusInr || 0),
      netInr: Number(meta.netInr || Number(row.sort_order || 0) / 100),
      paymentMode: String(meta.paymentMode || "upi"),
      utrReference: String(meta.utrReference || ""),
      upiId: String(meta.upiId || ""),
      status: String(meta.status || "paid"),
      createdAt: row.created_at,
    };
  });

  return NextResponse.json(
    {
      window: { cycle, startDate, endDate },
      staff: [...staffMap.values()],
      runs,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: NextRequest) {
  if (!(await canAccessErp())) {
    return NextResponse.json({ error: "Admin, Director, or Super Admin access required." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const db = createCmsServiceClient();

  if (body.action === "save_staff_rate") {
    const staffId = String(body.staffId || `custom-${Date.now()}`).trim();
    const name = String(body.name || "").trim();
    if (!name) return NextResponse.json({ error: "Staff name is required." }, { status: 400 });

    const payload = {
      name,
      email: String(body.email || "").trim(),
      role: String(body.role || "instructor").trim(),
      staffCode: String(body.staffCode || "").trim(),
      staffType: (body.staffType || "casual") as StaffType,
      payModel: (body.payModel || "hourly") as PayModel,
      rateInr: Math.max(0, Number(body.rateInr || 0)),
      tdsPercent: Math.max(0, Math.min(30, Number(body.tdsPercent || 0))),
      upiId: String(body.upiId || "").trim(),
      annualPaidLeaveQuota: Math.max(0, Number(body.annualPaidLeaveQuota ?? 18)),
      paidLeaveUsed: Math.max(0, Number(body.paidLeaveUsed ?? 0)),
      isCustomOnly: Boolean(body.isCustomOnly),
    };

    const { data: existing } = await db
      .from("cms_content")
      .select("id")
      .eq("section_path", STAFF_CONFIG_SECTION)
      .eq("asset_number", staffId)
      .maybeSingle();

    if (existing?.id) {
      const { error } = await db
        .from("cms_content")
        .update({
          title: payload.name,
          month_label: payload.role,
          date_label: payload.staffCode,
          description: JSON.stringify(payload),
          is_published: false,
          access_level: "premium",
          media_type: "file",
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      const { error } = await db.from("cms_content").insert({
        section_path: STAFF_CONFIG_SECTION,
        asset_number: staffId,
        title: payload.name,
        month_label: payload.role,
        date_label: payload.staffCode,
        description: JSON.stringify(payload),
        media_type: "file",
        is_published: false,
        access_level: "premium",
        access_key: "general_premium",
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await logAdminWork("Updated Staff Payroll Rate", payload.name, `${payload.payModel} @ ₹${payload.rateInr}`);
    return NextResponse.json({ ok: true, staffId });
  }

  if (body.action === "record_payout") {
    const staffName = String(body.staffName || "").trim();
    const netInr = Math.max(0, Number(body.netInr || 0));
    if (!staffName || netInr <= 0) {
      return NextResponse.json({ error: "Valid staff member and positive net payable amount required." }, { status: 400 });
    }

    const voucherNumber = `PAY-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`;
    const status = String(body.status || "paid") === "pending" ? "pending" : "paid";
    const meta = {
      staffId: String(body.staffId || ""),
      staffName,
      staffCode: String(body.staffCode || ""),
      staffType: String(body.staffType || "casual"),
      cycle: String(body.cycle || "weekly"),
      periodLabel: String(body.periodLabel || ""),
      payModel: String(body.payModel || "hourly"),
      rateInr: Number(body.rateInr || 0),
      approvedUnits: Number(body.approvedUnits || 0),
      grossInr: Number(body.grossInr || netInr),
      lopDeductionInr: Number(body.lopDeductionInr || 0),
      paidLeaveDays: Number(body.paidLeaveDays || 0),
      unpaidAbsentDays: Number(body.unpaidAbsentDays || 0),
      workingDaysInMonth: Number(body.workingDaysInMonth || 26),
      taskNote: String(body.taskNote || "").trim(),
      tdsInr: Number(body.tdsInr || 0),
      bonusInr: Number(body.bonusInr || 0),
      netInr,
      paymentMode: String(body.paymentMode || "upi"),
      utrReference: String(body.utrReference || "").trim(),
      upiId: String(body.upiId || "").trim(),
      status,
    };

    const { error } = await db.from("cms_content").insert({
      section_path: PAYROLL_RUN_SECTION,
      asset_number: voucherNumber,
      title: `${staffName} (${meta.cycle})`,
      month_label: meta.cycle,
      date_label: meta.periodLabel || new Date().toISOString().slice(0, 10),
      sort_order: Math.round(netInr * 100),
      description: JSON.stringify(meta),
      media_type: "file",
      is_published: false,
      access_level: "premium",
      access_key: "general_premium",
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Sync paid payroll into existing ERP Expense Ledger automatically!
    if (status === "paid") {
      await db.from("cms_content").insert({
        section_path: "erp-expenses",
        title: `Payroll · ${staffName} (${voucherNumber})`,
        month_label: "Payroll",
        date_label: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
        sort_order: Math.round(netInr * 100),
        description: `${meta.payModel} (${meta.approvedUnits} units) · Mode: ${meta.paymentMode.toUpperCase()}${meta.utrReference ? ` · Ref: ${meta.utrReference}` : ""}`,
        media_type: "file",
        is_published: false,
        access_level: "premium",
        access_key: "general_premium",
      });
    }

    await logAdminWork("Recorded Staff Payroll", staffName, `${voucherNumber} · ₹${netInr} (${status})`);
    return NextResponse.json({ ok: true, voucherNumber });
  }

  if (body.action === "mark_paid" && body.id) {
    const { data: row } = await db
      .from("cms_content")
      .select("id,description,asset_number,sort_order")
      .eq("id", String(body.id))
      .eq("section_path", PAYROLL_RUN_SECTION)
      .maybeSingle();

    if (!row) return NextResponse.json({ error: "Payroll voucher not found." }, { status: 404 });
    const meta = safeJson<Record<string, unknown>>(row.description) || {};
    if (meta.status === "paid") return NextResponse.json({ ok: true });

    meta.status = "paid";
    if (body.utrReference) meta.utrReference = String(body.utrReference).trim();

    const { error } = await db
      .from("cms_content")
      .update({ description: JSON.stringify(meta), updated_at: new Date().toISOString() })
      .eq("id", row.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const netInr = Number(meta.netInr || Number(row.sort_order || 0) / 100);
    await db.from("cms_content").insert({
      section_path: "erp-expenses",
      title: `Payroll · ${meta.staffName || "Staff"} (${row.asset_number || ""})`,
      month_label: "Payroll",
      date_label: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
      sort_order: Math.round(netInr * 100),
      description: `Marked paid · Mode: ${String(meta.paymentMode || "upi").toUpperCase()}${meta.utrReference ? ` · Ref: ${meta.utrReference}` : ""}`,
      media_type: "file",
      is_published: false,
      access_level: "premium",
      access_key: "general_premium",
    });

    await logAdminWork("Settled Payroll Voucher", String(row.asset_number || row.id), `₹${netInr}`);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown payroll action." }, { status: 400 });
}
