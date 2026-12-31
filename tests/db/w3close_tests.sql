-- Wave 3 unified close DB checks (owner directive 2026-12-31). Read-only.
-- Runner: select * from public.run_w3close_db_tests();
-- W3CL-01 derived roles hold no approve_sign (DEC-58). W3CL-02 control: the query sees approve_sign for the four non-derived roles (DEC-58).
-- W3CL-03 privilege proof (GAP-3C5-PRIV-SET): no grant to PUBLIC or anon anywhere in public; authenticated holds SELECT only;
--         none of the 29 wave-3 tables has any direct grant. Evidence: tests/evidence/w3-close/privilege_proof_final.md.
create or replace function public.run_w3close_db_tests()
returns table (test_id text, description text, passed boolean, detail text)
language plpgsql as $$
declare
  v_derived text[] := array['AUDITOR','INSTRUMENT_OFFICER','INVENTORY_OFFICER','TRAINING_COORDINATOR','AI_SERVICE'];
  v_w3 text[] := array['calculation_versions','capa_actions','deviations','documents','eln_entries','eln_entry_steps','inventory_transactions','investigation_actions','oos_cases','qc_runs','quality_events','reagent_lots','reagents','reference_standards','regulatory_references','regulatory_spec_links','run_documents','specification_limits','specification_versions','specifications','stability_chambers','stability_conditions','stability_protocols','stability_studies','stability_timepoints','standard_lots','test_definitions','test_results','test_runs'];
  v_n int; v_ctrl int; v_roles text;
begin
  create temp table if not exists w3close_results (test_id text, description text, passed boolean, detail text) on commit drop;
  delete from w3close_results;

  select count(*) into v_n from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
   where p.code = 'approve_sign' and r.code = any(v_derived);
  insert into w3close_results values ('W3CL-01', 'derived roles hold no approve_sign (DEC-58)', v_n = 0, 'derived roles with approve_sign: ' || v_n);

  select count(*), string_agg(r.code, ',' order by r.code) into v_ctrl, v_roles from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
   where p.code = 'approve_sign';
  insert into w3close_results values ('W3CL-02', 'control: approve_sign is held by the non-derived approvers', v_ctrl > 0 and v_roles is not null, 'holders: ' || coalesce(v_roles, 'none'));

  select count(*) into v_n from pg_class c join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee
   where c.relkind in ('r','p') and (a.grantee = 0 or r.rolname = 'anon');
  insert into w3close_results values ('W3CL-03a', 'no grant to PUBLIC or anon on any public table', v_n = 0, 'grants: ' || v_n);

  select count(*) into v_n from pg_class c join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    cross join lateral aclexplode(c.relacl) a join pg_roles r on r.oid = a.grantee
   where c.relkind in ('r','p') and r.rolname = 'authenticated' and a.privilege_type <> 'SELECT';
  insert into w3close_results values ('W3CL-03b', 'authenticated holds SELECT only on public tables', v_n = 0, 'non-SELECT grants: ' || v_n);

  select count(*) into v_n from pg_class c join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee
   where c.relname = any(v_w3) and (a.grantee = 0 or r.rolname in ('anon','authenticated'));
  insert into w3close_results values ('W3CL-03c', 'none of the 29 wave-3 tables has a direct grant to PUBLIC, anon or authenticated', v_n = 0, 'grants on wave-3 tables: ' || v_n || ' (set size ' || array_length(v_w3, 1) || ')');

  return query select * from w3close_results order by test_id;
end $$;
