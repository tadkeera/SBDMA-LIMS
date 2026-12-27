-- 0012 F4 (COLUMN_REVIEW_PLAN): samples.status restricted to the MBS V1.1 §15.4 Sample Lifecycle.
-- Source of the list: MBS §15.4 (not lab input). Spelling follows the MBS (Title_Case with underscores).
-- Other status columns with no MBS state list are recorded as gaps, not constrained (no invented states).
update public.samples set status = 'Received' where status = 'received';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'samples_status_chk') then
    alter table public.samples add constraint samples_status_chk check (status is null or status in (
      'Draft','Submitted','Received','Under_Accession','Accepted','Rejected','On_Hold','Registered',
      'In_Preparation','Assigned','In_Testing','Under_Technical_Review','Under_QA_Review','Approved',
      'CoA_Issued','Archived','Partially_Assigned','OOS_Hold','Cancelled','Reopened'));
  end if;
end $$;
