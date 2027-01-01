# تقرير إغلاق المحطة 6A — الموجة 6 (طبقة قاعدة البيانات)

**الحالة: جزئي — قيد التنفيذ. المحطة غير مغلقة.**
هذا التقرير يسجّل ما تم فعلاً وما بقي، ولا يدّعي نجاح أي بوابة لم تُشغَّل.

| البند | القيمة |
|---|---|
| الفرع | `staging/wave-6` |
| أساس العمل | `8976ebd` (إغلاق 6A-0، معاينة Vercel `READY`) |
| نقطة التحقق المحلية | `7ce11ac` — **غير مدفوعة** إلى `origin` |
| القرار الحاكم | `DEC-101` (موافقة المالك على خطة 6A) |
| المشروع الحي | SBDMA-LIMS (`fuibcbzujdhrbwrnkzxu`) |

## 1. قرار المالك بشأن تعارض DEC-67

سُئل المالك عن تعارض قراءة الجدولين `resource_status_snapshots` و`sync_devices` من ثلاث شاشات مباشرةً. اختار: **سحب `SELECT` واستبداله بدوال قراءة محدودة (Revoke and repoint)**.

## 2. ما تم تنفيذه

### 2.1 الهجرة `0048`
ملف: `supabase/migrations/0048_wave6_6a_dec67_repoint_samples_fix.sql`

- **إغلاق `GAP-5C3-IMPORT-SAMPLES-DB`:** أُضيف `samples` إلى قيد `ck_import_blocks_regulated_records` على `import_batches`.
- **DEC-67:** سُحبت كل الصلاحيات المباشرة عن `resource_status_snapshots` و`sync_devices` من `PUBLIC` و`anon` و`authenticated`.
- **دوال بديلة (EXECUTE لـ `authenticated` فقط):**
  - `wf_list_resource_status_snapshots(p_limit)`: الشرط نفسه في سياسة RLS القديمة (`has_perm('view')` مع استبعاد `ANALYST` و`AI_SERVICE`).
  - `wf_list_sync_devices(p_limit)`: الشرط نفسه في سياسة RLS القديمة (السجلات الخاصة بالمستخدم، أو `SUPER_ADMIN`).
- لم تُعدَّل الهجرات `0001–0047`.

### 2.2 الأدلة
| الملف | المحتوى | النتيجة |
|---|---|---|
| `tests/evidence/w6-6a/migration_0048_dryrun_input.sql` | `BEGIN` + الهجرة + فحص بعدي + `ROLLBACK` | — |
| `tests/evidence/w6-6a/migration_0048_dry_run.log` | مخرج التجربة الجافة | HTTP 201، رمز الخروج `0` |
| `tests/evidence/w6-6a/migration_0048_live_input.sql` | الهجرة + الفحص البعدي (بدون `ROLLBACK`) | — |
| `tests/evidence/w6-6a/migration_0048_live.log` | مخرج التطبيق الحي | HTTP 201، رمز الخروج `0` |

**الفحص البعدي (متطابق في التجربة والتطبيق الحي):**
- `samples_in_check`: `true`
- `direct_grants_left`: `0`
- `rpc_execute_auth`: `true`
- `rpc_execute_anon`: `false`

### 2.3 تعديل الواجهة (ثلاث شاشات)
- `web/app/[locale]/dash/exec/page.tsx`: استدعاء `wf_list_resource_status_snapshots`.
- `web/app/[locale]/dash/workload/page.tsx`: استدعاء `wf_list_resource_status_snapshots`.
- `web/app/[locale]/auth/sessions/page.tsx`: استدعاء `wf_list_sync_devices`.
- فحص `grep` على `web/` لا يُظهر أي قراءة مباشرة متبقية لهذين الجدولين.

## 3. ⚠️ أثر تشغيلي يجب الانتباه إليه

تم تطبيق `0048` **على قاعدة البيانات الحية قبل دفع تعديل الواجهة**. لذلك:
- النسخة المنشورة حالياً (`8976ebd`) ما زالت تقرأ الجدولين مباشرةً.
- هذه الشاشات الثلاث **ستُرجع خطأ صلاحية** حتى يُدفع `7ce11ac` أو ما يليه وتنشره Vercel.
- **الإجراء المطلوب:** دفع الفرع ونشره بأسرع وقت. هذا لا يتحقق قبل إجراء البوابات أدناه.

## 4. ما لم يُنفَّذ بعد (مطلوب لإغلاق 6A)

| البند | الحالة |
|---|---|
| `0049`: جدول `ai_pdf_extractions` (DEC-58/67/09/14) | لم تُكتب |
| `0049`: فرض SoD بـ `SELF_APPROVAL_FORBIDDEN` على `validation_tests` و`change_controls` | لم تُكتب |
| M17 و M19: دوال القراءة والكتابة وضبط الأدوار | لم تُكتب |
| M20: فرض `offline.prohibited_operations` الست في القاعدة والواجهة برمز `OFFLINE_OPERATION_PROHIBITED` | لم تُكتب |
| M18: تسجيل الحجب في `ai_policy_events` ومنع `AI_SERVICE` من الاعتماد | لم تُكتب |
| `tests/db/station6a_tests.sql` وتسجيلها في `tools/run_db_suites.py` | لم تُكتب |
| البوابات: `tsc --noEmit`، `next build`، smoke 33/33، فحص الأسرار (0)، DB suites (0 FAIL)، AT-33 = PASS، `derived_roles_no_approve_sign` = PASS | **لم تُشغَّل** |
| `docs/PROJECT_DECISIONS.md` (DEC-101)، `docs/SESSION_HANDOFF.md`، `docs/REQUIREMENTS_GAP_REGISTER.md` | لم تُحدَّث |
| الدفع إلى `origin/staging/wave-6` والتحقق من Vercel `READY` | لم يتم |

## 5. القيود المحفوظة

- لم تُلمس `origin/main` (`51d5a5b`) ولا `Ignored Build Step`.
- `QA_SignOff` لم يُمس (DEC-49).
- لم تُقرأ ملفات الاعتماد ولم تُطبع؛ `load_tokens.sh` بقي بصلاحية `600`.
- لم يُبدأ `6B`.

## 6. الحالات المفتوحة خارج 6A

- أصل النشر الملغى `dpl_Apad7XERszqtoqqkhdxBmt4EBuET` (`51d5a5b`): غير متحقَّق منه بعد.
- تصحيحات `WAVE5_CLOSE_REPORT.md` §8 و§7.1: ما زالت معلّقة.
- `AT-14` و`AT-34` تبقيان **PARTIAL** وفق DEC-101. المنفّذ المستقل لـ OQ هو مسؤول ضمان الجودة البشري، وليس فريق التطوير ولا الوكيل.

## 7. الخطوة التالية المقترحة

1. كتابة `0049` وM17/M19/M20 بنمط التجربة الجافة ثم التطبيق الحي.
2. كتابة `tests/db/station6a_tests.sql` وتسجيلها.
3. تشغيل البوابات كاملة.
4. تحديث الوثائق وتحديد الدفع.

يُحدَّث هذا التقرير بنتائج كل بوابة فور تشغيلها.
