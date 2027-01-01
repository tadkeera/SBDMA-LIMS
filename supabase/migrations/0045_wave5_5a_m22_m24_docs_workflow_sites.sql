-- Wave 5 · Station 5A · migration 0045 (M22 documents and training, M23 workflow and inbox, M24 sites, departments, import/export)
-- Approved by owner under DEC-94 (Directive 28). Additive only. Requires 0044 (helpers w5_require_reason is re-declared here as needed).
-- Dedupe (DEC-94 §2.5): import uses existing import_batches; documents, departments, sites, locations, notifications and
-- workflow_* are reused. New tables: document_versions, document_reviews, sop_assignments, export_jobs.

-- Reuse the 0044 secure-table recipe (function was dropped at the end of 0044; recreated here, then dropped again).
create or replace function public.w5_secure_new_table(p_table text) returns void language plpgsql as $$
begin
  execute format('alter table public.%I enable row level security', p_table);
  execute format('revoke all on table public.%I from public, anon, authenticated', p_table);
  execute format('drop trigger if exists trg_row_meta on public.%I', p_table);
  execute format('create trigger trg_row_meta before update on public.%I for each row execute function public.set_row_meta()', p_table);
  execute format('drop trigger if exists trg_no_physical_delete on public.%I', p_table);
  execute format('create trigger trg_no_physical_delete before delete on public.%I for each row execute function public.forbid_physical_delete()', p_table);
  execute format('drop trigger if exists trg_w5_audit on public.%I', p_table);
  execute format('create trigger trg_w5_audit after insert or update on public.%I for each row execute function public.audit_row_change()', p_table);
end $$;

-- 1. New tables ---------------------------------------------------------------
create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id),
  version_no integer not null check (version_no > 0),
  version_label text not null check (length(btrim(version_label)) > 0),
  storage_key text,
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  change_reason text not null check (length(btrim(change_reason)) >= 5),
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1,
  unique (document_id, version_no)
);

create table if not exists public.document_reviews (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.document_versions(id),
  decision text not null check (decision in ('REVIEWED','RETURNED')),
  comment text not null check (length(btrim(comment)) >= 5),
  reviewer_user_id uuid not null default public.current_app_user_id(),
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1
);

create table if not exists public.sop_assignments (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id),
  user_id uuid not null references public.users(id),
  status text not null default 'ASSIGNED' check (status in ('ASSIGNED')),
  due_at timestamptz,
  reason text not null check (length(btrim(reason)) >= 5),
  assigned_by uuid default public.current_app_user_id(),
  assigned_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1,
  unique (document_id, user_id)
);

create table if not exists public.export_jobs (
  id uuid primary key default gen_random_uuid(),
  export_kind text not null check (export_kind in ('CSV_REPORT','PORTABILITY_EXPORT')),
  source_screen text not null,
  row_count integer not null check (row_count >= 0),
  status text not null default 'REQUESTED' check (status in ('REQUESTED')),
  reason text not null check (length(btrim(reason)) >= 5),
  requested_by uuid default public.current_app_user_id(),
  requested_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1
);

select public.w5_secure_new_table('document_versions');
select public.w5_secure_new_table('document_reviews');
select public.w5_secure_new_table('sop_assignments');
select public.w5_secure_new_table('export_jobs');

-- Evidence tables are append-only (DEC-14 pattern): a version or review is never edited, a correction is a new row
do $$ declare t text; begin
  foreach t in array array['document_versions','document_reviews','export_jobs'] loop
    execute format('drop trigger if exists trg_append_only on public.%I', t);
    execute format('create trigger trg_append_only before update or delete on public.%I for each row execute function public.forbid_mutation()', t);
  end loop;
end $$;

-- 2. M22 · PG-DOC-CONTROL, PG-DOC-LIBRARY, PG-DOC-REVIEW, PG-DOC-TRAINING ------
create or replace function public.wf_list_documents()
returns table (id uuid, type text, title text, version_label text, status text, content_hash text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','TECH_REVIEWER','AUDITOR']);
  return query select d.id, d.type, d.title, d.version_label, d.status, d.content_hash, d.created_at
                 from public.documents d order by d.created_at desc;
end $$;

create or replace function public.wf_create_document_version(p_document_id uuid, p_version_label text, p_storage_key text,
                                                             p_content_hash text, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_no integer; v_id uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  perform public.w5_require_reason(p_reason);
  if not exists (select 1 from public.documents d where d.id = p_document_id) then
    raise exception 'DOCUMENT_NOT_FOUND' using errcode = 'P0002';
  end if;
  if p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'CONTENT_HASH_INVALID: sha256 hex expected' using errcode = '22023';
  end if;
  if nullif(btrim(coalesce(p_version_label, '')), '') is null then
    raise exception 'VERSION_LABEL_REQUIRED' using errcode = '22023';
  end if;
  select coalesce(max(dv.version_no), 0) + 1 into v_no from public.document_versions dv where dv.document_id = p_document_id;
  insert into public.document_versions (document_id, version_no, version_label, storage_key, content_hash, change_reason)
  values (p_document_id, v_no, left(btrim(p_version_label), 60), p_storage_key, p_content_hash, left(btrim(p_reason), 300))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf_list_document_versions(p_document_id uuid)
returns setof public.document_versions language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','TECH_REVIEWER','AUDITOR']);
  return query select v.* from public.document_versions v where v.document_id = p_document_id order by v.version_no;
end $$;

create or replace function public.wf_record_document_review(p_version_id uuid, p_decision text, p_comment text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['TECH_REVIEWER','QA_OFFICER']);
  if not exists (select 1 from public.document_versions v where v.id = p_version_id) then
    raise exception 'VERSION_NOT_FOUND' using errcode = 'P0002';
  end if;
  insert into public.document_reviews (version_id, decision, comment)
  values (p_version_id, p_decision, left(btrim(coalesce(p_comment, '')), 500))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf_list_document_reviews(p_version_id uuid)
returns setof public.document_reviews language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','TECH_REVIEWER','AUDITOR']);
  return query select r.* from public.document_reviews r where r.version_id = p_version_id order by r.reviewed_at desc;
end $$;

create or replace function public.wf_assign_sop(p_document_id uuid, p_user_id uuid, p_due_at timestamptz, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER','TRAINING_COORDINATOR']);
  perform public.w5_require_reason(p_reason);
  if not exists (select 1 from public.documents d where d.id = p_document_id) then
    raise exception 'DOCUMENT_NOT_FOUND' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.users u where u.id = p_user_id and u.status = 'Active') then
    raise exception 'USER_NOT_ACTIVE' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.sop_assignments s where s.document_id = p_document_id and s.user_id = p_user_id) then
    raise exception 'SOP_ALREADY_ASSIGNED' using errcode = 'unique_violation';
  end if;
  insert into public.sop_assignments (document_id, user_id, due_at, reason)
  values (p_document_id, p_user_id, p_due_at, left(btrim(p_reason), 300))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf_list_sop_assignments(p_document_id uuid)
returns setof public.sop_assignments language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','TRAINING_COORDINATOR','AUDITOR']);
  return query select s.* from public.sop_assignments s where s.document_id = p_document_id order by s.assigned_at desc;
end $$;

-- 3. M23 · PG-NOTIF-INBOX (own items only) and PG-ADM-WORKFLOW (read) -------------
create or replace function public.wf_list_my_notifications(p_limit integer default 50)
returns setof public.notifications language plpgsql security definer set search_path = public as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNKNOWN_USER' using errcode = '42501'; end if;
  return query select n.* from public.notifications n
    where n.recipient_id = public.current_app_user_id()
    order by n.created_at desc limit greatest(least(coalesce(p_limit, 50), 200), 1);
end $$;

create or replace function public.wf_mark_notification_read(p_notification_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNKNOWN_USER' using errcode = '42501'; end if;
  update public.notifications set status = 'Read'
   where id = p_notification_id and recipient_id = public.current_app_user_id() and status = 'Unread';
  if not found then raise exception 'NOTIFICATION_NOT_FOUND' using errcode = 'P0002'; end if;
end $$;

create or replace function public.wf_list_workflow_definitions()
returns table (code text, version_label text, scope text, active boolean, instance_count bigint)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','AUDITOR']);
  return query select w.code, w.version_label, w.scope, w.active,
                      (select count(*) from public.workflow_instances i where i.workflow_id = w.id)
                 from public.workflow_definitions w order by w.code, w.version_label;
end $$;

-- 4. M24 · PG-ADM-DEPTS, PG-ADM-SITES, PG-ADM-IMPORT ---------------------------------
create or replace function public.wf_list_departments()
returns setof public.departments language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','DEPT_MANAGER','AUDITOR']);
  return query select d.* from public.departments d order by d.code;
end $$;

create or replace function public.wf_list_sites()
returns setof public.sites language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','DEPT_MANAGER','AUDITOR']);
  return query select s.* from public.sites s order by s.code;
end $$;

create or replace function public.wf_list_locations()
returns setof public.locations language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','DEPT_MANAGER','AUDITOR']);
  return query select l.* from public.locations l order by l.code;
end $$;

create or replace function public.wf_upsert_site(p_code text, p_name text, p_timezone text, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['SUPER_ADMIN']);
  perform public.w5_require_reason(p_reason);
  if nullif(btrim(coalesce(p_code, '')), '') is null or nullif(btrim(coalesce(p_name, '')), '') is null then
    raise exception 'SITE_CODE_AND_NAME_REQUIRED' using errcode = '22023';
  end if;
  insert into public.sites (code, name, timezone)
  values (left(btrim(p_code), 30), left(btrim(p_name), 120), coalesce(nullif(btrim(p_timezone), ''), 'UTC'))
  on conflict (code) do update set name = excluded.name, timezone = excluded.timezone
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf_list_import_batches()
returns setof public.import_batches language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','AUDITOR']);
  return query select b.* from public.import_batches b order by b.created_at desc;
end $$;

-- Dry-run only in 5A. Regulated entities are refused by ck_import_blocks_regulated_records (existing constraint).
create or replace function public.wf_record_import_batch(p_batch_code text, p_target_entity text, p_content_hash text,
                                                         p_total_rows integer, p_valid_rows integer, p_error_rows integer,
                                                         p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := public.current_app_user_id(); v_id uuid;
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER']);
  perform public.w5_require_reason(p_reason);
  if v_uid is null then raise exception 'UNKNOWN_USER' using errcode = '42501'; end if;
  if p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'CONTENT_HASH_INVALID: sha256 hex expected' using errcode = '22023';
  end if;
  insert into public.import_batches (batch_code, operation_mode, target_entity, content_hash_sha256, total_rows,
                                     valid_rows, error_rows, status, executed_by_user_id, executed_at)
  values (left(btrim(p_batch_code), 60), 'DRY_RUN', p_target_entity, p_content_hash, p_total_rows,
          p_valid_rows, p_error_rows, case when p_error_rows = 0 then 'Validated' else 'Failed' end, v_uid, now())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf_request_export(p_export_kind text, p_source_screen text, p_row_count integer, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER']);
  perform public.w5_require_reason(p_reason);
  insert into public.export_jobs (export_kind, source_screen, row_count, reason)
  values (p_export_kind, left(btrim(p_source_screen), 60), p_row_count, left(btrim(p_reason), 300))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.wf_list_export_jobs()
returns setof public.export_jobs language plpgsql security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','AUDITOR']);
  return query select e.* from public.export_jobs e order by e.requested_at desc;
end $$;

-- 5. Grants (DEC-67): authenticated only, and only for the functions of this migration
do $$ declare f text; begin
  foreach f in array array[
    'wf_list_documents()', 'wf_create_document_version(uuid,text,text,text,text)', 'wf_list_document_versions(uuid)',
    'wf_record_document_review(uuid,text,text)', 'wf_list_document_reviews(uuid)', 'wf_assign_sop(uuid,uuid,timestamp with time zone,text)',
    'wf_list_sop_assignments(uuid)', 'wf_list_my_notifications(integer)', 'wf_mark_notification_read(uuid)',
    'wf_list_workflow_definitions()', 'wf_list_departments()', 'wf_list_sites()', 'wf_list_locations()',
    'wf_upsert_site(text,text,text,text)', 'wf_list_import_batches()', 'wf_record_import_batch(text,text,text,integer,integer,integer,text)',
    'wf_request_export(text,text,integer,text)', 'wf_list_export_jobs()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

drop function if exists public.w5_secure_new_table(text);
