-- 0008 Column review F1 (docs/architecture/COLUMN_REVIEW_PLAN.md): test_results.value was text.
-- Split into value_numeric (numeric) and value_text (text). Exactly one of them is set per result.
-- Qualifiers such as <LOQ, ND, > stay in `qualifier`; rounding and significant figures are a lab input (plan §5, pending).
-- Guard: refuses to run if rows exist, so no data is silently converted. Demo / synthetic only.
do $$
begin
  if exists (select 1 from public.test_results) then
    raise exception 'F1 guard: test_results has rows; write an explicit conversion first';
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'test_results' and column_name = 'value_numeric') then
    raise notice 'F1 already applied, skipping';
    return;
  end if;
  alter table public.test_results rename column value to value_text;
  alter table public.test_results add column value_numeric numeric;
  alter table public.test_results add constraint test_results_one_value_chk
    check ((value_numeric is null) <> (value_text is null));
end $$;
