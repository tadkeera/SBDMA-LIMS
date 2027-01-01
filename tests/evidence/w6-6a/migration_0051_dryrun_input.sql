BEGIN;
-- Migration 0051 (Wave 6, Station 6A, DEC-101/DEC-102). Cumulative; 0001-0050 are not modified.
-- Scope: M17 (PG-REG-SOURCES, PG-REG-EDITIONS, PG-REG-REFS, PG-REG-LICENSE) and M19 (PG-RES-USAGE).
-- No new tables. No direct grants. EXECUTE to authenticated only. Each write is audited (DEC-14)
-- and physical delete is forbidden (DEC-09). The five tables had only trg_row_meta before this file.

-- Audit and no-delete triggers on the M17/M19 tables written by these functions.
do $$
declare t text;
begin
  foreach t in array array['regulatory_sources','regulatory_editions','regulatory_references','regulatory_change_reviews','resource_alerts'] loop
    execute format('drop trigger if exists trg_w6_audit on public.%I', t);
    execute format('create trigger trg_w6_audit after insert or update on public.%I for each row execute function public.audit_row_change()', t);
    execute format('drop trigger if exists trg_w6_no_delete on public.%I', t);
    execute format('create trigger trg_w6_no_delete before delete on public.%I for each row execute function public.forbid_physical_delete()', t);
  end loop;
end $$;

-- M17 -----------------------------------------------------------------------
create or replace function public.wf6_list_regulatory_sources()
returns setof public.regulatory_sources language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','AUDITOR','LAB_DIRECTOR','TECH_REVIEWER','DEPT_MANAGER','SUPER_ADMIN']);
  return query select s.* from public.regulatory_sources s order by s.code nulls last, s.name;
end $$;

create or replace function public.wf6_create_regulatory_source(p_code text, p_name text, p_publisher text, p_source_type text, p_source_category text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN']);
  if p_code is null or length(btrim(p_code)) = 0 or p_name is null or length(btrim(p_name)) = 0 then
    raise exception 'SOURCE_CODE_AND_NAME_REQUIRED' using errcode = '22023';
  end if;
  insert into public.regulatory_sources (code, name, publisher, source_type, source_category, is_active)
  values (btrim(p_code), btrim(p_name), p_publisher, p_source_type, p_source_category, true)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_create_regulatory_edition(p_source_id uuid, p_edition_label text, p_publication_date date, p_effective_from date, p_effective_to date, p_access_status text, p_license_reference text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if p_source_id is null or p_edition_label is null or length(btrim(p_edition_label)) = 0 then
    raise exception 'EDITION_SOURCE_AND_LABEL_REQUIRED' using errcode = '22023';
  end if;
  insert into public.regulatory_editions (source_id, edition_label, publication_date, effective_from, effective_to, access_status, license_reference, verification_status)
  values (p_source_id, btrim(p_edition_label), p_publication_date, p_effective_from, p_effective_to, p_access_status, p_license_reference, 'PENDING')
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_record_regulatory_reference(p_edition_id uuid, p_document_ref text, p_monograph_ref text, p_section_ref text, p_page_ref text, p_content_uri text, p_checksum text, p_access_class text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if p_edition_id is null or p_document_ref is null or length(btrim(p_document_ref)) = 0 then
    raise exception 'REFERENCE_EDITION_AND_DOCUMENT_REQUIRED' using errcode = '22023';
  end if;
  if p_checksum is not null and p_checksum !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_CHECKSUM_SHA256' using errcode = '22023';
  end if;
  insert into public.regulatory_references (edition_id, document_ref, monograph_ref, section_ref, page_ref, content_uri, checksum, access_class)
  values (p_edition_id, btrim(p_document_ref), p_monograph_ref, p_section_ref, p_page_ref, p_content_uri, p_checksum, p_access_class)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_record_regulatory_review(p_edition_id uuid, p_change_summary text, p_impact_assessment text, p_decision text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER','TECH_REVIEWER']);
  if p_edition_id is null then raise exception 'REVIEW_EDITION_REQUIRED' using errcode = '22023'; end if;
  if p_decision not in ('ACCEPTED','REJECTED','NEEDS_WORK') then
    raise exception 'INVALID_REVIEW_DECISION' using errcode = '22023';
  end if;
  insert into public.regulatory_change_reviews (edition_id, change_summary, impact_assessment, reviewer_id, decision, decided_at)
  values (p_edition_id, p_change_summary, p_impact_assessment, public.current_app_user_id(), p_decision, now())
  returning id into v_id;
  return v_id;
end $$;

-- M19 -----------------------------------------------------------------------
create or replace function public.wf6_list_resource_alerts(p_limit integer default 100)
returns setof public.resource_alerts language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER','DEPT_MANAGER','LAB_DIRECTOR','QA_OFFICER','AUDITOR']);
  return query select a.* from public.resource_alerts a
    order by a.generated_at desc nulls last
    limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

-- An alert moves from Open to Acknowledged once. The actor is the current username.
create or replace function public.wf6_acknowledge_resource_alert(p_alert_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_status text; v_user text;
begin
  perform public.wf_require_role(array['INSTRUMENT_OFFICER','DEPT_MANAGER','LAB_DIRECTOR','QA_OFFICER']);
  select a.status into v_status from public.resource_alerts a where a.id = p_alert_id for update;
  if not found then raise exception 'ALERT_NOT_FOUND' using errcode = 'P0002'; end if;
  if v_status is distinct from 'Open' then
    raise exception 'ALERT_NOT_OPEN' using errcode = '22023';
  end if;
  select u.username into v_user from public.users u where u.id = public.current_app_user_id();
  update public.resource_alerts set status = 'Acknowledged', acknowledged_by = coalesce(v_user, 'UNKNOWN')
  where id = p_alert_id;
end $$;

-- Grants (DEC-67): EXECUTE to authenticated only.
do $$
declare f text;
begin
  foreach f in array array[
    'public.wf6_list_regulatory_sources()',
    'public.wf6_create_regulatory_source(text,text,text,text,text)',
    'public.wf6_create_regulatory_edition(uuid,text,date,date,date,text,text)',
    'public.wf6_record_regulatory_reference(uuid,text,text,text,text,text,text,text)',
    'public.wf6_record_regulatory_review(uuid,text,text,text)',
    'public.wf6_list_resource_alerts(integer)',
    'public.wf6_acknowledge_resource_alert(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
select jsonb_build_object(
 'audit_triggers', (select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid where t.tgname='trg_w6_audit' and c.relname in ('regulatory_sources','regulatory_editions','regulatory_references','regulatory_change_reviews','resource_alerts')),
 'nodelete_triggers', (select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid where t.tgname='trg_w6_no_delete' and c.relname in ('regulatory_sources','regulatory_editions','regulatory_references','regulatory_change_reviews','resource_alerts')),
 'direct_grants', (select count(*) from information_schema.role_table_grants where table_schema='public' and table_name in ('regulatory_sources','regulatory_editions','regulatory_references','regulatory_change_reviews','resource_alerts') and grantee in ('PUBLIC','anon','authenticated')),
 'fn_count', (select count(*) from pg_proc where pronamespace='public'::regnamespace and proname like 'wf6_%' and proname in ('wf6_list_regulatory_sources','wf6_create_regulatory_source','wf6_create_regulatory_edition','wf6_record_regulatory_reference','wf6_record_regulatory_review','wf6_list_resource_alerts','wf6_acknowledge_resource_alert')),
 'anon_exec', (select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'wf6_%' and has_function_privilege('anon', p.oid, 'execute')),
 'auth_exec_missing', (select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('wf6_list_regulatory_sources','wf6_create_regulatory_source','wf6_create_regulatory_edition','wf6_record_regulatory_reference','wf6_record_regulatory_review','wf6_list_resource_alerts','wf6_acknowledge_resource_alert') and not has_function_privilege('authenticated', p.oid, 'execute'))
) as post_check;
ROLLBACK;
