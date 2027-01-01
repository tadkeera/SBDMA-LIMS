-- 0043 Wave 4, Station 4C-1 (DEC-87). Read functions for the M11 review screens (GAP-W4-REVIEW-INBOX).
-- Additive. Does not edit 0001..0042. Dry run first (BEGIN ... ROLLBACK), then live apply (logged).
-- Roles: TECH_REVIEWER, QA_OFFICER, AUTH_APPROVER, LAB_DIRECTOR, AUDITOR, DEPT_MANAGER (read; DEPT_MANAGER also
-- requests technical review in the UI). SUPER_ADMIN, ANALYST, TRAINING_COORDINATOR and derived roles are not listed
-- (BR-11, BR-15, DEC-58). Reads go through security definer functions (DEC-67): no table privilege is granted.
-- Reads only: no write, no status change, no e-signature.

-- Queue: samples in a review stage, with one stage label per sample.
--   REQUEST  = testing complete, technical review not yet requested
--   TECH     = Under_Technical_Review
--   QA       = Under_QA_Review, QA approvals incomplete
--   APPROVAL = Under_QA_Review, all latest results have APPROVED_QA (waiting for final approval)
create or replace function public.wf_list_review_queue()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.wf_require_role(array['TECH_REVIEWER', 'QA_OFFICER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR', 'DEPT_MANAGER']);
  return coalesce((
    select jsonb_agg(x order by x.sample_no) from (
      select s.id as sample_id, s.sample_no, s.status as sample_status,
             case
               when s.status in ('Assigned', 'In_Testing', 'Reopened')
                    and exists (select 1 from public.wf4_latest_results(s.id))
                    and not public.wf4_assignments_incomplete(s.id) then 'REQUEST'
               when s.status = 'Under_Technical_Review' then 'TECH'
               when s.status = 'Under_QA_Review' and public.wf4_all_latest_have(s.id, 'APPROVED_QA') then 'APPROVAL'
               when s.status = 'Under_QA_Review' then 'QA'
             end as stage,
             public.wf4_sample_open_oos(s.id) as open_oos,
             (select count(*) from public.wf4_latest_results(s.id)) as results_total
        from public.samples s
       where s.status in ('Assigned', 'In_Testing', 'Reopened', 'Under_Technical_Review', 'Under_QA_Review')
    ) x
    where x.stage is not null
  ), '[]'::jsonb);
end $$;

-- One sample: header, latest results with their review state, every result version (AT-10 history) and the reviews.
-- Reviewer names come from users.display_name. The caller's own work is flagged (created_by_me, reviewed_by_me) so the
-- UI can hide actions that the database would refuse (AT-09). The database still enforces every rule.
create or replace function public.wf_get_sample_review(p_sample_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s public.samples; uid uuid := public.current_app_user_id();
begin
  perform public.wf_require_role(array['TECH_REVIEWER', 'QA_OFFICER', 'AUTH_APPROVER', 'LAB_DIRECTOR', 'AUDITOR', 'DEPT_MANAGER']);
  select * into s from public.samples where id = p_sample_id;
  if not found then raise exception 'NOT_FOUND:sample' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'sample', jsonb_build_object('sample_id', s.id, 'sample_no', s.sample_no, 'status', s.status,
                                 'open_oos', public.wf4_sample_open_oos(s.id), 'version', s.version),
    'results', coalesce((
      select jsonb_agg(jsonb_build_object(
          'result_id', lr.id, 'test_code', td.code, 'test_name', td.name, 'parameter', lr.parameter,
          'value_display', lr.result_display_value, 'value_numeric', lr.value_numeric, 'value_text', lr.value_text,
          'version_no', coalesce(lr.version_no, 1), 'created_by_me', lr.created_by = uid,
          'approved_tech', exists (select 1 from public.result_reviews rv where rv.result_id = lr.id and rv.decision = 'APPROVED_TECH'),
          'approved_qa', exists (select 1 from public.result_reviews rv where rv.result_id = lr.id and rv.decision = 'APPROVED_QA'),
          'approved_final', exists (select 1 from public.result_reviews rv where rv.result_id = lr.id and rv.decision = 'APPROVED_FINAL'),
          'reviewed_by_me', exists (select 1 from public.result_reviews rv where rv.result_id = lr.id and rv.reviewer_id = uid)
        ) order by td.code, lr.parameter)
        from public.wf4_latest_results(s.id) lr
        left join public.test_definitions td on td.id = lr.test_definition_id
    ), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
          'result_id', h.id, 'test_code', h.test_code, 'parameter', h.parameter, 'version_no', h.version_no,
          'value_display', h.result_display_value, 'created_at', h.created_at) order by h.test_code, h.parameter, h.version_no)
        from (
          select r.id, td.code as test_code, r.parameter, coalesce(r.version_no, 1) as version_no,
                 r.result_display_value, r.created_at
            from public.test_results r
            join public.test_runs run on run.id = r.run_id
            join public.test_assignments ta on ta.id = run.assignment_id
            left join public.test_definitions td on td.id = r.test_definition_id
           where ta.sample_id = s.id
        ) h
    ), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
          'review_id', rv.id, 'result_id', rv.result_id, 'review_type', rv.review_type, 'decision', rv.decision,
          'comments', rv.comments, 'signed_at', rv.signed_at, 'result_version', rv.result_version,
          'signature_id', rv.signature_id, 'reviewer_name', coalesce(u.display_name, u.username)) order by rv.signed_at)
        from public.result_reviews rv
        join public.users u on u.id = rv.reviewer_id
       where rv.result_id in (
         select r.id from public.test_results r
           join public.test_runs run on run.id = r.run_id
           join public.test_assignments ta on ta.id = run.assignment_id
          where ta.sample_id = s.id)
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.wf_list_review_queue() from public, anon;
revoke all on function public.wf_get_sample_review(uuid) from public, anon;
grant execute on function public.wf_list_review_queue() to authenticated;
grant execute on function public.wf_get_sample_review(uuid) to authenticated;
