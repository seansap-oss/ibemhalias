import { createCmsServiceClient } from "@/lib/supabase/cms-server";
import { logAdminWork } from "@/lib/admin-audit";
import {
  buildSignedUpiLockRecord,
  detectUpiTamperReason,
  normalizeLockPayload,
  type UpiIntegrityLockRecord,
} from "./upi-seal";

export const UPI_LOCK_SETTING_KEY = "upi_qr_integrity_lock";
export const UPI_FREEZE_SETTING_KEY = "upi_checkout_security_freeze";
export const SECURITY_ALERTS_SECTION = "super-admin-security-alerts";
export const PAYMENT_QR_SECTION = "payment-qr-config";

export type UpiIntegrityStatus =
  | "LOCKED"
  | "UNCONFIGURED"
  | "UNSEALED"
  | "TAMPERED_FROZEN";

export interface VerifiedPaymentState {
  status: UpiIntegrityStatus;
  checkoutAllowed: boolean;
  vpa: string | null;
  qrImageUrl: string | null;
  instituteName: string;
  paymentNote: string;
  lockDigest: string | null;
  lockedBy: string | null;
  lockedAt: string | null;
  tamperReason: string | null;
  envPinned: boolean;
}

export interface SuperAdminSecurityAlert {
  id: string;
  title: string;
  actor: string;
  source: string;
  reason: string;
  attemptedVpa: string | null;
  attemptedQrUrl: string | null;
  lockedVpa: string | null;
  lockedQrUrl: string | null;
  resolved: boolean;
  resolvedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

function parseJsonSafe<T>(raw: unknown): T | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function getEnvPinnedPaymentConfig() {
  return {
    vpa: String(process.env.LOCKED_INSTITUTE_UPI_VPA || "").trim(),
    qrImageUrl: String(process.env.LOCKED_INSTITUTE_QR_URL || "").trim(),
  };
}

async function sendSecurityAlertEmail(
  db: ReturnType<typeof createCmsServiceClient>,
  subject: string,
  details: string
) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RECEIPT_FROM_EMAIL;
  if (!key || !from) return;

  try {
    const { data: settings } = await db
      .from("avit_receipt_delivery_settings")
      .select("notification_email")
      .eq("institute_name", "Ibemhal IAS")
      .maybeSingle();

    const to = String(settings?.notification_email || process.env.ADMIN_EMAIL || "").trim();
    if (!to || !to.includes("@")) return;

    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html: `<h2 style="color:#b91c1c;">${subject}</h2><pre style="font-family:monospace;white-space:pre-wrap;">${details.replace(
          /[&<>]/g,
          (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] || c)
        )}</pre>`,
      }),
    });
  } catch {
    // Non-blocking alert email
  }
}

export async function triggerSuperAdminSecurityAlert(
  db: ReturnType<typeof createCmsServiceClient>,
  params: {
    title: string;
    actor: string;
    source: string;
    reason: string;
    attemptedVpa?: string | null;
    attemptedQrUrl?: string | null;
    lockedVpa?: string | null;
    lockedQrUrl?: string | null;
    freezeCheckout?: boolean;
  }
) {
  // Deduplicate identical alerts within 5 minutes
  try {
    const fiveMinAgo = new Date(Date.now() - 5 * 60_000).toISOString();
    const { data: recent } = await db
      .from("cms_content")
      .select("id,description,created_at")
      .eq("section_path", SECURITY_ALERTS_SECTION)
      .gte("created_at", fiveMinAgo)
      .order("created_at", { ascending: false })
      .limit(5);

    const isDuplicate = (recent || []).some((row: any) => {
      const parsed = parseJsonSafe<{ reason?: string; resolved?: boolean }>(row.description);
      return parsed && !parsed.resolved && parsed.reason === params.reason;
    });

    if (!isDuplicate) {
      const payload = {
        reason: params.reason,
        attemptedVpa: params.attemptedVpa || null,
        attemptedQrUrl: params.attemptedQrUrl || null,
        lockedVpa: params.lockedVpa || null,
        lockedQrUrl: params.lockedQrUrl || null,
        resolved: false,
        resolvedBy: null,
        resolvedAt: null,
        createdAt: new Date().toISOString(),
      };

      const { error: insertAlertErr } = await db.from("cms_content").insert({
        section_path: SECURITY_ALERTS_SECTION,
        title: params.title.slice(0, 180),
        month_label: params.actor.slice(0, 120),
        date_label: params.source.slice(0, 120),
        description: JSON.stringify(payload),
        media_type: "file",
        is_published: false,
        access_level: "premium",
        access_key: "general_premium",
      });
      if (insertAlertErr) {
        console.error("Failed to record Super Admin security alert:", insertAlertErr.message);
      }

      await logAdminWork("SECURITY ALERT: UPI/QR Lock", params.source, params.reason);
      await sendSecurityAlertEmail(
        db,
        `[SECURITY ALERT] ${params.title}`,
        `Actor: ${params.actor}\nSource: ${params.source}\nReason: ${params.reason}\nAttempted VPA: ${
          params.attemptedVpa || "-"
        }\nAttempted QR: ${params.attemptedQrUrl || "-"}\nLocked VPA: ${
          params.lockedVpa || "-"
        }`
      );
    }
  } catch {
    // Non-blocking alert persistence
  }

  if (params.freezeCheckout !== false) {
    try {
      await db.from("live_class_settings").upsert(
        {
          key: UPI_FREEZE_SETTING_KEY,
          value: JSON.stringify({
            frozen: true,
            reason: params.reason,
            actor: params.actor,
            at: new Date().toISOString(),
          }),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      );
    } catch {
      // Non-blocking freeze
    }
  }
}

export async function getVerifiedInstitutePaymentSettings(
  db = createCmsServiceClient()
): Promise<VerifiedPaymentState> {
  const [upiRes, qrRowsRes, lockSettingRes, freezeSettingRes] = await Promise.all([
    db
      .from("avit_receipt_delivery_settings")
      .select("payment_upi_id")
      .eq("institute_name", "Ibemhal IAS")
      .maybeSingle(),
    db
      .from("cms_content")
      .select("id,title,external_url,description,created_at")
      .eq("section_path", PAYMENT_QR_SECTION)
      .order("created_at", { ascending: false }),
    db
      .from("live_class_settings")
      .select("value")
      .eq("key", UPI_LOCK_SETTING_KEY)
      .maybeSingle(),
    db
      .from("live_class_settings")
      .select("value")
      .eq("key", UPI_FREEZE_SETTING_KEY)
      .maybeSingle(),
  ]);

  const dbVpa = String(upiRes.data?.payment_upi_id || "").trim();
  const qrRows = qrRowsRes.data || [];
  const primaryQr = qrRows[0] || null;
  const dbQrImageUrl = String(primaryQr?.external_url || "").trim();
  const dbInstituteName = String(primaryQr?.title || "Ibemhal IAS").trim() || "Ibemhal IAS";
  const dbPaymentNote =
    String(primaryQr?.description || "").trim() ||
    `Make sure you are sending payment to the right QR code for ${dbInstituteName}.`;

  const lockRecord = parseJsonSafe<UpiIntegrityLockRecord>(lockSettingRes.data?.value);
  const freezeRecord = parseJsonSafe<{ frozen?: boolean; reason?: string }>(
    freezeSettingRes.data?.value
  );
  const envPin = getEnvPinnedPaymentConfig();

  if (freezeRecord?.frozen) {
    return {
      status: "TAMPERED_FROZEN",
      checkoutAllowed: false,
      vpa: null,
      qrImageUrl: null,
      instituteName: dbInstituteName,
      paymentNote:
        "Checkout is temporarily paused by UPI/QR Security Lock pending Super Admin verification.",
      lockDigest: null,
      lockedBy: lockRecord?.lockedBy || null,
      lockedAt: lockRecord?.lockedAt || null,
      tamperReason:
        freezeRecord.reason || "Unauthorized UPI/QR modification attempt detected.",
      envPinned: Boolean(envPin.vpa || envPin.qrImageUrl),
    };
  }

  const tamperReason = detectUpiTamperReason({
    lockRecord,
    dbVpa,
    dbQrImageUrl,
    dbInstituteName,
    qrRowCount: qrRows.length,
    envPinnedVpa: envPin.vpa,
    envPinnedQrUrl: envPin.qrImageUrl,
  });

  if (tamperReason) {
    await triggerSuperAdminSecurityAlert(db, {
      title: "TAMPER DETECTED: Institute UPI/QR mismatch",
      actor: "Integrity Verifier",
      source: "checkout/payment-integrity",
      reason: tamperReason,
      attemptedVpa: dbVpa || null,
      attemptedQrUrl: dbQrImageUrl || null,
      lockedVpa: lockRecord?.vpa || envPin.vpa || null,
      lockedQrUrl: lockRecord?.qrImageUrl || envPin.qrImageUrl || null,
      freezeCheckout: true,
    });

    return {
      status: "TAMPERED_FROZEN",
      checkoutAllowed: false,
      vpa: null,
      qrImageUrl: null,
      instituteName: dbInstituteName,
      paymentNote:
        "Checkout is temporarily paused by UPI/QR Security Lock pending Super Admin verification.",
      lockDigest: null,
      lockedBy: lockRecord?.lockedBy || null,
      lockedAt: lockRecord?.lockedAt || null,
      tamperReason,
      envPinned: Boolean(envPin.vpa || envPin.qrImageUrl),
    };
  }

  if (lockRecord && (lockRecord.vpa || lockRecord.qrImageUrl)) {
    return {
      status: "LOCKED",
      checkoutAllowed: true,
      vpa: lockRecord.vpa || null,
      qrImageUrl: lockRecord.qrImageUrl || null,
      instituteName: lockRecord.instituteName,
      paymentNote: lockRecord.paymentNote,
      lockDigest: lockRecord.signature.slice(0, 16),
      lockedBy: lockRecord.lockedBy,
      lockedAt: lockRecord.lockedAt,
      tamperReason: null,
      envPinned: Boolean(envPin.vpa || envPin.qrImageUrl),
    };
  }

  if (envPin.vpa || envPin.qrImageUrl) {
    return {
      status: "LOCKED",
      checkoutAllowed: true,
      vpa: envPin.vpa || null,
      qrImageUrl: envPin.qrImageUrl || null,
      instituteName: dbInstituteName,
      paymentNote: dbPaymentNote,
      lockDigest: "env-pinned",
      lockedBy: "Developer Env Lock",
      lockedAt: null,
      tamperReason: null,
      envPinned: true,
    };
  }

  if (!dbVpa && !dbQrImageUrl) {
    return {
      status: "UNCONFIGURED",
      checkoutAllowed: false,
      vpa: null,
      qrImageUrl: null,
      instituteName: dbInstituteName,
      paymentNote:
        "Institute UPI & QR Code have not been locked by Super Admin yet.",
      lockDigest: null,
      lockedBy: null,
      lockedAt: null,
      tamperReason: null,
      envPinned: false,
    };
  }

  return {
    status: "UNSEALED",
    checkoutAllowed: false,
    vpa: null,
    qrImageUrl: null,
    instituteName: dbInstituteName,
    paymentNote:
      "Institute UPI & QR Code require Super Admin verification lock before accepting payments.",
    lockDigest: null,
    lockedBy: null,
    lockedAt: null,
    tamperReason: "UPI & QR settings are unsealed (awaiting Super Admin lock).",
    envPinned: false,
  };
}

export async function lockOfficialUpiAndQr(
  db: ReturnType<typeof createCmsServiceClient>,
  params: {
    vpa: string;
    qrImageUrl: string;
    instituteName: string;
    paymentNote: string;
    lockedBy: string;
  }
) {
  const normalized = normalizeLockPayload(params);
  if (!normalized.vpa && !normalized.qrImageUrl) {
    throw new Error("Provide at least a valid Institute UPI ID or QR Code image.");
  }
  if (
    normalized.vpa &&
    !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(normalized.vpa)
  ) {
    throw new Error("Enter a valid UPI ID (e.g. name@bank).");
  }
  if (normalized.qrImageUrl && !/^https:\/\//i.test(normalized.qrImageUrl)) {
    throw new Error("QR image URL must use https://");
  }

  const envPin = getEnvPinnedPaymentConfig();
  if (envPin.vpa && normalized.vpa !== envPin.vpa) {
    throw new Error(
      `UPI ID is developer-pinned to ${envPin.vpa}. Update LOCKED_INSTITUTE_UPI_VPA in Vercel env to change it.`
    );
  }
  if (envPin.qrImageUrl && normalized.qrImageUrl !== envPin.qrImageUrl) {
    throw new Error(
      "QR image URL is developer-pinned. Update LOCKED_INSTITUTE_QR_URL in Vercel env to change it."
    );
  }

  const { error: upiErr } = await db
    .from("avit_receipt_delivery_settings")
    .update({
      payment_upi_id: normalized.vpa || null,
      updated_at: new Date().toISOString(),
    })
    .eq("institute_name", "Ibemhal IAS");
  if (upiErr) throw upiErr;

  const { data: existingQrRows } = await db
    .from("cms_content")
    .select("id")
    .eq("section_path", PAYMENT_QR_SECTION)
    .order("created_at", { ascending: false });

  const keepId = existingQrRows?.[0]?.id;
  if (keepId) {
    const { error: qrErr } = await db
      .from("cms_content")
      .update({
        title: normalized.instituteName,
        external_url: normalized.qrImageUrl || null,
        description: normalized.paymentNote,
      })
      .eq("id", keepId);
    if (qrErr) throw qrErr;

    const duplicateIds = (existingQrRows || [])
      .slice(1)
      .map((r: any) => r.id)
      .filter(Boolean);
    if (duplicateIds.length) {
      await db.from("cms_content").delete().in("id", duplicateIds);
    }
  } else {
    const { error: qrErr } = await db.from("cms_content").insert({
      section_path: PAYMENT_QR_SECTION,
      title: normalized.instituteName,
      external_url: normalized.qrImageUrl || null,
      description: normalized.paymentNote,
      media_type: "image",
      is_published: false,
      access_level: "premium",
    });
    if (qrErr) throw qrErr;
  }

  const signed = buildSignedUpiLockRecord(normalized, params.lockedBy);

  const { error: lockErr } = await db.from("live_class_settings").upsert(
    {
      key: UPI_LOCK_SETTING_KEY,
      value: JSON.stringify(signed),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" }
  );
  if (lockErr) throw lockErr;

  await db.from("live_class_settings").delete().eq("key", UPI_FREEZE_SETTING_KEY);
  await resolveSecurityAlertsAndUnfreeze(db, params.lockedBy, false);
  await logAdminWork(
    "Super Admin Locked Official UPI & QR",
    normalized.instituteName,
    normalized.vpa || "QR locked"
  );

  return signed;
}

export async function listSuperAdminSecurityAlerts(
  db = createCmsServiceClient()
): Promise<SuperAdminSecurityAlert[]> {
  const { data } = await db
    .from("cms_content")
    .select("id,title,month_label,date_label,description,created_at")
    .eq("section_path", SECURITY_ALERTS_SECTION)
    .order("created_at", { ascending: false })
    .limit(50);

  return (data || []).map((row: any) => {
    const meta = parseJsonSafe<Record<string, any>>(row.description) || {};
    return {
      id: row.id,
      title: row.title || "Security Alert",
      actor: row.month_label || "Unknown",
      source: row.date_label || "System",
      reason: String(meta.reason || row.description || ""),
      attemptedVpa: meta.attemptedVpa || null,
      attemptedQrUrl: meta.attemptedQrUrl || null,
      lockedVpa: meta.lockedVpa || null,
      lockedQrUrl: meta.lockedQrUrl || null,
      resolved: Boolean(meta.resolved),
      resolvedBy: meta.resolvedBy || null,
      resolvedAt: meta.resolvedAt || null,
      createdAt: meta.createdAt || row.created_at,
    };
  });
}

export async function resolveSecurityAlertsAndUnfreeze(
  db: ReturnType<typeof createCmsServiceClient>,
  resolvedBy: string,
  clearFreeze = true
) {
  if (clearFreeze) {
    await db.from("live_class_settings").delete().eq("key", UPI_FREEZE_SETTING_KEY);

    const { data: lockRow } = await db
      .from("live_class_settings")
      .select("value")
      .eq("key", UPI_LOCK_SETTING_KEY)
      .maybeSingle();
    const lock = parseJsonSafe<UpiIntegrityLockRecord>(lockRow?.value);
    if (lock?.frozen) {
      const reSigned = buildSignedUpiLockRecord(lock, resolvedBy);
      await db.from("live_class_settings").upsert(
        {
          key: UPI_LOCK_SETTING_KEY,
          value: JSON.stringify(reSigned),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      );
    }
  }

  const { data: openRows } = await db
    .from("cms_content")
    .select("id,description")
    .eq("section_path", SECURITY_ALERTS_SECTION)
    .order("created_at", { ascending: false })
    .limit(50);

  const now = new Date().toISOString();
  for (const row of openRows || []) {
    const meta = parseJsonSafe<Record<string, any>>(row.description) || {};
    if (meta.resolved) continue;
    await db
      .from("cms_content")
      .update({
        description: JSON.stringify({
          ...meta,
          resolved: true,
          resolvedBy,
          resolvedAt: now,
        }),
      })
      .eq("id", row.id);
  }
}
