-- Wave 3, Station 3C-4 follow-up: CoA register for standard lots (PG-RES-STD-LOTS, DEC-74, GAP-11 PROVISIONAL).
-- Additive only (DEC-67, DEC-09). Adds two functions. No table privilege is granted to authenticated.
-- Needed because wf_set_lot_status (0036) refuses to release a standard lot without a CoA document.

create or replace function public.wf_record_coa(p_standard_id uuid, p_title text, p_version_label text, p_content_hash text, p_correlation uuid default gen_random_uuid())
returns uuid language plpgsql security definer set search_path = public as $$
declare did uuid; uid uuid := public.current_app_user_id(); item_active boolean;
begin
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER']);
  select is_active into item_active from public.reference_standards where id = p_standard_id;
  if item_active is null then raise exception 'NOT_FOUND:standard' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_title, '')), '') is null then raise exception 'TITLE_REQUIRED' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_version_label, '')), '') is null then raise exception 'VERSION_LABEL_REQUIRED' using errcode = '22023'; end if;
  if p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$' then raise exception 'SDS_HASH_INVALID' using errcode = '22023'; end if;
  insert into public.documents (type, title, version_label, status, content_hash, standard_id, created_by, updated_by)
  values ('COA', btrim(p_title), btrim(p_version_label), 'Effective', p_content_hash, p_standard_id, uid, uid) returning id into did;
  perform public.wf_audit('COA_RECORDED', 'documents:' || did, null, jsonb_build_object('standard', p_standard_id), p_correlation);
  return did;
end $$;

create or replace function public.wf_list_coa()
returns table (id uuid, title text, version_label text, content_hash text, standard_id uuid, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  perform public.wf_require_role(array['INVENTORY_OFFICER', 'QA_OFFICER', 'DEPT_MANAGER', 'ANALYST', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR']);
  return query select d.id, d.title, d.version_label, d.content_hash, d.standard_id, d.created_at
                 from public.documents d where d.type = 'COA' order by d.created_at desc;
end $$;

revoke all on function public.wf_record_coa(uuid, text, text, text, uuid) from public, anon;
revoke all on function public.wf_list_coa() from public, anon;
grant execute on function public.wf_record_coa(uuid, text, text, text, uuid) to authenticated;
grant execute on function public.wf_list_coa() to authenticated;
