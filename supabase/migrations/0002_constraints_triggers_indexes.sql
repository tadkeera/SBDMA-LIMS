-- 0002 constraints, triggers, indexes (Phase 6, MBS §10.3 and §10.4)
-- Optimistic locking: every update increments version and refreshes updated_at.
create or replace function public.set_row_meta() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.version := old.version + 1;
  return new;
end $$;

do $$ declare r record; begin
  for r in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'version' loop
    execute format('drop trigger if exists trg_row_meta on public.%I', r.table_name);
    execute format('create trigger trg_row_meta before update on public.%I for each row execute function public.set_row_meta()', r.table_name);
  end loop;
end $$;

-- Append-only tables: no UPDATE or DELETE, corrections are new linked rows (DEC-14, ADR-008).
create or replace function public.forbid_mutation() returns trigger language plpgsql as $$
begin
  raise exception 'append-only table %: % is not allowed', tg_table_name, tg_op using errcode = 'check_violation';
end $$;

do $$ declare t text; begin
  foreach t in array array['audit_events','chain_of_custody_events','custody_events','custody_acknowledgements',
                           'ai_policy_events','sync_audit_events'] loop
    execute format('drop trigger if exists trg_append_only on public.%I', t);
    execute format('create trigger trg_append_only before update or delete on public.%I for each row execute function public.forbid_mutation()', t);
  end loop;
end $$;

-- Non-negative quantities and durations (MBS §10.3 CHECK rule)
do $$ declare r record; begin
  for r in select table_name, column_name from information_schema.columns
           where table_schema = 'public' and column_name in ('quantity','available_minutes','assigned_minutes','usage_count','retry_count') loop
    execute format('alter table public.%I drop constraint if exists %I', r.table_name, 'ck_' || r.table_name || '_' || r.column_name || '_nonneg');
    execute format('alter table public.%I add constraint %I check (%I >= 0)', r.table_name, 'ck_' || r.table_name || '_' || r.column_name || '_nonneg', r.column_name);
  end loop;
end $$;

-- Logical date ranges
do $$ declare r record; begin
  for r in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'effective_to' loop
    if exists (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=r.table_name and c.column_name='effective_from') then
      execute format('alter table public.%I add constraint %I check (effective_to is null or effective_from is null or effective_to >= effective_from)', r.table_name, 'ck_' || r.table_name || '_effective_range');
    end if;
  end loop;
end $$;
alter table public.batches add constraint ck_batches_expiry_after_mfg check (expiry_date is null or mfg_date is null or expiry_date >= mfg_date);

-- Idempotency: a queued offline operation is applied at most once (Readiness §5.4)
alter table public.sync_queue_items add constraint uq_sync_queue_idempotency unique (idempotency_key);

-- Link application users to Supabase Auth identities (ADR-003 Auth Adapter, Demo implementation)
alter table public.users add column if not exists auth_user_id uuid unique references auth.users(id) on delete restrict;

-- Indexes: every *_id foreign key column, plus status, created_at, due_at (MBS §10.3)
do $$ declare r record; begin
  for r in select c.table_name, c.column_name from information_schema.columns c
           where c.table_schema = 'public' and (c.column_name like '%\_id' or c.column_name in ('status','created_at','due_at','sample_id','batch_id','department_id')) and c.column_name <> 'id' loop
    execute format('create index if not exists %I on public.%I (%I)', 'ix_' || r.table_name || '_' || r.column_name, r.table_name, r.column_name);
  end loop;
end $$;
