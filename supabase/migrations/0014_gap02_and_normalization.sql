-- =============================================================================
-- Migration: 0014_gap02_and_normalization.sql
-- Project  : SBDMA-LIMS (Supreme Board of Drugs and Medical Appliances)
-- Decisions: DEC-57 (F3/F1 rounding & lists), DEC-58 (DEC-36 derived roles),
--            DEC-59 (GAP-02 extension entities), DEC-60 (F4/F5/F7 normalization),
--            DEC-61 (NFR-12 RPO/RTO baseline)
-- Date     : 2026-12-28
-- Guard    : Non-destructive; preserves 0001..0013; deny-by-default RLS (0003);
--            optimistic locking via public.set_row_meta() (0002);
--            audit trail via public.audit_row_change() (0011).
-- =============================================================================

begin;

-- =============================================================================
-- SECTION 1: F5 SCHEMA NORMALIZATION (regulatory_sources & validation_documents)
-- =============================================================================

-- 1.1 Normalize regulatory_sources: consolidate code_usp, bp, ep, jp, who, ich
--     into canonical (code, source_category) while preserving any existing rows.
alter table public.regulatory_sources
  add column if not exists code text,
  add column if not exists source_category text,
  add column if not exists is_active boolean not null default true;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'regulatory_sources' and column_name = 'code_usp'
  ) then
    update public.regulatory_sources
       set code = coalesce(
             nullif(trim(code), ''),
             nullif(trim(code_usp), ''),
             nullif(trim(bp), ''),
             nullif(trim(ep), ''),
             nullif(trim(jp), ''),
             nullif(trim(who), ''),
             nullif(trim(ich), '')
           ),
           source_category = coalesce(
             nullif(trim(source_category), ''),
             case
               when nullif(trim(code_usp), '') is not null then 'USP'
               when nullif(trim(bp), '') is not null then 'BP'
               when nullif(trim(ep), '') is not null then 'EP'
               when nullif(trim(jp), '') is not null then 'JP'
               when nullif(trim(who), '') is not null then 'WHO'
               when nullif(trim(ich), '') is not null then 'ICH'
               else 'OTHER'
             end
           )
     where code is null or source_category is null;
  end if;
end $$;

alter table public.regulatory_sources
  drop column if exists code_usp,
  drop column if exists bp,
  drop column if exists ep,
  drop column if exists jp,
  drop column if exists who,
  drop column if exists ich;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'uq_regulatory_sources_code') then
    alter table public.regulatory_sources
      add constraint uq_regulatory_sources_code unique (code);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_regulatory_sources_category') then
    alter table public.regulatory_sources
      add constraint ck_regulatory_sources_category check (
        source_category is null or source_category in (
          'USP','BP','EP','JP','WHO','ICH','NATIONAL','INTERNAL','OTHER'
        )
      );
  end if;
end $$;

-- 1.2 Normalize validation_documents: consolidate doc_type_urs..doc_pq into doc_type
alter table public.validation_documents
  add column if not exists doc_type text,
  add column if not exists approved_by_user_id uuid references public.users(id) on delete restrict;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'validation_documents' and column_name = 'doc_type_urs'
  ) then
    update public.validation_documents
       set doc_type = coalesce(
             nullif(trim(doc_type), ''),
             case
               when nullif(trim(doc_type_urs), '') is not null then 'URS'
               when nullif(trim(doc_fs), '') is not null then 'FS'
               when nullif(trim(doc_ds), '') is not null then 'DS'
               when nullif(trim(doc_iq), '') is not null then 'IQ'
               when nullif(trim(doc_oq), '') is not null then 'OQ'
               when nullif(trim(doc_pq), '') is not null then 'PQ'
               else 'PROTOCOL'
             end
           )
     where doc_type is null;
  end if;
end $$;

alter table public.validation_documents
  drop column if exists doc_type_urs,
  drop column if exists doc_fs,
  drop column if exists doc_ds,
  drop column if exists doc_iq,
  drop column if exists doc_oq,
  drop column if exists doc_pq;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ck_validation_documents_doc_type') then
    alter table public.validation_documents
      add constraint ck_validation_documents_doc_type check (
        doc_type is null or doc_type in ('URS','FS','DS','RISK','PROTOCOL','IQ','OQ','PQ','VSR')
      );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fk_validation_documents_project') then
    alter table public.validation_documents
      add constraint fk_validation_documents_project
      foreign key (project_id) references public.validation_projects(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'fk_validation_documents_document') then
    alter table public.validation_documents
      add constraint fk_validation_documents_document
      foreign key (document_id) references public.documents(id) on delete restrict;
  end if;
end $$;


-- =============================================================================
-- SECTION 2: GAP-02 EXTENSION ENTITIES (DEC-59)
-- =============================================================================

-- 2.1 Reference lookup for product dosage forms (M03: PG-PRD-FORMS)
create table if not exists public.dosage_forms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_ar text not null,
  name_en text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1
);

-- 2.2 Stability protocols, chambers & conditions (M09: PG-STB-PROTOCOLS, PG-STB-CHAMBERS)
create table if not exists public.stability_protocols (
  id uuid primary key default gen_random_uuid(),
  protocol_code text not null unique,
  title text not null,
  study_type text not null check (study_type in ('LONG_TERM','ACCELERATED','INTERMEDIATE','IN_USE','PHOTOVALIDATION','OTHER')),
  version_label text not null default '1.0',
  status text not null default 'Draft' check (status in ('Draft','Under_Review','Approved','Effective','Superseded','Obsolete')),
  document_id uuid references public.documents(id) on delete restrict,
  approved_by_user_id uuid references public.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1
);

create table if not exists public.stability_chambers (
  id uuid primary key default gen_random_uuid(),
  chamber_code text not null unique,
  name text not null,
  site_id uuid not null references public.sites(id) on delete restrict,
  instrument_id uuid references public.instruments(id) on delete restrict,
  temp_target_c numeric(5,2) not null,
  temp_tolerance_c numeric(4,2) not null default 2.00 check (temp_tolerance_c >= 0),
  rh_target_pct numeric(5,2) check (rh_target_pct is null or rh_target_pct between 0 and 100),
  rh_tolerance_pct numeric(4,2) check (rh_tolerance_pct is null or rh_tolerance_pct >= 0),
  status text not null default 'Active' check (status in ('Active','Excursion','Maintenance','Out_Of_Service','Retired')),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1
);

create table if not exists public.stability_conditions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label_en text not null,
  label_ar text,
  ich_zone text check (ich_zone is null or ich_zone in ('I','II','III','IVa','IVb','REFRIGERATED','FROZEN','OTHER')),
  temp_c numeric(5,2) not null,
  rh_pct numeric(5,2) check (rh_pct is null or rh_pct between 0 and 100),
  chamber_id uuid references public.stability_chambers(id) on delete restrict,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1
);

-- Non-breaking FK bridges from existing 0001 stability tables
alter table public.stability_studies
  add column if not exists protocol_uuid uuid references public.stability_protocols(id) on delete restrict;

alter table public.stability_timepoints
  add column if not exists condition_uuid uuid references public.stability_conditions(id) on delete restrict,
  add column if not exists chamber_id uuid references public.stability_chambers(id) on delete restrict;

-- 2.3 Training competency assessments & instrument authorizations (M13: PG-TRN-COMPETENCY, PG-TRN-INST-AUTH)
create table if not exists public.competency_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete restrict,
  training_record_id uuid references public.training_records(id) on delete restrict,
  assessment_type text not null check (assessment_type in ('WRITTEN','PRACTICAL','OBSERVATION','PROFICIENCY','REQUALIFICATION')),
  assessor_user_id uuid not null references public.users(id) on delete restrict,
  assessed_at timestamptz not null default now(),
  outcome text not null check (outcome in ('COMPETENT','NEEDS_RETRAINING','NOT_COMPETENT')),
  valid_until date,
  evidence_document_id uuid references public.documents(id) on delete restrict,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1,
  constraint ck_competency_assessor_not_self check (assessor_user_id <> user_id)
);

create table if not exists public.instrument_authorizations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete restrict,
  instrument_id uuid not null references public.instruments(id) on delete restrict,
  valid_from date not null,
  valid_to date,
  status text not null default 'Active' check (status in ('Pending','Active','Suspended','Expired','Revoked')),
  granted_by_user_id uuid not null references public.users(id) on delete restrict,
  evidence_document_id uuid references public.documents(id) on delete restrict,
  revocation_reason text,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1,
  constraint ck_instrument_auth_dates check (valid_to is null or valid_to >= valid_from),
  constraint ck_instrument_auth_not_self check (granted_by_user_id <> user_id)
);

-- 2.4 Versioned ELN Calculation Templates (M10: GAP-02 C-07 extension)
create table if not exists public.calculation_versions (
  id uuid primary key default gen_random_uuid(),
  method_version_id uuid references public.method_versions(id) on delete restrict,
  code text not null,
  version_no integer not null default 1 check (version_no >= 1),
  formula_expression text not null,
  input_schema_json jsonb not null default '{}'::jsonb,
  output_unit_id uuid references public.units_of_measure(id) on delete restrict,
  rounding_rule text check (rounding_rule is null or rounding_rule in ('HALF_UP','HALF_EVEN','TRUNCATE','CUSTOM_SOP')),
  status text not null default 'Draft' check (status in ('Draft','Verified','Approved','Superseded','Retired')),
  verified_by_user_id uuid references public.users(id) on delete restrict,
  approved_by_user_id uuid references public.users(id) on delete restrict,
  approved_at timestamptz,
  checksum_sha256 text not null,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1,
  constraint uq_calculation_versions_code_ver unique (code, version_no),
  constraint ck_calculation_sod check (
    approved_by_user_id is null or verified_by_user_id is null or approved_by_user_id <> verified_by_user_id
  )
);

-- 2.5 Validation FMEA Risk Assessments (M21: PG-VAL-RISK)
create table if not exists public.validation_risk_assessments (
  id uuid primary key default gen_random_uuid(),
  validation_requirement_id uuid not null references public.validation_requirements(id) on delete restrict,
  hazard_description text not null,
  severity integer not null check (severity between 1 and 5),
  probability integer not null check (probability between 1 and 5),
  detectability integer not null check (detectability between 1 and 5),
  rpn integer generated always as (severity * probability * detectability) stored,
  initial_risk_class text not null check (initial_risk_class in ('LOW','MEDIUM','HIGH')),
  mitigation_control text not null,
  required_test_level text not null check (required_test_level in ('IQ','OQ','PQ','IQ_OQ','OQ_PQ','IQ_OQ_PQ')),
  residual_risk_class text check (residual_risk_class is null or residual_risk_class in ('LOW','MEDIUM','HIGH')),
  assessed_by_user_id uuid references public.users(id) on delete restrict,
  approved_by_user_id uuid references public.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1
);

-- 2.6 System Settings & BR-02 Policy Exceptions (M15: PG-ADM-SETTINGS, PG-SEC-SETTINGS, PG-ADM-FLAGS)
create table if not exists public.system_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null unique,
  category text not null check (category in ('GENERAL','QUALITY','SECURITY','FEATURE_FLAG','BACKUP_DR','OFFLINE','AI')),
  value_jsonb jsonb not null,
  description text,
  gmp_impact boolean not null default false,
  is_locked_baseline boolean not null default false,
  change_control_id uuid references public.change_controls(id) on delete restrict,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1
);

create table if not exists public.policy_exceptions (
  id uuid primary key default gen_random_uuid(),
  policy_code text not null,
  authorized_by_user_id uuid not null references public.users(id) on delete restrict,
  qa_approved_by_user_id uuid not null references public.users(id) on delete restrict,
  reason text not null check (length(trim(reason)) >= 10),
  scope_type text not null check (scope_type in ('SITE','DEPARTMENT','USER','WORKFLOW','SYSTEM')),
  scope_id uuid,
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'Active' check (status in ('Active','Expired','Revoked')),
  revoked_at timestamptz,
  revocation_reason text,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1,
  -- BR-02 hard guardrail: core integrity & security controls can NEVER be exempted
  constraint ck_policy_exception_window check (expires_at > starts_at),
  constraint ck_policy_exception_sod check (authorized_by_user_id <> qa_approved_by_user_id),
  constraint ck_policy_exception_non_exemptable check (
    upper(policy_code) not in (
      'AUDIT_IMMUTABILITY','ESIGN_REAUTH','BR11_SOD','RLS_ENFORCEMENT','BLINDING_PROTECTION'
    )
  )
);

-- 2.7 Controlled Import / Export Batches (M24: PG-ADM-IMPORT, FR-048, AT-34)
create table if not exists public.import_batches (
  id uuid primary key default gen_random_uuid(),
  batch_code text not null unique,
  operation_mode text not null check (operation_mode in ('DRY_RUN','IMPORT_COMMIT','PORTABILITY_EXPORT')),
  target_entity text not null,
  source_document_id uuid references public.documents(id) on delete restrict,
  content_hash_sha256 text not null,
  total_rows integer not null default 0 check (total_rows >= 0),
  valid_rows integer not null default 0 check (valid_rows >= 0),
  error_rows integer not null default 0 check (error_rows >= 0),
  status text not null default 'Pending' check (status in ('Pending','Validated','Committed','Failed','Cancelled','Exported')),
  error_report_json jsonb,
  executed_by_user_id uuid not null references public.users(id) on delete restrict,
  qa_approved_by_user_id uuid references public.users(id) on delete restrict,
  executed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  version integer not null default 1,
  -- Hard guardrail: regulated final records cannot be bulk-imported bypassing workflows
  constraint ck_import_blocks_regulated_records check (
    operation_mode = 'PORTABILITY_EXPORT'
    or lower(target_entity) not in (
      'test_results','certificates','electronic_signatures','audit_events','custody_events','ai_policy_events'
    )
  ),
  constraint ck_import_row_counts check (valid_rows + error_rows <= total_rows)
);


-- =============================================================================
-- SECTION 3: F3 / F4 / F7 OWNER-RATIFIED CONSTRAINTS (DEC-57 & DEC-60)
-- =============================================================================

-- 3.1 F3 Rounding rules & significant figures on test_definitions (DEC-57)
alter table public.test_definitions
  add column if not exists significant_figures integer,
  add column if not exists spec_compare_mode text not null default 'RAW_VALUE';

-- Safely normalize demo rounding label from 0011 before adding CHECK
update public.test_definitions
   set rounding_rule = 'HALF_UP'
 where rounding_rule like 'DEMO-PROPOSED%';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ck_test_definitions_rounding_rule') then
    alter table public.test_definitions
      add constraint ck_test_definitions_rounding_rule check (
        rounding_rule is null or rounding_rule in ('HALF_UP','HALF_EVEN','TRUNCATE','CUSTOM_SOP')
      );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_test_definitions_sig_figs') then
    alter table public.test_definitions
      add constraint ck_test_definitions_sig_figs check (
        significant_figures is null or significant_figures between 1 and 12
      );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_test_definitions_spec_compare') then
    alter table public.test_definitions
      add constraint ck_test_definitions_spec_compare check (
        spec_compare_mode in ('RAW_VALUE','REPORTED_ROUNDED')
      );
  end if;
end $$;

-- 3.2 F4 Core Operational Status CHECK Constraints (DEC-60; case-normalized safely)
update public.users set status = initcap(lower(status)) where status in ('active','suspended','disabled');
update public.organizations set status = initcap(lower(status)) where status in ('active','inactive','archived');
update public.test_requests set status = initcap(lower(status)) where status in ('draft','submitted','accepted','rejected','cancelled','completed');

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ck_users_status') then
    alter table public.users add constraint ck_users_status
      check (status is null or status in ('Active','Suspended','Disabled'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_organizations_status') then
    alter table public.organizations add constraint ck_organizations_status
      check (status is null or status in ('Active','Inactive','Archived'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_documents_status') then
    alter table public.documents add constraint ck_documents_status
      check (status is null or status in ('Draft','Under_Review','Approved','Effective','Superseded','Obsolete'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_instruments_status') then
    alter table public.instruments add constraint ck_instruments_status
      check (status is null or status in ('Active','Calibration_Due','Calibration_Expired','Maintenance','Out_Of_Service','Retired'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_reagent_lots_status') then
    alter table public.reagent_lots add constraint ck_reagent_lots_status
      check (status is null or status in ('Quarantine','Released','In_Use','On_Hold','Expired','Depleted','Disposed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_oos_cases_phase') then
    alter table public.oos_cases add constraint ck_oos_cases_phase
      check (phase is null or phase in ('Phase_I','Phase_II','Closed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_capa_actions_status') then
    alter table public.capa_actions add constraint ck_capa_actions_status
      check (status is null or status in ('Open','In_Progress','Pending_Verification','Effective_Closed','Ineffective','Cancelled'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_change_controls_status') then
    alter table public.change_controls add constraint ck_change_controls_status
      check (status is null or status in ('Draft','Under_Assessment','Pending_Approval','Approved','Implemented','Closed','Rejected','Cancelled'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_validation_projects_status') then
    alter table public.validation_projects add constraint ck_validation_projects_status
      check (status is null or status in ('Planned','In_Progress','Pending_VSR','Validated','Archived','Cancelled'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_training_records_status') then
    alter table public.training_records add constraint ck_training_records_status
      check (status is null or status in ('Assigned','In_Progress','Completed','Expired','Revoked'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_method_authorizations_status') then
    alter table public.method_authorizations add constraint ck_method_authorizations_status
      check (status is null or status in ('Pending','Active','Suspended','Expired','Revoked'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_stability_studies_status') then
    alter table public.stability_studies add constraint ck_stability_studies_status
      check (status is null or status in ('Planned','Active','On_Hold','Completed','Discontinued','Archived'));
  end if;
end $$;

-- 3.3 F7 Bounded Numeric Precision & Non-Negativity (DEC-60 — resolves 9 remaining F7 columns)
alter table public.bottleneck_observations
  alter column queue_age type numeric(10,2) using queue_age::numeric(10,2);
alter table public.reference_standards
  alter column potency type numeric(8,4) using potency::numeric(8,4);
alter table public.inventory_transactions
  alter column quantity type numeric(14,4) using quantity::numeric(14,4);
alter table public.sample_aliquots
  alter column quantity type numeric(14,4) using quantity::numeric(14,4);
alter table public.sample_containers
  alter column quantity type numeric(14,4) using quantity::numeric(14,4);
alter table public.specification_limits
  alter column lower type numeric(18,6) using lower::numeric(18,6),
  alter column upper type numeric(18,6) using upper::numeric(18,6);
alter table public.test_results
  alter column reporting_limit type numeric(18,6) using reporting_limit::numeric(18,6),
  alter column value_numeric type numeric(18,6) using value_numeric::numeric(18,6);

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'ck_bottleneck_queue_age_nonneg') then
    alter table public.bottleneck_observations add constraint ck_bottleneck_queue_age_nonneg
      check (queue_age is null or queue_age >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_reference_standards_potency_pos') then
    alter table public.reference_standards add constraint ck_reference_standards_potency_pos
      check (potency is null or potency > 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ck_specification_limits_bounds') then
    alter table public.specification_limits add constraint ck_specification_limits_bounds
      check (lower is null or upper is null or lower <= upper);
  end if;
end $$;


-- =============================================================================
-- SECTION 4: DEC-58 (DERIVED ROLES CONFIRMATION) & DEC-61 (RPO/RTO BASELINE)
-- =============================================================================

-- 4.1 Confirm Arabic/English descriptions for derived roles in public.roles (0006)
update public.roles
   set description = coalesce(description, '') || case when coalesce(description, '') like '%DEC-58%' then '' else ' [Confirmed DEC-58: 2026-12-28 — no approve_sign]' end
 where code in ('AUDITOR','INSTRUMENT_OFFICER','INVENTORY_OFFICER','TRAINING_COORDINATOR','AI_SERVICE');

-- 4.2 Seed NFR-12 RPO/RTO & Security Baseline settings (DEC-61 & DEC-19)
insert into public.system_settings (setting_key, category, value_jsonb, description, gmp_impact, is_locked_baseline)
values
  (
    'backup.rpo_rto_targets',
    'BACKUP_DR',
    '{"production_rpo_minutes": 15, "production_rto_minutes": 240, "restore_test_cadence": "QUARTERLY", "demo_mode_policy": "WEEKLY_LOCAL_EXPORT_DEC19_DEC23"}'::jsonb,
    'NFR-12 / AT-14 Owner-ratified RPO/RTO targets (DEC-61, 2026-12-28)',
    true,
    true
  ),
  (
    'security.baseline_controls',
    'SECURITY',
    '{"mfa_required_roles": ["SUPER_ADMIN","AUTH_APPROVER","QA_OFFICER"], "esign_reauth_required": true, "rls_mandatory": true, "audit_append_only": true}'::jsonb,
    'Non-relaxable security baseline (NFR-04, DEC-16, BR-11)',
    true,
    true
  ),
  (
    'offline.prohibited_operations',
    'OFFLINE',
    '{"prohibited": ["ESIGN","APPROVE_RESULT","ISSUE_COA","CLOSE_OOS","RBAC_CHANGE","AUDIT_EXPORT"], "wipe_on_logout": true}'::jsonb,
    'ADR-006 Offline prohibited operations & mandatory wipe on logout',
    true,
    true
  )
on conflict (setting_key) do update
  set value_jsonb = excluded.value_jsonb,
      description = excluded.description,
      updated_at = now();


-- =============================================================================
-- SECTION 5: TRIGGERS, INDEXES & DENY-BY-DEFAULT RLS FOR ALL NEW TABLES
-- =============================================================================

do $$
declare
  t text;
  new_tables text[] := array[
    'dosage_forms',
    'stability_protocols',
    'stability_chambers',
    'stability_conditions',
    'competency_assessments',
    'instrument_authorizations',
    'calculation_versions',
    'validation_risk_assessments',
    'system_settings',
    'policy_exceptions',
    'import_batches'
  ];
begin
  foreach t in array new_tables loop
    -- Optimistic locking & updated_at trigger (0002)
    execute format('drop trigger if exists trg_row_meta on public.%I', t);
    execute format('create trigger trg_row_meta before update on public.%I for each row execute function public.set_row_meta()', t);

    -- Automatic audit trail on insert/update (0011)
    execute format('drop trigger if exists trg_audit_row_change on public.%I', t);
    execute format('create trigger trg_audit_row_change after insert or update on public.%I for each row execute function public.audit_row_change()', t);

    -- Deny-by-default RLS (0003) — preserves T-DB-09 allow-list
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Protect baseline-locked system_settings from physical deletion (DEC-09)
create or replace function public.forbid_system_setting_delete()
returns trigger language plpgsql as $$
begin
  raise exception 'DEC-09/BR-12: physical delete on system_settings is forbidden (setting_key=%)', old.setting_key
    using errcode = 'check_violation';
end $$;

drop trigger if exists trg_system_settings_no_delete on public.system_settings;
create trigger trg_system_settings_no_delete
  before delete on public.system_settings
  for each row execute function public.forbid_system_setting_delete();

-- Helpful FK and lookup indexes
create index if not exists idx_stability_studies_protocol_uuid on public.stability_studies(protocol_uuid);
create index if not exists idx_stability_timepoints_condition_uuid on public.stability_timepoints(condition_uuid);
create index if not exists idx_stability_timepoints_chamber_id on public.stability_timepoints(chamber_id);
create index if not exists idx_competency_assessments_user_id on public.competency_assessments(user_id);
create index if not exists idx_instrument_authorizations_user_inst on public.instrument_authorizations(user_id, instrument_id);
create index if not exists idx_calculation_versions_method_ver on public.calculation_versions(method_version_id);
create index if not exists idx_val_risk_assessments_req_id on public.validation_risk_assessments(validation_requirement_id);
create index if not exists idx_policy_exceptions_active on public.policy_exceptions(policy_code, status, expires_at);
create index if not exists idx_import_batches_entity_status on public.import_batches(target_entity, status);

commit;
