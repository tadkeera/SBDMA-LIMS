-- Migration 0047 · Station 5C-3 (DEC-98). Additive and surgical. Replaces two functions. No table grants.
-- 1. wf_record_document_review: an author cannot review their own version (GAP-5C2-SELF-REVIEW), SELF_REVIEW_FORBIDDEN (403).
-- 2. wf_list_documents: TRAINING_COORDINATOR may list documents (D-5C2-4, GAP-5C2-TRAINCO-DOCLIST).
--    wf_list_sop_assignments already accepts TRAINING_COORDINATOR (0045), so it is not changed.
-- Migrations 0001–0046 are not edited. EXECUTE stays with authenticated only (no PUBLIC, no anon).

create or replace function public.wf_list_documents()
returns table (id uuid, type text, title text, version_label text, status text, content_hash text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.wf_require_role(array['SUPER_ADMIN','QA_OFFICER','TECH_REVIEWER','AUDITOR','TRAINING_COORDINATOR']);
  return query select d.id, d.type, d.title, d.version_label, d.status, d.content_hash, d.created_at
                 from public.documents d order by d.created_at desc;
end $$;

create or replace function public.wf_record_document_review(p_version_id uuid, p_decision text, p_comment text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_author uuid;
begin
  perform public.wf_require_role(array['TECH_REVIEWER','QA_OFFICER']);
  select v.created_by into v_author from public.document_versions v where v.id = p_version_id;
  if not found then
    raise exception 'VERSION_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_author is not null and v_author = public.current_app_user_id() then
    raise exception 'SELF_REVIEW_FORBIDDEN: an author cannot review their own version' using errcode = '42501';
  end if;
  insert into public.document_reviews (version_id, decision, comment)
  values (p_version_id, p_decision, left(btrim(coalesce(p_comment, '')), 500))
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.wf_list_documents() from public, anon;
grant execute on function public.wf_list_documents() to authenticated;
revoke all on function public.wf_record_document_review(uuid, text, text) from public, anon;
grant execute on function public.wf_record_document_review(uuid, text, text) to authenticated;
