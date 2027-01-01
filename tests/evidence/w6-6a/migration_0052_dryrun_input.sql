BEGIN;
-- Migration 0052 (Wave 6, Station 6A, DEC-102 owner decision). Cumulative; 0001-0051 are not modified.
-- Defect: regulatory_editions.source_id referenced ai_sources(id) (created in 0001), so no regulatory edition
-- could reference a regulatory source. Owner chose: repoint the FK to regulatory_sources(id).
-- Fail-closed: refuses to run if the table already holds rows (the FK would otherwise be unverified).
do $$
begin
  if exists (select 1 from public.regulatory_editions) then
    raise exception 'FK_REPOINT_REFUSED_TABLE_NOT_EMPTY' using errcode = 'check_violation';
  end if;
end $$;

alter table public.regulatory_editions drop constraint regulatory_editions_source_id_fkey;
alter table public.regulatory_editions add constraint regulatory_editions_source_id_fkey
  foreign key (source_id) references public.regulatory_sources (id) on delete restrict;
select jsonb_build_object(
 'fk_target', (select confrelid::regclass::text from pg_constraint where conname='regulatory_editions_source_id_fkey'),
 'fk_count', (select count(*) from pg_constraint where conrelid='public.regulatory_editions'::regclass and contype='f')
) as post_check;
ROLLBACK;
