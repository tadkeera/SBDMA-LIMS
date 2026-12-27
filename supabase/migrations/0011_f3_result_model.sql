-- 0011 F3 result model. Source: docs/LAB_REVIEW_REQUEST.md and SBDMA-LIMS-LAB-REV-001 (PROPOSED).
-- Status: structure applied for the Demo. Lab confirmation of result types, precision, rounding and LIST values is
-- still OPEN (DEC-36). Demo values below are labelled DEMO-PROPOSED and are NOT lab answers. Synthetic data only (DEC-07).
-- Reuses existing units_of_measure, test_definitions, test_results, audit_events (no new units table).
-- decimal_places stays NULL until the lab configures it; a NUMERIC value without it is rejected.
-- Demo / synthetic only.

-- 1. units_of_measure: additive fields from the proposed units structure
alter table public.units_of_measure
  add column if not exists name_ar text,
  add column if not exists symbol text,
  add column if not exists is_active boolean not null default true;

-- 2. test_definitions: result type and precision configuration
update public.test_definitions set result_type = upper(result_type) where result_type is not null;  -- demo data: 'numeric' -> 'NUMERIC'
alter table public.test_definitions
  add column if not exists decimal_places integer,
  add column if not exists rounding_rule text;   -- rule name only; no default invented (PENDING LAB)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'test_definitions_result_type_chk') then
    alter table public.test_definitions add constraint test_definitions_result_type_chk
      check (result_type is null or result_type in ('NUMERIC','TEXT','PASS_FAIL','LIST'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'test_definitions_decimal_places_chk') then
    alter table public.test_definitions add constraint test_definitions_decimal_places_chk
      check (decimal_places is null or decimal_places >= 0);
  end if;
end $$;

-- 3. result_list_values: configurable LIST values, versioned (PENDING LAB)
create table if not exists public.result_list_values (
  id uuid primary key default gen_random_uuid(),
  test_definition_id uuid not null references public.test_definitions(id) on delete restrict,
  value_code text not null,
  label_en text,
  label_ar text,
  is_active boolean not null default true,
  version_no integer not null default 1,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1,
  constraint result_list_values_uniq unique (test_definition_id, value_code, version_no)
);
alter table public.result_list_values enable row level security;
create trigger trg_row_meta before update on public.result_list_values
  for each row execute function public.set_row_meta();
-- no grant to authenticated: result_list_values is not on the Phase 7 read allow-list (T-DB-09, 21 tables).
create policy result_list_values_read_view on public.result_list_values for select to authenticated
  using (public.has_perm('view'));

-- 4. test_results: link to definition and unit; reporting limit; drop uncontrolled unit text
alter table public.test_results
  add column if not exists test_definition_id uuid references public.test_definitions(id) on delete restrict,
  add column if not exists unit_id uuid references public.units_of_measure(id) on delete restrict,
  add column if not exists reporting_limit numeric;
do $$ begin
  if exists (select 1 from public.test_results where unit is not null) then
    raise exception 'F3 guard: test_results.unit has values; convert to unit_id first';
  end if;
end $$;
alter table public.test_results drop column if exists unit;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'test_results_reporting_limit_chk') then
    alter table public.test_results add constraint test_results_reporting_limit_chk
      check (reporting_limit is null or reporting_limit >= 0);
  end if;
end $$;
-- Value shape: one numeric OR one text, or no value only for ND / LOQ (never stored as zero).
alter table public.test_results drop constraint if exists test_results_one_value_chk;
alter table public.test_results drop constraint if exists test_results_value_shape_chk;
alter table public.test_results add constraint test_results_value_shape_chk check (
  (value_numeric is null) <> (value_text is null)
  or (value_numeric is null and value_text is null and qualifier in ('ND','LOQ')));

-- 5. validation by result type (PENDING LAB for the PASS/FAIL set and ND/LOQ meaning)
create or replace function public.test_results_validate()
returns trigger language plpgsql as $$
declare d public.test_definitions%rowtype;
begin
  if new.test_definition_id is null then
    raise exception 'F3: test_definition_id is required';
  end if;
  select * into d from public.test_definitions where id = new.test_definition_id;
  if d.result_type is null then
    raise exception 'F3: result type is not configured for this test parameter';
  end if;
  if new.qualifier is not null and new.qualifier not in ('<','>','ND','LOQ') then
    raise exception 'F3: qualifier % is not allowed', new.qualifier;
  end if;
  if d.result_type = 'NUMERIC' then
    if new.value_text is not null then raise exception 'F3: NUMERIC result cannot carry text'; end if;
    if new.value_numeric is null and coalesce(new.qualifier,'') not in ('ND','LOQ') then
      raise exception 'F3: NUMERIC result needs a numeric value';
    end if;
    if new.value_numeric is not null and d.decimal_places is null then
      raise exception 'F3: precision is not configured for this parameter (lab input pending)';
    end if;
    if d.unit_id is not null and new.unit_id is distinct from d.unit_id then
      raise exception 'F3: unit does not match the parameter unit';
    end if;
    if d.unit_id is null and new.unit_id is not null then
      raise exception 'F3: parameter has no unit configured';
    end if;
  elsif d.result_type in ('TEXT','PASS_FAIL','LIST') then
    if new.value_numeric is not null or new.value_text is null or new.qualifier is not null then
      raise exception 'F3: % result needs text only and no qualifier', d.result_type;
    end if;
    if d.result_type = 'PASS_FAIL' and new.value_text not in ('PASS','FAIL') then
      raise exception 'F3: PASS_FAIL value must be PASS or FAIL';
    end if;
    if d.result_type = 'LIST' and not exists (
         select 1 from public.result_list_values l
          where l.test_definition_id = d.id and l.value_code = new.value_text and l.is_active) then
      raise exception 'F3: value % is not in the configured list', new.value_text;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists test_results_validate on public.test_results;
create trigger test_results_validate before insert or update on public.test_results
  for each row execute function public.test_results_validate();

-- 6. generic audit row for changes (append to audit_events; hash of new row, old row kept as text)
create or replace function public.audit_row_change()
returns trigger language plpgsql security definer set search_path = public, auth as $$
begin
  insert into public.audit_events (actor, action, entity, before, after_hash, reason, occurred_at)
  values (coalesce(auth.uid()::text, 'system'), tg_op, tg_table_name || ':' || coalesce(new.id, old.id)::text,
          case when tg_op = 'UPDATE' then to_jsonb(old)::text end,
          md5(coalesce(to_jsonb(new)::text, '')), null, now());
  return null;
end $$;
drop trigger if exists test_results_audit on public.test_results;
create trigger test_results_audit after insert or update on public.test_results
  for each row execute function public.audit_row_change();

-- 7. helpers: rounding is for DISPLAY only; limits compare the ORIGINAL value
create or replace function public.result_display_value(p_value numeric, p_decimal_places integer)
returns numeric language sql immutable as $$
  select case when p_value is null or p_decimal_places is null then null else round(p_value, p_decimal_places) end
$$;
create or replace function public.within_limits(p_value numeric, p_lower numeric, p_upper numeric)
returns boolean language sql immutable as $$
  select (p_lower is null or p_value >= p_lower) and (p_upper is null or p_value <= p_upper)
$$;

-- 8. result_list_values: no change without audit (version + audit row)
drop trigger if exists result_list_values_audit on public.result_list_values;
create trigger result_list_values_audit after insert or update on public.result_list_values
  for each row execute function public.audit_row_change();

-- 9. DEMO-PROPOSED configuration (synthetic; not lab-confirmed; DEC-36 OPEN)
update public.test_definitions
   set decimal_places = 2,
       rounding_rule = 'DEMO-PROPOSED: half-up, pending lab'
 where code = 'DEMO-TST-ASSAY' and decimal_places is null;

insert into public.test_definitions (code, name, department_id, result_type, unit_id)
select 'DEMO-TST-PASSFAIL', 'Identity check (SIMULATED)', d.id, 'PASS_FAIL', null
  from public.departments d where d.code = 'DEMO-MICRO'
   and not exists (select 1 from public.test_definitions x where x.code = 'DEMO-TST-PASSFAIL');

insert into public.test_definitions (code, name, department_id, result_type, unit_id)
select 'DEMO-TST-TEXT', 'Appearance (SIMULATED)', d.id, 'TEXT', null
  from public.departments d where d.code = 'DEMO-QC'
   and not exists (select 1 from public.test_definitions x where x.code = 'DEMO-TST-TEXT');

insert into public.test_definitions (code, name, department_id, result_type, unit_id)
select 'DEMO-TST-LIST', 'Colour grade (SIMULATED)', d.id, 'LIST', null
  from public.departments d where d.code = 'DEMO-QC'
   and not exists (select 1 from public.test_definitions x where x.code = 'DEMO-TST-LIST');

insert into public.result_list_values (test_definition_id, value_code, label_en, label_ar)
select t.id, v.code, v.en, v.ar
  from public.test_definitions t
  cross join (values ('DEMO-GRADE-A','Grade A (SIMULATED)','الدرجة أ (محاكاة)'),
                     ('DEMO-GRADE-B','Grade B (SIMULATED)','الدرجة ب (محاكاة)'),
                     ('DEMO-GRADE-C','Grade C (SIMULATED)','الدرجة ج (محاكاة)')) v(code,en,ar)
 where t.code = 'DEMO-TST-LIST'
   and not exists (select 1 from public.result_list_values l where l.test_definition_id = t.id and l.value_code = v.code);
