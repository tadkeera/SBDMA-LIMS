-- 0060_wave6_6d_gap_repairs.sql (Station 6D-FIX, owner file 'عمل رائع ومنضبط', DEC-109)
-- Cumulative repairs for GAP-6C1-01/02/03/06/07, GAP-6C2-03/06/14, GAP-6C3-15/16/17 and the deviation SoD.
-- Zero new tables. Zero direct table grants. EXECUTE to authenticated only on new functions.
-- Gate functions return refusal codes; the SoD refusal raises 42501 (mapped to 403). 0001-0059 not edited.
-- Dry run first: BEGIN ... ROLLBACK with post-check (tests/evidence/w6-6d-fix/migration_0060_dry_run.log).

-- GAP-6C3-15: non-VSR document approval roles match the CSV (SoD unchanged)
CREATE OR REPLACE FUNCTION public.wf6_val_document_approve(p_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v public.validation_documents; v_actor uuid := public.w6_val_actor_id(); v_name text := public.w6_val_actor_name();
begin
  select * into v from public.validation_documents d where d.id = p_id;
  if not found then raise exception 'DOCUMENT_NOT_FOUND' using errcode = '22023'; end if;
  if v.doc_type = 'VSR' then perform public.wf_require_role(array['AUTH_APPROVER','LAB_DIRECTOR']);
  else perform public.wf_require_role(array['QA_OFFICER','AUTH_APPROVER','LAB_DIRECTOR']); end if;
  if v.approved_at is not null then raise exception 'ALREADY_APPROVED' using errcode = '55000'; end if;
  if v.created_by = v_actor then raise exception 'SELF_APPROVAL_FORBIDDEN: creator cannot approve own document' using errcode = '42501'; end if;
  update public.validation_documents set status = 'Approved', approved_by = v_name, approved_by_user_id = v_actor,
         approved_at = now(), updated_by = v_actor
   where id = p_id;
  return p_id;
end $function$
;

-- GAP-6C3-16: deviation list read roles match PG-VAL-PQ in the CSV
CREATE OR REPLACE FUNCTION public.wf6_val_deviation_list()
 RETURNS SETOF validation_deviations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN','DEPT_MANAGER','LAB_DIRECTOR','AUDITOR','ANALYST','TECH_REVIEWER','AUTH_APPROVER']);
  return query select d.* from public.validation_deviations d order by d.created_at, d.id;
end $function$
;

-- Deviation SoD: the recorder cannot dispose own deviation (SELF_APPROVAL_FORBIDDEN, 42501 -> 403)
CREATE OR REPLACE FUNCTION public.wf6_val_deviation_disposition(p_id uuid, p_disposition text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid; v_actor uuid := public.w6_val_actor_id(); v_creator uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if nullif(btrim(coalesce(p_disposition, '')), '') is null then raise exception 'DISPOSITION_REQUIRED' using errcode = '22023'; end if;
  select d.id, d.created_by into v_id, v_creator from public.validation_deviations d where d.id = p_id;
  if v_id is null then raise exception 'DEVIATION_NOT_FOUND' using errcode = '22023'; end if;
  if v_creator = v_actor then raise exception 'SELF_APPROVAL_FORBIDDEN: recorder cannot dispose own deviation' using errcode = '42501'; end if;
  update public.validation_deviations set disposition = p_disposition, updated_by = v_actor where id = p_id;
  return v_id;
end 
$function$
;

-- GAP-6C1-01: sources read for ANALYST and AUTH_APPROVER (update/disable route stays open)
CREATE OR REPLACE FUNCTION public.wf6_list_regulatory_sources()
 RETURNS SETOF regulatory_sources
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.wf_require_role(array['QA_OFFICER','AUDITOR','LAB_DIRECTOR','TECH_REVIEWER','DEPT_MANAGER','SUPER_ADMIN','AUTH_APPROVER','ANALYST']);
  return query select s.* from public.regulatory_sources s order by s.code nulls last, s.name;
end $function$
;

-- GAP-6C1-02: editions/reviews read for AUTH_APPROVER
CREATE OR REPLACE FUNCTION public.wf6_list_regulatory_editions(p_source_id uuid DEFAULT NULL::uuid)
 RETURNS SETOF regulatory_editions
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.wf_require_role(array['QA_OFFICER','AUDITOR','LAB_DIRECTOR','TECH_REVIEWER','DEPT_MANAGER','SUPER_ADMIN','AUTH_APPROVER']);
  return query select e.* from public.regulatory_editions e
    where p_source_id is null or e.source_id = p_source_id
    order by e.created_at, e.id;
end $function$
;

-- GAP-6C1-02: editions/reviews read for AUTH_APPROVER
CREATE OR REPLACE FUNCTION public.wf6_list_regulatory_reviews(p_edition_id uuid DEFAULT NULL::uuid)
 RETURNS SETOF regulatory_change_reviews
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform public.wf_require_role(array['QA_OFFICER','AUDITOR','LAB_DIRECTOR','TECH_REVIEWER','DEPT_MANAGER','SUPER_ADMIN','AUTH_APPROVER']);
  return query select r.* from public.regulatory_change_reviews r
    where p_edition_id is null or r.edition_id = p_edition_id
    order by r.created_at, r.id;
end $function$
;

-- GAP-6C1-06: wf6_ai_ask returns a deterministic local answer text (not persisted; message row unchanged)
CREATE OR REPLACE FUNCTION public.wf6_ai_ask(p_session_id uuid, p_question text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_q text := btrim(coalesce(p_question, '')); v_gate text; v_asst uuid; v_count integer := 0; v_answer text;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  if length(v_q) < 3 or length(v_q) > 500 then raise exception 'QUESTION_LENGTH_INVALID' using errcode = '22023'; end if;
  v_gate := public.wf6_ai_output_gate('SEARCH');
  if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate); end if;
  if not exists (select 1 from public.ai_sessions s where s.id = p_session_id and s.user_id = public.current_app_user_id() and s.closed_at is null) then
    return jsonb_build_object('status', 'SESSION_NOT_OWNED_OR_CLOSED');
  end if;
  insert into public.ai_messages (session_id, role, content_ref, model_id, prompt_version)
  values (p_session_id, 'user', v_q, null, 'DET-1');
  insert into public.ai_messages (session_id, role, content_ref, model_id, prompt_version)
  values (p_session_id, 'assistant', 'DET-1:RETRIEVAL_ONLY', null, 'DET-1')
  returning id into v_asst;
  with hits as (
    select c.id as chunk_id, c.source_id, c.page_number
      from public.ai_chunks c join public.ai_sources s on s.id = c.source_id
     where s.indexing_status = 'INDEXED' and public.w6_ai_source_visible(s.access_scope)
       and (c.chunk_text_ref ilike '%' || public.w6_ai_like_escape(v_q) || '%'
            or c.section_path ilike '%' || public.w6_ai_like_escape(v_q) || '%')
     order by c.id
     limit 5)
  insert into public.ai_retrieval_citations (message_id, source_id, chunk_id, page_number, relevance_score)
  select v_asst, h.source_id, h.chunk_id, h.page_number, 1.0 from hits h;
  get diagnostics v_count = row_count;
  if v_count > 0 then
    select 'DET-1: ' || v_count || ' matching section(s) in the indexed sources visible to you: '
           || string_agg(coalesce(c.section_path, '(no section)') || ' (p. ' || coalesce(c.page_number, '-') || ')', '; ' order by c.id)
      into v_answer
      from public.ai_retrieval_citations rc join public.ai_chunks c on c.id = rc.chunk_id
     where rc.message_id = v_asst;
  else
    v_answer := 'DET-1: no indexed section visible to you matches this question.';
  end if;
  return jsonb_build_object('status', case when v_count > 0 then 'CITED' else 'NO_VISIBLE_SOURCE' end,
                            'message_id', v_asst, 'citations', v_count,
                            'answer', v_answer, 'answer_kind', 'DETERMINISTIC_LOCAL');
end 
$function$
;

-- GAP-6C2-14: a user sees their own refused attempts (device_id null, created_by = caller)
CREATE OR REPLACE FUNCTION public.wf6_off_list_history(p_device_id uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 100)
 RETURNS SETOF sync_audit_events
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_all boolean;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  v_all := public.wf_has_role(array['SUPER_ADMIN','QA_OFFICER','AUDITOR']);
  return query select e.* from public.sync_audit_events e left join public.sync_devices d on d.id = e.device_id
    where (v_all or d.user_id = public.current_app_user_id() or (e.device_id is null and e.created_by = public.current_app_user_id()))
      and (p_device_id is null or e.device_id = p_device_id)
    order by e.occurred_at desc nulls last, e.created_at desc
    limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $function$
;

-- GAP-6C2-14: the gate records the acting user on each refusal audit row (same refusal code, 403 path)
CREATE OR REPLACE FUNCTION public.wf6_offline_operation_gate(p_operation text, p_offline boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_list jsonb;
begin
  select s.value_jsonb -> 'prohibited' into v_list
  from public.system_settings s where s.setting_key = 'offline.prohibited_operations';
  if v_list is null then
    raise exception 'OFFLINE_POLICY_MISSING' using errcode = '42501';
  end if;
  if coalesce(p_offline, false) and v_list ? p_operation then
    insert into public.sync_audit_events (event_type, details_ref, created_by)
    values ('OFFLINE_OPERATION_PROHIBITED', p_operation, public.current_app_user_id());
    return 'OFFLINE_OPERATION_PROHIBITED';
  end if;
  return 'ALLOWED';
end $function$
;

-- GAP-6C2-06: live policy rule for RECEPTION_OFFICER drafts (mirrors the ANALYST RECORD_NOTE rule; owner may change it on PG-OFF-POLICY)
insert into public.offline_policy_rules (role_id, operation, data_class, offline_mode, max_age, wipe_on_logout)
select r.id, 'RECORD_NOTE', 'LOW_RISK', 'READ_CACHE', 3600, true
  from public.roles r
 where r.code = 'RECEPTION_OFFICER'
   and not exists (select 1 from public.offline_policy_rules p where p.role_id = r.id and p.operation = 'RECORD_NOTE');

-- GAP-6C3-17: validation-scoped file list for the evidence screen (wf_list_documents is not widened)
CREATE OR REPLACE FUNCTION public.wf6_val_file_list()
 RETURNS TABLE(id uuid, type text, title text, version_label text, status text, created_at timestamptz)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','LAB_DIRECTOR','TECH_REVIEWER','TRAINING_COORDINATOR','AUDITOR']);
  return query select d.id, d.type, d.title, d.version_label, d.status, d.created_at
    from public.documents d order by d.created_at desc, d.id limit 200;
end $function$;

-- GAP-6C1-03: regulatory references list (access_class OPEN or null for all listed roles; restricted rows hidden from ANALYST)
CREATE OR REPLACE FUNCTION public.wf6_list_regulatory_references()
 RETURNS TABLE(id uuid, edition_id uuid, document_ref text, monograph_ref text, section_ref text, page_ref text, access_class text, checksum text)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  perform public.wf_require_role(array['QA_OFFICER','DEPT_MANAGER','TECH_REVIEWER','AUTH_APPROVER','AUDITOR','ANALYST']);
  return query select r.id, r.edition_id, r.document_ref, r.monograph_ref, r.section_ref, r.page_ref, r.access_class, r.checksum
    from public.regulatory_references r
   where coalesce(r.access_class, 'OPEN') = 'OPEN' or public.wf_has_role(array['QA_OFFICER','AUDITOR','DEPT_MANAGER','TECH_REVIEWER','AUTH_APPROVER'])
   order by r.document_ref, r.id;
end $function$;

-- GAP-6C1-07: local deterministic search over visible indexed sections (ACL via w6_ai_source_visible, AT-19); score 1.0 exact, 0.5 contains
CREATE OR REPLACE FUNCTION public.wf6_ai_search(p_query text)
 RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v_q text := btrim(coalesce(p_query, '')); v_gate text; v_res jsonb;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  if length(v_q) < 3 or length(v_q) > 200 then raise exception 'QUERY_LENGTH_INVALID' using errcode = '22023'; end if;
  v_gate := public.wf6_ai_output_gate('SEARCH');
  if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate, 'results', '[]'::jsonb); end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.score desc, x.section_path), '[]'::jsonb) into v_res from (
    select c.source_id, c.page_number, c.section_path,
           case when lower(c.section_path) = lower(v_q) then 1.0 else 0.5 end::numeric as score
      from public.ai_chunks c join public.ai_sources s on s.id = c.source_id
     where s.indexing_status = 'INDEXED' and public.w6_ai_source_visible(s.access_scope)
       and c.section_path ilike '%' || public.w6_ai_like_escape(v_q) || '%'
     order by 4 desc, c.id
     limit 20) x;
  return jsonb_build_object('status', case when jsonb_array_length(v_res) > 0 then 'FOUND' else 'NO_VISIBLE_SOURCE' end, 'results', v_res);
end $function$;

-- GAP-6C2-03: all-devices read for SUPER_ADMIN, QA_OFFICER, AUDITOR, through wf_list_sync_devices (0050)
CREATE OR REPLACE FUNCTION public.wf6_off_list_all_devices()
 RETURNS TABLE(device_id uuid, device_fingerprint text, device_status text, registered_at timestamptz, last_seen_at timestamptz, revoked_at timestamptz)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','AUDITOR']);
  return query select d.id, d.device_fingerprint, d.status, d.registered_at, d.last_seen_at, d.revoked_at
    from public.wf_list_sync_devices(500) d;
end $function$;

-- Grants for the new functions: PUBLIC, anon and service_role revoked; authenticated only
revoke all on function public.wf6_val_file_list() from public, anon, service_role;
grant execute on function public.wf6_val_file_list() to authenticated;
revoke all on function public.wf6_list_regulatory_references() from public, anon, service_role;
grant execute on function public.wf6_list_regulatory_references() to authenticated;
revoke all on function public.wf6_ai_search(text) from public, anon, service_role;
grant execute on function public.wf6_ai_search(text) to authenticated;
revoke all on function public.wf6_off_list_all_devices() from public, anon, service_role;
grant execute on function public.wf6_off_list_all_devices() to authenticated;

-- Post-check (read-only; output is the evidence of this migration)
select p.proname, p.prosecdef, array_to_string(p.proconfig, ',') cfg,
       (select count(*) from information_schema.routine_privileges rp where rp.routine_schema='public' and rp.routine_name=p.proname and rp.grantee in ('anon','PUBLIC')) anon_or_public_exec,
       (select string_agg(rp.grantee, ',' order by rp.grantee) from information_schema.routine_privileges rp where rp.routine_schema='public' and rp.routine_name=p.proname and rp.privilege_type='EXECUTE') exec_grantees
  from pg_proc p
 where p.pronamespace='public'::regnamespace
   and p.proname in ('wf6_val_document_approve','wf6_val_deviation_list','wf6_val_deviation_disposition','wf6_list_regulatory_sources','wf6_list_regulatory_editions','wf6_list_regulatory_reviews','wf6_ai_ask','wf6_off_list_history','wf6_offline_operation_gate','wf6_val_file_list','wf6_list_regulatory_references','wf6_ai_search','wf6_off_list_all_devices')
 order by 1;
select count(*) as reception_rule_rows from public.offline_policy_rules p join public.roles r on r.id = p.role_id where r.code = 'RECEPTION_OFFICER' and p.operation = 'RECORD_NOTE';
