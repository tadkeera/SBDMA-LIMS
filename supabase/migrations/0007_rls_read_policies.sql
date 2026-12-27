-- 0007 RLS read policies (Phase 7, DEC-33). Deny-by-default stays for every write.
-- Only SELECT is granted to the authenticated role, and only on tables the Phase 7 screens read.
-- Permission checks use SECURITY DEFINER helpers so policies do not recurse into RLS-protected tables.
-- Demo / synthetic data only.

-- 1. helpers ---------------------------------------------------------------
create or replace function public.current_app_user_id()
returns uuid language sql stable security definer set search_path = public, auth as $$
  select u.id from public.users u where u.auth_user_id = auth.uid()
$$;

create or replace function public.has_perm(p_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions pe on pe.id = rp.permission_id
    where ur.user_id = public.current_app_user_id()
      and pe.code = p_code
  )
$$;

create or replace function public.has_role(p_code text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = public.current_app_user_id()
      and r.code = p_code
  )
$$;

-- Session helpers for the web app: the caller sees only their own roles and permissions.
create or replace function public.my_roles()
returns setof text language sql stable security definer set search_path = public as $$
  select r.code from public.user_roles ur join public.roles r on r.id = ur.role_id
  where ur.user_id = public.current_app_user_id()
$$;

create or replace function public.my_permissions()
returns setof text language sql stable security definer set search_path = public as $$
  select distinct pe.code
  from public.user_roles ur
  join public.role_permissions rp on rp.role_id = ur.role_id
  join public.permissions pe on pe.id = rp.permission_id
  where ur.user_id = public.current_app_user_id()
$$;

revoke all on function public.current_app_user_id(), public.has_perm(text), public.has_role(text),
  public.my_roles(), public.my_permissions() from public, anon;
grant execute on function public.current_app_user_id(), public.has_perm(text), public.has_role(text),
  public.my_roles(), public.my_permissions() to authenticated;

-- 2. grants (SELECT only) --------------------------------------------------
grant select on public.users, public.user_roles, public.roles, public.permissions, public.role_permissions,
  public.samples, public.test_requests, public.products to authenticated;

-- 3. policies --------------------------------------------------------------
-- Own profile, or every profile for the Super Administrator (system administration, MBS §15.3).
create policy users_read_own_or_superadmin on public.users for select to authenticated
  using (auth_user_id = auth.uid() or public.has_role('SUPER_ADMIN'));

create policy user_roles_read_own_or_superadmin on public.user_roles for select to authenticated
  using (user_id = public.current_app_user_id() or public.has_role('SUPER_ADMIN'));

-- Role matrix is system administration: Super Administrator only.
create policy roles_read_superadmin on public.roles for select to authenticated
  using (public.has_role('SUPER_ADMIN'));
create policy permissions_read_superadmin on public.permissions for select to authenticated
  using (public.has_role('SUPER_ADMIN'));
create policy role_permissions_read_superadmin on public.role_permissions for select to authenticated
  using (public.has_role('SUPER_ADMIN'));

-- Operational records: any user holding the view permission (scope detail is applied by later phases).
create policy samples_read_view on public.samples for select to authenticated
  using (public.has_perm('view'));
create policy test_requests_read_view on public.test_requests for select to authenticated
  using (public.has_perm('view'));
create policy products_read_view on public.products for select to authenticated
  using (public.has_perm('view'));
