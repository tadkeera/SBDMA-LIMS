import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-REG-EDITIONS (M17, Station 6C-1). Editions and change reviews are read through /api/v1/wf6.
// Create edition: QA_OFFICER. Record a change review: QA_OFFICER, TECH_REVIEWER.
export default async function RegEditionsPage() {
  const g = await guard("/reg/editions");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const [eds, revs, srcs] = await Promise.all([
    apiGet<Record<string, unknown>[]>("/api/v1/wf6/regulatory/editions"),
    apiGet<Record<string, unknown>[]>("/api/v1/wf6/regulatory/reviews"),
    apiGet<Record<string, unknown>[]>("/api/v1/wf6/regulatory/sources"),
  ]);
  const canCreate = hasRole(user, "QA_OFFICER");
  const canReview = hasRole(user, "QA_OFFICER");
  const sourceOptions = rowsOf(srcs).map((x) => ({ value: String(x.id), label: `${x.code} · ${x.name}` }));
  return (
    <Frame g={g}>
      <Section title={T(lang, "الإصدارات", "Editions")}>
        {!eds.ok ? <ErrorState text={T(lang, `تعذر تحميل الإصدارات (${eds.code}).`, `Could not load editions (${eds.code}).`)} /> : (
          <Table
            head={[T(lang, "الإصدار", "Edition"), T(lang, "تاريخ النشر", "Published"), T(lang, "سريان من", "Effective from"), T(lang, "سريان إلى", "Effective to"), T(lang, "الوصول", "Access"), T(lang, "التحقق", "Verification")]}
            rows={rowsOf(eds).map((x) => [
              String(x.edition_label), String(x.publication_date ?? "—"), String(x.effective_from ?? "—"), String(x.effective_to ?? "—"), String(x.access_status ?? "—"), String(x.verification_status ?? "—"),
            ])}
            empty={T(lang, "لا توجد إصدارات مسجلة.", "No editions are registered.")}
          />
        )}
      </Section>
      {canCreate && (
        <Section title={T(lang, "تسجيل إصدار", "Register an edition")}>
          <ActionPanel lang={lang} title={T(lang, "إصدار جديد", "New edition")} endpoint="/api/v1/wf6/regulatory/editions" submitLabel={T(lang, "حفظ الإصدار", "Save edition")}
            fields={[
              { name: "source_id", label: T(lang, "المصدر", "Source"), type: "select", required: true, options: sourceOptions },
              { name: "edition_label", label: T(lang, "اسم الإصدار", "Edition label"), required: true },
              { name: "publication_date", label: T(lang, "تاريخ النشر", "Publication date"), type: "date", required: true },
              { name: "effective_from", label: T(lang, "سريان من", "Effective from"), type: "date", required: true },
              { name: "effective_to", label: T(lang, "سريان إلى", "Effective to"), type: "date" },
              { name: "access_status", label: T(lang, "حالة الوصول", "Access status"), required: true, dir: "ltr" },
              { name: "license_reference", label: T(lang, "مرجع الترخيص", "License reference"), dir: "ltr" },
            ]} />
        </Section>
      )}
      <Section title={T(lang, "مراجعات أثر التغيير", "Change reviews")}>
        {!revs.ok ? <ErrorState text={T(lang, `تعذر تحميل المراجعات (${revs.code}).`, `Could not load reviews (${revs.code}).`)} /> : (
          <Table
            head={[T(lang, "ملخص التغيير", "Change summary"), T(lang, "أثر التغيير", "Impact"), T(lang, "القرار", "Decision"), T(lang, "تاريخ القرار", "Decided at")]}
            rows={rowsOf(revs).map((x) => [String(x.change_summary ?? "—"), String(x.impact_assessment ?? "—"), String(x.decision ?? "—"), String(x.decided_at ?? "—")])}
            empty={T(lang, "لا توجد مراجعات.", "No reviews.")}
          />
        )}
      </Section>
      {canReview && (
        <Section title={T(lang, "تسجيل مراجعة أثر", "Record an impact review")}>
          <ActionPanel lang={lang} title={T(lang, "مراجعة جديدة", "New review")} endpoint="/api/v1/wf6/regulatory/reviews" submitLabel={T(lang, "حفظ المراجعة", "Save review")}
            fields={[
              { name: "edition_id", label: T(lang, "معرّف الإصدار", "Edition id"), required: true, dir: "ltr" },
              { name: "change_summary", label: T(lang, "ملخص التغيير", "Change summary"), type: "textarea", required: true },
              { name: "impact_assessment", label: T(lang, "تقييم الأثر", "Impact assessment"), type: "textarea", required: true },
              { name: "decision", label: T(lang, "القرار", "Decision"), required: true, dir: "ltr" },
            ]} />
        </Section>
      )}
    </Frame>
  );
}
