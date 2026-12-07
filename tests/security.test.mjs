import test from "node:test";
import assert from "node:assert/strict";
import { tokenizeSafeInlineMarkdown } from "../lib/security/markdown.ts";
import { isSafeExternalUrl, sanitizeSegment } from "../lib/security/sanitize.ts";
import {
  createAdminSessionToken,
  secureCompare,
  verifyAdminSessionToken,
} from "../lib/admin-session.ts";
import {
  checkRateLimit,
  clearRateLimit,
  recordRateLimitHit,
} from "../lib/rate-limit.ts";
import {
  buildSignedUpiLockRecord,
  detectUpiTamperReason,
  verifyUpiSealSignature,
} from "../lib/commerce/upi-seal.ts";
import {
  checkScryptPassword,
  hashOwnerPassword,
  issueOwnerToken,
  validOwnerToken,
} from "../lib/super-admin-crypto.ts";
import { readFileSync } from "node:fs";

test("tokenizeSafeInlineMarkdown neutralizes HTML/XSS payloads into plain text", () => {
  const payload = '**Polity** <img src=x onerror="alert(1)"> `Art 32` & *Ethics*';
  const tokens = tokenizeSafeInlineMarkdown(payload);
  assert.deepEqual(tokens, [
    { kind: "bold", value: "Polity" },
    { kind: "text", value: ' <img src=x onerror="alert(1)"> ' },
    { kind: "code", value: "Art 32" },
    { kind: "text", value: " & " },
    { kind: "italic", value: "Ethics" },
  ]);
});

test("isSafeExternalUrl enforces HTTPS and blocks SSRF targets", () => {
  assert.equal(isSafeExternalUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), true);
  assert.equal(isSafeExternalUrl("http://example.com/video.mp4"), false);
  assert.equal(isSafeExternalUrl("javascript:alert(1)"), false);
  assert.equal(isSafeExternalUrl("https://127.0.0.1/secret"), false);
  assert.equal(isSafeExternalUrl("https://169.254.169.254/latest/meta-data/"), false);
  assert.equal(isSafeExternalUrl("https://192.168.1.10/admin"), false);
  assert.equal(isSafeExternalUrl("https://10.0.0.5/internal"), false);
});

test("sanitizeSegment prevents directory traversal", () => {
  assert.equal(sanitizeSegment("../../etc/passwd"), "etc-passwd");
  assert.equal(sanitizeSegment("lecture 01 (final).mp4"), "lecture-01-final-.mp4");
});

test("secureCompare validates constant-time equality", () => {
  assert.equal(secureCompare("Secret@123", "Secret@123"), true);
  assert.equal(secureCompare("Secret@123", "Secret@124"), false);
  assert.equal(secureCompare("short", "much-longer"), false);
});

test("admin session tokens verify valid HMAC and reject tampering", async () => {
  process.env.ADMIN_SESSION_SECRET = "unit-test-secret-32-bytes-minimum-key";
  const token = await createAdminSessionToken("admin@ibemhal.ias");
  const verified = await verifyAdminSessionToken(token);
  assert.ok(verified);
  assert.equal(verified?.email, "admin@ibemhal.ias");

  const tampered = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`;
  assert.equal(await verifyAdminSessionToken(tampered), null);
  assert.equal(await verifyAdminSessionToken("forged.9999999999999.sig"), null);
});

test("rate limiter blocks after threshold and resets on clearRateLimit", () => {
  const key = `unit-test-${Date.now()}`;
  clearRateLimit(key);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
  recordRateLimitHit(key, 60_000);
  recordRateLimitHit(key, 60_000);
  recordRateLimitHit(key, 60_000);
  const blocked = checkRateLimit(key, 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  clearRateLimit(key);
  assert.equal(checkRateLimit(key, 3, 60_000).allowed, true);
});

test("UPI/QR integrity seal verifies Super Admin lock and detects tampering", () => {
  const secret = "unit-test-upi-lock-secret-32-bytes";
  const lock = buildSignedUpiLockRecord(
    {
      vpa: "ibemhalias@sbi",
      qrImageUrl: "https://example.supabase.co/storage/v1/object/sign/qr.png",
      instituteName: "Ibemhal IAS",
      paymentNote: "Make sure you are sending payment to the right QR code for Ibemhal IAS.",
    },
    "Super Admin",
    secret
  );

  assert.equal(verifyUpiSealSignature(lock, secret), true);
  assert.equal(
    detectUpiTamperReason({
      lockRecord: lock,
      dbVpa: "ibemhalias@sbi",
      dbQrImageUrl: "https://example.supabase.co/storage/v1/object/sign/qr.png",
      dbInstituteName: "Ibemhal IAS",
      qrRowCount: 1,
      explicitSecret: secret,
    }),
    null
  );

  // Tamper UPI VPA
  assert.ok(
    detectUpiTamperReason({
      lockRecord: lock,
      dbVpa: "attacker@ybl",
      dbQrImageUrl: lock.qrImageUrl,
      dbInstituteName: "Ibemhal IAS",
      qrRowCount: 1,
      explicitSecret: secret,
    })
  );

  // Tamper QR image URL
  assert.ok(
    detectUpiTamperReason({
      lockRecord: lock,
      dbVpa: lock.vpa,
      dbQrImageUrl: "https://evil.example/fake-qr.png",
      dbInstituteName: "Ibemhal IAS",
      qrRowCount: 1,
      explicitSecret: secret,
    })
  );

  // Duplicate QR row injection
  assert.ok(
    detectUpiTamperReason({
      lockRecord: lock,
      dbVpa: lock.vpa,
      dbQrImageUrl: lock.qrImageUrl,
      dbInstituteName: "Ibemhal IAS",
      qrRowCount: 2,
      explicitSecret: secret,
    })
  );

  // Forged signature
  assert.equal(verifyUpiSealSignature({ ...lock, vpa: "attacker@ybl" }, secret), false);
});

test("Super Admin Vault scrypt password hashing and HMAC session tokens verify securely", () => {
  process.env.AVIT_OWNER_SESSION_SECRET = "unit-test-owner-secret-32-bytes-minimum";
  const hash = hashOwnerPassword("StrongOwner#Pass2026");
  assert.equal(checkScryptPassword("StrongOwner#Pass2026", hash), true);
  assert.equal(checkScryptPassword("WrongPassword", hash), false);

  const token = issueOwnerToken();
  assert.equal(validOwnerToken(token), true);
  const forged = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
  assert.equal(validOwnerToken(forged), false);
});

test("Super Admin stealth / radar-free guards prevent traces in Director and activity logs", () => {
  const ownerLoginSrc = readFileSync("app/api/owner/login/route.ts", "utf8");
  const openAdminSrc = readFileSync("app/api/owner/open-admin/route.ts", "utf8");
  const auditSrc = readFileSync("lib/admin-audit.ts", "utf8");
  const sessionSrc = readFileSync("app/api/activity/session/route.ts", "utf8");
  const directorReportSrc = readFileSync("app/api/director/report/route.ts", "utf8");
  const trackSrc = readFileSync("app/api/analytics/track/route.ts", "utf8");

  assert.equal(ownerLoginSrc.includes('.from("activity_sessions")'), false);
  assert.equal(openAdminSrc.includes('.from("activity_sessions")'), false);
  assert.ok(auditSrc.includes("hasOwnerSession()"));
  assert.ok(sessionSrc.includes("hasOwnerSession()"));
  assert.ok(directorReportSrc.includes('visibleRoles=owner?["student","instructor","admin","director","owner"]:["student","instructor","admin"]'));
  assert.ok(directorReportSrc.includes('month_label!=="Super Admin"'));
  assert.ok(trackSrc.includes("hasOwnerSession()"));
});
