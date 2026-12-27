-- 0013 F7 (precision) and F8 (units as reference, COLUMN_REVIEW_PLAN). Decisions: DEC-46 (F7), DEC-47 (F8).
-- F7: only resource_status_snapshots.utilization_pct gets a bounded type. Its meaning fixes the range (percent 0..100).
--     The other 9 unbounded numeric columns need lab unit tables (PENDING LAB) and are NOT changed here.
-- F8: text unit columns become FK to units_of_measure (existing reference table; no new units table).
--     Both target tables have no rows; the guard stops the migration if that changes.

alter table public.resource_status_snapshots
  alter column utilization_pct type numeric(5,2) using utilization_pct::numeric(5,2);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'resource_status_snapshots_utilization_chk') then
    alter table public.resource_status_snapshots add constraint resource_status_snapshots_utilization_chk
      check (utilization_pct is null or utilization_pct between 0 and 100);
  end if;
end $$;

do $$ begin
  if exists (select 1 from public.sample_containers where unit is not null)
     or exists (select 1 from public.specification_limits where unit is not null) then
    raise exception 'F8 guard: unit text has values; convert to unit_id first';
  end if;
end $$;

alter table public.sample_containers
  add column if not exists unit_id uuid references public.units_of_measure(id) on delete restrict;
alter table public.sample_containers drop column if exists unit;

alter table public.specification_limits
  add column if not exists unit_id uuid references public.units_of_measure(id) on delete restrict;
alter table public.specification_limits drop column if exists unit;
