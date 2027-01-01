BEGIN;
-- Migration 0049 (Wave 6, Station 6A, DEC-101). Cumulative; 0001-0048 are not modified.
-- Scope in this file:
--   M18: table ai_pdf_extractions (DEC-67/09/14), advisory-only output gate (DEC-58), atomic block log in ai_policy_events.
--   M20: offline operation gate against system_settings 'offline.prohibited_operations', block log in sync_audit_events.
--   M21: SoD triggers SELF_APPROVAL_FORBIDDEN on validation_tests (new approved_by column) and change_controls.
-- Design note: the two gates RECORD a block and RETURN a refusal code instead of raising, because a raise
-- would roll back the audit row in the same transaction. Callers must honour the returned code.

-- M18 -----------------------------------------------------------------------
create table if not exists public.ai_pdf_extractions (
  id uuid primary key default gen_random_uuid(),
  document_ref text not null check (length(btrim(document_ref)) > 0),
  extraction_engine text not null default 'DETERMINISTIC_LOCAL' check (extraction_engine = 'DETERMINISTIC_LOCAL'),
  extraction_payload jsonb not null,
  is_binding boolean not null default false check (is_binding = false),
  review_status text not null default 'PENDING_HUMAN_REVIEW' check (review_status in ('PENDING_HUMAN_REVIEW','REJECTED')),
  data_class text not null default 'SIMULATED' check (data_class = 'SIMULATED'),
  reason text not null check (length(btrim(reason)) >= 5),
  created_at timestamptz not null default now(),
  created_by uuid default public.current_app_user_id(),
  updated_at timestamptz not null default now(),
  updated_by uuid default public.current_app_user_id(),
  version integer not null default 1
);
-- Inlined equivalent of w5_secure_new_table (0044): that helper is absent from the live DB.
alter table public.ai_pdf_extractions enable row level security;
revoke all on table public.ai_pdf_extractions from public, anon, authenticated;
drop trigger if exists trg_row_meta on public.ai_pdf_extractions;
create trigger trg_row_meta before update on public.ai_pdf_extractions for each row execute function public.set_row_meta();
drop trigger if exists trg_no_physical_delete on public.ai_pdf_extractions;
create trigger trg_no_physical_delete before delete on public.ai_pdf_extractions for each row execute function public.forbid_physical_delete();
drop trigger if exists trg_w5_audit on public.ai_pdf_extractions;
create trigger trg_w5_audit after insert or update on public.ai_pdf_extractions for each row execute function public.audit_row_change();

-- DEC-58: AI output is advisory. Blocked actions are recorded atomically and refused by code.
create or replace function public.wf6_ai_output_gate(p_action text)
returns text language plpgsql security definer set search_path = public as $$
declare v_reason text;
begin
  if p_action in ('APPROVE','SIGN','ISSUE_COA','CLOSE_OOS') then
    v_reason := 'AI_OUTPUT_NOT_BINDING';
  elsif p_action not in ('SEARCH','SUMMARY','INSIGHT','PDF_EXTRACT') then
    v_reason := 'UNKNOWN_AI_ACTION';
  else
    return 'ALLOWED';
  end if;
  insert into public.ai_policy_events (user_id, action_type, blocked_reason)
  values (public.current_app_user_id(), coalesce(p_action, 'NULL'), v_reason);
  return 'BLOCKED:' || v_reason;
end $$;

-- M20 -----------------------------------------------------------------------
-- Returns OFFLINE_OPERATION_PROHIBITED and logs to sync_audit_events when offline and the operation is locked.
create or replace function public.wf6_offline_operation_gate(p_operation text, p_offline boolean)
returns text language plpgsql security definer set search_path = public as $$
declare v_list jsonb;
begin
  select s.value_jsonb -> 'prohibited' into v_list
  from public.system_settings s where s.setting_key = 'offline.prohibited_operations';
  if v_list is null then
    raise exception 'OFFLINE_POLICY_MISSING' using errcode = '42501';
  end if;
  if coalesce(p_offline, false) and v_list ? p_operation then
    insert into public.sync_audit_events (event_type, details_ref)
    values ('OFFLINE_OPERATION_PROHIBITED', p_operation);
    return 'OFFLINE_OPERATION_PROHIBITED';
  end if;
  return 'ALLOWED';
end $$;

-- M21 SoD -------------------------------------------------------------------
alter table public.validation_tests add column if not exists approved_by text;
alter table public.validation_tests add column if not exists approved_at timestamptz;

create or replace function public.w6_forbid_self_approval_test()
returns trigger language plpgsql as $$
begin
  if new.approved_by is not null and new.executed_by is not null
     and lower(btrim(new.approved_by)) = lower(btrim(new.executed_by)) then
    raise exception 'SELF_APPROVAL_FORBIDDEN: executor cannot approve own IQ/OQ/PQ execution' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.w6_forbid_self_approval_change()
returns trigger language plpgsql as $$
begin
  if new.approved_by is not null and new.requested_by is not null
     and lower(btrim(new.approved_by)) = lower(btrim(new.requested_by)) then
    raise exception 'SELF_APPROVAL_FORBIDDEN: requester cannot approve own change control' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists trg_w6_sod_validation_test on public.validation_tests;
create trigger trg_w6_sod_validation_test before insert or update on public.validation_tests
  for each row execute function public.w6_forbid_self_approval_test();
drop trigger if exists trg_w6_sod_change_control on public.change_controls;
create trigger trg_w6_sod_change_control before insert or update on public.change_controls
  for each row execute function public.w6_forbid_self_approval_change();

-- Grants (DEC-67): functions EXECUTE to authenticated only.
revoke all on function public.wf6_ai_output_gate(text) from public, anon;
revoke all on function public.wf6_offline_operation_gate(text, boolean) from public, anon;
grant execute on function public.wf6_ai_output_gate(text) to authenticated;
grant execute on function public.wf6_offline_operation_gate(text, boolean) to authenticated;

select jsonb_build_object(
 'ai_rls', (select relrowsecurity from pg_class where oid='public.ai_pdf_extractions'::regclass),
 'ai_direct_grants', (select count(*) from information_schema.role_table_grants where table_schema='public' and table_name='ai_pdf_extractions' and grantee in ('PUBLIC','anon','authenticated')),
 'ai_triggers', (select count(*) from pg_trigger where tgrelid='public.ai_pdf_extractions'::regclass and not tgisinternal),
 'sod_triggers', (select count(*) from pg_trigger where tgname in ('trg_w6_sod_validation_test','trg_w6_sod_change_control') and not tgisinternal),
 'existing_change_self_approved', (select count(*) from public.change_controls where approved_by is not null and lower(btrim(approved_by))=lower(btrim(requested_by))),
 'offline_setting_present', (select count(*) from public.system_settings where setting_key='offline.prohibited_operations'),
 'gate_exec_auth', (has_function_privilege('authenticated','public.wf6_ai_output_gate(text)','execute') and has_function_privilege('authenticated','public.wf6_offline_operation_gate(text,boolean)','execute')),
 'gate_exec_anon', (has_function_privilege('anon','public.wf6_ai_output_gate(text)','execute') or has_function_privilege('anon','public.wf6_offline_operation_gate(text,boolean)','execute'))
) as post_check;
ROLLBACK;
