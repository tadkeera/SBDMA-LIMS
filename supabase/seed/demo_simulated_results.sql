-- SIMULATED demo results for the Demo screens only (DEC-07: synthetic data).
-- NOT lab results. Not reviewed, not approved, not signed. Parameters are labelled SIMULATED.
-- Run once on the Demo database; re-run is guarded by the NOT EXISTS checks.
insert into public.test_results (parameter, test_definition_id, unit_id, value_numeric, entered_by)
select 'SIMULATED: DEMO-TST-ASSAY', t.id, t.unit_id, 98.40, 'SIMULATED-DEMO'
  from public.test_definitions t
 where t.code = 'DEMO-TST-ASSAY'
   and not exists (select 1 from public.test_results r where r.parameter = 'SIMULATED: DEMO-TST-ASSAY');

insert into public.test_results (parameter, test_definition_id, value_text, entered_by)
select 'SIMULATED: DEMO-TST-PASSFAIL', t.id, 'PASS', 'SIMULATED-DEMO'
  from public.test_definitions t
 where t.code = 'DEMO-TST-PASSFAIL'
   and not exists (select 1 from public.test_results r where r.parameter = 'SIMULATED: DEMO-TST-PASSFAIL');

insert into public.test_results (parameter, test_definition_id, value_text, entered_by)
select 'SIMULATED: DEMO-TST-TEXT', t.id, 'Clear (SIMULATED)', 'SIMULATED-DEMO'
  from public.test_definitions t
 where t.code = 'DEMO-TST-TEXT'
   and not exists (select 1 from public.test_results r where r.parameter = 'SIMULATED: DEMO-TST-TEXT');

insert into public.test_results (parameter, test_definition_id, value_text, entered_by)
select 'SIMULATED: DEMO-TST-LIST', t.id, 'DEMO-GRADE-A', 'SIMULATED-DEMO'
  from public.test_definitions t
 where t.code = 'DEMO-TST-LIST'
   and not exists (select 1 from public.test_results r where r.parameter = 'SIMULATED: DEMO-TST-LIST');
