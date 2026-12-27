-- 0009 Read policies for the remaining B1/B2 screens (DEC-37). SELECT only; writes stay denied.
-- Rules (DEC-35): audit trail and system-wide notifications are Super Administrator only;
-- notifications are otherwise the recipient's own; operational records need the view permission.
-- Scope enforcement (department, site, delegation) is NOT in these policies yet.

grant select on public.audit_events, public.notifications, public.documents, public.workflow_definitions,
  public.workflow_instances, public.workflow_tasks, public.deviations, public.quality_events,
  public.capa_actions, public.instruments, public.test_runs, public.certificates, public.test_results
  to authenticated;

create policy audit_events_read_superadmin on public.audit_events for select to authenticated
  using (public.has_role('SUPER_ADMIN'));

create policy notifications_read_own_or_superadmin on public.notifications for select to authenticated
  using (recipient_id = public.current_app_user_id() or public.has_role('SUPER_ADMIN'));

create policy documents_read_view on public.documents for select to authenticated using (public.has_perm('view'));
create policy workflow_definitions_read_view on public.workflow_definitions for select to authenticated using (public.has_perm('view'));
create policy workflow_instances_read_view on public.workflow_instances for select to authenticated using (public.has_perm('view'));
create policy workflow_tasks_read_view on public.workflow_tasks for select to authenticated using (public.has_perm('view'));
create policy deviations_read_view on public.deviations for select to authenticated using (public.has_perm('view'));
create policy quality_events_read_view on public.quality_events for select to authenticated using (public.has_perm('view'));
create policy capa_actions_read_view on public.capa_actions for select to authenticated using (public.has_perm('view'));
create policy instruments_read_view on public.instruments for select to authenticated using (public.has_perm('view'));
create policy test_runs_read_view on public.test_runs for select to authenticated using (public.has_perm('view'));
create policy certificates_read_view on public.certificates for select to authenticated using (public.has_perm('view'));
create policy test_results_read_view on public.test_results for select to authenticated using (public.has_perm('view'));
