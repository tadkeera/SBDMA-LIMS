import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { AdvisoryBanner, Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-AI-SOURCES (M18, Station 6C-1). Source register and model registry through /api/v1/wf6/ai.
// Register source and set indexing status: QA_OFFICER, SUPER_ADMIN. Model registry: read for QA_OFFICER, SUPER_ADMIN, AUDITOR, LAB_DIRECTOR.
// Register and enable models: QA_OFFICER (enable) and QA_OFFICER, SUPER_ADMIN (register). Only the local deterministic engine is offered.
export default async function AiSourcesPage() {
  const g = await guard("/ai/sources");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const manage = hasRole(user, "QA_OFFICER", "SUPER_ADMIN");
  const seeModels = hasRole(user, "QA_OFFICER", "SUPER_ADMIN", "AUDITOR", "LAB_DIRECTOR");
  const [src, models] = await Promise.all([
    apiGet<Record<string, unknown>[]>("/api/v1/wf6/ai/sources"),
    seeModels ? apiGet<Record<string, unknown>[]>("/api/v1/wf6/ai/models") : Promise.resolve(null),
  ]);
  return (
    <Frame g={g}>
      <AdvisoryBanner lang={lang} />
      <Section title={T(lang, "المصادر المفهرسة", "Indexed sources")}>
        {!src.ok ? <ErrorState text={T(lang, `تعذر تحميل المصادر (${src.code}).`, `Could not load sources (${src.code}).`)} /> : (
          <Table
            head={[T(lang, "معرّف المصدر", "Source id"), T(lang, "الوثيقة", "Document"), T(lang, "التصنيف", "Classification"), T(lang, "نطاق الوصول", "Access scope"), T(lang, "حالة الفهرسة", "Indexing")]}
            rows={rowsOf(src).map((x) => [<code key="s" dir="ltr">{String(x.id)}</code>, <code key="d" dir="ltr">{String(x.document_id)}</code>, String(x.classification ?? "—"), String(x.access_scope ?? "—"), String(x.indexing_status ?? "—")])}
            empty={T(lang, "لا توجد مصادر مفهرسة.", "No indexed sources.")}
          />
        )}
      </Section>
      {manage && (
        <Section title={T(lang, "إدارة الفهرسة", "Indexing")}>
          <ActionPanel lang={lang} title={T(lang, "تسجيل مصدر", "Register a source")} endpoint="/api/v1/wf6/ai/sources" submitLabel={T(lang, "تسجيل", "Register")}
            note={T(lang, "يُدخل معرّف وثيقة موجودة. لا يوجد اختيار للوثيقة من هذه الشاشة بعد.", "Enter the id of an existing document. No document picker is available on this screen yet.")}
            fields={[
              { name: "document_id", label: T(lang, "معرّف الوثيقة", "Document id"), required: true, dir: "ltr" },
              { name: "source_version_id", label: T(lang, "معرّف نسخة المصدر", "Source version id"), required: true, dir: "ltr" },
              { name: "classification", label: T(lang, "التصنيف", "Classification"), required: true, dir: "ltr" },
              { name: "access_scope", label: T(lang, "نطاق الوصول", "Access scope"), required: true, dir: "ltr" },
            ]} />
          <ActionPanel lang={lang} title={T(lang, "تغيير حالة الفهرسة", "Change indexing status")} endpoint="/api/v1/wf6/ai/sources/{id}/indexing" pathParam={{ label: T(lang, "معرّف المصدر", "Source id"), placeholder: "uuid" }} submitLabel={T(lang, "تطبيق الحالة", "Apply status")}
            fields={[{ name: "status", label: T(lang, "الحالة", "Status"), type: "select", required: true, dir: "ltr", options: [{ value: "PENDING", label: "PENDING" }, { value: "INDEXED", label: "INDEXED" }, { value: "WITHDRAWN", label: "WITHDRAWN" }] }]} />
        </Section>
      )}
      {seeModels && models && (
        <Section title={T(lang, "سجل النماذج", "Model registry")}>
          {!models.ok ? <ErrorState text={T(lang, `تعذر تحميل النماذج (${models.code}).`, `Could not load models (${models.code}).`)} /> : (
            <Table
              head={[T(lang, "معرّف النموذج", "Model id"), T(lang, "المزوّد", "Provider"), T(lang, "النموذج", "Model"), T(lang, "النشر", "Deployment"), T(lang, "الإصدار", "Version"), T(lang, "مفعّل", "Enabled")]}
              rows={rowsOf(models).map((x) => [<code key="m" dir="ltr">{String(x.id)}</code>, String(x.provider), String(x.model_name), String(x.deployment_type), String(x.version_label), x.enabled ? T(lang, "نعم", "Yes") : T(lang, "لا", "No")])}
              empty={T(lang, "لا توجد نماذج مسجلة.", "No models are registered.")}
            />
          )}
          {hasRole(user, "QA_OFFICER") && (
            <ActionPanel lang={lang} title={T(lang, "تفعيل أو تعطيل نموذج", "Enable or disable a model")} endpoint="/api/v1/wf6/ai/models/{id}/enabled" pathParam={{ label: T(lang, "معرّف النموذج", "Model id"), placeholder: "uuid" }} submitLabel={T(lang, "تطبيق", "Apply")}
              fields={[{ name: "enabled", label: T(lang, "مفعّل", "Enabled"), type: "select", required: true, options: [{ value: "true", label: "true" }, { value: "false", label: "false" }] }]} />
          )}
          {hasRole(user, "QA_OFFICER", "SUPER_ADMIN") && (
            <ActionPanel lang={lang} title={T(lang, "تسجيل نموذج محلي", "Register a local model")} endpoint="/api/v1/wf6/ai/models" submitLabel={T(lang, "تسجيل", "Register")}
              note={T(lang, "النشر المسموح: محلي فقط. أي مزوّد خارجي مرفوض.", "Allowed deployment: local only. Any external provider is refused.")}
              fields={[
                { name: "provider", label: T(lang, "المزوّد", "Provider"), required: true, dir: "ltr" },
                { name: "model_name", label: T(lang, "اسم النموذج", "Model name"), required: true, dir: "ltr" },
                { name: "deployment_type", label: T(lang, "نوع النشر", "Deployment type"), required: true, dir: "ltr", placeholder: "LOCAL" },
                { name: "version_label", label: T(lang, "الإصدار", "Version"), required: true, dir: "ltr" },
                { name: "data_policy_ref", label: T(lang, "مرجع سياسة البيانات", "Data policy reference"), required: true, dir: "ltr" },
              ]} />
          )}
        </Section>
      )}
      <Gap lang={lang} id="GAP-6C1-08" ar="لا يوجد في الواجهة اختيار للوثيقة، ولا عرض للمقاطع وقيم checksum، ولا قراءة النماذج لدور ANALYST." en="The screen has no document picker, no chunk view or checksum view, and the model registry is not served to ANALYST." />
    </Frame>
  );
}
