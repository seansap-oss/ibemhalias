import { NextResponse } from "next/server";
import { canManageCourses } from "@/lib/course-admin";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await canManageCourses())) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const db = createCmsServiceClient();
  const [orders, items, students, ledger, offlineRes, coursesRes] = await Promise.all([
    db
      .from("course_purchase_orders")
      .select("id,buyer_name,buyer_email,buyer_phone,amount_paise,status,payment_reference,receipt_number,created_at,paid_at")
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("course_purchase_order_items")
      .select("order_id,course_id,title_snapshot,amount_paise")
      .limit(2000),
    db
      .from("profiles")
      .select("id,full_name,email,student_code,created_at")
      .eq("role", "student")
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("avit_payment_ledger")
      .select("id,category,gross_paise,platform_fee_paise,status,provider_reference,created_at")
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("cms_content")
      .select("id,title,month_label,date_label,sort_order,description,course_id,asset_number,created_at")
      .eq("section_path", "erp-offline-income")
      .order("date_label", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500),
    db
      .from("courses")
      .select("id,title,price_inr,discounted_price_inr")
      .order("created_at", { ascending: false })
      .limit(300),
  ]);

  if (orders.error || items.error || students.error || ledger.error) {
    return NextResponse.json(
      { error: "Finance records unavailable. Apply migration 025 if needed." },
      { status: 500 }
    );
  }

  const offlinePayments = (offlineRes.data || []).map((row) => {
    let meta: {
      student_name?: string;
      student_email?: string;
      student_phone?: string;
      course_title?: string;
      enrolled?: boolean;
      notes?: string;
    } = {};
    try {
      meta = row.description ? JSON.parse(row.description) : {};
    } catch {
      meta = { notes: row.description || "" };
    }
    return {
      id: row.id,
      student_name: meta.student_name || row.title || "Walk-in Student",
      student_email: meta.student_email || "",
      student_phone: meta.student_phone || "",
      course_id: row.course_id || null,
      course_title: meta.course_title || "Offline Course",
      payment_mode: row.month_label || "cash",
      payment_date: row.date_label || String(row.created_at).slice(0, 10),
      amount_paise: Number(row.sort_order || 0),
      receipt_number: row.asset_number || "",
      enrolled: Boolean(meta.enrolled),
      notes: meta.notes || "",
      created_at: row.created_at,
    };
  });

  return NextResponse.json(
    {
      orders: orders.data || [],
      items: items.data || [],
      students: students.data || [],
      ledger: ledger.data || [],
      offlinePayments,
      courses: coursesRes.data || [],
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
