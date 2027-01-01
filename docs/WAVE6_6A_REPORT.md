# تقرير المحطة 6A — الموجة 6 (طبقة قاعدة البيانات)

**الحالة: 6A جزئية. M17 وM19 مُسلَّمتان ومُختبرتان. لم تُغلق المحطة بعد (M18 وM20 وM21 قيد البناء).**
لم تُعلن الإغلاق لأن دوال M17 وM19 وM20 وM21 ومحرك M18 لم تُبنَ بعد (§4).

| البند | القيمة |
|---|---|
| الفرع | `staging/wave-6` |
| أساس العمل | `8976ebd` (إغلاق 6A-0، معاينة Vercel `READY`) |
| القرار الحاكم | `DEC-101` |
| المشروع الحي | SBDMA-LIMS (`fuibcbzujdhrbwrnkzxu`) |
| QA_SignOff | فارغ (DEC-49) |

## 1. قرارات المالك المنفَّذة

- **تعارض DEC-67 على `resource_status_snapshots` و`sync_devices`:** اختار المالك *Revoke and repoint*. نُفِّذ بالهجرتين `0048` و`0050`.
- **M18:** محرك حتمي محلي، وجدول واحد جديد `ai_pdf_extractions`.
- **M20:** فرض `offline.prohibited_operations` (العمليات الست) في القاعدة وفي الواجهة (الواجهة لم تُبنَ بعد، انظر §4).
- **M17 وM19:** لا جداول جديدة.
- **M21:** لا جدول بروتوكول. فصل المهام (SoD) بـ `SELF_APPROVAL_FORBIDDEN`. يبقى AT-14 وAT-34 بحالة PARTIAL.
- **معرّفات التتبع:** AT-19 لـ M18، وAT-W6-AI وAT-W6-OFF للسياسة والدمج.

## 2. ما تم تنفيذه وتحققه

### 2.1 الهجرات (كلها: تجربة جافة في `BEGIN…ROLLBACK` ثم تطبيق حي)

| الهجرة | المحتوى | الحالة |
|---|---|---|
| `0048` | إضافة `samples` إلى `ck_import_blocks_regulated_records` (إغلاق `GAP-5C3-IMPORT-SAMPLES-DB`)؛ سحب `SELECT` المباشر عن `resource_status_snapshots` و`sync_devices`؛ دالتا قراءة EXECUTE لـ `authenticated` فقط | مطبّقة حياً |
| `0049` | جدول `ai_pdf_extractions` (RLS، صفر صلاحيات مباشرة، منع الحذف، تدقيق)؛ بوابة المخرج الاستشاري `wf6_ai_output_gate`؛ بوابة عدم الاتصال `wf6_offline_operation_gate`؛ عمود `approved_by` و`approved_at` في `validation_tests`؛ مشغّلا SoD على `validation_tests` و`change_controls` | مطبّقة حياً |
| `0050` | `wf_list_sync_devices` ترى الأجهزة لـ SUPER_ADMIN وQA_OFFICER وAUDITOR، وتبقى رؤية المستخدم لأجهزته الخاصة | مطبّقة حياً |
| `0051` | M17 و M19: 7 دوال (قراءة وكتابة مضبوطة بالأدوار)؛ مشغّلا تدقيق ومنع حذف على 5 جداول؛ صفر صلاحيات مباشرة؛ EXECUTE لـ `authenticated` فقط | مطبّقة حياً |
| `0052` | إعادة توجيه `regulatory_editions.source_id` من `ai_sources` إلى `regulatory_sources` (قرار المالك DEC-102، جداول فارغة) | مطبّقة حياً |

الأدلة في `tests/evidence/w6-6a/`: `migration_00NN_dry_run.log` و`migration_00NN_live.log` لكل هجرة، كل منها بـ `EXIT=0` وفحص بعدي غير فارغ.

### 2.2 الاختبارات
- `tests/db/station6a_tests.sql` مسجّلة في `tools/run_db_suites.py`. النتيجة: **21 من 21 PASS**.
- تغطي: حجب `samples`؛ صفر صلاحيات مباشرة على الجداول الثلاثة؛ الدوال EXECUTE لـ `authenticated` فقط؛ رفض الكتابة المباشرة؛ مشغّلات التدقيق والحذف؛ حجب AI للاعتماد مع تسجيله؛ عدم إشارة دوال الاعتماد إلى جداول `ai_*`؛ **العمليات الست المحظورة دون اتصال، واحدة واحدة**، مع تسجيل كل رفض؛ SoD على `change_controls` و`validation_tests`؛ رؤية الأجهزة حسب الدور؛ قراءة الموارد لأدوار PG-RES-USAGE ورفض ANALYST وAI_SERVICE.
- جميع الكتابات داخل كتل `ROLLBACK`؛ لا صفوف `SIMULATED` متبقية.

### 2.3 تغييرات على اختبارات سابقة (مُفصَّحة)
- `tests/db/station5a_tests.sql`: S5A-41 من 18 إلى **19**، وS5A-42 من 9 إلى **10**. السبب: الاختبار يعدّ كل المشغّلات في قاعدة البيانات كلها، وجدول `ai_pdf_extractions` يضيف واحداً لكل نوع. بقي الاختبار بعدد دقيق.
- `web/tests/smoke.mjs` T-APP-13: انتقل من `PG-AUTH-LOGIN` إلى `PG-REG-SOURCES`. السبب: `PG-AUTH-LOGIN` صار IMPLEMENTED بعد تسوية مانيفست 6A-0، والاختبار يتطلب صفحة SPECIFIED.

### 2.4 تعديلات الواجهة
- `dash/exec` و`dash/workload`: تقرآن `wf_list_resource_status_snapshots` بدل الجدول.
- `auth/sessions`: تقرأ `wf_list_sync_devices`، وأُضيف نوع للصفوف لإصلاح خطأ `tsc`.

### 2.5 البوابات (على الالتزام المُسلَّم)

| البوابة | النتيجة |
|---|---|
| `tsc --noEmit` | exit 0 (`tests/evidence/w6-6a/tsc.log`) |
| `next build` | exit 0 (`tests/evidence/w6-6a/next_build.log`) |
| smoke | **33/33** (`tests/evidence/w6-6a/smoke.log`) |
| فحص الأسرار | 0 تطابقات للمفاتيح الحرفية، و0 للأنماط (تتبعاً ومع الأدلة غير المتتبعة) |
| `run_db_suites.py` | **0 FAIL** في كل الحزم؛ `station6a` 21/21؛ `oq_db_checks` 36 PASS، 0 FAIL، 9 SKIPPED (كانت SKIPPED من قبل) |
| AT-33 (`no_exposed_test_functions`, `import_blocks_regulated_entities`, `derived_roles_no_approve_sign`) | PASS، 3 من 3 |
| `derived_roles_no_approve_sign` | PASS |
| المنفذ 3000 | حُرّر بعد الإيقاف (لا عملية متبقية) |

## 3. قرارات تصميم تستحق المراجعة
1. **`w5_secure_new_table` (0044) غير موجودة في القاعدة الحية** رغم تعريفها في `0044` و`0045`. الخطوات نفسها مُضمَّنة في `0049` لتبقى الهجرة مكتفية بذاتها. لم يُحقَّق السبب بعد.
2. **البوابتان (AI وعدم الاتصال) تُسجِّلان الحجب وتُعيدان رمز الرفض بدل رفع استثناء.** الاستثناء كان سيُلغي سجل التدقيق في المعاملة نفسها. لذلك على المستدعي أن يحترم الرمز المُعاد. هذا قيد يحتاج قبول المالك.
3. **SoD بمشغّلات (triggers) لا بدوال فقط**، فلا يمكن تجاوزها بأي مسار كتابة.
4. **`validation_tests` حصل على عمودين جديدين** (`approved_by`، `approved_at`). هذا تعديل على جدول قائم وليس جدولاً جديداً.

## 4. ما لم يُبنَ بعد (يمنع إعلان الإغلاق)

| البند | الحالة |
|---|---|
| M17: دوال القراءة والكتابة لـ 4 شاشات | **مبنية** (`0051`، `0052`)؛ اختباراتها S6A-21 إلى S6A-24 PASS |
| M19: دوال شاشة واحدة ونطاقها | **مبنية** (`0051`)؛ اختباراتها S6A-25 إلى S6A-27 PASS |
| M20: دوال التخزين المحلي والمزامنة (`sync_queue_items`، `sync_conflicts`، `offline_policy_rules`) وواجهة IndexedDB | لم تُبنَ. واجهة عدم الاتصال لم تُبنَ، فلا يوجد فرض في الواجهة بعد |
| M18: المحرك الحتمي واستخراج PDF. لا يوجد إلا الجدول والبوابة | لم يُبنَ |
| M21: دوال المشروع والمتطلبات والمخاطر والتتبع والاختبارات والأدلة (SHA-256) وطلبات التغيير؛ 13 شاشة | لم تُبنَ. لا يوجد إلا SoD |
| `0049`/`0050` في سجل الهجرات `supabase_migrations.schema_migrations` | غير مُسجَّلة (الأدلة فقط) |
| الدفع إلى `origin/staging/wave-6` والتحقق من Vercel `READY` | **تم**: `origin/staging/wave-6` على `b3ef649`، ومعاينة Vercel `dpl_4Lm4LzXTXzBbWrhrB2qRamTm5toD` بحالة `READY` |

## 5. ملاحظات مفتوحة
- `analyst_capacity_snapshots` و`bottleneck_observations`: لهما `SELECT` مباشر لـ `authenticated`، وتقرآهما `dash/workload`. خارج قائمة M17–M21، فلم تُغيَّر.
- أصل النشر الملغى `dpl_Apad7…` (`51d5a5b`): إغلاقه مذكور في ملف المالك (DEC-93). لم أتحقق منه بنفسي.
- تصحيحات `WAVE5_CLOSE_REPORT.md` §8 و§7.1: الوثيقة تاريخية مغلقة ولم تُعدَّل. التصحيح موثّق في `docs/WAVE6_6A0_GAP_NOTE.md` §6.

## 6. الدفع والنشر
- الدفع: `origin/staging/wave-6` فقط، من `8976ebd` إلى `b3ef649`. بتوكن GitHub من ملف المالك المرفوع، ولم يُحفظ في أي ملف أو إعداد.
- Vercel: `dpl_4Lm4LzXTXzBbWrhrB2qRamTm5toD` على `b3ef649`: `READY`.
- `origin/main` بقي على `51d5a5b`.

## 6a. القيود المحفوظة
- لم تُلمس `origin/main` (`51d5a5b`) ولا `Ignored Build Step`.
- `QA_SignOff` لم يُمس.
- لم تُقرأ ملفات الاعتماد ولم تُطبع. `load_tokens.sh` بقي بصلاحية `600`.
- لم يُبدأ `6B`.

## 6b. تحديث DEC-102 (Directive 38)
- المالك اعتمد نمط البوابات (إرجاع الرفض بدل الاستثناء) بشرطين: في 6A كل مستدعٍ يتحقق من النتيجة ولا يكتب عند الرفض، وفي 6B تُترجم الرفض إلى HTTP 403 أو 409 أو 422.
- الربط المعيب `regulatory_editions` → `ai_sources` أُصلح بقرار المالك (`0052`).
- **الملف الذي يليه هو `0053`** (M18 وM20 وM21)، وليس `0052` كما ورد في ملف المالك.
- `station6a`: 31 من 31 PASS. `oq_db_checks`: 36 PASS و0 FAIL. AT-33 و`derived_roles_no_approve_sign`: PASS.
- التطبيقات: لم تُغيَّر منذ `b3ef649`. لم تُعَد بوابات الواجهة في هذه الدفعة لأن الكود لم يتغير.
- **الإغلاق غير معلن.** ما زال ناقصاً: M20 وM18 وM21، واختبارات النطاق الكاملة لها، وبوابات الواجهة على الكود النهائي.

## 7. الخطوة التالية
1. بناء دوال M17 وM19 وM20 وM21 ومحرك M18، بنفس نمط التجربة الجافة ثم التطبيق الحي.
2. توسيع `station6a` لكل دالة جديدة.
3. إعادة تشغيل البوابات كاملة.
4. عندها فقط يُقرَّر الإغلاق.
