# Security Architecture & Hardening Policy

## 1. Defense-in-Depth Controls
- **Edge & Server Authentication**:
  - `middleware.ts` enforces fail-closed authentication and `Cache-Control: private, no-store` headers on `/admin/*`, `/teacher/*`, `/director/*`, `/owner/*`, `/dashboard/*`, and `/ai-tutor/*`.
  - Every Admin, Director, Owner, Teacher, and Student API handler verifies cryptographic cookies (`scrypt` + HMAC-SHA256 + expiry in `lib/super-admin.ts` & `lib/admin-session.ts`) or server-verified Supabase JWTs (`supabase.auth.getUser()` + `app_metadata.paused !== true` + `profiles.role`).
  - Client-writable `user_metadata` and raw cookie presence are never trusted for authorization.
- **Transport & Browser Security Headers (`next.config.ts`)**:
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - `Content-Security-Policy` restricting scripts, frames (YouTube, Drive, Zoom, Mux), connections (Supabase, Mux, Zoom, LiveKit), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and `frame-ancestors 'self'`.
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-DNS-Prefetch-Control: off`, and scoped `Permissions-Policy`.
  - `productionBrowserSourceMaps: false` so client bundles never expose source code maps.
- **XSS, SSRF & Input Sanitization (`lib/security/`)**:
  - User/AI markdown rendering uses pure React tokenization (`tokenizeSafeInlineMarkdown`) rather than `dangerouslySetInnerHTML`.
  - Upload paths use strict filename/segment sanitization (`sanitizeSegment`), extension allowlists, and size limits (`<= 200 MB` media / `<= 20 MB` PDFs).
  - External media URLs are validated with `isSafeExternalUrl()` (`https:` only, private/loopback/link-local metadata IPs blocked).
- **Brute-Force & Abuse Protection (`lib/rate-limit.ts`, `lib/security/api-guard.ts`)**:
  - IP-scoped rate limiting protects `/api/admin/login`, `/api/owner/login`, `/api/ai/*`, `/api/support/tts`, `/api/upload`, and `/api/transcribe` with `429 Too Many Requests` + `Retry-After` headers.
  - Unified `/login` avoids polluting admin lockout counters when non-admin student/teacher emails authenticate.

## 2. Secret Hygiene
- Server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `AVIT_OWNER_PASSWORD_HASH`, `AVIT_OWNER_SESSION_SECRET`, AI/Zoom keys) must remain exclusively in Vercel Environment Variables or local `.env.local` (never prefixed with `NEXT_PUBLIC_`, never committed to Git).
- `.gitignore` and `.vercelignore` explicitly exclude `.env*`, `.zip` archives, debug `*.log` files, `IBEMHAL_DATA/*.db`, and internal handover credential notes.

## 3. Verification
Run automated security checks before every production release:
```bash
npm run test:security
npx tsc --noEmit
npm run build
```
