# OQ baseline run (AT-01 .. AT-34), SBDMA-LIMS-VAL-OQ-001 v1.0

Run time: 2026-12-30 14:32 UTC. Project: SBDMA-LIMS (`fuibcbzujdhrbwrnkzxu`). Data: synthetic, DEMO/SIMULATED (DEC-07). Free plan (DEC-19).

This is an automated baseline run. It is **not** the formal OQ execution: the OQ master still needs an executed/QA sign-off per row (`QA_SignOff` is empty). No lab or third-party sign-off is recorded here (DEC-49, MBS §20).

## 1. Summary (per acceptance test, roll-up of all layers)

| Status | Count |
|---|---|
| PASS | 3 |
| PARTIAL | 22 |
| SKIPPED (NOT_IN_DEMO) | 7 |
| DEFERRED | 2 |
| **Total** | **34** |

Owner decision (2026-12-28): DEFERRED (AT-14, AT-34) is reported as its own category. Their DB config check passes, but that is not a restore or portability test, so it does not make them PARTIAL.

Evidence items: DB catalog checks 44, API checks 47, browser tests 52.

Roll-up rule: FAIL if any item fails; DEFERRED if any item is deferred by decision (DEC-55) and not failed; PASS only if every item passes with no partial or skipped part; PARTIAL if some part passes and some part is skipped or partial; DEFERRED or SKIPPED if nothing passes (reason shown).

## 2. Per-test results

| AT | Module | Priority | Phase 9 baseline | OQ roll-up | DB | API | E2E |
|---|---|---|---|---|---|---|---|
| AT-01 | إدارة العينات (M02) | P0 - High | PARTIAL | **PARTIAL** | PASS | PASS | mixed (PARTIAL,PASS) |
| AT-02 | إدارة العينات (M02) | P0 - High | NOT_IN_DEMO | **PASS** | PASS | PASS | PASS |
| AT-03 | إدارة الاختبارات (M05) | P0 - High | NOT_IN_DEMO | **SKIPPED (NOT_IN_DEMO)** | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-04 | إدارة الأجهزة والمعايرة (M07) | P0 - High | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NO_TEST_ACCOUNT) | skip (NOT_IN_DEMO) |
| AT-05 | التدريب وكفاءة المحللين (M13) | P0 - High | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NO_TEST_ACCOUNT) | skip (NOT_IN_DEMO) |
| AT-06 | تسجيل النتائج والمواصفات (M10/M06) | P0 - High | NOT_IN_DEMO | **PARTIAL** | PASS | - | skip (NOT_IN_DEMO) |
| AT-07 | إدارة نتائج خارج المواصفة OOS (M06) | P0 - High | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-08 | إعادة الاختبار (M10/M06) | P0 - High | NOT_IN_DEMO | **SKIPPED (NOT_IN_DEMO)** | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-09 | المراجعة والاعتماد والتوقيع الإلكتروني (M11) | P0 - High | PARTIAL | **PARTIAL** | PASS | skip (NO_TEST_ACCOUNT) | skip (NOT_IN_DEMO) |
| AT-10 | حماية النتائج بعد الاعتماد وسجل التدقيق (M10/M15) | P0 - High | PARTIAL | **PARTIAL** | PASS | - | mixed (PARTIAL,skip) |
| AT-11 | إصدار شهادات التحليل CoA (M12) | P0 - High | NOT_IN_DEMO | **SKIPPED (NOT_IN_DEMO)** | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-12 | التحقق من الشهادة عبر رمز QR (M12) | P0 - High | NOT_IN_DEMO | **SKIPPED (NOT_IN_DEMO)** | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-13 | أمن الوصول وفرض الصلاحيات على الخادم (M15) | P0 - Critical | COVERED | **PASS** | PASS | PASS | PASS |
| AT-14 | النسخ الاحتياطي والاستعادة (M15) | P0 - High | DEFERRED | **DEFERRED** | PASS | skip (DEFERRED) | skip (DEFERRED) |
| AT-15 | المكتبة التنظيمية والدساتير (M17) | P1 - Medium | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-16 | المكتبة التنظيمية وحدود المواصفات (M17/M06) | P0 - High | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-17 | تاريخية الإصدارات المرجعية (M17/M06) | P1 - Medium | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-18 | المساعد الذكي واسترجاع الاستشهادات (M18) | P1 - Medium | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-19 | منع تسرب الوثائق غير المصرح بها عبر AI (M18) | P0 - Critical | NOT_IN_DEMO | **SKIPPED (NOT_IN_DEMO)** | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-20 | حوكمة AI ومنع الإجراءات التنظيمية (M18) | P0 - Critical | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NO_TEST_ACCOUNT) | skip (NOT_IN_DEMO) |
| AT-21 | الامتناع عن الهلوسة عند نقص المصادر (M18) | P1 - Medium | NOT_IN_DEMO | **SKIPPED (NOT_IN_DEMO)** | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-22 | ذكاء الموارد واستبعاد الأجهزة غير الجاهزة (M19) | P1 - Medium | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-23 | شفافية حداثة بيانات الموارد (M19) | P2 - Low | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-24 | التشغيل دون اتصال وتكرار الإرسال Idempotency (M20) | P0 - High | PARTIAL | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-25 | اكتشاف وحل تعارضات المزامنة (M20) | P1 - Medium | NOT_IN_DEMO | **SKIPPED (NOT_IN_DEMO)** | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-26 | حظر مزامنة مستخدم أو جهاز مُلغى (M20) | P0 - Critical | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-27 | التحقق الحاسوبي ومصفوفة التتبع (M21) | P1 - Medium | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-28 | ضبط التغيير قبل النشر (M21/M15) | P0 - High | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-29 | إغلاق التحقق ومنع الإغلاق بانحراف مفتوح (M21) | P0 - High | NOT_IN_DEMO | **PARTIAL** | PASS | skip (NOT_IN_DEMO) | skip (NOT_IN_DEMO) |
| AT-30 | سلسلة الحيازة الرقمية والتسليم (M16) | P0 - High | NOT_IN_DEMO | **PARTIAL** | skip (NOT_IN_DEMO) | - | PASS |
| AT-31 | عدم قابلية تعديل سجل الحيازة (M16) | P0 - Critical | COVERED | **PASS** | PASS | PASS | PASS |
| AT-32 | كشف عدم تطابق حالة العينة عند الاستلام (M16/M02) | P1 - Medium | NOT_IN_DEMO | **PARTIAL** | skip (NOT_IN_DEMO) | - | PASS |
| AT-33 | فرض مصفوفة RBAC وفصل الواجبات على الخادم (M15) | P0 - Critical | COVERED | **PARTIAL** | PASS | PASS | mixed (PARTIAL,PASS,skip) |
| AT-34 | قابلية النقل والاستعادة على بيئة محلية (M24/Arch) | P1 - Medium | DEFERRED | **DEFERRED** | PASS | skip (NO_TEST_ACCOUNT) | skip (DEFERRED) |

## 3. Evidence detail

### AT-01 — PARTIAL
- [DB] `PASS` samples_request_fk: DB catalog check — samples references test_requests
- [DB] `PASS` samples_sample_no_unique: DB catalog check — unique key on samples.sample_no
- [DB] `PASS` samples_status_chk_lifecycle: DB catalog check — MBS 15.4 lifecycle list (0012)
- [API] `PASS` API-AT01-a: synthetic sample visible to SUPER_ADMIN, hidden from anon — admin=200/1 anon=401
- [E2E] `PASS` AT-01 gated: receive a SIMULATED sample; stale submit refused (409); SHA-256 evidence upload: browser test
- [E2E] `PARTIAL` AT-01 read: synthetic sample visible to SUPER_ADMIN: browser test — PARTIAL: read part only. Intake, accession, and label flows are not built (see the skipped test below).

### AT-02 — PASS
- [DB] `PASS` samples_status_chk_exists: DB catalog check — list constraint present (existence only); rejection behaviour is in T-DB-19; UI rejection flow NOT_IN_DEMO
- [API] `PASS` W1-validate-receive: receive with empty body refused (422 VALIDATION) — status=422
- [API] `PASS` W1-bad-uuid: non-UUID sample id refused (422) — status=422
- [API] `PASS` W1-bad-json: malformed JSON refused (400 BAD_JSON) — status=400
- [API] `PASS` W1-enum: status outside the allowed list refused (422) — status=422
- [API] `PASS` W1-version: stale expected_version refused (409 VERSION_CONFLICT) — status=409 code=VERSION_CONFLICT
- [E2E] `PASS` AT-02 gated: intake decisions; reject needs a reason (422); stale status refused (409); rejection recorded: browser test

### AT-03 — SKIPPED (NOT_IN_DEMO)
- [DB] `SKIP:NOT_IN_DEMO` method_versions_effective_range: DB catalog check — SKIPPED: NOT_IN_DEMO write flow; no DB check defined for AT-03 in baseline
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-03 OQ scenario (إدارة الاختبارات (M05)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-04 — PARTIAL
- [DB] `PASS` ck_instruments_status_values: DB catalog check — calibration and out-of-service states (0014)
- [API] `SKIP:NO_TEST_ACCOUNT` API-INSTRUMENT_OFFICER: role INSTRUMENT_OFFICER has no Demo test account — NO_TEST_ACCOUNT
- [E2E] `SKIP:NOT_IN_DEMO` AT-04 OQ scenario (إدارة الأجهزة والمعايرة (M07)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-05 — PARTIAL
- [DB] `PASS` competency_assessor_not_self: DB catalog check — 0014
- [DB] `PASS` instrument_auth_not_self: DB catalog check — 0014
- [API] `SKIP:NO_TEST_ACCOUNT` API-TRAINING_COORDINATOR: role TRAINING_COORDINATOR has no Demo test account — NO_TEST_ACCOUNT
- [E2E] `SKIP:NOT_IN_DEMO` AT-05 OQ scenario (التدريب وكفاءة المحللين (M13)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-06 — PARTIAL
- [DB] `PASS` rounding_rule_list: DB catalog check — DEC-57 list (0014)
- [DB] `PASS` significant_figures_range: DB catalog check — DEC-57 range 1..12 (0014)
- [E2E] `SKIP:NOT_IN_DEMO` AT-06 OQ scenario (تسجيل النتائج والمواصفات (M10/M06)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-07 — PARTIAL
- [DB] `PASS` oos_phase_list: DB catalog check — OOS phases (0014)
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-07 OQ scenario (إدارة نتائج خارج المواصفة OOS (M06)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-08 — SKIPPED (NOT_IN_DEMO)
- [DB] `SKIP:NOT_IN_DEMO` retest_rules: DB catalog check — SKIPPED: NOT_IN_DEMO; no DB check defined for AT-08 in baseline
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-08 OQ scenario (إعادة الاختبار (M10/M06)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-09 — PARTIAL
- [DB] `PASS` derived_roles_no_approve_sign: DB catalog check — DEC-58
- [API] `SKIP:NO_TEST_ACCOUNT` API-TECH_REVIEWER / AUTHORIZED_APPROVER: role TECH_REVIEWER / AUTHORIZED_APPROVER has no Demo test account — NO_TEST_ACCOUNT
- [E2E] `SKIP:NOT_IN_DEMO` AT-09 OQ scenario (المراجعة والاعتماد والتوقيع الإلكتروني (M11)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-10 — PARTIAL
- [DB] `PASS` audit_events_append_only: DB catalog check — trg_append_only (0002)
- [E2E] `PARTIAL` AT-10 audit trail shows rows to SUPER_ADMIN: browser test — PARTIAL: read-only audit view. Append-only enforcement is checked in the database layer (T-DB-22, oq_db_checks).
- [E2E] `SKIP:NOT_IN_DEMO` AT-10 full OQ scenario (write and workflow steps): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-11 — SKIPPED (NOT_IN_DEMO)
- [DB] `SKIP:NOT_IN_DEMO` coa_issue_rules: DB catalog check — SKIPPED: NOT_IN_DEMO; no DB check defined for AT-11 in baseline
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-11 OQ scenario (إصدار شهادات التحليل CoA (M12)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-12 — SKIPPED (NOT_IN_DEMO)
- [DB] `SKIP:NOT_IN_DEMO` coa_verify_rules: DB catalog check — SKIPPED: NOT_IN_DEMO; no DB check defined for AT-12 in baseline
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-12 OQ scenario (التحقق من الشهادة عبر رمز QR (M12)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-13 — PASS
- [DB] `PASS` authenticated_select_only_on_allowlist_new_tables: DB catalog check — DEC-67 B: authenticated SELECT only, on the 0017/0018 allow-list; no USING (true) policy
- [DB] `PASS` no_write_or_anon_grants_new_tables: DB catalog check — DEC-67 A: no INSERT/UPDATE/DELETE/TRUNCATE to anon or authenticated; no grant to anon
- [DB] `PASS` rls_enabled_new_tables: DB catalog check — 11 tables with RLS (0014)
- [API] `PASS` API-anon-test_results: anon read of test_results is refused or empty — status=401
- [API] `PASS` API-anon-custody_events: anon read of custody_events is refused or empty — status=401
- [API] `PASS` API-anon-audit_events: anon read of audit_events is refused or empty — status=401
- [API] `PASS` API-anon-system_settings: anon read of system_settings is refused or empty — status=401
- [API] `PASS` API-analyst-system_settings: ANALYST cannot read system_settings — status=403
- [API] `PASS` W1-anon-write: anonymous POST /requests refused (401) — status=401
- [API] `PASS` W1-anon-read: anonymous GET sample refused (401) — status=401
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /dash/exec: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /dash/kpi: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /dash/dept: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /dash/oos: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /dash/workload: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /smp/req-list: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /smp/req-new: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /smp/intake: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /smp/accession: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /smp/locations: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /smp/reject: browser test
- [E2E] `PASS` AT-13 forbidden state for ANALYST: /rpt/custody: browser test
- [E2E] `PASS` AT-13 anonymous access to protected screens redirects to login: browser test
- [E2E] `PASS` AT-13 ANALYST is denied admin screens: browser test
- [E2E] `PASS` AT-13 service role key is absent from the served login page: browser test

### AT-14 — DEFERRED
- [DB] `PASS` rpo_rto_baseline_present: DB catalog check — DEC-61 values stored; restore test DEFERRED
- [API] `SKIP:DEFERRED` API-restore: DEFERRED: restore test is tied to the backup work (DEC-55)
- [E2E] `SKIP:DEFERRED` AT-14 OQ scenario (النسخ الاحتياطي والاستعادة (M15)): browser test (not executed) — DEFERRED: restore test is tied to the backup work (DEC-55); requires the backup runbook execution.

### AT-15 — PARTIAL
- [DB] `PASS` regulatory_source_category_list: DB catalog check — F5 normalization (0014)
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-15 OQ scenario (المكتبة التنظيمية والدساتير (M17)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-16 — PARTIAL
- [DB] `PASS` specification_limits_bounds: DB catalog check — lower <= upper (0014)
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-16 OQ scenario (المكتبة التنظيمية وحدود المواصفات (M17/M06)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-17 — PARTIAL
- [DB] `PASS` regulatory_editions_effective_range: DB catalog check — effective range check only; version history UI NOT_IN_DEMO
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-17 OQ scenario (تاريخية الإصدارات المرجعية (M17/M06)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-18 — PARTIAL
- [DB] `PASS` relevance_score_range: DB catalog check — 0..1 (0010)
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-18 OQ scenario (المساعد الذكي واسترجاع الاستشهادات (M18)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-19 — SKIPPED (NOT_IN_DEMO)
- [DB] `SKIP:NOT_IN_DEMO` ai_document_acl: DB catalog check — SKIPPED: NOT_IN_DEMO; no AI screen in Demo
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-19 OQ scenario (منع تسرب الوثائق غير المصرح بها عبر AI (M18)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-20 — PARTIAL
- [DB] `PASS` ai_policy_events_append_only: DB catalog check — trg_append_only; AI_SERVICE role has no write path in Demo
- [API] `SKIP:NO_TEST_ACCOUNT` API-AI_SERVICE: role AI_SERVICE has no Demo test account — NO_TEST_ACCOUNT
- [E2E] `SKIP:NOT_IN_DEMO` AT-20 OQ scenario (حوكمة AI ومنع الإجراءات التنظيمية (M18)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-21 — SKIPPED (NOT_IN_DEMO)
- [DB] `SKIP:NOT_IN_DEMO` ai_abstention: DB catalog check — SKIPPED: NOT_IN_DEMO; no AI screen in Demo
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-21 OQ scenario (الامتناع عن الهلوسة عند نقص المصادر (M18)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-22 — PARTIAL
- [DB] `PASS` utilization_pct_bounds: DB catalog check — 0..100 (0013)
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-22 OQ scenario (ذكاء الموارد واستبعاد الأجهزة غير الجاهزة (M19)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-23 — PARTIAL
- [DB] `PASS` queue_age_nonneg: DB catalog check — >= 0 (0014)
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-23 OQ scenario (شفافية حداثة بيانات الموارد (M19)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-24 — PARTIAL
- [DB] `PASS` offline_prohibited_operations_seeded: DB catalog check — ADR-006 list (0014)
- [DB] `PASS` sync_idempotency_unique: DB catalog check — sync_queue_items
- [API] `SKIP:NOT_IN_DEMO` API-sync: NOT_IN_DEMO: offline sync endpoints not built (DB idempotency is checked in oq_db_checks)
- [E2E] `SKIP:NOT_IN_DEMO` AT-24 OQ scenario (التشغيل دون اتصال وتكرار الإرسال Idempotency (M20)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-25 — SKIPPED (NOT_IN_DEMO)
- [DB] `SKIP:NOT_IN_DEMO` sync_conflict_resolution: DB catalog check — SKIPPED: NOT_IN_DEMO; offline UI not built
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-25 OQ scenario (اكتشاف وحل تعارضات المزامنة (M20)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-26 — PARTIAL
- [DB] `PASS` users_status_list: DB catalog check — 0014 status list
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-26 OQ scenario (حظر مزامنة مستخدم أو جهاز مُلغى (M20)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-27 — PARTIAL
- [DB] `PASS` fmea_rpn_generated: DB catalog check — RPN is a stored generated column
- [DB] `PASS` validation_doc_type_list: DB catalog check — 0014
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-27 OQ scenario (التحقق الحاسوبي ومصفوفة التتبع (M21)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-28 — PARTIAL
- [DB] `PASS` change_control_status_list: DB catalog check — 0014
- [DB] `PASS` policy_exception_non_exemptable: DB catalog check — BR-02 (0014)
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-28 OQ scenario (ضبط التغيير قبل النشر (M21/M15)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-29 — PARTIAL
- [DB] `PASS` validation_project_status_list: DB catalog check — 0014
- [API] `SKIP:NOT_IN_DEMO` API-surface: NOT_IN_DEMO: no write or read API surface for this requirement in the Demo (DEC-37)
- [E2E] `SKIP:NOT_IN_DEMO` AT-29 OQ scenario (إغلاق التحقق ومنع الإغلاق بانحراف مفتوح (M21)): browser test (not executed) — NOT_IN_DEMO: write or read flow not built in the Demo (DEC-37); test skeleton from OQ master, enable when the module is built.

### AT-30 — PARTIAL
- [DB] `SKIP:NOT_IN_DEMO` custody_chain_rules: DB catalog check — SKIPPED: NOT_IN_DEMO write flow; no DB check defined for AT-30 in baseline
- [E2E] `PASS` AT-30 gated: handover to ANALYST, recipient acknowledges, second acknowledgement refused (409): browser test

### AT-31 — PASS
- [DB] `PASS` custody_events_append_only: DB catalog check — trg_append_only; behaviour in integrity T-DB-22
- [API] `PASS` API-qa-write-custody_events: QA write to custody_events matches nothing and is refused or empty (append-only also covered by DB check) — status=403
- [E2E] `PASS` AT-31 gated: custody events cannot be changed directly; QA correction adds a linked event and leaves the original: browser test

### AT-32 — PARTIAL
- [DB] `SKIP:NOT_IN_DEMO` receipt_mismatch_rules: DB catalog check — SKIPPED: NOT_IN_DEMO; no DB check defined for AT-32 in baseline
- [E2E] `PASS` AT-32 gated: seal mismatch at acknowledgement opens a quality event, holds the sample and blocks intake: browser test

### AT-33 — PARTIAL
- [DB] `PASS` derived_roles_no_approve_sign: DB catalog check — DEC-58
- [DB] `PASS` import_blocks_regulated_entities: DB catalog check — 0014 FR-048
- [API] `PASS` API-analyst-audit_events: ANALYST cannot read audit_events (rows returned must be 0) — status=200 rows=0
- [API] `PASS` API-analyst-write-system_settings: ANALYST write to system_settings refused (filter matches no rows) — status=403
- [API] `PASS` W1-analyst-receive: ANALYST refused receiving (403 FORBIDDEN_ROLE) — status=403 code=FORBIDDEN_ROLE
- [API] `PASS` W1-analyst-accession: ANALYST refused accession (403 FORBIDDEN_ROLE) — status=403 code=FORBIDDEN_ROLE
- [API] `PASS` W1-analyst-evidence: ANALYST refused evidence upload (403) — status=403 code=FORBIDDEN
- [API] `PASS` W1-blind-analyst: analyst sample read: requester fields removed (BR-15) — status=200 keys=id,sample_no,status,version,type,product_id,batch_id,request_id,request_no
- [API] `PASS` W1-blind-admin: admin sample read: requester_id key present — status=200
- [API] `PASS` W1-corr: client correlation id echoed in header and body — header=9b1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d
- [E2E] `PASS` AT-33 SUPER_ADMIN sees the RBAC matrix with the approve column: browser test
- [E2E] `PARTIAL` AT-33 ANALYST and QA_OFFICER are denied the RBAC screen: browser test — PARTIAL: screen level only for SUPER_ADMIN, ANALYST, QA_OFFICER. Derived roles are checked in the database layer.
- [E2E] `SKIP:NO_TEST_ACCOUNT` AT-33 derived roles (AUDITOR, INSTRUMENT_OFFICER, INVENTORY_OFFICER, TRAINING_COORDINATOR, AI_SERVICE) screen denial: browser test (not executed) — NO_TEST_ACCOUNT: no Demo account for these roles. DB check AT-33 derived_roles_no_approve_sign covers the permission data.

### AT-34 — DEFERRED
- [DB] `PASS` import_guard_present: DB catalog check — guard only; portability PoC DEFERRED
- [API] `SKIP:NO_TEST_ACCOUNT` API-IT_INFRA_LEAD: role IT_INFRA_LEAD has no Demo test account — NO_TEST_ACCOUNT
- [E2E] `SKIP:DEFERRED` AT-34 OQ scenario (قابلية النقل والاستعادة على بيئة محلية (M24/Arch)): browser test (not executed) — DEFERRED: portability proof of concept is tied to the backup and export work (DEC-55).

## 4. Not claimed by this run
- No acceptance test is claimed PASS unless every item for it passed. NOT_IN_DEMO (DEC-37) and DEFERRED (DEC-55) tests are skipped by design.
- Accounts for TECH_REVIEWER, AUTHORIZED_APPROVER, TRAINING_COORDINATOR, INSTRUMENT_OFFICER, AI_SERVICE and IT_INFRA_LEAD do not exist in the Demo; tests that need them are skipped (NO_TEST_ACCOUNT).
- Test IDs for the 0014 database checks: T-DB-23..29. T-DB-22 stays AT-31. The OQ plan hook IDs T-DB-24, T-DB-25, T-DB-28 were written for the earlier numbering; see docs/validation/TEST_ID_MAPPING.md.
- Restore test (AT-14) and portability PoC (AT-34) are DEFERRED with the backup work.
- Evidence files: tests/evidence/oq-latest/ (db-results.json, api-results.json, e2e-results.json, summary.json, screenshots).
