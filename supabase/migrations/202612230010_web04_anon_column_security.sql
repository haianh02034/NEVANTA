-- Wave 3: WEB-04 / SEC-04 Column-Level Security & Strict Anon RLS
-- DEPLOYMENT ORDER:
--   1. Deploy updated frontend client selecting explicit public columns (no SELECT * and no draft_id filter)
--   2. Apply this migration on STAGING first, verify WEB-04 test suite, then promote to PRODUCTION.

-- Narrow SECURITY DEFINER helper to avoid 42501 when anon lacks SELECT on revoked_at / draft_id
CREATE OR REPLACE FUNCTION app_rls.is_public_content_visible(p_content_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.web_contents wc
    WHERE wc.content_id = p_content_id
      AND wc.status = 'PUBLISHED'
      AND (
        -- Static legal/info content (must still be PUBLISHED)
        wc.draft_id IS NULL
        -- Job-linked content: must match a currently active, non-revoked PUBLISHED listing (VN timezone)
        OR EXISTS (
          SELECT 1
          FROM public.web_publications wp
          WHERE wp.content_group_id = wc.content_group_id
            AND wp.status = 'PUBLISHED'
            AND wp.revoked_at IS NULL
            AND wp.valid_from <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
            AND wp.valid_to >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
        )
      )
  );
$$;

-- Explicit grants so policies evaluated under anon do not fail with 42501
GRANT USAGE ON SCHEMA app_rls TO anon;
GRANT EXECUTE ON FUNCTION app_rls.is_public_content_visible(TEXT) TO anon;

-- Tighten web_publications RLS for anon (Asia/Ho_Chi_Minh date + revoked_at IS NULL)
DROP POLICY IF EXISTS rls_web_publications_select ON public.web_publications;
CREATE POLICY rls_web_publications_select ON public.web_publications
  FOR SELECT USING (
    (
      auth_nevanta_role() = 'ANON'
      AND status = 'PUBLISHED'
      AND revoked_at IS NULL
      AND valid_from <= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
      AND valid_to >= (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
    )
    OR (
      auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
      AND (
        auth_nevanta_role() IN ('ACT-01', 'ACT-03', 'ACT-04', 'ACT-09', 'ACT-11', 'ACT-12', 'ACT-13', 'ACT-14')
        OR is_hub_allowed(hub_id)
      )
    )
  );

-- Tighten web_contents RLS for anon via SECURITY DEFINER helper
DROP POLICY IF EXISTS rls_web_contents_select ON public.web_contents;
CREATE POLICY rls_web_contents_select ON public.web_contents
  FOR SELECT USING (
    (auth_nevanta_role() = 'ANON' AND app_rls.is_public_content_visible(content_id))
    OR auth_nevanta_role() NOT IN ('ANON', 'REVOKED', 'UNMAPPED')
  );

-- Column-level restriction for anon on web_publications (hide internal IDs & workflow columns)
REVOKE SELECT ON public.web_publications FROM anon;
GRANT SELECT (
  publication_id,
  content_group_id,
  slug,
  locale,
  hub_id,
  hub_name,
  location_vi,
  location_en,
  title_vi,
  title_en,
  summary_vi,
  summary_en,
  requirements_vi,
  requirements_en,
  benefits_vi,
  benefits_en,
  salary_display_vi,
  salary_display_en,
  shift_vi,
  shift_en,
  status,
  published_at,
  valid_from,
  valid_to
) ON public.web_publications TO anon;

-- Column-level restriction for anon on web_contents (hide draft_id)
REVOKE SELECT ON public.web_contents FROM anon;
GRANT SELECT (
  content_id,
  content_group_id,
  locale,
  title,
  body,
  status,
  content_version,
  created_at
) ON public.web_contents TO anon;
