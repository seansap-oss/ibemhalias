-- Additive / idempotent metadata columns for OnlineTestPanel-style Package/Batch management.
-- Note: Runtime API also persists JSON metadata in public.live_class_settings (`package_meta:<course_id>`)
-- so all features operate cleanly even before running SQL migrations manually.

ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS is_special BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS parent_course_name TEXT;

CREATE TABLE IF NOT EXISTS public.package_mock_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  mock_test_id UUID NOT NULL REFERENCES public.mock_tests(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(course_id, mock_test_id)
);

ALTER TABLE public.package_mock_tests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.package_mock_tests FROM anon, authenticated;
