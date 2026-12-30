# SBDMA-LIMS — Data Dictionary (Key Entities)

Status: **Implemented in Phase 6 (supabase/migrations/0001..0004). Column types were generated from key-field text; a column-by-column review is still open (see the Phase 6 exit report).** · Date: 2026-12-27 · Sources: MBS V1.1 §10 (52 core entities, Annex table) and Readiness package §5.1–5.7 (extension entities, text).

**Scope:** entity names, purposes and key fields as written in the source. This is not a column-by-column physical dictionary. Column types, nullability, defaults and indexes are a Phase 6 deliverable (GAP-16 stays open for that part). Names are the source names; any rename is decided in the ERD review.

## A. Core entities (MBS V1.1 §10: 52 entities)

| # | Entity / table | Purpose | Key fields and relationships (source) |
|---|---|---|---|
| 1 | organizations | الهيئة/المؤسسات | organization_id PK، code، name_ar/en، status |
| 2 | sites | المواقع والفروع | site_id PK، organization_id FK، code، name، timezone |
| 3 | departments | الأقسام | department_id PK، site_id FK، code، name، manager_id |
| 4 | users | المستخدمون | user_id PK، identity_provider_id، username، display_name، status |
| 5 | roles / permissions | الأدوار والصلاحيات | role_id، permission_id، resource، action، scope |
| 6 | user_roles / role_permissions | روابط الصلاحيات | user_id، role_id، scope_type/id، permission_id |
| 7 | requesters | الجهات الطالبة | requester_id PK، code، name، contact |
| 8 | test_requests | طلبات الفحص | request_id PK، request_no UNIQUE، requester_id FK، reason، status |
| 9 | samples | العينات | sample_id PK، sample_no UNIQUE، request_id FK، type، product_id FK، batch_id FK، status |
| 10 | sample_containers | عبوات العينة | container_id PK، sample_id FK، barcode، quantity، unit، seal_status |
| 11 | sample_aliquots | العينات الفرعية | aliquot_id PK، parent_sample_id FK، child_sample_id FK، quantity، purpose |
| 12 | sample_movements | حركة العينة | movement_id PK، sample_id FK، from/to_location، actor_id، time، reason |
| 13 | chain_of_custody_events | الحيازة | event_id PK، sample_id FK، released_by، received_by، condition، time، signature_ref |
| 14 | products | المنتجات | product_id PK، code، name، dosage_form، strength، manufacturer_id FK |
| 15 | manufacturers | المصنعون | manufacturer_id PK، name، country_code، address |
| 16 | batches | التشغيلات | batch_id PK، product_id FK، batch_no، mfg_date، expiry_date |
| 17 | test_definitions | تعريف الاختبار | test_id PK، code، name، department_id FK، result_type، unit_id FK |
| 18 | test_methods | طرق التحليل | method_id PK، test_id FK، method_code |
| 19 | method_versions | إصدارات الطرق | method_version_id PK، method_id FK، version، effective dates، approval، sop_document_id |
| 20 | specifications | تعريف المواصفة | specification_id PK، code، source_standard، scope |
| 21 | specification_versions | إصدارات المواصفة | spec_version_id PK، specification_id FK، version، effective dates، approved_by |
| 22 | specification_limits | حدود المواصفة | limit_id PK، spec_version_id FK، parameter، comparator، lower/upper، unit، qualitative_rule |
| 23 | test_assignments | إسناد الاختبار | assignment_id PK، sample_id FK، test_id FK، method_version_id FK، spec_version_id FK، analyst_id، instrument_id |
| 24 | test_runs | تشغيل الاختبار | run_id PK، assignment_id FK، start/end، run_no، status |
| 25 | test_results | النتائج | result_id PK، run_id FK، parameter، numeric/text value، unit، qualifier، entered_by، version_no |
| 26 | result_reviews | مراجعات النتائج | review_id PK، result_id FK، reviewer_id، decision، comments، signed_at |
| 27 | qc_runs | تشغيلات QC | qc_run_id PK، run_id FK، qc_type، control_lot_id، outcome، reviewer |
| 28 | quality_events | أحداث الجودة | quality_event_id PK، type، sample_id، assignment_id، severity، status |
| 29 | oos_cases | حالات OOS | oos_id PK، quality_event_id FK، result_id FK، phase، root_cause، disposition |
| 30 | investigation_actions | إجراءات التحقيق | action_id PK، oos_id FK، action_type، owner، due_date، outcome |
| 31 | deviations / capa_actions | الانحرافات وCAPA | deviation_id، quality_event_id، description؛ capa_id، action، owner، due_date |
| 32 | instruments | الأجهزة | instrument_id PK، asset_code UNIQUE، serial_no، model، department_id، status |
| 33 | instrument_calibrations | المعايرات | calibration_id PK، instrument_id FK، performed_at، due_at، outcome، certificate_file_id |
| 34 | instrument_maintenance | الصيانة | maintenance_id PK، instrument_id FK، type، opened/closed_at، status |
| 35 | reagents / reagent_lots | الكواشف ودفعاتها | reagent_id، code، name؛ reagent_lot_id، lot_no، opened_at، expiry_at، status |
| 36 | reference_standards / standard_lots | المواد القياسية ودفعاتها | standard_id، code، potency؛ standard_lot_id، validity، CoA file |
| 37 | inventory_transactions | حركات المخزون | transaction_id PK، item/lot ref، quantity، type، actor، timestamp |
| 38 | chromatography_columns | أعمدة الكروماتوغرافيا | column_id PK، asset_code، manufacturer، part_no، serial_no، chemistry، dimensions |
| 39 | column_usage_events | استخدام الأعمدة | usage_id PK، column_id FK، instrument_id، method_version_id، run_ref، usage_count |
| 40 | stability_studies | دراسات الثباتية | study_id PK، protocol_id، product_id، batch_id، status |
| 41 | stability_timepoints | النقاط الزمنية | timepoint_id PK، study_id FK، target/actual_date، condition_id، status |
| 42 | workflow_definitions | تعريف سير العمل | workflow_id PK، code، version، scope، active |
| 43 | workflow_instances | نسخ سير العمل | instance_id PK، workflow_id FK، record_type/id، status |
| 44 | workflow_tasks | المهام | task_id PK، instance_id FK، step_code، assignee_id، decision، due_at |
| 45 | electronic_signatures | التوقيعات | signature_id PK، signer_id، meaning، record_type/id، signed_at، auth_event_id |
| 46 | certificates | الشهادات | certificate_id PK، certificate_no UNIQUE، sample_id FK، status، current_version |
| 47 | certificate_versions | إصدارات الشهادة | version_id PK، certificate_id FK، version_no، file_id، content_hash، issued/revoked_at |
| 48 | documents | الوثائق | document_id PK، type، title، version، status، storage_key، content_hash |
| 49 | audit_events | سجل التدقيق | audit_event_id PK، actor، action، entity، before/after_hash، reason، time |
| 50 | notifications | الإشعارات | notification_id PK، recipient_id، type، payload_ref، status، created_at |
| 51 | locations | مواقع التخزين | location_id PK، site_id، code، type، conditions |
| 52 | units_of_measure | وحدات القياس | unit_id PK، code، name، dimension، conversion_policy |

## B. Extension entities (Readiness §5.1–5.7: 33 entities)

| Area | Entity | Key fields | Constraints / notes (source) |
|---|---|---|---|
| 5.1 Digital Chain of Custody | custody_events | event_id, sample_id, aliquot_id nullable, event_type, from_user_id, to_user_id, from_location_id, to_location_id, event_at_utc, reason_code, condition_code, seal_status, notes, acknowledged_at, created_by | FK للعينة والمستخدم والموقع؛ append-only؛ تصحيح الحدث بإضافة event supersedes_event_id. |
| 5.1 Digital Chain of Custody | custody_acknowledgements | ack_id, event_id, actor_user_id, action, acknowledged_at, signature_record_id nullable | لا يعد التسليم مكتملاً قبل استلام/إقرار الطرف المطلوب حسب policy. |
| 5.1 Digital Chain of Custody | custody_condition_codes | code, label_ar, label_en, severity, active | قيم مهيأة وقابلة للتدقيق. |
| 5.2 Regulatory Specifications Library | regulatory_sources | source_id, code (USP/BP/EP/JP/WHO/ICH), name, publisher, source_type | مصدر مستقل؛ لا يعني أن المحتوى متاح أو مرخص. |
| 5.2 Regulatory Specifications Library | regulatory_editions | edition_id, source_id, edition_label, publication_date, effective_from, effective_to, access_status, license_reference, verification_status | كل إصدار تابع لمصدر؛ حفظ تواريخ السريان وعدم استبدال الإصدارات القديمة. |
| 5.2 Regulatory Specifications Library | regulatory_references | reference_id, edition_id, document_ref, monograph_ref, section_ref, page_ref, content_uri, checksum, access_class | حفظ مرجع دقيق؛ عدم نسخ محتوى محمي دون حق. |
| 5.2 Regulatory Specifications Library | regulatory_spec_links | link_id, reference_id, test_method_version_id, product_id nullable, specification_id nullable, approval_status, approved_by, approved_at | ربط الاختبار بالمصدر والإصدار والاعتماد. |
| 5.2 Regulatory Specifications Library | regulatory_change_reviews | review_id, edition_id, change_summary, impact_assessment, reviewer_id, decision, decided_at | أي تحديث يخضع لمراجعة أثر وتوثيق. |
| 5.3 AI Laboratory Assistant & Governance | ai_sources | source_id, document_id, source_version_id, classification, access_scope, indexing_status | مصدر قابل للتتبع إلى وثيقة وإصدار. |
| 5.3 AI Laboratory Assistant & Governance | ai_chunks | chunk_id, source_id, page_number, section_path, chunk_text_ref, checksum, embedding_ref | تخزين آمن؛ صلاحيات الاسترجاع تورث من المصدر. |
| 5.3 AI Laboratory Assistant & Governance | ai_sessions | session_id, user_id, started_at, closed_at, purpose | جلسات حسب المستخدم. |
| 5.3 AI Laboratory Assistant & Governance | ai_messages | message_id, session_id, role, content_ref, model_id, prompt_version, created_at | لا تخزن أسراراً غير لازمة؛ سياسة احتفاظ. |
| 5.3 AI Laboratory Assistant & Governance | ai_retrieval_citations | citation_id, message_id, source_id, chunk_id, page_number, relevance_score | كل جواب وثائقي يعرض مراجع قابلة للفتح. |
| 5.3 AI Laboratory Assistant & Governance | ai_feedback_evaluations | evaluation_id, message_id, reviewer_id, rating, issue_code, comments, evaluated_at | قياس الدقة والهلوسة والاستجابة. |
| 5.3 AI Laboratory Assistant & Governance | ai_model_registry | model_id, provider, model_name, deployment_type, version, enabled, data_policy_ref | المزود قابل للاستبدال؛ تسجيل موقع المعالجة وسياسة البيانات. |
| 5.3 AI Laboratory Assistant & Governance | ai_policy_events | event_id, user_id, action_type, blocked_reason, occurred_at | سجل محاولات الأعمال المحظورة مثل اعتماد النتائج أو تعديل الحدود. |
| 5.4 Offline-First & Sync | sync_devices | device_id, user_id, device_fingerprint, registered_at, last_seen_at, revoked_at, status | إلغاء الجهاز يمنع المزامنة اللاحقة. |
| 5.4 Offline-First & Sync | sync_queue_items | queue_item_id, device_id, entity_type, entity_id, operation, payload_ref, idempotency_key, client_version, queued_at, retry_count, status | unique idempotency_key؛ لا تكرار للأثر. |
| 5.4 Offline-First & Sync | sync_conflicts | conflict_id, queue_item_id, server_version, client_version, conflict_type, resolution_status, resolved_by, resolved_at | التعارضات الحساسة تتطلب مراجعة بشرية. |
| 5.4 Offline-First & Sync | sync_audit_events | sync_event_id, device_id, queue_item_id, event_type, occurred_at, details_ref | تتبع replay/retry/reject/resolve. |
| 5.4 Offline-First & Sync | offline_policy_rules | policy_id, role_id, operation, data_class, offline_mode, max_age, wipe_on_logout | تعريف allow/read-only/queue/prohibit حسب الدور والعملية. |
| 5.5 Validation & Compliance Management | validation_projects | validation_project_id, system_name, scope, environment, owner_id, status | حاوية مشروع التحقق. |
| 5.5 Validation & Compliance Management | validation_documents | validation_doc_id, project_id, doc_type (URS/FS/DS/IQ/OQ/PQ), version, status, approved_by, approved_at, document_id | نسخ معتمدة غير قابلة للاستبدال الصامت. |
| 5.5 Validation & Compliance Management | validation_requirements | validation_requirement_id, validation_doc_id, requirement_text, risk_level, source_ref | متطلبات قابلة للتتبع. |
| 5.5 Validation & Compliance Management | validation_tests | validation_test_id, protocol_id, test_case_id, expected_result, actual_result, status, executed_by, executed_at | يرتبط بمتطلب ودليل. |
| 5.5 Validation & Compliance Management | validation_evidence | evidence_id, validation_test_id, file_id, checksum, captured_at, captured_by | حفظ دليل وسلامته. |
| 5.5 Validation & Compliance Management | validation_trace_links | trace_id, requirement_id, design_ref, test_id, evidence_id | تتبع URS→FS/DS→IQ/OQ/PQ→Evidence. |
| 5.5 Validation & Compliance Management | change_controls | change_id, title, reason, impact_assessment, risk_assessment, requested_by, status, approved_by, implemented_at | لا تنفيذ تغيير مؤثر قبل الموافقة. |
| 5.5 Validation & Compliance Management | validation_deviations | deviation_id, project_id, test_id nullable, description, severity, disposition, capa_id nullable | ربط الانحراف بـ CAPA عند الحاجة. |
| 5.6 Laboratory Resource Intelligence | resource_status_snapshots | snapshot_id, resource_type, resource_id, status, utilization_pct, captured_at, source_ref | بيانات مشتقة ومؤرخة؛ لا تعامل كتسجيل أصلي. |
| 5.6 Laboratory Resource Intelligence | analyst_capacity_snapshots | snapshot_id, analyst_id, skill_id, available_minutes, assigned_minutes, captured_at | لا تعرض محللاً متاحاً إذا كان غير مؤهل. |
| 5.6 Laboratory Resource Intelligence | resource_alerts | alert_id, resource_type, resource_id, alert_type, severity, generated_at, acknowledged_by, status | تنبيه مع مصدر وسبب. |
| 5.6 Laboratory Resource Intelligence | bottleneck_observations | observation_id, workflow_id, queue_age, queue_size, observed_at, calculation_version | التوقعات موسومة كتقديرية وليست قراراً آلياً. |

## C. Source gaps (status after Phase 6)

- **C-06 training / competency** (FR-014, BR-01): **APPROVED by owner (DEC-29)** and implemented in migration 0001: `training_courses`, `training_records`, `method_authorizations`.
- **C-07 ELN** (FR-040): **APPROVED by owner (DEC-29)** and implemented in migration 0001: `eln_templates`, `eln_entries`, `eln_entry_steps`.
- **C-04 grouped rows:** several rows group more than one table (`roles / permissions`, `user_roles / role_permissions`, `deviations / capa_actions`, `reagents / reagent_lots`, `reference_standards / standard_lots`, `workflow_*`). Split into separate tables in Phase 6.
- **Shared fields (§5.7, §10.3):** UUID keys; `created_at`, `created_by`, `updated_at`, `updated_by` where applicable; `site_id` / `department_id` for scope; `version` for optimistic locking on mutable records.
- **Deletion (§10.4):** no physical delete of approved laboratory records through the app. Use cancel / void / archive with reason, date and user. Audit, custody and AI policy tables are append-only.

## D. Phase 6 implementation notes
- Migration `0001` creates 96 tables: 52 core, 33 extension (5.1–5.6), and 6 approved C-06/C-07 tables plus 5 grouped-row splits. Each has `id uuid`, `created_at/by`, `updated_at/by`, `version`.
- The first listed field of each source row is treated as the table's own primary key and replaced by `id`.
- Foreign keys: 109. Polymorphic or external references (`record_id`, `scope_id`, `entity_id`, `resource_id`, `control_lot_id`, `protocol_id`, `condition_id`, `test_case_id`, `skill_id`, `source_version_id`) are `text`, not foreign keys, and must be validated by the application.
- Known duplicate concept (C-11): `chain_of_custody_events` (§10) and `custody_events` (§5.1) both exist. Both are append-only. A merge decision is still open.

## Addendum (2026-12-28): migration 0014 tables and changed columns
New tables (RLS enabled, no grants to anon or authenticated, row-meta and audit triggers):
- `dosage_forms` (code, name_ar, name_en): reference list for M03 product forms.
- `stability_protocols` (protocol_code, study_type, status): M09 protocols. `stability_studies.protocol_uuid` links to it.
- `stability_chambers` (chamber_code, site_id, temp_target_c, rh_target_pct, status): M09 chambers.
- `stability_conditions` (code, ich_zone, temp_c, rh_pct, chamber_id): M09 conditions. `stability_timepoints.condition_uuid` and `chamber_id` link to them.
- `competency_assessments` (user_id, assessor_user_id, outcome, valid_until): M13. Assessor cannot be the assessed user.
- `instrument_authorizations` (user_id, instrument_id, valid_from, valid_to, status): M13. Grantor cannot be the user.
- `calculation_versions` (code, version_no, formula_expression, status, checksum_sha256): M10 ELN templates. Verifier and approver must differ.
- `validation_risk_assessments` (severity, probability, detectability, rpn generated): M21 FMEA.
- `system_settings` (setting_key, category, value_jsonb, is_locked_baseline): M15. Physical delete is blocked (DEC-09).
- `policy_exceptions` (policy_code, scope_type, expires_at): BR-02. Cannot exempt AUDIT_IMMUTABILITY, ESIGN_REAUTH, BR11_SOD, RLS_ENFORCEMENT, BLINDING_PROTECTION.
- `import_batches` (operation_mode, target_entity, status): FR-048. Cannot import into test_results, certificates, electronic_signatures, audit_events, custody_events, ai_policy_events.

Changed columns:
- `regulatory_sources`: code, source_category (CHECK: USP, BP, EP, JP, WHO, ICH, NATIONAL, INTERNAL, OTHER), is_active. Old columns code_usp, bp, ep, jp, who, ich removed.
- `validation_documents`: doc_type (CHECK: URS, FS, DS, RISK, PROTOCOL, IQ, OQ, PQ, VSR), approved_by_user_id. Old doc_type_urs..doc_pq removed.
- `test_definitions`: significant_figures, spec_compare_mode.
- Numeric precision: see COLUMN_REVIEW_PLAN addendum.

## Addendum (Station 1C, 2026-12-30): migrations 0015 to 0019 and Wave 1 read and write surface

Applied to Supabase `fuibcbzujdhrbwrnkzxu` (branch `main`). Migrations 0001 to 0014 are unchanged.

| Migration | Purpose | Change type |
|---|---|---|
| 0015 | Wave 1 write path: sequences, helper functions, RPCs (`wf_create_request`, `wf_submit_request`, `wf_receive_sample`, `wf_set_sample_status`, `wf_move_sample`, `wf_handover_custody`, `wf_acknowledge_custody`, `wf_correct_custody_event`, `wf_attach_evidence`) and two append-only link tables | Additive |
| 0016 | `audit_events.correlation_id` (nullable uuid, DEC-65); `wf_notify_qa`; `sample_evidence_links`; private storage policies on `sbdma-files` | Additive |
| 0017 | Read paths for Wave 1 (19 tables added to the T-DB-09 allow-list, SELECT only, RLS on) | Grants and policies (SELECT) |
| 0018 | Read policies narrowed: AI_SERVICE excluded from sensitive and operational tables; ANALYST and AI_SERVICE excluded from analytics tables; ANALYST sees custody events only as sender or recipient | Policies only |
| 0019 | `test_requests` read policy: ANALYST excluded (requester_id blinding, BR-15) | Policy only |

### Read policy summary after 0019

| Table group | Who can read |
|---|---|
| `test_requests` | Holders of `view`, except ANALYST |
| `requesters` | Holders of `view`, except ANALYST and AI_SERVICE |
| `custody_events` | Holders of `view`, except AI_SERVICE. ANALYST only where the analyst is sender or recipient |
| `custody_acknowledgements`, `sample_movements`, `sample_containers`, `sample_aliquots`, `test_assignments`, `oos_cases` | Holders of `view`, except AI_SERVICE |
| `analyst_capacity_snapshots`, `resource_status_snapshots`, `bottleneck_observations`, `calculation_versions` | Holders of `view`, except ANALYST and AI_SERVICE |
| `locations`, `sites`, `departments`, `batches`, `units_of_measure`, `custody_condition_codes` | Holders of `view` (reference lists, no personal data) |
| `samples` | Holders of `view`. **Assigned-only rule for ANALYST not enforced: GAP-W1-ANALYST-SAMPLES-SCOPE (open, mandatory before Wave 2 exit)** |

No `authenticated` or `anon` role has an INSERT, UPDATE or DELETE grant on any of these tables (T-RLS-20). Writes go through the RPCs only.

### Evidence upload (entity-scoped, DEC-65)

- Table `sample_evidence_links` (0016). Storage bucket `sbdma-files` (private), keys under `evidence/{sample_id}/`.
- Insert policy on `storage.objects`: bucket `sbdma-files`, name prefix `evidence/`, caller role in `RECEPTION_OFFICER` or `QA_OFFICER`. Select: `view`.
- The API route (`POST /api/v1/samples/{id}/evidence`) accepts PDF, PNG or JPEG up to 10 MB and computes SHA-256 on the server. On a DB failure after upload it logs `{event, storage_key, content_hash, correlation_id, error}` and returns a structured error. The orphaned object is an admin reconciliation item (Wave 5 backlog). No DELETE policy for end users (DEC-09).
- Future waves enforce upload roles per `entity_type`. PG-VAL-EVIDENCE (validation executors and QA_OFFICER) applies from Wave 6.

### Demo seed rows (not app writes)

- `locations`: one row `OQ-W1-LOC-01`, type `SIMULATED`, created by `tools/seed_w1_oq_fixture.py` (idempotent). The app has no write path for locations yet; the row is for OQ tests only.

### T-DB-09 allow-list (40 tables), grants and RLS (DEC-67, verified live 2026-12-30)

- **40 tables** = 21 Phase 7 tables (migration 0007) + 19 Wave 1 read tables (migration 0017).
- Live check: all 40 hold SELECT for `authenticated` only. No INSERT, UPDATE, DELETE or TRUNCATE grant to `anon` or `authenticated`. `anon` holds no grant. RLS is on for all 40. No `USING (true)` policy. No non-SELECT policy.
- Writes to these tables go through the RPCs only (`SECURITY DEFINER`, role checks inside the RPC).

Predicates of the 19 Wave 1 read tables (`has_perm('view')` is the base condition in every row; "except" means `NOT has_role(...)`):

| Table | SELECT predicate after 0018 and 0019 |
|---|---|
| custody_events | view, except AI_SERVICE; ANALYST only where to_user_id or from_user_id = own app user |
| custody_acknowledgements | view, except AI_SERVICE |
| sample_movements | view, except AI_SERVICE |
| sample_containers | view, except AI_SERVICE |
| sample_aliquots | view, except AI_SERVICE |
| test_assignments | view, except AI_SERVICE |
| locations | view |
| sites | view |
| requesters | view, except ANALYST and AI_SERVICE (BR-15) |
| departments | view |
| batches | view |
| units_of_measure | view |
| custody_condition_codes | view |
| sync_devices | own row (`user_id = current_app_user_id()`) or SUPER_ADMIN |
| oos_cases | view, except AI_SERVICE |
| analyst_capacity_snapshots | view, except ANALYST and AI_SERVICE |
| resource_status_snapshots | view, except ANALYST and AI_SERVICE |
| bottleneck_observations | view, except ANALYST and AI_SERVICE |
| calculation_versions | view, except ANALYST and AI_SERVICE |

The 21 Phase 7 tables keep their 0007 and 0009 policies, except `test_requests`, which 0019 narrows (ANALYST excluded). Migration 0018 changes only the 0017 tables listed above.

## Wave 2 additions (migrations 0020–0025, Station 2C-4)

- No new tables are created by 0020–0025. The Wave 2 data model comes from the 0014 normalisation and the Phase 7 tables.
- Columns added: `requesters.active` (0023, soft disable, DEC-09), `test_runs.instrument_id` (0020, FK to `instruments`).
- Policies: 15 `create policy` statements in 0020–0022 (RLS for the Wave 2 read and write paths). Verified in 2C-4 by grep of the migration files.
- Functions: 36 distinct `public.wf_*` functions defined in 0020–0025 (44 definitions; `wf_assign_test`, `wf_record_competency`, `wf_record_training` and others are redefined in later migrations). Writes run as `SECURITY DEFINER` with `wf_require_role`; `revoke … from public, anon`; `grant execute … to authenticated`. Reads go through `wf_list_*` RPCs (0020, 0024, 0025). `wf_record_training` is redefined in 0023 (status Completed/Expired).
- Helper: `wf_is_analyst_only()` (0025).
- Test-only functions are not kept in the live database. The DB test harness (`tests/db/*.sql`) installs `run_*_tests` and `rls_test_count` functions for each run. In 2C-4 these were executed (0 FAIL) and then dropped: `rls_test_count(uuid, text)`, `run_db_integrity_tests`, `run_rls_tests`, `run_rls_tests_0017`, `run_wave1_db_tests`, `run_wave2_db_tests`, `run_station2c_db_tests`, `run_station2c2_db_tests`, `run_station2c3_db_tests`. Verified: no `run_*` or `rls_test_count` routines remain. The harness files reinstall them for the next run.
- Gaps (no table exists, none invented): schedules, qualifications (IQ/OQ/PQ), column usage, maintenance work orders, SOP links, test parameters, training requirements, user picker (GAP-2C3-*).
