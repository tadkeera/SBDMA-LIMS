-- 0041 Wave 4, Station 4A follow-up (DEC-85). Grant change only. Does not edit 0040 (already applied).
-- The public QR verification (AT-12) is called from a server Route Handler (station 4B) with service_role.
-- anon loses EXECUTE on wf_verify_coa_certificate. The function still returns only non-confidential fields.
-- Dry run: BEGIN ... ROLLBACK with station4a_tests.sql, then live apply.
revoke all on function public.wf_verify_coa_certificate(text) from public, anon;
grant execute on function public.wf_verify_coa_certificate(text) to authenticated, service_role;
