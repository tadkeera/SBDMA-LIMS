-- Migration 0054 (Wave 6, Station 6A, DEC-101/DEC-58/DEC-102). Cumulative; 0001-0053 are not modified.
-- Scope: M18 AI laboratory assistant, screens PG-AI-CHAT, -SEARCH, -SOURCES, -PDF, -OOS, -INSIGHTS, -FEEDBACK.
-- No new tables (ai_pdf_extractions was created in 0049). No direct grants (DEC-67). EXECUTE to authenticated only.
-- Deterministic local engine: retrieval is a DB query over indexed, ACL-visible chunks. There is no generated text.
-- Every answer is advisory (DEC-58). Every M18 call passes wf6_ai_output_gate, which returns a refusal code
-- and logs the block in ai_policy_events in the same transaction.
-- Source visibility is fail-closed: an access_scope outside the known list is invisible to everyone.

-- Audit and no-delete triggers on the M18 tables written by these functions.
-- ai_policy_events is not listed: it already has trg_append_only.
do $$
declare t text;
begin
  foreach t in array array['ai_sources','ai_chunks','ai_sessions','ai_messages','ai_retrieval_citations','ai_feedback_evaluations','ai_model_registry'] loop
    execute format('drop trigger if exists trg_w6_audit on public.%I', t);
    execute format('create trigger trg_w6_audit after insert or update on public.%I for each row execute function public.audit_row_change()', t);
    execute format('drop trigger if exists trg_w6_no_delete on public.%I', t);
    execute format('create trigger trg_w6_no_delete before delete on public.%I for each row execute function public.forbid_physical_delete()', t);
  end loop;
end $$;

-- Helpers -------------------------------------------------------------------
-- ALL_ROLES: every M18 user. QA_ONLY: QA_OFFICER, SUPER_ADMIN, AUDITOR. Any other value: not visible.
create or replace function public.w6_ai_source_visible(p_scope text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_scope = 'ALL_ROLES' then true
    when p_scope = 'QA_ONLY' then public.wf_has_role(array['QA_OFFICER','SUPER_ADMIN','AUDITOR'])
    else false end;
$$;

-- Escapes LIKE wildcards so the question is matched literally.
create or replace function public.w6_ai_like_escape(p_text text)
returns text language sql immutable set search_path = public as $$
  select replace(replace(replace(p_text, '\', '\\'), '%', '\%'), '_', '\_');
$$;

-- Source management (PG-AI-SOURCES) ------------------------------------------
create or replace function public.wf6_ai_list_sources(p_limit integer default 100)
returns setof public.ai_sources language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  return query select s.* from public.ai_sources s
    where public.w6_ai_source_visible(s.access_scope)
    order by s.created_at desc nulls last
    limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

create or replace function public.wf6_ai_register_source(p_document_id uuid, p_source_version_id text, p_classification text, p_access_scope text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN']);
  if p_access_scope not in ('ALL_ROLES','QA_ONLY') then raise exception 'INVALID_ACCESS_SCOPE' using errcode = '22023'; end if;
  insert into public.ai_sources (document_id, source_version_id, classification, access_scope, indexing_status)
  values (p_document_id, p_source_version_id, p_classification, p_access_scope, 'PENDING')
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_ai_set_indexing_status(p_source_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN']);
  if p_status not in ('PENDING','INDEXED','WITHDRAWN') then raise exception 'INVALID_INDEXING_STATUS' using errcode = '22023'; end if;
  update public.ai_sources set indexing_status = p_status where id = p_source_id;
  if not found then raise exception 'SOURCE_NOT_FOUND' using errcode = 'P0002'; end if;
end $$;

-- Model registry (PG-AI-SOURCES). Local or on-prem deployments only. New models start disabled.
create or replace function public.wf6_ai_register_model(p_provider text, p_model_name text, p_deployment_type text, p_version_label text, p_data_policy_ref text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN']);
  if p_deployment_type not in ('LOCAL','ON_PREM') then raise exception 'DEPLOYMENT_TYPE_NOT_ALLOWED' using errcode = '22023'; end if;
  if p_model_name is null or length(btrim(p_model_name)) = 0 then raise exception 'MODEL_NAME_REQUIRED' using errcode = '22023'; end if;
  insert into public.ai_model_registry (provider, model_name, deployment_type, version_label, enabled, data_policy_ref)
  values (p_provider, btrim(p_model_name), p_deployment_type, p_version_label, false, p_data_policy_ref)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_ai_set_model_enabled(p_model_id uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  update public.ai_model_registry set enabled = coalesce(p_enabled, false) where id = p_model_id;
  if not found then raise exception 'MODEL_NOT_FOUND' using errcode = 'P0002'; end if;
end $$;

-- PG-AI-CHAT: sessions --------------------------------------------------------
create or replace function public.wf6_ai_start_session(p_purpose text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  if p_purpose is null or length(btrim(p_purpose)) < 3 then raise exception 'SESSION_PURPOSE_REQUIRED' using errcode = '22023'; end if;
  insert into public.ai_sessions (user_id, started_at, purpose)
  values (public.current_app_user_id(), now(), btrim(p_purpose))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_ai_close_session(p_session_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  update public.ai_sessions set closed_at = now()
   where id = p_session_id and user_id = public.current_app_user_id() and closed_at is null;
  if not found then raise exception 'SESSION_NOT_OWNED_OR_CLOSED' using errcode = 'P0002'; end if;
end $$;

-- PG-AI-CHAT and PG-AI-SEARCH. Gate first. Retrieval runs only over INDEXED sources that are visible to the caller.
-- The answer is the list of cited chunks, not generated text. The question is stored in ai_messages.content_ref.
create or replace function public.wf6_ai_ask(p_session_id uuid, p_question text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_q text := btrim(coalesce(p_question, '')); v_gate text; v_asst uuid; v_count integer := 0;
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
  return jsonb_build_object('status', case when v_count > 0 then 'CITED' else 'NO_VISIBLE_SOURCE' end,
                            'message_id', v_asst, 'citations', v_count);
end $$;

-- PG-AI-FEEDBACK -------------------------------------------------------------
-- Any user rates only their own assistant answers.
create or replace function public.wf6_ai_submit_feedback(p_message_id uuid, p_rating text, p_issue_code text, p_comments text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['ANALYST','AUDITOR','AUTH_APPROVER','DEPT_MANAGER','INSTRUMENT_OFFICER','INVENTORY_OFFICER','LAB_DIRECTOR','QA_OFFICER','RECEPTION_OFFICER','SUPER_ADMIN','TECH_REVIEWER','TRAINING_COORDINATOR']);
  if p_rating not in ('USEFUL','NOT_USEFUL','WRONG_SOURCE') then raise exception 'INVALID_RATING' using errcode = '22023'; end if;
  if not exists (select 1 from public.ai_messages m join public.ai_sessions s on s.id = m.session_id
                  where m.id = p_message_id and m.role = 'assistant' and s.user_id = public.current_app_user_id()) then
    raise exception 'FEEDBACK_ONLY_OWN_ASSISTANT_MESSAGE' using errcode = '42501';
  end if;
  insert into public.ai_feedback_evaluations (message_id, reviewer_id, rating, issue_code, comments, evaluated_at)
  values (p_message_id, public.current_app_user_id(), p_rating, p_issue_code, p_comments, now())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf6_ai_list_feedback(p_limit integer default 100)
returns setof public.ai_feedback_evaluations language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN','AUDITOR']);
  return query select f.* from public.ai_feedback_evaluations f
    order by f.evaluated_at desc nulls last limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

create or replace function public.wf6_ai_list_policy_events(p_limit integer default 100)
returns setof public.ai_policy_events language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN','AUDITOR']);
  return query select e.* from public.ai_policy_events e
    order by e.occurred_at desc nulls last limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

-- PG-AI-PDF: drafts only. is_binding is false and review_status starts as PENDING_HUMAN_REVIEW (0049 checks).
create or replace function public.wf6_ai_save_pdf_draft(p_document_ref text, p_payload jsonb, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_gate text;
begin
  perform public.wf_require_role(array['QA_OFFICER','RECEPTION_OFFICER','DEPT_MANAGER','TECH_REVIEWER']);
  if p_document_ref is null or length(btrim(p_document_ref)) = 0 then raise exception 'DOCUMENT_REF_REQUIRED' using errcode = '22023'; end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then raise exception 'PAYLOAD_MUST_BE_OBJECT' using errcode = '22023'; end if;
  v_gate := public.wf6_ai_output_gate('PDF_EXTRACT');
  if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate); end if;
  insert into public.ai_pdf_extractions (document_ref, extraction_payload, reason)
  values (btrim(p_document_ref), p_payload, p_reason)
  returning id into v_id;
  return jsonb_build_object('status', 'DRAFT_SAVED_PENDING_HUMAN_REVIEW', 'draft_id', v_id);
end $$;

create or replace function public.wf6_ai_list_pdf_drafts(p_limit integer default 100)
returns setof public.ai_pdf_extractions language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','RECEPTION_OFFICER','DEPT_MANAGER','TECH_REVIEWER']);
  return query select x.* from public.ai_pdf_extractions x
    order by x.created_at desc nulls last limit greatest(least(coalesce(p_limit, 100), 500), 1);
end $$;

-- A draft can be rejected by QA_OFFICER. Nothing in this migration turns a draft into a structured record.
create or replace function public.wf6_ai_reject_pdf_draft(p_draft_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  update public.ai_pdf_extractions set review_status = 'REJECTED'
   where id = p_draft_id and review_status = 'PENDING_HUMAN_REVIEW';
  if not found then raise exception 'DRAFT_NOT_PENDING' using errcode = 'P0002'; end if;
end $$;

-- PG-AI-OOS: summary generated on the fly, not stored. Returns flags only, not the free-text root cause.
-- ANALYST is not in the role list. Blinding has no column in oos_cases, so the rule fails closed (see report).
create or replace function public.wf6_ai_oos_summary(p_oos_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; v_gate text;
begin
  perform public.wf_require_role(array['QA_OFFICER','TECH_REVIEWER','DEPT_MANAGER','AUTH_APPROVER','LAB_DIRECTOR']);
  v_gate := public.wf6_ai_output_gate('SUMMARY');
  if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate); end if;
  select o.* into r from public.oos_cases o where o.id = p_oos_id;
  if not found then raise exception 'OOS_NOT_FOUND' using errcode = 'P0002'; end if;
  return jsonb_build_object('status', 'GENERATED_ON_THE_FLY', 'advisory', true, 'binding', false,
    'oos_id', p_oos_id, 'phase', r.phase, 'disposition', r.disposition,
    'prior_sample_status', r.prior_sample_status, 'root_cause_recorded', r.root_cause is not null);
end $$;

-- PG-AI-INSIGHTS: aggregate counts generated on the fly. DEPT_MANAGER is excluded until department scope is modelled.
create or replace function public.wf6_ai_insights()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_gate text; v_oos integer; v_dev integer; v_src integer;
begin
  perform public.wf_require_role(array['LAB_DIRECTOR','QA_OFFICER','AUDITOR']);
  v_gate := public.wf6_ai_output_gate('INSIGHT');
  if v_gate <> 'ALLOWED' then return jsonb_build_object('status', v_gate); end if;
  select count(*) into v_oos from public.oos_cases where disposition is null;
  select count(*) into v_dev from public.deviations where status is distinct from 'Closed';
  select count(*) into v_src from public.ai_sources where indexing_status = 'INDEXED' and public.w6_ai_source_visible(access_scope);
  return jsonb_build_object('status', 'GENERATED_ON_THE_FLY', 'advisory', true, 'binding', false,
    'oos_without_disposition', v_oos, 'deviations_not_closed', v_dev, 'indexed_visible_sources', v_src);
end $$;

-- Grants (DEC-67): no direct table grants; EXECUTE to authenticated only.
do $$
declare f text;
begin
  foreach f in array array[
    'public.w6_ai_source_visible(text)', 'public.w6_ai_like_escape(text)',
    'public.wf6_ai_list_sources(integer)',
    'public.wf6_ai_register_source(uuid,text,text,text)',
    'public.wf6_ai_set_indexing_status(uuid,text)',
    'public.wf6_ai_register_model(text,text,text,text,text)',
    'public.wf6_ai_set_model_enabled(uuid,boolean)',
    'public.wf6_ai_start_session(text)', 'public.wf6_ai_close_session(uuid)',
    'public.wf6_ai_ask(uuid,text)',
    'public.wf6_ai_submit_feedback(uuid,text,text,text)',
    'public.wf6_ai_list_feedback(integer)', 'public.wf6_ai_list_policy_events(integer)',
    'public.wf6_ai_save_pdf_draft(text,jsonb,text)', 'public.wf6_ai_list_pdf_drafts(integer)', 'public.wf6_ai_reject_pdf_draft(uuid)',
    'public.wf6_ai_oos_summary(uuid)', 'public.wf6_ai_insights()'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

revoke all on table public.ai_sources, public.ai_chunks, public.ai_sessions, public.ai_messages, public.ai_retrieval_citations,
  public.ai_feedback_evaluations, public.ai_model_registry, public.ai_policy_events, public.ai_pdf_extractions
  from public, anon, authenticated;
