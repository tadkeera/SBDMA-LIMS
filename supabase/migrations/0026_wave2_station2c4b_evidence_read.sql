-- Migration 0026 (Station 2C-4b): read path for sample evidence. Closes GAP-W1-EVIDENCE-LIST.
--
-- Decision (owner, DEC-67): no direct SELECT grant on sample_evidence_links or documents for authenticated.
-- The list is read through wf_list_sample_evidence(), a SECURITY DEFINER function that applies the same
-- scope as the table policy (view permission, analyst_can_see_sample). The function refuses anon and
-- AI_SERVICE, and refuses an ANALYST for a sample outside the analyst's scope (FORBIDDEN_SCOPE).
-- It returns document metadata only; storage_key is not returned to the browser.

create or replace function public.wf_list_sample_evidence(p_sample_id uuid)
returns table (link_id uuid, document_id uuid, title text, status text, content_hash text, created_at timestamptz)
language plpgsql stable security definer set search_path = public
as $$
begin
  if public.current_app_user_id() is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if not public.has_perm('view') or public.has_role('AI_SERVICE') then
    raise exception 'FORBIDDEN_ROLE' using errcode = '42501';
  end if;
  if not exists (select 1 from public.samples s where s.id = p_sample_id) then
    raise exception 'SAMPLE_NOT_FOUND' using errcode = 'P0002';
  end if;
  if not public.analyst_can_see_sample(p_sample_id) then
    raise exception 'FORBIDDEN_SCOPE' using errcode = '42501';
  end if;
  return query
    select l.id, d.id, d.title, d.status, d.content_hash, d.created_at
    from public.sample_evidence_links l
    join public.documents d on d.id = l.document_id
    where l.sample_id = p_sample_id
    order by d.created_at, l.id;
end $$;

revoke all on function public.wf_list_sample_evidence(uuid) from public, anon;
grant execute on function public.wf_list_sample_evidence(uuid) to authenticated;
