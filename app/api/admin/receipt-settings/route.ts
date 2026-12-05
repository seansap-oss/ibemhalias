import { NextRequest, NextResponse } from "next/server";
import { requireCmsAdmin } from "@/lib/supabase/server-session";
import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { hasOwnerSession } from "@/lib/super-admin";
import { resolveActorIdentity } from "@/lib/admin-audit";
import { getClientIp } from "@/lib/rate-limit";
import {
  getVerifiedInstitutePaymentSettings,
  lockOfficialUpiAndQr,
  triggerSuperAdminSecurityAlert,
} from "@/lib/commerce/upi-integrity";

export const dynamic = "force-dynamic";

async function guard() {
  try {
    await requireCmsAdmin();
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  if (!(await guard())) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const db = createCmsServiceClient();
  const [{ data, error }, isOwner, integrity] = await Promise.all([
    db
      .from("avit_receipt_delivery_settings")
      .select("notification_email,notification_whatsapp,payment_upi_id")
      .eq("institute_name", "Ibemhal IAS")
      .single(),
    hasOwnerSession(),
    getVerifiedInstitutePaymentSettings(db),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    {
      settings: data,
      isOwner,
      upiLockStatus: integrity.status,
      checkoutAllowed: integrity.checkoutAllowed,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  if (!(await guard())) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const db = createCmsServiceClient();
  const isOwner = await hasOwnerSession();
  const b = await request.json().catch(() => ({}));
  const email = String(b.notification_email || "").trim().toLowerCase();
  const phone = String(b.notification_whatsapp || "").replace(/\D/g, "");
  const upiRequested = b.payment_upi_id !== undefined;
  const upi = String(b.payment_upi_id || "").trim();

  if (email && !/^\S+@\S+\.\S+$/.test(email)) {
    return NextResponse.json({ error: "Invalid email" }, { status: 400 });
  }
  if (phone && (phone.length < 10 || phone.length > 15)) {
    return NextResponse.json({ error: "Invalid WhatsApp number" }, { status: 400 });
  }
  if (upi && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(upi)) {
    return NextResponse.json({ error: "Invalid UPI ID" }, { status: 400 });
  }

  const { data: current } = await db
    .from("avit_receipt_delivery_settings")
    .select("payment_upi_id")
    .eq("institute_name", "Ibemhal IAS")
    .maybeSingle();

  const currentUpi = String(current?.payment_upi_id || "").trim();

  if (upiRequested && upi !== currentUpi && !isOwner) {
    const actor = await resolveActorIdentity();
    const ip = getClientIp(request);
    await triggerSuperAdminSecurityAlert(db, {
      title: "SECURITY ALERT: Unauthorized UPI ID change attempt",
      actor,
      source: `/api/admin/receipt-settings (${ip})`,
      reason: "Non-Super-Admin attempted to modify locked coaching centre UPI ID.",
      attemptedVpa: upi || "(cleared)",
      lockedVpa: currentUpi || null,
      freezeCheckout: true,
    });
    return NextResponse.json(
      {
        error:
          "Only Super Admin or Developer can modify the Institute UPI ID. This attempt triggered a Super Admin security alert and paused checkout.",
      },
      { status: 403 }
    );
  }

  const { error } = await db
    .from("avit_receipt_delivery_settings")
    .update({
      notification_email: email || null,
      notification_whatsapp: phone || null,
      updated_at: new Date().toISOString(),
    })
    .eq("institute_name", "Ibemhal IAS");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (isOwner && upiRequested && upi !== currentUpi) {
    const integrity = await getVerifiedInstitutePaymentSettings(db);
    await lockOfficialUpiAndQr(db, {
      vpa: upi,
      qrImageUrl: integrity.qrImageUrl || "",
      instituteName: integrity.instituteName || "Ibemhal IAS",
      paymentNote: integrity.paymentNote,
      lockedBy: "Super Admin",
    });
  }

  return NextResponse.json({ ok: true });
}
