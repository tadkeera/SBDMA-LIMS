-- 0034 · Wave 3 Station 3C-3 (M10 lab execution). Additive only. Does not change 0033.
-- Reuses existing tables: eln_entries + eln_entry_steps (ELN and step progress), qc_runs (QC),
-- documents (raw-data metadata), deviations (QA list). Only additions:
--   eln_entries.run_id (nullable link to test_runs; one ELN entry per run)
--   eln_entry_steps (entry_id, step_no) unique
--   run_documents (link table: run to document, kind RAW_DATA). documents has no run link.
-- DEC-67: no table privileges for anon/authenticated on the new link table; all access via wf_* SECURITY DEFINER functions.
-- ANALYST: reads and writes only on runs whose assignment has analyst_id = own user. Fail-closed (empty list) for reads.

alter table public.eln_entries add column if not exists run_id uuid references public.test_runs(id) on delete restrict;
create unique index if not exists eln_entries_one_per_run on public.eln_entries(run_id) where run_id is not null;
create unique index if not exists eln_entry_steps_entry_step_uq on public.eln_entry_steps(entry_id, step_no);

create table if not exists public.run_documents (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.test_runs(id) on delete restrict,
  document_id uuid not null unique references public.documents(id) on delete restrict,
  kind text not null check (kind in ('RAW_DATA')),
  created_at timestamptz not null default now(),
  created_by uuid references public.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.users(id) on delete restrict,
  version integer not null default 1
);
alter table public.run_documents enable row level security;
revoke all on public.run_documents from public, anon, authenticated;

-- Internal helper: true when the run is visible to the caller (ANALYST: own assignment only).
create or replace function public.wf_run_in_scope(p_run_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.test_runs r join public.test_assignments a on a.id = r.assignment_id
     where r.id = p_run_id
       and (not public.wf_is_analyst_only() or a.analyst_id = public.current_app_user_id()));
$$;

create or replace function public.wf_list_eln_entries(p_run_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  if not public.wf_run_in_scope(p_run_id) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id, 'run_id', e.run_id, 'status', e.status, 'signed_at', e.signed_at, 'created_at', e.created_at,
      'steps', coalesce((select jsonb_agg(jsonb_build_object('step_no', s.step_no, 'content', s.content, 'recorded_at', s.recorded_at)
                                          order by s.step_no)
                           from public.eln_entry_steps s where s.entry_id = e.id), '[]'::jsonb)
    ) order by e.created_at)
    from public.eln_entries e where e.run_id = p_run_id), '[]'::jsonb);
end $$;

create or replace function public.wf_record_eln_step(p_run_id uuid, p_step_no integer, p_content text, p_correlation uuid)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); v_entry uuid;
begin
  perform public.wf_require_role(array['ANALYST']);
  if p_step_no is null or p_step_no < 1 then raise exception 'STEP_INVALID: step number must be 1 or more'; end if;
  if nullif(btrim(coalesce(p_content, '')), '') is null then raise exception 'STEP_INVALID: content is required'; end if;
  if not exists (select 1 from public.test_runs r join public.test_assignments a on a.id = r.assignment_id
                  where r.id = p_run_id and a.analyst_id = uid) then
    raise exception 'NOT_ASSIGNED: this run is not on your assignment';
  end if;
  select id into v_entry from public.eln_entries where run_id = p_run_id;
  if v_entry is null then
    insert into public.eln_entries (run_id, author_id, status, created_by, updated_by)
    values (p_run_id, uid, 'Draft', uid, uid) returning id into v_entry;
  end if;
  begin
    insert into public.eln_entry_steps (entry_id, step_no, content, recorded_at, created_by, updated_by)
    values (v_entry, p_step_no, p_content, now(), uid, uid);
  exception when unique_violation then
    raise exception 'STEP_EXISTS: this step is already recorded';
  end;
  perform public.wf_audit('ELN_STEP_RECORDED', 'eln_entry_steps', null,
    jsonb_build_object('run_id', p_run_id, 'entry_id', v_entry, 'step_no', p_step_no), p_correlation);
  return jsonb_build_object('entry_id', v_entry, 'step_no', p_step_no);
end $$;

create or replace function public.wf_list_qc_runs(p_run_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  if not public.wf_run_in_scope(p_run_id) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(q) order by q.created_at)
    from (select id, run_id, qc_type, control_lot_id, outcome, reviewer, created_at from public.qc_runs where run_id = p_run_id) q
  ), '[]'::jsonb);
end $$;

create or replace function public.wf_list_run_documents(p_run_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  if not public.wf_run_in_scope(p_run_id) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', d.id, 'run_id', rd.run_id, 'kind', rd.kind, 'title', d.title,
                                        'content_hash', d.content_hash, 'status', d.status, 'created_at', rd.created_at)
                     order by rd.created_at)
    from public.run_documents rd join public.documents d on d.id = rd.document_id
    where rd.run_id = p_run_id), '[]'::jsonb);
end $$;

create or replace function public.wf_attach_raw_data(p_run_id uuid, p_title text, p_storage_key text, p_content_hash text, p_correlation uuid)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); v_doc uuid;
begin
  perform public.wf_require_role(array['ANALYST']);
  if nullif(btrim(coalesce(p_title, '')), '') is null then raise exception 'RAW_INVALID: title is required'; end if;
  if nullif(btrim(coalesce(p_storage_key, '')), '') is null or p_storage_key ~ '(^/|\.\.)' then
    raise exception 'RAW_INVALID: storage key is not valid';
  end if;
  if p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'RAW_INVALID: content hash must be a SHA-256 hex digest';
  end if;
  if not exists (select 1 from public.test_runs r join public.test_assignments a on a.id = r.assignment_id
                  where r.id = p_run_id and a.analyst_id = uid) then
    raise exception 'NOT_ASSIGNED: this run is not on your assignment';
  end if;
  insert into public.documents (type, title, version_label, status, storage_key, content_hash, created_by, updated_by)
  values ('RAW_DATA', btrim(p_title), 'v1', 'Draft', p_storage_key, p_content_hash, uid, uid)
  returning id into v_doc;
  insert into public.run_documents (run_id, document_id, kind, created_by, updated_by)
  values (p_run_id, v_doc, 'RAW_DATA', uid, uid);
  perform public.wf_audit('RAW_DATA_ATTACHED', 'documents', null,
    jsonb_build_object('run_id', p_run_id, 'document_id', v_doc, 'content_hash', p_content_hash), p_correlation);
  return jsonb_build_object('document_id', v_doc, 'run_id', p_run_id);
end $$;

create or replace function public.wf_list_deviations()
returns jsonb language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'QA_OFFICER', 'TECH_REVIEWER', 'LAB_DIRECTOR', 'AUDITOR', 'ANALYST']);
  if public.wf_is_analyst_only() then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select id, quality_event_id, description, severity, status, created_at from public.deviations) x), '[]'::jsonb);
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'wf_run_in_scope(uuid)', 'wf_list_eln_entries(uuid)', 'wf_record_eln_step(uuid, integer, text, uuid)',
    'wf_list_qc_runs(uuid)', 'wf_list_run_documents(uuid)', 'wf_attach_raw_data(uuid, text, text, text, uuid)',
    'wf_list_deviations()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  revoke all on function public.wf_run_in_scope(uuid) from authenticated;
end $$;
