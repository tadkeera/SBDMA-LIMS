-- 0019: closes the pre-existing read exposure of test_requests to ANALYST (Station 1C, owner decision).
-- Narrowing only: one policy is replaced. No grant changes, no write changes, no new tables.
-- Why: test_requests.requester_id is blinded from ANALYST (BR-15). ANALYST holds the view permission, so the
-- policy let ANALYST read requester_id. No baseline test or approved ANALYST page needs test_requests.
-- Consequence: the PG-SMP-REGISTER embedded request_no shows blank for ANALYST. The sample row itself is unaffected.
-- NOT changed here: samples read policy. Enforcing the assigned-only rule on samples would break T-RLS-03 and
-- smoke T-APP-09 (DEMO-S-0001 has no ANALYST assignment). It is logged as GAP-W1-ANALYST-SAMPLES-SCOPE,
-- mandatory before Wave 2 exit.

drop policy if exists test_requests_read_view on public.test_requests;
create policy test_requests_read_view on public.test_requests for select to authenticated
  using (public.has_perm('view') and not public.has_role('ANALYST'));
