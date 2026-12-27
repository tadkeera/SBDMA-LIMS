-- 0006 RBAC seed: 13 roles (MBS §15.3 / role table), 9 permission actions (RBAC minimum matrix, MBS §10).
-- Source of each cell: docs/RBAC_MATRIX.md. Rule: no technical approval right by default for manager or system admin.
do $$ begin
  if exists (select 1 from public.roles where code = 'SUPER_ADMIN') then
    raise notice 'RBAC seed already applied, skipping';
    return;
  end if;

  insert into public.roles (code, name, description) values
    ('SUPER_ADMIN',          'Super Administrator',          'System administration, configuration and accounts. No scientific or result approval by default.'),
    ('LAB_DIRECTOR',         'Laboratory Director',          'Executive dashboard, performance and risk monitoring; approval only under an independent delegation.'),
    ('DEPT_MANAGER',         'Department Manager',           'Department queue, resource distribution, tasks and progress.'),
    ('RECEPTION_OFFICER',    'Sample Reception Officer',     'Requests, receipt, verification, acceptance or rejection, labels.'),
    ('ANALYST',              'Laboratory Analyst',           'Assigned tests, ELN/LES, result and file entry, deviations.'),
    ('TECH_REVIEWER',        'Technical Reviewer',           'Reviews calculations, raw data, QC, method, instrument and materials.'),
    ('QA_OFFICER',           'QA Officer',                   'OOS/OOT, investigations, deviations, CAPA, documents, quality review.'),
    ('AUTH_APPROVER',        'Authorized Approver',          'Approves results and certificates within the delegated scope after identity check.'),
    ('AUDITOR',              'Auditor',                      'Reads evidence, records and reports without changes.'),
    ('INSTRUMENT_OFFICER',   'Instrument Officer',           'Instruments, calibration, maintenance and qualification.'),
    ('INVENTORY_OFFICER',    'Inventory Officer',            'Inventory, batches, receipt, issue, hold and expiry.'),
    ('TRAINING_COORDINATOR', 'Training Coordinator',         'Training, competency and method authorization.'),
    ('AI_SERVICE',           'AI Assistant (service identity)', 'Reads only what the requesting user may read. Cannot approve or write critical data.');

  insert into public.permissions (code, resource, action, scope) values
    ('view',         'lims', 'view',         'per-role scope'),
    ('create',       'lims', 'create',       'per-role scope'),
    ('edit',         'lims', 'edit',         'per-role scope'),
    ('assign',       'lims', 'assign',       'per-role scope'),
    ('execute',      'lims', 'execute',      'per-role scope'),
    ('review',       'lims', 'review',       'per-role scope'),
    ('approve_sign', 'lims', 'approve_sign', 'delegated only'),
    ('export',       'lims', 'export',       'per-role scope'),
    ('admin',        'lims', 'admin',        'per-role scope');
end $$;

-- role x permission with the scope note from the matrix. Cells marked "—" in the matrix are not inserted.
-- Rows 1-8 come from the approved minimum matrix (MBS §10). Rows 9-13 are derived from the role descriptions
-- (MBS role table and task table) and are flagged in docs/RBAC_MATRIX.md for lab confirmation.
insert into public.role_permissions (role_id, permission_id, scope_note)
select r.id, p.id, v.scope
from (values
  -- RECEPTION_OFFICER (موظف الاستلام)
  ('RECEPTION_OFFICER','view','requests and samples'), ('RECEPTION_OFFICER','create','requests and receipt'),
  ('RECEPTION_OFFICER','edit','own drafts before close'), ('RECEPTION_OFFICER','export','per permission'),
  -- DEPT_MANAGER (منسق المختبر/القسم)
  ('DEPT_MANAGER','view','samples, tasks, resources'), ('DEPT_MANAGER','create','distribution and scheduling'),
  ('DEPT_MANAGER','edit','allowed operational data'), ('DEPT_MANAGER','assign','tests'),
  ('DEPT_MANAGER','export','department reports'), ('DEPT_MANAGER','admin','department setup by delegation'),
  -- ANALYST (المحلل)
  ('ANALYST','view','assigned tasks, methods, documents'), ('ANALYST','create','readings, results, notes'),
  ('ANALYST','edit','own drafts only'), ('ANALYST','execute','assigned tests only'), ('ANALYST','export','own task data'),
  -- TECH_REVIEWER (المراجع الفني)
  ('TECH_REVIEWER','view','raw data, results, QC'), ('TECH_REVIEWER','create','review comments'),
  ('TECH_REVIEWER','edit','cannot change analyst original entry'), ('TECH_REVIEWER','assign','return to analyst'),
  ('TECH_REVIEWER','review','technical review'), ('TECH_REVIEWER','approve_sign','separate delegation'),
  ('TECH_REVIEWER','export','technical reports'),
  -- QA_OFFICER (QA)
  ('QA_OFFICER','view','quality and audit records'), ('QA_OFFICER','create','investigation, deviation, CAPA'),
  ('QA_OFFICER','edit','quality records per workflow'), ('QA_OFFICER','review','QA review'),
  ('QA_OFFICER','approve_sign','QA approval per delegation'), ('QA_OFFICER','export','quality reports'),
  ('QA_OFFICER','admin','quality setup'),
  -- AUTH_APPROVER (المعتمد المخول)
  ('AUTH_APPROVER','view','final package'), ('AUTH_APPROVER','review','final review'),
  ('AUTH_APPROVER','approve_sign','approve or sign within delegation'), ('AUTH_APPROVER','export','CoA and reports'),
  -- SUPER_ADMIN (مسؤول النظام). approve_sign is NOT granted: no technical approval by default.
  ('SUPER_ADMIN','view','technical settings'), ('SUPER_ADMIN','create','technical setup'),
  ('SUPER_ADMIN','edit','technical setup'), ('SUPER_ADMIN','export','technical logs'), ('SUPER_ADMIN','admin','technical administration'),
  -- LAB_DIRECTOR (مدير المختبر)
  ('LAB_DIRECTOR','view','dashboards and reports'), ('LAB_DIRECTOR','create','administrative decisions'),
  ('LAB_DIRECTOR','edit','scoped settings by delegation'), ('LAB_DIRECTOR','assign','administrative direction'),
  ('LAB_DIRECTOR','review','supervision'), ('LAB_DIRECTOR','approve_sign','independent delegation only'),
  ('LAB_DIRECTOR','export','administrative reports'), ('LAB_DIRECTOR','admin','approve administrative settings'),
  -- Derived rows (flagged)
  ('AUDITOR','view','evidence, records, reports (read only)'), ('AUDITOR','export','reports allowed by scope'),
  ('INSTRUMENT_OFFICER','view','instruments'), ('INSTRUMENT_OFFICER','create','calibration and maintenance records'),
  ('INSTRUMENT_OFFICER','edit','instrument status and qualification within scope'), ('INSTRUMENT_OFFICER','export','instrument records'),
  ('INVENTORY_OFFICER','view','reagents, standards, batches'), ('INVENTORY_OFFICER','create','receipt and issue'),
  ('INVENTORY_OFFICER','edit','hold and expiry status'),
  ('TRAINING_COORDINATOR','view','training and competency'), ('TRAINING_COORDINATOR','create','training records'),
  ('TRAINING_COORDINATOR','edit','training records'), ('TRAINING_COORDINATOR','assign','method authorization (not result approval)'),
  ('AI_SERVICE','view','only what the requesting user may read')
) as v(role_code, perm_code, scope)
join public.roles r on r.code = v.role_code
join public.permissions p on p.code = v.perm_code
on conflict (role_id, permission_id) do nothing;
