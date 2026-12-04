# Ibemhal IAS LMS — Product Specification

## 1. Platform Objectives
Ibemhal IAS LMS unifies institute operations, course delivery, live classes, proctored/AI mock exams, student-faculty community chat, and financial ERP under a single web application (`https://ibemhal-ias-lms-preview.vercel.app`) with an optional SSO-linked dedicated exam engine.

## 2. Role Hierarchy & Access Boundaries

| Role | Portal Entry | Core Capabilities | Visibility & Isolation |
| :--- | :--- | :--- | :--- |
| **Student** | `/login` → `/dashboard` | Enrolled courses, watermarked PDF/video reader, mock tests, AI Tutor/Study Planner, Live Classes, Group Chat (`Home`, `DMs`, `Activity`, `Later`, `Files`) | Sees only enrolled/free materials, own attempts, public topic channels, and own 1:1 DMs. |
| **Teacher / Faculty** | `/login` → `/teacher/dashboard` | Assigned courses, Live Classes & Studio, attendance, study material uploads, Group Chat participation | Isolated to teacher workspace; cannot modify billing, admins, or platform settings. |
| **Admin Staff** | `/login` → `/admin/dashboard` | Course Builder, Content Studio (`/admin/content`), Student & Teacher CRUD, UPI payment review, Group Chat topic/message moderation | Moderates public Group Chat topics & messages; does **not** see Director oversight controls or private Director DMs. |
| **Director** | `/login` → `/director/dashboard` | Admin staff creation/pause/reset, staff activity scorecards & audit logs, combined Offline + Online ERP & tax reporting, Group Chat oversight | Full visibility across institute ERP and all DMs for compliance moderation. |
| **Super Admin (Owner)** | `/owner/login` → `/owner/dashboard` | Director management, ERP platform fee invoicing, full Director & Admin workspace parity, global audit/activity monitor | Top-level cryptographic owner session (`avit_owner_session`); invisible in student/teacher UI. |

## 3. Core Product Modules
- **Course Catalogue & Storefront (`/courses`)**: Multi-exam catalog, discount code validation (`POST /api/discounts/validate`), QR/UPI checkout, and admin payment verification (`course-payments`).
- **Protected Content Delivery (`/learn/[slug]`)**: Signed storage URLs and watermarked student viewing for premium PDFs and video lessons.
- **Slack-Style Community Group Chat (`/admin/community-chat`, `/teacher/community-chat`, `/dashboard?view=group-chat`)**:
  - Topic channels (`#general`, `#upsc-prelims`, `#mains-answer-writing`, `#current-affairs`, plus member-created topics moderated by Admins).
  - Polls (`/poll`), threaded replies, `@mentions`, emoji reactions, bookmarks (`Later`), shared `Files`, Light/Dark mode, and account-linked short nicknames (`2–12` chars via `POST /api/chat/nickname`).
  - Backed by `/api/chat/rooms`, `/api/chat/messages`, and `/api/chat/nickname` with Supabase persistence and RBAC enforcement.
- **AI Academic Tools (`/ai-tutor`, `/admin/ingest`, `/dashboard/calendar`)**: Multi-provider AI routing with deterministic offline fallback for essay evaluation, PDF/YouTube quiz generation, and spaced-repetition study plans.
- **Live Classes & Attendance (`/admin/live-classes`, `/teacher/live-classes`, Zoom Studio)**: Zoom Meeting/Webinar SDK integration with LMS hand-raise, Q&A, and attendance heartbeats, plus built-in LiveKit/room fallback.

## 4. Operational Handover Docs
- Client & Staff Training Manual: [handover/Ibemhal_IAS_Client_and_Admin_Handover_Guide.md](./handover/Ibemhal_IAS_Client_and_Admin_Handover_Guide.md)
- Zoom Classroom Setup: [docs/ZOOM-LIVE-NOW-SETUP.md](./docs/ZOOM-LIVE-NOW-SETUP.md)
