/**
 * Validates that an external URL uses HTTPS and rejects private/link-local
 * network targets (SSRF defense).
 */
export function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(String(raw || "").trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host === "[::1]" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80:") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Normalizes a path segment or filename into a safe single-segment identifier
 * free of traversal characters (`..`, `/`, `\`).
 */
export function sanitizeSegment(value: string, maxLen = 80): string {
  return String(value || "")
    .normalize("NFKD")
    .replace(/\.\.+/g, "-")
    .replace(/[^\w.\-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, maxLen);
}
