-- Wave 5 station 5B (DEC-95). Cumulative migration. Migrations 0001-0045 are not modified.
-- Adds the missing 5B database surface. No table grants. No direct writes from the web layer.
-- Functions are SECURITY DEFINER with execute for authenticated only (DEC-67).

-- 1. GAP-W5-SESSION-END: the signed-in user ends their own ACTIVE session. Audited by trg_w5_audit on user_sessions.
create or replace function public.wf_end_user_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public.current_app_user_id(); v_row public.user_sessions%rowtype;
begin
  if v_uid is null then raise exception 'UNKNOWN_USER' using errcode = '42501'; end if;
  select * into v_row from public.user_sessions s where s.id = p_session_id;
  if not found or v_row.user_id <> v_uid then
    raise exception 'SESSION_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_row.status <> 'ACTIVE' then
    raise exception 'SESSION_NOT_ACTIVE: session already ended' using errcode = '22023';
  end if;
  update public.user_sessions set status = 'ENDED', ended_at = now() where id = p_session_id;
end $$;

-- 1b. The caller ends their own most recent ACTIVE session without knowing its id (no direct reads of user_sessions).
create or replace function public.wf_end_my_session()
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public.current_app_user_id(); v_id uuid;
begin
  if v_uid is null then raise exception 'UNKNOWN_USER' using errcode = '42501'; end if;
  select s.id into v_id from public.user_sessions s
   where s.user_id = v_uid and s.status = 'ACTIVE' order by s.started_at desc limit 1;
  if v_id is null then raise exception 'SESSION_NOT_ACTIVE: no active session for this user' using errcode = '22023'; end if;
  update public.user_sessions set status = 'ENDED', ended_at = now() where id = v_id;
  return v_id;
end $$;

-- 2. Correction (DEC-95). The first 0046 apply created a second overload wf_update_department(uuid,text,text) by mistake.
--    Wave 2 migration 0021 already owns wf_update_department(uuid,integer,text,uuid,text,uuid), used by /api/v1/departments.
--    The overload is dropped here. Departments are updated through the 0021 function only.
drop function if exists public.wf_update_department(uuid, text, text);

-- 3. PG-ADM-SITES location write (SUPER_ADMIN only, reason required). Upsert by code within a site.
create or replace function public.wf_upsert_location(p_site_id uuid, p_code text, p_type text, p_conditions text, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  perform public.w5_require_reason(p_reason);
  if not exists (select 1 from public.sites s where s.id = p_site_id) then
    raise exception 'SITE_NOT_FOUND' using errcode = 'P0002';
  end if;
  if nullif(btrim(coalesce(p_code, '')), '') is null then
    raise exception 'LOCATION_CODE_REQUIRED' using errcode = '22023';
  end if;
  select l.id into v_id from public.locations l where l.site_id = p_site_id and l.code = left(btrim(p_code), 30);
  if v_id is null then
    insert into public.locations (site_id, code, type, conditions)
    values (p_site_id, left(btrim(p_code), 30), left(btrim(coalesce(p_type, '')), 60), left(btrim(coalesce(p_conditions, '')), 200))
    returning id into v_id;
  else
    update public.locations set type = left(btrim(coalesce(p_type, '')), 60),
                                conditions = left(btrim(coalesce(p_conditions, '')), 200)
     where id = v_id;
  end if;
  return v_id;
end $$;

-- 4. GAP-W5-EXPORT-FILE: AUDITOR may request the audit-trail CSV (PG-RPT-AUDIT, DEC-35 amendment, DEC-95).
--    Every other export stays with SUPER_ADMIN and QA_OFFICER, exactly as in 0045.
create or replace function public.wf_request_export(p_export_kind text, p_source_screen text, p_row_count integer, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_source_screen = 'PG-RPT-AUDIT' and p_export_kind = 'CSV_REPORT' then
    perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','AUDITOR']);
  else
    perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER']);
  end if;
  perform public.w5_require_reason(p_reason);
  insert into public.export_jobs (export_kind, source_screen, row_count, reason)
  values (p_export_kind, left(btrim(p_source_screen), 60), p_row_count, left(btrim(p_reason), 300))
  returning id into v_id;
  return v_id;
end $$;

-- 5. Grants (DEC-67): authenticated only.
do $$ declare f text; begin
  foreach f in array array[
    'wf_end_user_session(uuid)', 'wf_end_my_session()',
    'wf_upsert_location(uuid,text,text,text,text)', 'wf_request_export(text,text,integer,text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
