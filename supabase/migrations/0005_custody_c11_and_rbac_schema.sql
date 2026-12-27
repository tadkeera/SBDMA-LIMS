-- 0005 Resolves C-11 (duplicate custody tables) and prepares RBAC storage.
-- Decision (agent, delegated; recorded as DEC-31): custody_events (Readiness §5.1) is the canonical table
-- because it has condition codes, seal status, locations and acknowledgements. MBS §10 name
-- chain_of_custody_events is kept as a read-only VIEW over it, so both names work.
-- Guard: the old table must be empty before it is dropped (it was empty when this ran).
do $$ begin
  if (select count(*) from public.chain_of_custody_events) > 0 then
    raise exception 'C-11: chain_of_custody_events has rows; migrate them before dropping';
  end if;
end $$;
drop table public.chain_of_custody_events;

create view public.chain_of_custody_events with (security_invoker = true) as
select
  c.id,
  c.sample_id,
  c.event_type,
  c.from_user_id as released_by,
  c.to_user_id as received_by,
  c.condition_code as condition,
  c.event_at_utc as "time",
  c.seal_status,
  c.reason_code,
  c.notes,
  c.acknowledged_at,
  c.created_at
from public.custody_events c;

-- RBAC: one row per (role, permission) with the scope text from the approved minimum matrix (MBS §10 RBAC)
alter table public.role_permissions add column if not exists scope_note text;
alter table public.role_permissions add constraint uq_role_permission unique (role_id, permission_id);
