-- Wave 2, Station 2B (DEC-68 addendum, owner approval 2026-12-30).
-- Additive only. Changes:
--   1. Department scope on assignment: a DEPT_MANAGER whose role is scoped to a department may assign only tests of that
--      department (w2_dept_scope_block). Organization-scoped DEPT_MANAGER rows are unaffected. Refusal code DEPT_SCOPE_MISMATCH.
--   2. M04 / PG-DEPT-CONFIG: wf_update_department edits only name and manager_id (the fields that exist in the schema),
--      with optimistic locking, a documented reason, and an audit row (old and new values). TAT, capacity and alert settings
--      are NOT in the schema and are logged as a gap (see W2_STATION_2B_REPORT.md).
--   3. Storage: INSTRUMENT_OFFICER may upload calibration certificates to evidence/calibration_cert/, TRAINING_COORDINATOR
--      training records to evidence/training_record/, QA_OFFICER SOPs to evidence/sop/. Each role gets its own folder only.
--      The existing Wave 1 insert policy is unchanged.
--   4. Read-only RPCs wf_list_spec_versions, wf_list_method_versions, wf_list_dosage_forms, wf_list_test_definitions (role-checked, no new SELECT grant).
-- Not changed: T-DB-09 allow-list, DEC-67 grants, RLS of existing tables, DELETE policies (DEC-09).

-- ---------------------------------------------------------------------------
-- 1. Department scope helper (internal; no app-role EXECUTE)
-- ---------------------------------------------------------------------------
create or replace function public.w2_dept_scope_block(p_department_id uuid)
returns text
language plpgsql stable security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id();
begin
  if uid is null then return 'UNAUTHENTICATED'; end if;
  -- An organization-scoped DEPT_MANAGER (current demo and test accounts) is not limited to one department.
  if exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
             where ur.user_id = uid and r.code = 'DEPT_MANAGER' and ur.scope_type = 'organization') then
    return null;
  end if;
  if p_department_id is not null and exists (
       select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
       where ur.user_id = uid and r.code = 'DEPT_MANAGER' and ur.scope_type = 'department'
         and ur.scope_id = p_department_id::text) then
    return null;
  end if;
  return 'DEPT_SCOPE_MISMATCH';
end $$;

-- ---------------------------------------------------------------------------
-- 2. M05 / AT-03: assign a test (adds the department-scope check; otherwise identical to 0020)
-- ---------------------------------------------------------------------------
create or replace function public.wf_assign_test(
  p_sample_id uuid, p_expected_version integer, p_test_id uuid, p_method_version_id uuid,
  p_spec_version_id uuid, p_analyst_id uuid, p_instrument_id uuid default null,
  p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare s public.samples; code text; aid uuid; new_assignment uuid; test_dept uuid;
begin
  s := public.wf_lock_sample(p_sample_id, p_expected_version);
  perform public.wf_require('assign');
  perform public.wf_require_role(array['DEPT_MANAGER']);
  if not exists (select 1 from public.test_definitions t where t.id = p_test_id) then
    raise exception 'NOT_FOUND:test' using errcode = 'P0002';
  end if;
  select t.department_id into test_dept from public.test_definitions t where t.id = p_test_id;
  if s.status not in ('Registered', 'Assigned') then code := 'SAMPLE_NOT_ASSIGNABLE';
  elsif exists (select 1 from public.test_assignments ta where ta.sample_id = s.id and ta.test_id = p_test_id) then
    code := 'ALREADY_ASSIGNED';
  else
    code := public.w2_spec_version_block_reason(p_spec_version_id);
    if code is null then code := public.w2_dept_scope_block(test_dept); end if;
    if code is null then
      code := public.w2_qualification_block_reason(p_analyst_id, p_method_version_id, p_test_id, p_instrument_id);
    end if;
  end if;

  if code is not null then
    perform public.wf_audit('ASSIGNMENT_REFUSED', 'samples:' || s.id, code,
      jsonb_build_object('test_id', p_test_id, 'method_version_id', p_method_version_id,
                         'spec_version_id', p_spec_version_id, 'analyst_id', p_analyst_id), p_correlation);
    return jsonb_build_object('ok', false, 'code', code, 'correlation_id', p_correlation);
  end if;

  aid := public.current_app_user_id();
  insert into public.test_assignments (sample_id, test_id, method_version_id, spec_version_id, analyst_id,
                                       instrument_id, created_by, updated_by)
  values (s.id, p_test_id, p_method_version_id, p_spec_version_id, p_analyst_id, p_instrument_id, aid, aid)
  returning id into new_assignment;
  update public.samples set status = 'Assigned' where id = s.id;
  perform public.wf_audit('TEST_ASSIGNED', 'samples:' || s.id, null,
    jsonb_build_object('assignment_id', new_assignment, 'test_id', p_test_id, 'method_version_id', p_method_version_id,
                       'spec_version_id', p_spec_version_id, 'analyst_id', p_analyst_id), p_correlation);
  return jsonb_build_object('ok', true, 'assignment_id', new_assignment, 'sample_id', s.id, 'status', 'Assigned',
                            'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 3. M04 / PG-DEPT-CONFIG: department name and manager (schema fields only)
-- ---------------------------------------------------------------------------
create or replace function public.wf_update_department(
  p_department_id uuid, p_expected_version integer, p_name text, p_manager_user_id uuid,
  p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare d public.departments; code text; uid uuid := public.current_app_user_id(); old_vals jsonb; new_name text;
begin
  perform public.wf_require_role(array['DEPT_MANAGER', 'SUPER_ADMIN']);
  select * into d from public.departments where id = p_department_id for update;
  if not found then raise exception 'NOT_FOUND:department' using errcode = 'P0002'; end if;
  if p_expected_version is null or p_expected_version < 1 then raise exception 'VERSION_REQUIRED' using errcode = '22023'; end if;
  if d.version <> p_expected_version then raise exception 'VERSION_CONFLICT' using errcode = '40001'; end if;

  code := case when public.has_role('SUPER_ADMIN') then null else public.w2_dept_scope_block(d.id) end;
  if code is null and nullif(btrim(coalesce(p_reason, '')), '') is null
     then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
  if code is null and p_name is not null and nullif(btrim(p_name), '') is null
     then raise exception 'NAME_REQUIRED' using errcode = '22023'; end if;
  if code is null and p_manager_user_id is not null
     and not exists (select 1 from public.users u where u.id = p_manager_user_id and u.status = 'Active') then
    code := 'MANAGER_NOT_ACTIVE';
  end if;

  if code is not null then
    perform public.wf_audit('DEPARTMENT_REFUSED', 'departments:' || d.id, code, null, p_correlation);
    return jsonb_build_object('ok', false, 'code', code, 'correlation_id', p_correlation);
  end if;

  new_name := coalesce(nullif(btrim(p_name), ''), d.name);
  old_vals := jsonb_build_object('name', d.name, 'manager_id', d.manager_id, 'version', d.version);
  update public.departments set name = new_name, manager_id = p_manager_user_id where id = d.id;
  perform public.wf_audit('DEPARTMENT_UPDATED', 'departments:' || d.id, p_reason,
    jsonb_build_object('before', old_vals,
                       'after', jsonb_build_object('name', new_name, 'manager_id', p_manager_user_id),
                       'actor', uid), p_correlation);
  return jsonb_build_object('ok', true, 'department_id', d.id, 'correlation_id', p_correlation);
end $$;

-- ---------------------------------------------------------------------------
-- 4. Storage: per-kind evidence folders for Wave 2 (additive policy; Wave 1 policy unchanged)
-- ---------------------------------------------------------------------------
drop policy if exists sbdma_evidence_insert_w2 on storage.objects;
create policy sbdma_evidence_insert_w2 on storage.objects for insert to authenticated
  with check (
    bucket_id = 'sbdma-files' and (
         (name like 'evidence/calibration_cert/%' and public.wf_has_role(array['INSTRUMENT_OFFICER']))
      or (name like 'evidence/training_record/%'  and public.wf_has_role(array['TRAINING_COORDINATOR']))
      or (name like 'evidence/sop/%'              and public.wf_has_role(array['QA_OFFICER']))
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Grants: internal helper not callable by app roles; new RPC for signed-in roles only
-- ---------------------------------------------------------------------------
revoke all on function public.w2_dept_scope_block(uuid) from public, anon, authenticated;
revoke all on function public.wf_assign_test(uuid,integer,uuid,uuid,uuid,uuid,uuid,uuid) from public, anon;
grant execute on function public.wf_assign_test(uuid,integer,uuid,uuid,uuid,uuid,uuid,uuid) to authenticated;
revoke all on function public.wf_update_department(uuid,integer,text,uuid,text,uuid) from public, anon;
grant execute on function public.wf_update_department(uuid,integer,text,uuid,text,uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Read-only lists for reference tables that have no SELECT grant (same pattern as wf_list_manufacturers, 0020).
--    The T-DB-09 allow-list (40 tables) is unchanged. Each function checks the role itself.
-- ---------------------------------------------------------------------------
create or replace function public.wf_list_spec_versions()
returns setof public.specification_versions
language plpgsql stable security definer set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  -- PG-TST-SPECS / PG-TST-SPEC-VERSIONS: not for ANALYST or AI_SERVICE.
  if public.has_role('ANALYST') or public.has_role('AI_SERVICE') or not public.has_perm('view') then
    raise exception 'FORBIDDEN_ROLE' using errcode = '42501';
  end if;
  return query select v.* from public.specification_versions v order by v.version_label;
end $$;

create or replace function public.wf_list_method_versions()
returns setof public.method_versions
language plpgsql stable security definer set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  -- PG-TST-METHOD-VERSIONS: view for every role except AI_SERVICE (ANALYST may see the methods it runs).
  if public.has_role('AI_SERVICE') or not public.has_perm('view') then
    raise exception 'FORBIDDEN_ROLE' using errcode = '42501';
  end if;
  return query select m.* from public.method_versions m order by m.version_label;
end $$;

create or replace function public.wf_list_dosage_forms()
returns setof public.dosage_forms
language plpgsql stable security definer set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if public.has_role('AI_SERVICE') or not public.has_perm('view') then
    raise exception 'FORBIDDEN_ROLE' using errcode = '42501';
  end if;
  return query select f.* from public.dosage_forms f order by f.code;
end $$;

revoke all on function public.wf_list_spec_versions() from public, anon;
revoke all on function public.wf_list_method_versions() from public, anon;
revoke all on function public.wf_list_dosage_forms() from public, anon;
grant execute on function public.wf_list_spec_versions() to authenticated;
grant execute on function public.wf_list_method_versions() to authenticated;
grant execute on function public.wf_list_dosage_forms() to authenticated;

create or replace function public.wf_list_test_definitions()
returns setof public.test_definitions
language plpgsql stable security definer set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  -- PG-TST-CATALOG / PG-TST-ASSIGN: view for every role except AI_SERVICE.
  if public.has_role('AI_SERVICE') or not public.has_perm('view') then
    raise exception 'FORBIDDEN_ROLE' using errcode = '42501';
  end if;
  return query select t.* from public.test_definitions t order by t.code;
end $$;

revoke all on function public.wf_list_test_definitions() from public, anon;
grant execute on function public.wf_list_test_definitions() to authenticated;
