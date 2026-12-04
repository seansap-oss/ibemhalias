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
