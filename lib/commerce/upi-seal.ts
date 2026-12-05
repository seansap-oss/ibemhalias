import { createHmac, timingSafeEqual } from "node:crypto";

export interface UpiLockPayload {
  vpa: string;
  qrImageUrl: string;
  instituteName: string;
  paymentNote: string;
}

export interface UpiIntegrityLockRecord extends UpiLockPayload {
  signature: string;
  lockedBy: string;
  lockedAt: string;
  frozen: boolean;
  frozenReason?: string | null;
}

export function normalizeLockPayload(input: Partial<UpiLockPayload>): UpiLockPayload {
  return {
    vpa: String(input.vpa || "").trim(),
    qrImageUrl: String(input.qrImageUrl || "").trim(),
    instituteName: String(input.instituteName || "Ibemhal IAS").trim() || "Ibemhal IAS",
    paymentNote:
      String(input.paymentNote || "").trim() ||
      `Make sure you are sending payment to the right QR code for ${
        String(input.instituteName || "Ibemhal IAS").trim() || "Ibemhal IAS"
      }.`,
  };
}

function getLockSecret(explicitSecret?: string): string {
  const s =
    explicitSecret ||
    process.env.AVIT_OWNER_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "";
  return s ? `ibemhal-upi-qr-lock-v1:${s}` : "";
}

export function computeUpiSealSignature(
  payload: UpiLockPayload,
  explicitSecret?: string
): string {
  const secret = getLockSecret(explicitSecret);
  if (!secret) {
    throw new Error("Server signing secret is required for UPI/QR integrity lock.");
  }
  const canonical = JSON.stringify(normalizeLockPayload(payload));
  return createHmac("sha256", secret).update(canonical).digest("hex");
}

export function verifyUpiSealSignature(
  record: Partial<UpiIntegrityLockRecord> | null | undefined,
  explicitSecret?: string
): boolean {
  if (!record || !record.signature || !/^[a-f0-9]{64}$/i.test(record.signature)) {
    return false;
  }
  const secret = getLockSecret(explicitSecret);
  if (!secret) return false;

  const expected = computeUpiSealSignature(
    {
      vpa: record.vpa || "",
      qrImageUrl: record.qrImageUrl || "",
      instituteName: record.instituteName || "Ibemhal IAS",
      paymentNote: record.paymentNote || "",
    },
    explicitSecret
  );

  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(record.signature, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function buildSignedUpiLockRecord(
  payload: Partial<UpiLockPayload>,
  lockedBy: string,
  explicitSecret?: string
): UpiIntegrityLockRecord {
  const normalized = normalizeLockPayload(payload);
  return {
    ...normalized,
    signature: computeUpiSealSignature(normalized, explicitSecret),
    lockedBy,
    lockedAt: new Date().toISOString(),
    frozen: false,
    frozenReason: null,
  };
}

export function detectUpiTamperReason(params: {
  lockRecord: UpiIntegrityLockRecord | null;
  dbVpa: string;
  dbQrImageUrl: string;
  dbInstituteName: string;
  qrRowCount: number;
  envPinnedVpa?: string;
  envPinnedQrUrl?: string;
  explicitSecret?: string;
}): string | null {
  const {
    lockRecord,
    dbVpa,
    dbQrImageUrl,
    dbInstituteName,
    qrRowCount,
    envPinnedVpa = "",
    envPinnedQrUrl = "",
    explicitSecret,
  } = params;

  if (qrRowCount > 1) {
    return "Multiple payment-qr-config entries detected in database.";
  }

  if (envPinnedVpa && dbVpa && dbVpa !== envPinnedVpa) {
    return `Database UPI ID (${dbVpa}) does not match developer-pinned UPI ID.`;
  }
  if (envPinnedQrUrl && dbQrImageUrl && dbQrImageUrl !== envPinnedQrUrl) {
    return "Database QR URL does not match developer-pinned QR URL.";
  }

  if (!lockRecord) {
    return null;
  }

  if (lockRecord.frozen) {
    return lockRecord.frozenReason || "UPI & QR lock is frozen pending Super Admin review.";
  }

  if (!verifyUpiSealSignature(lockRecord, explicitSecret)) {
    return "UPI & QR integrity signature verification failed.";
  }

  if (envPinnedVpa && lockRecord.vpa !== envPinnedVpa) {
    return "Locked UPI ID does not match developer-pinned UPI ID.";
  }
  if (envPinnedQrUrl && lockRecord.qrImageUrl !== envPinnedQrUrl) {
    return "Locked QR URL does not match developer-pinned QR URL.";
  }

  if (dbVpa !== lockRecord.vpa) {
    return `UPI ID mismatch detected (live="${dbVpa || "empty"}", locked="${lockRecord.vpa || "empty"}").`;
  }
  if (dbQrImageUrl !== lockRecord.qrImageUrl) {
    return "QR image URL mismatch detected against Super Admin sealed record.";
  }
  if (dbInstituteName !== lockRecord.instituteName) {
    return "Institute payee name mismatch detected against Super Admin sealed record.";
  }

  return null;
}
