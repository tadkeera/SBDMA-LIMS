-- 0031 Wave 3, Station 3A close (DEC-67). Additive hardening: revoke direct SELECT for authenticated on Wave 3 tables
-- that no Wave 1 or Wave 2 code reads directly. Reads of these tables go through wf_* functions (SECURITY DEFINER).
-- Tables revoked: documents, test_results, test_runs.
-- Kept with SELECT (exceptions; each is read directly by Wave 1/2 pages under an existing RLS policy):
--   calculation_versions  web dash/kpi/page.tsx        (RLS policy present)
--   capa_actions          web dash/oos/page.tsx        (RLS policy present)
--   deviations            web dash/exec, dash/oos      (RLS policy present)
--   oos_cases             web dash/exec, dash/oos      (RLS policy present)
--   quality_events        web dash/oos, lib/modules.ts (RLS policy present)
--   units_of_measure      web lib/w1/options.ts        (reference table, RLS policy present)
-- Removing these six would break existing Wave 1/2 pages. Moving those pages to wf_* reads is a Wave 3 page task,
-- to be decided by the owner.
-- Rows are not changed. No new grants are added.

revoke select on table public.documents from authenticated;
revoke select on table public.test_results from authenticated;
revoke select on table public.test_runs from authenticated;
