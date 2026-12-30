-- 0018: narrows the 0017 read policies after the Station 1C verification. Narrowing only.
-- No grant changes, no write changes, no new tables. T-DB-09 allow-list is unchanged by this migration.
-- Why:
--  * ANALYST holds the view permission, so the four management snapshot tables were readable by ANALYST
--    through PostgREST. The approved M01 workload page is not open to ANALYST. They are now refused at the database.
--  * AI_SERVICE also holds view, so it could read requesters and custody events. Those are now refused.
--    Reference lists (sites, departments, batches, units, locations, condition codes) stay open to view holders.
--    They contain no personal or sample-level data.

do $$
declare t text;
begin
  -- operational and sensitive tables: AI_SERVICE excluded
  foreach t in array array['sample_movements','sample_containers','sample_aliquots','test_assignments','custody_acknowledgements','oos_cases'] loop
    execute format('drop policy if exists %I on public.%I', t || '_read_view', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.has_perm(''view'') and not public.has_role(''AI_SERVICE''))', t || '_read_view', t);
  end loop;

  -- management snapshot tables: ANALYST and AI_SERVICE excluded
  foreach t in array array['analyst_capacity_snapshots','resource_status_snapshots','bottleneck_observations','calculation_versions'] loop
    execute format('drop policy if exists %I on public.%I', t || '_read_view', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.has_perm(''view'') and not public.has_role(''ANALYST'') and not public.has_role(''AI_SERVICE''))', t || '_read_view', t);
  end loop;
end $$;

-- requesters: identity hidden from ANALYST (BR-15) and from AI_SERVICE
drop policy if exists requesters_read_view on public.requesters;
create policy requesters_read_view on public.requesters for select to authenticated
  using (public.has_perm('view') and not public.has_role('ANALYST') and not public.has_role('AI_SERVICE'));

-- custody events: ANALYST sees own events only; AI_SERVICE sees none
drop policy if exists custody_events_read_view on public.custody_events;
create policy custody_events_read_view on public.custody_events for select to authenticated
  using (public.has_perm('view') and not public.has_role('AI_SERVICE') and (not public.has_role('ANALYST')
         or to_user_id = public.current_app_user_id() or from_user_id = public.current_app_user_id()));
