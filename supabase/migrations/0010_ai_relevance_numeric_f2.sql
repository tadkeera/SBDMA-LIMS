-- 0010 Column review F2 (docs/architecture/COLUMN_REVIEW_PLAN.md): ai_retrieval_citations.relevance_score was text.
-- Now numeric(5,4) with CHECK 0..1 (a relevance score is a number in that range). Guard: refuses if rows exist.
do $$
begin
  if exists (select 1 from public.ai_retrieval_citations) then
    raise exception 'F2 guard: ai_retrieval_citations has rows; convert them explicitly first';
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'ai_retrieval_citations'
               and column_name = 'relevance_score' and data_type = 'numeric') then
    raise notice 'F2 already applied, skipping';
    return;
  end if;
  alter table public.ai_retrieval_citations alter column relevance_score type numeric(5,4)
    using nullif(relevance_score, '')::numeric;
  alter table public.ai_retrieval_citations add constraint ai_citations_relevance_range_chk
    check (relevance_score is null or (relevance_score between 0 and 1));
end $$;
