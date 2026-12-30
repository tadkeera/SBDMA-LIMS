-- =============================================================================
-- 0024 Wave 2, Station 2C-2 (cumulative, additive, read-only functions)
-- Read RPCs for the M03 and M04 screens that have no SELECT grant to authenticated (DEC-67).
-- Each function checks the role itself (wf_require_role). T-DB-09 (40 tables, SELECT-only) is unchanged.
-- ANALYST is not listed in any of these functions (BR-15 blinding: no requester, batch or matrix view for ANALYST).
-- =============================================================================

-- PG-PRD-IMPORT (requesters and importers)
create or replace function public.wf_list_requesters()
returns table (id uuid, code text, name text, contact text, active boolean, version integer)
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER', 'LAB_DIRECTOR', 'AUDITOR']);
  return query select r.id, r.code, r.name, r.contact, r.active, r.version from public.requesters r order by r.code;
end $$;

-- PG-PRD-BATCH (batch register)
create or replace function public.wf_list_batches()
returns table (id uuid, product_id uuid, product_code text, batch_no text, mfg_date date, expiry_date date, version integer)
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['RECEPTION_OFFICER', 'DEPT_MANAGER', 'QA_OFFICER', 'TECH_REVIEWER',
                                       'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR']);
  return query
    select b.id, b.product_id, p.code, b.batch_no, b.mfg_date, b.expiry_date, b.version
      from public.batches b left join public.products p on p.id = b.product_id
     order by p.code, b.batch_no;
end $$;

-- PG-PRD-TEST-MATRIX (product to method version and spec version links)
create or replace function public.wf_list_matrix_links()
returns table (id uuid, product_id uuid, product_code text, test_method_version_id uuid, method_version_label text,
               method_approval_status text, specification_id uuid, spec_version_label text,
               spec_effective_from date, spec_effective_to date, spec_approved boolean,
               approval_status text, approved_by text, version integer)
language plpgsql stable security definer set search_path = public
as $$
begin
  perform public.wf_require_role(array['QA_OFFICER', 'DEPT_MANAGER', 'TECH_REVIEWER', 'AUTH_APPROVER',
                                       'RECEPTION_OFFICER', 'AUDITOR']);
  return query
    select l.id, l.product_id, p.code, l.test_method_version_id, mv.version_label, mv.approval_status,
           l.specification_id, sv.version_label, sv.effective_from, sv.effective_to,
           (sv.approved_by is not null and nullif(btrim(sv.approved_by), '') is not null) as spec_approved,
           l.approval_status, l.approved_by, l.version
      from public.regulatory_spec_links l
      left join public.products p on p.id = l.product_id
      left join public.method_versions mv on mv.id = l.test_method_version_id
      left join public.specification_versions sv on sv.id = l.specification_id
     order by p.code nulls last, mv.version_label nulls last;
end $$;

revoke all on function public.wf_list_requesters() from public, anon;
grant execute on function public.wf_list_requesters() to authenticated;
revoke all on function public.wf_list_batches() from public, anon;
grant execute on function public.wf_list_batches() to authenticated;
revoke all on function public.wf_list_matrix_links() from public, anon;
grant execute on function public.wf_list_matrix_links() to authenticated;
