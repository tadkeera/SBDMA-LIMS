-- 0042 Wave 4, Station 4B (DEC-86). Additive: one read function for the CoA PDF route. Does not edit 0001..0041.
-- Why: wf_get_coa_certificate returns only a 12-character hash prefix. The PDF must show the full SHA-256 content_hash.
-- Roles follow wf_list_coa_certificates (AUTH_APPROVER, QA_OFFICER, LAB_DIRECTOR, DEPT_MANAGER, AUDITOR, RECEPTION_OFFICER).
-- SUPER_ADMIN and derived roles are not listed (DEC-58, BR-11). No table privilege is granted (DEC-67).
-- The verification token is never returned here: only its hash is stored (DEC-85).
-- Dry run: BEGIN ... ROLLBACK, then live apply (logged).

create or replace function public.wf_get_coa_document(p_certificate_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.certificates; v public.certificate_versions; sno text;
begin
  perform public.wf_require_role(array['AUTH_APPROVER', 'QA_OFFICER', 'LAB_DIRECTOR', 'DEPT_MANAGER', 'AUDITOR', 'RECEPTION_OFFICER']);
  select * into c from public.certificates where id = p_certificate_id;
  if not found then raise exception 'NOT_FOUND:certificate' using errcode = 'P0002'; end if;
  select * into v from public.certificate_versions where certificate_id = c.id and version_no = c.current_version;
  if not found then raise exception 'NOT_FOUND:version' using errcode = 'P0002'; end if;
  select s.sample_no into sno from public.samples s where s.id = c.sample_id;
  return jsonb_build_object(
    'certificate_id', c.id, 'certificate_no', c.certificate_no, 'certificate_status', c.status,
    'sample_no', sno, 'version_id', v.id, 'version_no', v.version_no, 'issued_at', v.issued,
    'revoked_at', v.revoked_at, 'content_hash', v.content_hash, 'provisional', true);
end $$;

revoke all on function public.wf_get_coa_document(uuid) from public, anon;
grant execute on function public.wf_get_coa_document(uuid) to authenticated;
