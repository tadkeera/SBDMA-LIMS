-- 0032 · Wave 3 Station 3C-1 (M06 specification screens, DEC-76). Additive except for two tightened rules, all owner-approved.
-- Rules applied here:
--   R1 (AT-16, PG-TST-SPEC-VERSIONS): a spec version cannot be approved without an APPROVED regulatory link for its specification.
--   R2 (BR-03, PG-SPEC-EFFECTIVE): two approved versions of the same specification cannot have overlapping effective ranges.
--   R3 (PG-SPEC-LIMITS, approved page): only QA_OFFICER adds limits (0027 also allowed DEPT_MANAGER). Limits stay frozen after approval.
--   R4 (DEC-09): disable a specification with no approved version. Nothing is deleted.
--   R5 (BR-15, DEC-71): ANALYST gets an EMPTY list on spec reads. The schema has no link from a spec to an analyst's tasks (GAP-3C1-ANALYST-SCOPE).
-- Reads: specifications, specification_versions, specification_limits and regulatory_spec_links have no direct SELECT for
-- authenticated (DEC-67). The screens read through the role-checked wf_list_* functions below.
-- Approval status values 'Pending' and 'Approved' are PROVISIONAL (not lab-confirmed).

alter table public.specifications add column if not exists is_active boolean not null default true;

-- ---------------------------------------------------------------------------
-- Read gate: QA/DM/TR/AA/LD/AUDITOR read; ANALYST returns no rows (R5); others refused (403).
-- ---------------------------------------------------------------------------
create or replace function public.wf_spec_read_gate()
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if public.current_app_user_id() is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;
  if public.wf_has_role(array['QA_OFFICER', 'DEPT_MANAGER', 'TECH_REVIEWER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR']) then
    return true;
  end if;
  if public.wf_has_role(array['ANALYST']) then
    return false;
  end if;
  raise exception 'FORBIDDEN_ROLE' using errcode = '42501';
end $$;

-- ---------------------------------------------------------------------------
-- R3: limits are added by QA_OFFICER only, and only on an unapproved version (same rules as 0027 otherwise).
-- ---------------------------------------------------------------------------
create or replace function public.wf_set_spec_limit(
  p_spec_version_id uuid, p_parameter text, p_comparator text, p_lower numeric, p_upper numeric,
  p_unit_id uuid, p_qualitative_rule text, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v public.specification_versions; lid uuid; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  select * into v from public.specification_versions where id = p_spec_version_id;
  if not found then raise exception 'NOT_FOUND:spec_version' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(v.approved_by, '')), '') is not null then raise exception 'SPEC_VERSION_LOCKED' using errcode = 'P0001'; end if;
  if nullif(btrim(coalesce(p_parameter, '')), '') is null then raise exception 'PARAMETER_REQUIRED' using errcode = '22023'; end if;
  if p_comparator not in ('BETWEEN', 'GE', 'LE', 'QUALITATIVE') then raise exception 'COMPARATOR_INVALID' using errcode = '22023'; end if;
  if p_comparator = 'BETWEEN' and (p_lower is null or p_upper is null or p_lower > p_upper) then
    raise exception 'LIMITS_INVALID' using errcode = '22023';
  end if;
  if p_comparator = 'GE' and p_lower is null then raise exception 'LIMITS_INVALID' using errcode = '22023'; end if;
  if p_comparator = 'LE' and p_upper is null then raise exception 'LIMITS_INVALID' using errcode = '22023'; end if;
  if p_comparator = 'QUALITATIVE' and nullif(btrim(coalesce(p_qualitative_rule, '')), '') is null then
    raise exception 'LIMITS_INVALID' using errcode = '22023';
  end if;
  if exists (select 1 from public.specification_limits where spec_version_id = p_spec_version_id and parameter = p_parameter) then
    raise exception 'DUPLICATE_PARAMETER' using errcode = '23505';
  end if;
  insert into public.specification_limits (spec_version_id, parameter, comparator, lower, upper, unit_id, qualitative_rule, created_by, updated_by)
  values (p_spec_version_id, p_parameter, p_comparator, p_lower, p_upper, p_unit_id, p_qualitative_rule, uid, uid)
  returning id into lid;
  perform public.wf_audit('SPEC_LIMIT_SET', 'specification_limits:' || lid, null,
    jsonb_build_object('spec_version_id', p_spec_version_id, 'parameter', p_parameter, 'lower', p_lower, 'upper', p_upper), p_correlation);
  return lid;
end $$;

-- ---------------------------------------------------------------------------
-- R1 + R2: approval. Order: NOT_FOUND, REASON_REQUIRED, ALREADY_APPROVED, NO_LIMITS (unchanged from 0027),
-- then REGULATORY_LINK_REQUIRED (R1), then SPEC_RANGE_OVERLAP (R2).
-- ---------------------------------------------------------------------------
create or replace function public.wf_approve_spec_version(
  p_spec_version_id uuid, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare v public.specification_versions; uid uuid := public.current_app_user_id(); uname text;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  select * into v from public.specification_versions where id = p_spec_version_id;
  if not found then raise exception 'NOT_FOUND:spec_version' using errcode = 'P0002'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(v.approved_by, '')), '') is not null then raise exception 'ALREADY_APPROVED' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.specification_limits where spec_version_id = p_spec_version_id) then
    raise exception 'NO_LIMITS' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.regulatory_spec_links l
                  where l.specification_id = v.specification_id and l.approval_status = 'Approved') then
    raise exception 'REGULATORY_LINK_REQUIRED' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.specification_versions o
              where o.specification_id = v.specification_id and o.id <> v.id
                and nullif(btrim(coalesce(o.approved_by, '')), '') is not null
                and daterange(o.effective_from, o.effective_to, '[]') && daterange(v.effective_from, v.effective_to, '[]')) then
    raise exception 'SPEC_RANGE_OVERLAP' using errcode = 'P0001';
  end if;
  select username into uname from public.users where id = uid;
  update public.specification_versions
     set approved_by = coalesce(uname, uid::text), updated_by = uid, updated_at = now(), version = version + 1
   where id = p_spec_version_id;
  perform public.wf_audit('SPEC_VERSION_APPROVED', 'specification_versions:' || p_spec_version_id, p_reason, null, p_correlation);
  return jsonb_build_object('ok', true, 'spec_version_id', p_spec_version_id);
end $$;

-- ---------------------------------------------------------------------------
-- Read RPCs (role-checked, return json arrays or objects for the M06 screens).
-- ---------------------------------------------------------------------------
create or replace function public.wf_list_specifications()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.wf_spec_read_gate() then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.code) from (
      select s.id, s.code, s.source_standard, s.scope, s.is_active, s.created_at, s.version,
             (select count(*) from public.specification_versions v where v.specification_id = s.id) as version_count,
             (select count(*) from public.specification_limits l
                join public.specification_versions v on v.id = l.spec_version_id
               where v.specification_id = s.id) as limit_count,
             (select v.version_label from public.specification_versions v
               where v.specification_id = s.id and nullif(btrim(coalesce(v.approved_by, '')), '') is not null
               order by v.effective_from desc nulls last, v.created_at desc limit 1) as latest_approved_label
        from public.specifications s
    ) x
  ), '[]'::jsonb);
end $$;

create or replace function public.wf_list_spec_versions(p_specification_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.wf_spec_read_gate() then return '[]'::jsonb; end if;
  if not exists (select 1 from public.specifications where id = p_specification_id) then
    raise exception 'NOT_FOUND:specification' using errcode = 'P0002';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.effective_from nulls first, x.created_at) from (
      select v.id, v.version_label, v.effective_from, v.effective_to, v.approved_by,
             (nullif(btrim(coalesce(v.approved_by, '')), '') is not null) as is_approved,
             v.version, v.created_at,
             (select count(*) from public.specification_limits l where l.spec_version_id = v.id) as limit_count
        from public.specification_versions v
       where v.specification_id = p_specification_id
    ) x
  ), '[]'::jsonb);
end $$;

create or replace function public.wf_list_spec_limits(p_spec_version_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare v public.specification_versions;
begin
  if not public.wf_spec_read_gate() then
    return jsonb_build_object('version_label', null, 'is_approved', null, 'limits', '[]'::jsonb);
  end if;
  select * into v from public.specification_versions where id = p_spec_version_id;
  if not found then raise exception 'NOT_FOUND:spec_version' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'version_label', v.version_label,
    'is_approved', nullif(btrim(coalesce(v.approved_by, '')), '') is not null,
    'limits', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.parameter) from (
        select l.id, l.parameter, l.comparator, l.lower, l.upper, l.qualitative_rule, l.unit_id,
               u.code as unit_code, u.name as unit_name, l.version
          from public.specification_limits l
          left join public.units_of_measure u on u.id = l.unit_id
         where l.spec_version_id = p_spec_version_id
      ) x), '[]'::jsonb));
end $$;

create or replace function public.wf_list_spec_regulatory_links(p_specification_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.wf_spec_read_gate() then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at) from (
      select l.id, l.reference_id, r.document_ref, r.monograph_ref, r.section_ref,
             l.approval_status, l.approved_by, l.approved_at, l.created_at
        from public.regulatory_spec_links l
        left join public.regulatory_references r on r.id = l.reference_id
       where l.specification_id = p_specification_id
    ) x), '[]'::jsonb);
end $$;

create or replace function public.wf_list_regulatory_references()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.wf_spec_read_gate() then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.document_ref) from (
      select r.id, r.document_ref, r.monograph_ref, r.section_ref, r.page_ref, r.edition_id
        from public.regulatory_references r
    ) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------
-- Write RPCs.
-- ---------------------------------------------------------------------------
create or replace function public.wf_link_spec_regulatory(
  p_specification_id uuid, p_reference_id uuid, p_approval_status text, p_correlation uuid default gen_random_uuid())
returns uuid
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id(); uname text; lid uuid;
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if not exists (select 1 from public.specifications where id = p_specification_id) then
    raise exception 'NOT_FOUND:specification' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.regulatory_references where id = p_reference_id) then
    raise exception 'NOT_FOUND:reference' using errcode = 'P0002';
  end if;
  if p_approval_status not in ('Pending', 'Approved') then
    raise exception 'APPROVAL_STATUS_INVALID' using errcode = '22023';
  end if;
  if exists (select 1 from public.regulatory_spec_links
              where specification_id = p_specification_id and reference_id = p_reference_id) then
    raise exception 'DUPLICATE_LINK' using errcode = '23505';
  end if;
  select username into uname from public.users where id = uid;
  insert into public.regulatory_spec_links (reference_id, specification_id, approval_status, approved_by, approved_at, created_by, updated_by)
  values (p_reference_id, p_specification_id, p_approval_status,
          case when p_approval_status = 'Approved' then coalesce(uname, uid::text) end,
          case when p_approval_status = 'Approved' then now() end, uid, uid)
  returning id into lid;
  perform public.wf_audit('SPEC_REG_LINK_SET', 'regulatory_spec_links:' || lid, 'Regulatory link ' || p_approval_status,
    jsonb_build_object('specification_id', p_specification_id, 'reference_id', p_reference_id, 'approval_status', p_approval_status), p_correlation);
  return lid;
end $$;

create or replace function public.wf_set_specification_active(
  p_specification_id uuid, p_active boolean, p_reason text, p_correlation uuid default gen_random_uuid())
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['QA_OFFICER']);
  if not exists (select 1 from public.specifications where id = p_specification_id) then
    raise exception 'NOT_FOUND:specification' using errcode = 'P0002';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'REASON_REQUIRED' using errcode = '22023'; end if;
  if p_active is false and exists (
       select 1 from public.specification_versions v
        where v.specification_id = p_specification_id and nullif(btrim(coalesce(v.approved_by, '')), '') is not null) then
    raise exception 'SPEC_IN_USE' using errcode = 'P0001';
  end if;
  update public.specifications
     set is_active = p_active, updated_by = uid, updated_at = now(), version = version + 1
   where id = p_specification_id;
  perform public.wf_audit(case when p_active then 'SPEC_ACTIVATED' else 'SPEC_DISABLED' end,
    'specifications:' || p_specification_id, p_reason, jsonb_build_object('is_active', p_active), p_correlation);
  return jsonb_build_object('ok', true, 'specification_id', p_specification_id, 'is_active', p_active);
end $$;

-- ---------------------------------------------------------------------------
-- Grants: callable by signed-in users only (no anon, no public).
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'wf_spec_read_gate()',
    'wf_set_spec_limit(uuid,text,text,numeric,numeric,uuid,text,uuid)',
    'wf_approve_spec_version(uuid,text,uuid)',
    'wf_list_specifications()',
    'wf_list_spec_versions(uuid)',
    'wf_list_spec_limits(uuid)',
    'wf_list_spec_regulatory_links(uuid)',
    'wf_list_regulatory_references()',
    'wf_link_spec_regulatory(uuid,uuid,text,uuid)',
    'wf_set_specification_active(uuid,boolean,text,uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
