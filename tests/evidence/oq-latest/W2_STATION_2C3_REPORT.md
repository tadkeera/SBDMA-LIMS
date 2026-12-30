# تقرير المحطة 2C-3 — M05 (اختبارات وطرق)، M07 (أجهزة وموارد)، M13 (تدريب وكفاءة)

التاريخ: 2026-12-30 (توقيت عدن) · الفرع: `main` · آخر commit: `f6ea482` (لم يُنفَّذ commit أو push، ولا أي تغيير على Vercel أو الإنتاج)
الحالة: **مكتملة وفق النطاق المعتمد — متوقفة هنا قبل المحطة 2C-4**

## 1. النطاق
- 23 شاشة: PG-TST (9)، PG-RES (8)، PG-TRN (6). المسارات `/[locale]/tst/...`، `/[locale]/res/...`، `/[locale]/trn/...`.
- القرار DEC-71 مسجَّل في `docs/PROJECT_DECISIONS.md`. PG-PRD-BATCH مخفية عن ANALYST، و`wf_list_batches` ما زال يرفض ANALYST.

## 2. ما تم بناؤه
| البند | الملف |
|---|---|
| Migration 0025 (8 دوال قراءة + `wf_is_analyst_only`) — مطبّقة على SBDMA-LIMS | `supabase/migrations/0025_wave2_station2c3_reads.sql` |
| اختبارات قاعدة البيانات S2C3-01..04 — 4/4 | `tests/db/station2c3_tests.sql` |
| دالة الاختبار المؤقتة `run_station2c3_db_tests()` — حُذفت من قاعدة البيانات الحية | — |
| مسارات GET جديدة: training-courses، training-records، competencies، method-authorizations، instrument-authorizations، columns، test-assignments، calibrations، samples | `web/app/api/v1/*` |
| مسارات POST مضافة لتغطية النماذج (كل منها غلاف رقيق فوق دالة `wf_*` مع فحص الدور في قاعدة البيانات): training-courses، training-records، competencies، method-authorizations، instrument-authorizations | `web/app/api/v1/*/route.ts` |
| PATCH لطلب القرار على تخويل الطريقة | `method-authorizations/[id]/decision` (موجود سابقاً) |
| شاشات M05 (9)، M07 (8)، M13 (6) | `web/app/[locale]/{tst,res,trn}/*/page.tsx` |
| نموذج رفع شهادة المعايرة مع السجل | `web/components/w1/CalibrationForm.tsx` |
| تسجيل الصفحات الـ23 مع أدوار الصفحة من الجدول المعتمد | `web/lib/w1/pages.ts` |
| القائمة الجانبية حسب الدور (11 بنداً) والمجموعات M05/M07/M13 | `web/lib/nav.ts`، `web/lib/w1/ui.tsx` |

## 3. الفجوات المسجلة (لم تُخترع بيانات أو جداول)
- GAP-2C3-INSTRUMENT-STATUS: لا مسار لتغيير حالة الجهاز يدوياً.
- GAP-2C3-INSTRUMENT-EDIT: لا مسار لتعديل بيانات الجهاز.
- GAP-2C3-CAL-SCHEDULE: لا جدول تخطيط أو تذكيرات معايرة.
- GAP-2C3-CAL-REVIEW: لا خطوة مراجعة QA للمعايرة.
- GAP-2C3-MAINT-TABLE: لا جدول لأوامر الصيانة والأعطال (الشاشة للعرض والإعلان فقط).
- GAP-2C3-QUAL-TABLE: لا جدول لسجلات التأهيل IQ/OQ/PQ.
- GAP-2C3-COLUMN-WRITE: لا مسار لإضافة الأعمدة أو تعديلها.
- GAP-2C3-COLUMN-USAGE-TABLE: لا جدول لاستخدام الأعمدة.
- GAP-2C3-USER-PICKER: لا قائمة مستخدمين، لذلك يُدخل معرّف المستخدم (UUID) يدوياً.
- GAP-W2-INST-AUTH-4EYES (قائم): تخويل الجهاز بخطوة واحدة؛ الاعتماد من شخص ثانٍ غير مبني.
- M05: لا جداول لمعاملات الاختبار، وقوائم القيم، وروابط SOP، والجدولة، وطريقة إضافة إصدار (method-versions للعرض فقط).

## 4. نتائج التحقق
| الفحص | النتيجة |
|---|---|
| `tsc --noEmit` | 0 أخطاء |
| `next build` | نجح (exit 0) |
| `smoke` (tests/smoke.mjs) | 33/33 |
| Page-by-role (كل الصفحات الـ58 المسجلة، 6 حسابات) | 348 فحصاً، 6 فروقات، كلها في PG-AUTH-LOGIN: تحويل 307 للمستخدم المسجل دخوله (سلوك متوقع، وليس خللاً في البوابة) |
| Page-by-role للصفحات الـ23 الجديدة (ملاحظة: حسابات الاختبار) | 138 فحصاً، 0 فروقات، 0 أخطاء خادم، 0 أخطاء تحميل بيانات |
| الفحص السري (313 ملفاً) | 0 تطابقات |
| `oq-api.mjs` غير مُقيَّد مع `--out=` مسار منفصل | 50 PASS، 0 FAIL، 31 SKIPPED؛ وأدلة المرحلة المُقيَّدة `oq-latest` لم تتغير (التجزئة نفسها) |
| اختبارات قاعدة البيانات S2C3 | 4/4 (قبل حذف دالة الاختبار) |

## 5. ما لم يُنفَّذ
- لا `git commit`، ولا `git push`، ولا تغيير على Vercel أو الإنتاج.
- لا تشغيل OQ مُقيَّد جديد لهذه المحطة (ينتظر المحطة 2C-4 والتوقيع).
- ليس توقيع QA أو المختبر (DEC-49).
