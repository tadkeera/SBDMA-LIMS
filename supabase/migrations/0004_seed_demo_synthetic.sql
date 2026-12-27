-- 0004 synthetic Demo seed (DEC-07: every record labelled DEMO / SIMULATED; no real data)
do $$ begin
  if exists (select 1 from public.organizations where code = 'DEMO-ORG') then
    raise notice 'seed already applied, skipping';
    return;
  end if;

  insert into public.organizations (code, name_ar, name_en, status)
  values ('DEMO-ORG', 'منظمة تجريبية (محاكاة)', 'SBDMA Demo Organization (SIMULATED)', 'active');

  insert into public.sites (organization_id, code, name, timezone)
  select o.id, 'DEMO-SITE-01', 'Demo Site (SIMULATED)', 'Asia/Aden' from public.organizations o where o.code = 'DEMO-ORG';

  insert into public.departments (site_id, code, name)
  select s.id, v.code, v.name from public.sites s
  cross join (values ('DEMO-QC', 'Quality Control (SIMULATED)'), ('DEMO-MICRO', 'Microbiology (SIMULATED)')) as v(code, name)
  where s.code = 'DEMO-SITE-01';

  insert into public.units_of_measure (code, name, dimension)
  values ('mg', 'milligram', 'mass'), ('pct', 'percent', 'ratio');

  insert into public.requesters (code, name, contact)
  values ('DEMO-REQ-01', 'Demo Requester (SIMULATED)', 'demo@example.invalid');

  insert into public.products (code, name, dosage_form, strength)
  values ('DEMO-PRD-01', 'Demo Tablet A (SIMULATED)', 'tablet', '500 mg');

  insert into public.batches (product_id, batch_no, mfg_date, expiry_date)
  select p.id, 'DEMO-B-001', date '2026-01-01', date '2028-01-01' from public.products p where p.code = 'DEMO-PRD-01';

  insert into public.test_definitions (code, name, department_id, result_type, unit_id)
  select 'DEMO-TST-ASSAY', 'Assay (SIMULATED)', d.id, 'numeric', u.id
  from public.departments d, public.units_of_measure u
  where d.code = 'DEMO-QC' and u.code = 'pct';

  insert into public.test_requests (request_no, requester_id, reason, status)
  select 'DEMO-REQ-0001', r.id, 'Routine release test (SIMULATED)', 'submitted' from public.requesters r where r.code = 'DEMO-REQ-01';

  insert into public.samples (sample_no, request_id, type, product_id, batch_id, status)
  select 'DEMO-S-0001', t.id, 'finished product', p.id, b.id, 'received'
  from public.test_requests t, public.products p, public.batches b
  where t.request_no = 'DEMO-REQ-0001' and p.code = 'DEMO-PRD-01' and b.batch_no = 'DEMO-B-001';

  insert into public.users (username, display_name, status)
  values ('demo.analyst', 'Demo Analyst (SIMULATED)', 'active'),
         ('demo.qa', 'Demo QA Officer (SIMULATED)', 'active');
end $$;
