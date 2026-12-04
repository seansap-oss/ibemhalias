# Ibemhal IAS — Learning Management System & Institute ERP

Production Next.js 15 + Supabase + Vercel platform powering the Ibemhal IAS public website, multi-role learning portals, live classrooms (Zoom + built-in Live Studio), AI mock-test & essay tools, Slack-style Group Chat, and unified online/offline institute ERP.

## Architecture Overview

| Layer | Technology & Purpose | Key Directories |
| :--- | :--- | :--- |
| **Framework** | Next.js 15.5 (App Router), React 19, TypeScript | `app/` |
| **Database & Auth** | Supabase Auth + PostgreSQL + Storage (SSR + service-role server clients) | `lib/supabase/`, `supabase/` |
| **Security & Guards** | Edge Middleware RBAC, HMAC session cookies (`scrypt` + SHA-256), IP rate limiting, CSP & HSTS | `middleware.ts`, `lib/security/`, `lib/admin-session.ts`, `lib/super-admin.ts` |
| **Portals** | Public marketing/courses, Student Portal (`/dashboard`), Teacher Portal (`/teacher/*`), Admin Workspace (`/admin/*`), Director Console (`/director/dashboard`), Owner Console (`/owner/*`) | `app/(dynamic)/`, `components/` |
| **Community & Live** | Slack-style Group Chat with room/DM RBAC & polls, Zoom SDK + LiveKit Studio | `lib/chat/`, `lib/live-class/`, `lib/zoom/` |
| **Mobile Wrapper** | Capacitor Android/iOS project configuration | `capacitor.config.json`, `scripts/` |

## Local Development

```bash
npm install
npm run dev
```

Copy `.env.example` / `.env.local.example` to `.env.local` and supply your server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SESSION_SECRET`, `AVIT_OWNER_PASSWORD_HASH`, `AVIT_OWNER_SESSION_SECRET`). Never commit `.env*` files with live credentials.

## Quality & Security Checks

```bash
npm run test:security
npx tsc --noEmit
npm run build
```

See [PRODUCT.md](./PRODUCT.md) for the product specification and role hierarchy, and [SECURITY.md](./SECURITY.md) for the security architecture and hardening checklist.
