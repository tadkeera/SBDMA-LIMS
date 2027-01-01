-- 0055: Wave 6 station 6A, batch 1 follow-up (owner-approved deviation, see DEC-103 in docs/PROJECT_DECISIONS.md).
-- Scope: revoke EXECUTE from PUBLIC and anon on the two SoD trigger functions created by 0049.
-- 0049 is NOT edited. No table, grant to authenticated, or policy changes. Trigger firing is unaffected.
-- Self-check: raises if any wf6/w6 function stays executable by anon (has_function_privilege includes PUBLIC grants).

revoke execute on function public.w6_forbid_self_approval_change() from public;
revoke execute on function public.w6_forbid_self_approval_change() from anon;
revoke execute on function public.w6_forbid_self_approval_test() from public;
revoke execute on function public.w6_forbid_self_approval_test() from anon;

do $$
declare
  v_bad integer;
begin
  select count(*) into v_bad
  from pg_proc p
  join pg_namespace ns on ns.oid = p.pronamespace
  where ns.nspname = 'public'
    and (p.proname like 'wf6\_%' escape '\'
         or p.proname like 'w6\_%' escape '\')
    and has_function_privilege('anon', p.oid, 'execute');
  if v_bad <> 0 then
    raise exception 'ANON_EXEC_REMAINS: % wf6/w6 functions still executable by anon (PUBLIC grants included)', v_bad;
  end if;
end $$;
