-- Wave 3 unified close: final privilege proof (owner directive 2026-12-31, GAP-3C5-PRIV-SET).
-- Read-only. Run against the live database. Output is saved next to this file.
-- List A: the 29 wave-3 tables must have 0 direct grants to PUBLIC, anon, authenticated.
-- List B: every public table that still has a direct grant to PUBLIC, anon or authenticated must be a baseline table (created in 0001) under RLS, or units_of_measure (SELECT only, F8).
with w3(t) as (select unnest(array['calculation_versions','capa_actions','deviations','documents','eln_entries','eln_entry_steps','inventory_transactions','investigation_actions','oos_cases','qc_runs','quality_events','reagent_lots','reagents','reference_standards','regulatory_references','regulatory_spec_links','run_documents','specification_limits','specification_versions','specifications','stability_chambers','stability_conditions','stability_protocols','stability_studies','stability_timepoints','standard_lots','test_definitions','test_results','test_runs'])),
A as (select w.t, to_regclass('public.'||w.t) is not null as exists_,
        (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace and n.nspname='public'
           cross join lateral aclexplode(coalesce(c.relacl, acldefault('r',c.relowner))) a
         where c.relname=w.t and (a.grantee=0 or a.grantee in (select oid from pg_roles where rolname in ('anon','authenticated')))) as direct_grants
      from w3 w)
select 'A_wave3_tables' as list, count(*) as tables, count(*) filter (where exists_) as existing, sum(direct_grants) as direct_grants from A
union all
select 'B_public_tables_with_direct_grant_to_anon_auth_public', count(distinct c.relname), null, count(*)
  from pg_class c join pg_namespace n on n.oid=c.relnamespace and n.nspname='public'
  cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid=a.grantee
 where c.relkind in ('r','p') and (a.grantee=0 or r.rolname in ('anon','authenticated'))
union all
select 'B_detail_rls_on', count(*) filter (where c.relrowsecurity), null, count(*) filter (where not c.relrowsecurity)
  from pg_class c join pg_namespace n on n.oid=c.relnamespace and n.nspname='public'
 where c.relkind in ('r','p') and c.relname in (
   select c2.relname from pg_class c2 join pg_namespace n2 on n2.oid=c2.relnamespace and n2.nspname='public'
     cross join lateral aclexplode(c2.relacl) a left join pg_roles r2 on r2.oid=a.grantee
    where c2.relkind in ('r','p') and (a.grantee=0 or r2.rolname in ('anon','authenticated')));
-- Detail of list B: table, grantee, privilege.
select c.relname as table_name, case when a.grantee=0 then 'PUBLIC' else r.rolname end as grantee,
       string_agg(a.privilege_type, ',' order by a.privilege_type) as privileges
  from pg_class c join pg_namespace n on n.oid=c.relnamespace and n.nspname='public'
  cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid=a.grantee
 where c.relkind in ('r','p') and (a.grantee=0 or r.rolname in ('anon','authenticated'))
 group by c.relname, a.grantee, r.rolname order by 1,2;
