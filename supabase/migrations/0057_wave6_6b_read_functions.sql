-- Migration 0057 (Wave 6, Station 6B, DEC-105). Cumulative. 0001-0056 are not modified.
-- Why: 6B needs three reads that no function exposed yet. The editions screen (M17), the change-review
-- list (M17) and the model registry (M18) could not be read by any role: no table grant, no policy, no function.
-- Zero new tables. Zero direct table grants (DEC-67). EXECUTE to authenticated only; no anon, no PUBLIC.
-- Each read is role-gated with wf_require_role (FORBIDDEN_ROLE, 42501) and changes nothing.

create or replace function public.wf6_list_regulatory_editions(p_source_id uuid default null)
returns setof public.regulatory_editions
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','AUDITOR','LAB_DIRECTOR','TECH_REVIEWER','DEPT_MANAGER','SUPER_ADMIN']);
  return query select e.* from public.regulatory_editions e
    where p_source_id is null or e.source_id = p_source_id
    order by e.created_at, e.id;
end $$;

create or replace function public.wf6_list_regulatory_reviews(p_edition_id uuid default null)
returns setof public.regulatory_change_reviews
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','AUDITOR','LAB_DIRECTOR','TECH_REVIEWER','DEPT_MANAGER','SUPER_ADMIN']);
  return query select r.* from public.regulatory_change_reviews r
    where p_edition_id is null or r.edition_id = p_edition_id
    order by r.created_at, r.id;
end $$;

create or replace function public.wf6_ai_list_models(p_limit integer default 100)
returns setof public.ai_model_registry
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['QA_OFFICER','SUPER_ADMIN','AUDITOR','LAB_DIRECTOR']);
  return query select m.* from public.ai_model_registry m
    order by m.created_at, m.id
    limit greatest(1, least(coalesce(p_limit, 100), 500));
end $$;

-- Grants: EXECUTE to authenticated only.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('wf6_list_regulatory_editions', 'wf6_list_regulatory_reviews', 'wf6_ai_list_models') loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('revoke all on function %s from anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;

-- Self-check: 3 functions present, none executable by anon, all executable by authenticated, no table grants added.
do $$
declare v_fn integer; v_anon integer; v_auth integer; v_direct integer;
begin
  select count(*) into v_fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('wf6_list_regulatory_editions', 'wf6_list_regulatory_reviews', 'wf6_ai_list_models');
  if v_fn <> 3 then raise exception 'READ_FUNCTION_COUNT %', v_fn using errcode = 'P0001'; end if;
  select count(*) into v_anon from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('wf6_list_regulatory_editions', 'wf6_list_regulatory_reviews', 'wf6_ai_list_models')
     and has_function_privilege('anon', p.oid, 'execute');
  if v_anon <> 0 then raise exception 'ANON_EXEC_REMAINS %', v_anon using errcode = 'P0001'; end if;
  select count(*) into v_auth from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('wf6_list_regulatory_editions', 'wf6_list_regulatory_reviews', 'wf6_ai_list_models')
     and has_function_privilege('authenticated', p.oid, 'execute');
  if v_auth <> 3 then raise exception 'AUTH_EXEC_MISSING %', v_auth using errcode = 'P0001'; end if;
  select count(*) into v_direct from information_schema.role_table_grants g
   where g.table_schema = 'public' and g.grantee in ('PUBLIC', 'anon', 'authenticated')
     and g.table_name in ('regulatory_editions', 'regulatory_change_reviews', 'ai_model_registry');
  if v_direct <> 0 then raise exception 'DIRECT_GRANTS_PRESENT %', v_direct using errcode = 'P0001'; end if;
end $$;
