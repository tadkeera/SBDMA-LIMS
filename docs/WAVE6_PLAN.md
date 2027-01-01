# Wave 6 · Plan

Status: **6A-0 planning, pending owner approval under DEC-101.** No app code, no migration, no `SIMULATED` rows. `0048` is NOT authorised. Station 6A starts only after the owner's decision in §6.

Base: `origin/main` at `a80ce52` (DEC-100), plus the 6A-0 commits `d89edbf` and `41ab050`, which the owner merged to `main` through PR #4 as merge commit `51d5a5b` (identical tree to `41ab050`). Working branch: `staging/wave-6`.

Sources: `docs/PAGE_SPEC_MASTER_APPROVED_173.csv` (approved spec, 33 rows for M17–M21), live read-only schema inventory (`docs/WAVE6_6A0_GAP_NOTE.md` §2–§4), `docs/WAVE5_CLOSE_REPORT.md` §7.

## 1. Scope and screen inventory

Wave 6 covers 33 screens that are SPECIFIED in the manifest and not yet registered in `web/lib/w1/pages.ts`.

| Module | Screens | Page IDs |
|---|---|---|
| M17 Regulatory registry | 4 | `PG-REG-SOURCES`, `PG-REG-EDITIONS`, `PG-REG-REFS`, `PG-REG-LICENSE` |
| M18 AI assistant | 7 | `PG-AI-CHAT`, `PG-AI-SEARCH`, `PG-AI-SOURCES`, `PG-AI-PDF`, `PG-AI-OOS`, `PG-AI-INSIGHTS`, `PG-AI-FEEDBACK` |
| M19 Resource usage | 1 | `PG-RES-USAGE` |
| M20 Offline work | 8 | `PG-OFF-STATUS`, `PG-OFF-CACHE`, `PG-OFF-DRAFTS`, `PG-OFF-QUEUE`, `PG-OFF-CONFLICTS`, `PG-OFF-FAILED`, `PG-OFF-HISTORY`, `PG-OFF-POLICY` |
| M21 Validation and GAMP 5 | 13 | `PG-VAL-PROJECT`, `PG-VAL-URS`, `PG-VAL-FS`, `PG-VAL-DS`, `PG-VAL-RISK`, `PG-VAL-TRACE`, `PG-VAL-PROTOCOLS`, `PG-VAL-IQ`, `PG-VAL-OQ`, `PG-VAL-PQ`, `PG-VAL-EVIDENCE`, `PG-VAL-CHANGE`, `PG-VAL-SUMMARY` |

**Total: 33.** Correction to the earlier session note: M18 has **7** screens, not 6. Counts: 4 + 7 + 1 + 8 + 13 = 33.

### 1.1 Full table

The "Roles allowed" column is copied from the approved spec. The "Read / write" column is my reading of the spec's Actions column, not an approved field. It is a working label. Rows marked "يحتاج تأكيد المالك" (owner to confirm) are not classified, and the owner must confirm them in §6.

Counts: write 19, read + write 5, read only 3, owner to confirm 6.

| # | Page ID | Page (EN) | Module | Route | Roles allowed (verbatim from spec) | Read / write |
|---|---|---|---|---|---|---|
| 1 | `PG-REG-SOURCES` | Standard Sources | M17 | `/reg/sources` | QA_OFFICER (إدارة المصادر التنظيمية)، DEPT_MANAGER وTECH_REVIEWER وAUTH_APPROVER وLAB_DIRECTOR وAUDITOR (عرض)، ANALYST (عرض قرائي). | كتابة |
| 2 | `PG-REG-EDITIONS` | Edition Register | M17 | `/reg/editions` | QA_OFFICER (إدارة الإصدارات ومراجعة التغييرات)، AUTH_APPROVER وLAB_DIRECTOR وDEPT_MANAGER وTECH_REVIEWER وAUDITOR (عرض). | كتابة |
| 3 | `PG-REG-REFS` | Reference Documents | M17 | `/reg/refs` | QA_OFFICER (إضافة وتوثيق المراجع وربطها بالمواصفات)، DEPT_MANAGER وTECH_REVIEWER وAUTH_APPROVER وAUDITOR (عرض)، ANALYST (عرض المراجع المسموح بها وفق access_class وACL). | كتابة |
| 4 | `PG-REG-LICENSE` | License / Access Metadata | M17 | `/reg/license` | QA_OFFICER وSUPER_ADMIN (إدارة بيانات الترخيص وضوابط الوصول)، LAB_DIRECTOR وAUDITOR (عرض ومراجعة الامتثال للترخيص). | كتابة |
| 5 | `PG-RES-USAGE` | Instrument Usage | M19 | `/res/usage` | INSTRUMENT_OFFICER وDEPT_MANAGER وLAB_DIRECTOR وQA_OFFICER (عرض ومراقبة واستجابة لتنبيهات الموارد)، AUDITOR (عرض وتصدير). | قراءة + كتابة |
| 6 | `PG-AI-CHAT` | Chat / Ask | M18 | `/ai/chat` | جميع الأدوار المصادق عليها والمخوّلة بميزة M18، مع تطبيق صارم لصلاحيات ACL/RLS على مستوى المستخدم قبل الاسترجاع (AT-19). | كتابة |
| 7 | `PG-AI-SEARCH` | Search Results | M18 | `/ai/search` | جميع الأدوار المصادق عليها ضمن نطاق ACL/RLS الخاص بكل دور (AT-19). | يحتاج تأكيد المالك |
| 8 | `PG-AI-SOURCES` | Source Viewer | M18 | `/ai/sources` | جميع الأدوار المصادق عليها (عرض المقاطع المستشهد بها المسموح بها فقط وفق ACL)، QA_OFFICER وSUPER_ADMIN (إدارة إدراج المصادر وفهرستها ai_sources وسجل النماذج ai_model_registry). | قراءة فقط |
| 9 | `PG-AI-PDF` | PDF Extraction | M18 | `/ai/pdf` | QA_OFFICER وRECEPTION_OFFICER وDEPT_MANAGER وTECH_REVIEWER (رفع واستخلاص مقترحات مسودة من ملفات مثل CoA خارجي أو مونوغراف ضمن الصلاحية). يُحجب عن الحفظ التلقائي المباشر بدون مراجعة بشرية. | كتابة |
| 10 | `PG-AI-OOS` | OOS Summary | M18 | `/ai/oos` | QA_OFFICER وTECH_REVIEWER وDEPT_MANAGER وAUTH_APPROVER وLAB_DIRECTOR (ضمن نطاق صلاحياتهم على ملف OOS). يُحجب عن ANALYST إذا كان ملف OOS يكشف بيانات خاضعة لـ Blinding. | يحتاج تأكيد المالك |
| 11 | `PG-AI-INSIGHTS` | Management Insights | M18 | `/ai/insights` | LAB_DIRECTOR وQA_OFFICER وDEPT_MANAGER (ضمن نطاق قسمه) وAUDITOR (عرض). | يحتاج تأكيد المالك |
| 12 | `PG-AI-FEEDBACK` | Feedback / Confidence | M18 | `/ai/feedback` | جميع مستخدمي M18 (تقديم تقييم على إجاباتهم فقط)، QA_OFFICER وSUPER_ADMIN وAUDITOR (مراجعة كافة التقييمات ومؤشرات الدقة وسجل انتهاكات السياسة ai_policy_events). | قراءة + كتابة |
| 13 | `PG-OFF-STATUS` | Offline Status | M20 | `/off/status` | جميع الأدوار المصرح لها بالعمل المحدود دون اتصال وفق offline_policy_rules (مثل ANALYST وRECEPTION_OFFICER لعرض حالة جهازهم فقط)، SUPER_ADMIN وQA_OFFICER وAUDITOR (مراقبة كافة الأجهزة المسجلة sync_devices وإلغاء تخويل جهاز). | قراءة فقط |
| 14 | `PG-OFF-CACHE` | Cached Work Queue | M20 | `/off/cache` | ANALYST وRECEPTION_OFFICER (ضمن السياسة المعتمدة في offline_policy_rules لمهامهم المسندة فقط). يُحجب عن تخزين سجلات غير مصرح بها أو خارج نطاق الدور. | يحتاج تأكيد المالك |
| 15 | `PG-OFF-DRAFTS` | Local Drafts | M20 | `/off/drafts` | المستخدمون المصرح لهم بإنشاء مسودات محدودة دون اتصال وفق offline_policy_rules (مثل ANALYST لمسودات قراءات ELN المسموحة فقط). كل مستخدم يرى مسوداته على جهازه فقط. | كتابة |
| 16 | `PG-OFF-QUEUE` | Sync Queue | M20 | `/off/queue` | صاحب الجهاز (عرض طابور جهازه وتشغيل المزامنة)، SUPER_ADMIN وQA_OFFICER وAUDITOR (عرض مراقبة طوابير الأجهزة للامتثال). | قراءة + كتابة |
| 17 | `PG-OFF-CONFLICTS` | Conflict Resolution | M20 | `/off/conflicts` | صاحب العملية (عرض ومقارنة واقتراح الحل)، DEPT_MANAGER وQA_OFFICER (مراجعة واعتماد حل التعارضات في البيانات التشغيلية الحساسة)، AUDITOR (عرض السجل الكامل). | كتابة |
| 18 | `PG-OFF-FAILED` | Failed Sync | M20 | `/off/failed` | صاحب الجهاز (عرض أخطاء جهازه وإعادة المحاولة للأخطاء التقنية المؤقتة)، SUPER_ADMIN وQA_OFFICER وAUDITOR (عرض ومراجعة كافة الإخفاقات). | قراءة + كتابة |
| 19 | `PG-OFF-HISTORY` | Sync History | M20 | `/off/history` | صاحب الجهاز (عرض تاريخ جهازه فقط)، SUPER_ADMIN وQA_OFFICER وAUDITOR (عرض وتصدير سجل sync_audit_events لكافة الأجهزة). | قراءة فقط |
| 20 | `PG-OFF-POLICY` | Device Data Policy | M20 | `/off/policy` | SUPER_ADMIN وQA_OFFICER (إعداد ومراجعة سياسات offline_policy_rules؛ التفعيل يتطلب موافقة QA)، LAB_DIRECTOR وAUDITOR (عرض). | كتابة |
| 21 | `PG-VAL-PROJECT` | Validation Project | M21 | `/val/project` | QA_OFFICER (إدارة مشاريع التحقق والإشراف التنظيمي)، SUPER_ADMIN (مشارك تقني في النطاق والبيئة)، LAB_DIRECTOR وAUTH_APPROVER وAUDITOR (عرض واعتماد وفق التفويض). | كتابة |
| 22 | `PG-VAL-URS` | URS | M21 | `/val/urs` | QA_OFFICER وDEPT_MANAGER وLAB_DIRECTOR (إعداد ومراجعة متطلبات المستخدم)، AUTH_APPROVER (اعتماد بتفويض)، SUPER_ADMIN وAUDITOR (عرض). | كتابة |
| 23 | `PG-VAL-FS` | FS | M21 | `/val/fs` | QA_OFFICER (مراجعة واعتماد جودي)، SUPER_ADMIN/الفريق التقني (إعداد)، DEPT_MANAGER وLAB_DIRECTOR وAUDITOR (عرض). | كتابة |
| 24 | `PG-VAL-DS` | DS | M21 | `/val/ds` | SUPER_ADMIN/الفريق التقني (إعداد وتحديث المراجع التصميمية)، QA_OFFICER (مراجعة واعتماد)، AUDITOR وLAB_DIRECTOR (عرض). | كتابة |
| 25 | `PG-VAL-RISK` | Risk Register | M21 | `/val/risk` | QA_OFFICER (إدارة واعتماد تقييم المخاطر)، DEPT_MANAGER وSUPER_ADMIN (المشاركة في التحليل)، LAB_DIRECTOR وAUDITOR (عرض). | كتابة |
| 26 | `PG-VAL-TRACE` | Traceability Matrix | M21 | `/val/trace` | QA_OFFICER (إدارة التحقق من التغطية وإغلاق الفجوات)، SUPER_ADMIN وDEPT_MANAGER وLAB_DIRECTOR وAUDITOR (عرض وتصدير). | يحتاج تأكيد المالك |
| 27 | `PG-VAL-PROTOCOLS` | Test Protocols | M21 | `/val/protocols` | QA_OFFICER (مراجعة واعتماد البروتوكولات)، الفريق التقني/SUPER_ADMIN (إعداد حالات الاختبار)، DEPT_MANAGER وAUDITOR (عرض). | كتابة |
| 28 | `PG-VAL-IQ` | IQ | M21 | `/val/iq` | SUPER_ADMIN/المُنفّذ المخوّل (تنفيذ وتسجيل النتائج ورفع الأدلة)، QA_OFFICER (مراجعة واعتماد نتائج IQ — لا يجوز للمنفذ اعتماد تنفيذه)، AUDITOR (عرض). | قراءة + كتابة |
| 29 | `PG-VAL-OQ` | OQ | M21 | `/val/oq` | المنفّذ المخوّل (QA/مختبر تحقق مستقل عن المطورين)، QA_OFFICER (مراجعة واعتماد نتائج OQ وإدارة الانحرافات)، AUDITOR وLAB_DIRECTOR (عرض). | كتابة |
| 30 | `PG-VAL-PQ` | PQ | M21 | `/val/pq` | مستخدمو المختبر المعتمدون للتشغيل التجريبي (ANALYST/TECH_REVIEWER/DEPT_MANAGER/AUTH_APPROVER بإشراف QA)، QA_OFFICER (مراجعة واعتماد PQ)، LAB_DIRECTOR وAUDITOR (عرض). | كتابة |
| 31 | `PG-VAL-EVIDENCE` | Evidence Repository | M21 | `/val/evidence` | منفّذو اختبارات التحقق (رفع الأدلة)، QA_OFFICER (مراجعة وتثبيت الأدلة)، AUDITOR وLAB_DIRECTOR وSUPER_ADMIN (عرض وتنزيل للتحقق). | كتابة |
| 32 | `PG-VAL-CHANGE` | Change Control | M21 | `/val/change` | SUPER_ADMIN وDEPT_MANAGER وQA_OFFICER (تقديم طلبات التغيير وتقييم الأثر)، QA_OFFICER وAUTH_APPROVER (اعتماد التغيير بتفويض — لا يجوز لمقدم الطلب اعتماده)، LAB_DIRECTOR وAUDITOR (عرض). | كتابة |
| 33 | `PG-VAL-SUMMARY` | Validation Summary | M21 | `/val/summary` | QA_OFFICER (إعداد ومراجعة التقرير النهائي)، AUTH_APPROVER وLAB_DIRECTOR (الاعتماد النهائي والتوقيع الإلكتروني لإطلاق النظام في الإنتاج)، AUDITOR وSUPER_ADMIN (عرض وتصدير). | يحتاج تأكيد المالك |

## 2. Station breakdown

The split below keeps each station to a balanced, testable set of screens. The three UI stations (6C-1, 6C-2, 6C-3) each depend on the database and API stations before them.

| Station | Content | Gate to enter | Gate to exit |
|---|---|---|---|
| **6A-0** | Read-only planning, schema inventory, verified manifest retag (94 W1–W3), this plan, gap note | Owner's instruction (Directive 34) | Secret scan 0 hits, `tsc` exit 0, `next build` exit 0, Vercel READY on the last pushed SHA, owner approval under DEC-101 |
| **6A** (database) | Migrations from `0048` onward (cumulative). (a) Fix `GAP-5C3-IMPORT-SAMPLES-DB`: add `samples` to `ck_import_blocks_regulated_records`. (b) All tables, functions, RLS and grants that M17–M21 need, delivered in one pass. Per DEC-67: zero direct grants to `anon`, `authenticated`, `PUBLIC`, not even `SELECT`. Per DEC-09, DEC-14 and DEC-58 as they apply. | DEC-101 approval; §6 decisions answered | Migration tests, RLS/grant matrix test (zero direct privileges on new tables), `ai_policy_events` writes verified, `samples` import blocked by the constraint, no `SIMULATED` rows added |
| **6B** (API) | `/api/v1/wf6/` routes for M17–M21. All `service_role` use stays inside `web/lib/wf4.ts`. HTTP tests per route and role. | 6A closed | HTTP test suite for all 33 screens' actions, role matrix pass, no `service_role` outside `wf4.ts` |
| **6C-1** (UI) | M17 (4) + M18 (7) + M19 (1) = **12 screens** | 6B closed | Screens registered in `pages.ts`, IMPLEMENTED in manifest only with station proof, Playwright run on the 12 screens |
| **6C-2** (UI) | M20 (8) | 6C-1 closed | Same as 6C-1 for 8 screens, offline rules verified in UI and DB |
| **6C-3** (UI) | M21 (13) | 6C-2 closed | Same as 6C-1 for 13 screens, evidence and traceability verified |
| **Wave 6 close** | Unified close: AT and gap updates, manifest 173/173 IMPLEMENTED, close report | 6C-3 closed | Owner approval (DEC-1xx) |

Station order is fixed: 6A → 6B → 6C-1 → 6C-2 → 6C-3 → close. Any change needs an owner decision.

## 3. Acceptance targets

| Item | Current state | Target at Wave 6 close |
|---|---|---|
| `AT-14` (backup, restore, RPO/RTO) | PARTIAL | PASS only if `GAP-W5-PROD-BACKUP-RPO-RTO` is proven in production, and M21 `PG-VAL-EVIDENCE` and `PG-VAL-OQ` are delivered. Otherwise stays PARTIAL. |
| `AT-34` (validation and GAMP 5 evidence) | PARTIAL | PASS only with M21 delivered and OQ executed by an independent tester. |
| AI policy acceptance (M18) | Not yet defined as an AT | Proposed in §6.1: AI output is non-binding, `ai_policy_events` records every block, AI cannot approve results. Needs an AT number from the owner. |
| Offline prohibited operations (M20) | Setting exists: `offline.prohibited_operations` | Proposed in §6.2: the list is enforced in the DB and in the UI. Needs an AT number from the owner. |
| Manifest | 140 IMPLEMENTED / 33 SPECIFIED on `staging/wave-6` | 173 IMPLEMENTED / 0 SPECIFIED, each with station proof |

## 4. Rules that apply to every station

- No `SIMULATED` rows added (DEC-09). Existing `SIMULATED` records are kept.
- `QA_SignOff` stays empty (DEC-49).
- `T-APP-17` wording unchanged. `docs/AT_COVERAGE_MAP_WAVE3.csv` unchanged.
- `Ignored Build Step` not changed. Vercel settings not changed. No manual production deploy.
- Pushes only to `origin/staging/wave-6`.
- Credential files never read or printed. Only `stat` (mode 600) is allowed.
- Playwright mutating tests and `http_5b` are not rerun unless the owner instructs.
- `require_mfa_aal2 = false` in `public.wave4_controls` (verified read-only in 6A-0). Turning it on requires MFA enrolment first (DEC-16).
- Seven deferred 5C-2 gaps stay open. `GAP-5C3-LAB-DIRECTOR-M24` stays open and fail-closed (DEC-36). `GAP-5C3-DEPT-MANAGER-POSITIVE` stays Low and deferred.
- Migrations are cumulative and never edited after they are applied.

## 5. Gap carry-over

See `docs/WAVE6_6A0_GAP_NOTE.md` §5 for the full list. In short:
- Fixed in 6A: `GAP-5C3-IMPORT-SAMPLES-DB`.
- Open until production proof: `GAP-W5-PROD-BACKUP-RPO-RTO` (High), `GAP-W4-MFA-DEMO-ENROLLMENT` (High), `GAP-W4-TOKEN-ENTROPY` (High), `GAP-W4-CRED-EXPOSURE` (High).
- Pre-production blockers approved in DEC-100 (WAVE5_CLOSE_REPORT §7.1): all ten stay listed.

## 6. Owner decisions required before 6A (DEC-101)

Nothing in 6A starts until these are answered. Each item lists the options and my recommendation. The owner chooses.

### 6.1 M18 · AI assistant (7 screens), demo environment

Questions:
1. Does the demo use a **deterministic local retrieval and analysis engine** (keyword and BM25-style search over `ai_chunks`, with templated summaries built from DB rows), or an **external model provider**?
2. How are `ai_policy_events` rules enforced? Proposed: every blocked request (out-of-scope role, ACL denial, prohibited topic, missing source) writes one row to `ai_policy_events` in the same transaction as the block, and the UI shows the block reason.
3. How is "AI output is non-binding" enforced? Proposed: AI output is stored only as a suggestion (`ai_messages.role = 'assistant'`, `is_advisory = true`) and no RPC that approves, signs or issues accepts AI output as input. Enforced by DB constraint and by the RLS/grant matrix.
4. How is `AI_SERVICE` blocked from approval (DEC-58)? Proposed: a DB check that the approver's `wf4` action has no AI source and that `ai_*` tables cannot be referenced by approval functions (verified by a test).

Recommendation: a **deterministic local engine** for the demo (question 1). It is reproducible, needs no external key, and the exact behaviour can be tested. Provider integration waits for a separate owner decision.

### 6.2 M20 · Offline work (8 screens)

Questions:
1. How is `offline.prohibited_operations` enforced? The current value is `{"prohibited": ["ESIGN","APPROVE_RESULT","ISSUE_COA","CLOSE_OOS","RBAC_CHANGE","AUDIT_EXPORT"], "wipe_on_logout": true}`, locked (`is_locked_baseline = true`, `gmp_impact = true`). Proposed enforcement:
   - DB: every `wf*` write function reads the setting and rejects any prohibited operation when the request carries an offline flag. A lock-down test covers each listed operation.
   - UI: the same list hides or disables the action and shows the reason.
2. Where are drafts, the sync queue and conflicts stored? Proposed: **drafts and the local queue live in the browser** (IndexedDB, encrypted, wiped on logout per `wipe_on_logout`). **Sync outcomes go to the DB**: `sync_queue_items` (server-side mirror), `sync_conflicts`, `sync_audit_events`, `sync_devices`. The server tables already exist (see gap note §2).
3. Does the demo support real offline operation, or only a simulated offline mode? Proposed: simulated offline (the browser blocks network calls on demand), because a real offline test needs device control.

Recommendation: **browser for drafts and queue, DB for outcomes and audit**, with simulated offline in the demo.

### 6.3 M17 · Regulatory registry (4 screens) and M19 · Resource usage (1 screen)

Questions:
1. Does M17 use any external source (USP, BP, EP and others), or only local reference data? Proposed: **local reference data only** in the demo. The source list is seeded, and `license` fields are entered by QA, not fetched. No external call.
2. What is new versus existing? Existing tables cover M17 (`regulatory_sources`, `regulatory_editions`, `regulatory_references`, `regulatory_spec_links`, `regulatory_change_reviews`). Proposed: **no new tables for M17**, only the RPCs the screens need.
3. M19: `resource_status_snapshots` and `resource_alerts` already exist. Proposed: **no new tables**. The screen reads snapshots. Responding to an alert writes to `resource_alerts`.

Note: `resource_status_snapshots` already has a direct `SELECT` grant for `authenticated`. This conflicts with DEC-67 if DEC-67 applies to existing tables. Owner decides whether to revoke it (see gap note §3).

### 6.4 M21 · Validation and GAMP 5 (13 screens)

Questions:
1. How do `PG-VAL-EVIDENCE` and `PG-VAL-OQ` link to evidence and tests? Existing tables: `validation_evidence` (evidence items with SHA-256), `validation_tests` (test cases with `test_case_id`, `status`, `executed_by`, `executed_at`), `validation_trace_links` (URS → FS/DS → test → evidence), `validation_deviations`, `validation_risk_assessments`. Proposed: OQ execution writes to `validation_tests` and `validation_evidence`, and each evidence row stores its SHA-256. The trace matrix is computed from `validation_trace_links`.
2. What are the limits of `AT-14` and `AT-34` at close? Proposed: AT-34 can reach PASS when M21 is delivered and OQ is executed by an independent tester (not a developer). AT-14 stays PARTIAL until `GAP-W5-PROD-BACKUP-RPO-RTO` is proven in production. No AT is marked PASS on the demo alone for backup.
3. Independence: who counts as the independent OQ executor (role, and is the role the developer team)? Owner decides.

Recommendation: reuse the existing validation tables; **no new table for M21 unless the owner asks for a dedicated protocol table**, which the spec does not require.

## 7. Open risks

- The `main` production deploy is CANCELED by the Ignored Build Step. This is intended (DEC-93). Production is therefore not updated by merges to `main`.
- PR #4 put the 6A-0 docs and manifest retag on `main` before DEC-101. This does not change app behaviour (no app code changed), but it is outside the directive's sequence. The owner should confirm it is accepted.
- Direct grants to `authenticated` on existing Wave 4 and Wave 5 tables conflict with DEC-67 if that rule applies to them. Decision needed (gap note §3).

## 8. Approval request

Owner, please answer §6 and record the decision as DEC-101. Until then the next station is not started.
