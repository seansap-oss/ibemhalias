-- =====================================================================
-- IBEMHAL IAS LMS — MIGRATION 029: SUPER ADMIN VAULT, PAYROLL & CLICK ANALYTICS
-- Note: Runtime also supports private cms_content fallback (is_published = false,
-- service_role only) so features run seamlessly in production.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS public.avit_super_admin_credentials (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.avit_super_admin_credentials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Deny all public access to super admin credentials" ON public.avit_super_admin_credentials;
CREATE POLICY "Deny all public access to super admin credentials"
  ON public.avit_super_admin_credentials
  FOR ALL
  USING (FALSE)
  WITH CHECK (FALSE);

CREATE TABLE IF NOT EXISTS public.site_click_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tracking_code TEXT NOT NULL,
  element_kind TEXT NOT NULL,
  label TEXT,
  target_url TEXT,
  page_path TEXT,
  course_id UUID,
  actor_role TEXT NOT NULL DEFAULT 'visitor',
  visitor_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_click_events_code ON public.site_click_events(tracking_code, created_at DESC);
ALTER TABLE public.site_click_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role only for click events" ON public.site_click_events;
CREATE POLICY "Service role only for click events"
  ON public.site_click_events
  FOR ALL
  USING (FALSE)
  WITH CHECK (FALSE);
