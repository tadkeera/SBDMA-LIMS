-- Migration 0059 (Wave 6, Station 6C-3, DEC-108). Cumulative. 0001-0058 are not modified.
-- Why: the owner's acceptance criteria for PG-VAL-TEST and PG-VAL-CHANGE require self-approval to be refused
-- (SELF_APPROVAL_FORBIDDEN, 403). Checked in pg_proc before this migration: wf6_val_test_approve and
-- wf6_val_change_decide had no creator/executor check. wf6_val_document_approve and wf6_val_risk_approve already had one.
-- Fix: create or replace the two functions with the same signature, return type, security mode, search_path and
-- role guards, plus one SoD check each. Zero new tables. Zero direct table grants. No change to any other object.

create or replace function public.wf6_val_test_approve(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v public.validation_tests; v_actor uuid := public.w6_val_actor_id(); v_name text := public.w6_val_actor_name();
begin
  perform public.wf_require_role(array['QA_OFFICER','AUTH_APPROVER']);
  select * into v from public.validation_tests t where t.id = p_id;
  if not found then raise exception 'TEST_NOT_FOUND' using errcode = '22023'; end if;
  if v.status not in ('Pass','Fail') then raise exception 'TEST_NOT_EXECUTED' using errcode = '55000'; end if;
  if v.approved_at is not null then raise exception 'ALREADY_APPROVED' using errcode = '55000'; end if;
  if v.executed_by is not null and v.executed_by = v_name then
    raise exception 'SELF_APPROVAL_FORBIDDEN: the executor cannot approve their own test' using errcode = '42501';
  end if;
  update public.validation_tests set approved_by = v_name, approved_at = now(), updated_by = v_actor where id = p_id;
  return p_id;
end $$;

create or replace function public.wf6_val_change_decide(p_id uuid, p_decision text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v public.change_controls; v_actor uuid := public.w6_val_actor_id(); v_name text := public.w6_val_actor_name();
begin
  perform public.wf_require_role(array['QA_OFFICER','AUTH_APPROVER']);
  if p_decision not in ('Approved','Rejected') then raise exception 'INVALID_DECISION' using errcode = '22023'; end if;
  select * into v from public.change_controls c where c.id = p_id;
  if not found then raise exception 'CHANGE_NOT_FOUND' using errcode = '22023'; end if;
  if v.status <> 'Pending_Approval' then raise exception 'INVALID_STATE' using errcode = '55000'; end if;
  if v.requested_by is not null and v.requested_by = v_name then
    raise exception 'SELF_APPROVAL_FORBIDDEN: the requester cannot approve their own change' using errcode = '42501';
  end if;
  update public.change_controls set status = p_decision, approved_by = v_name, updated_by = v_actor where id = p_id;
  return p_id;
end $$;

-- Grants: no anon or PUBLIC execute on either function; authenticated keeps EXECUTE (unchanged).
revoke execute on function public.wf6_val_test_approve(uuid) from public, anon;
revoke execute on function public.wf6_val_change_decide(uuid, text) from public, anon;
grant execute on function public.wf6_val_test_approve(uuid) to authenticated;
grant execute on function public.wf6_val_change_decide(uuid, text) to authenticated;

-- Post-check (fails the migration if the SoD text or the grants are wrong).
do $$
begin
  if position('SELF_APPROVAL_FORBIDDEN' in (select prosrc from pg_proc where oid = 'public.wf6_val_test_approve(uuid)'::regprocedure)) = 0
     or position('SELF_APPROVAL_FORBIDDEN' in (select prosrc from pg_proc where oid = 'public.wf6_val_change_decide(uuid,text)'::regprocedure)) = 0 then
    raise exception 'POSTCHECK: SoD check missing';
  end if;
  if has_function_privilege('anon', 'public.wf6_val_test_approve(uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.wf6_val_change_decide(uuid,text)', 'EXECUTE') then
    raise exception 'POSTCHECK: anon can execute';
  end if;
end $$;
