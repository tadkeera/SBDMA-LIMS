import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-REG-SOURCES (M17, Station 6C-1). Reads /api/v1/wf6/regulatory/sources. Create: QA_OFFICER, SUPER_ADMIN.
export default async function RegSourcesPage() {
  const g = await guard("/reg/sources");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/regulatory/sources");
  const canWrite = hasRole(user, "QA_OFFICER");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل المصادر (${r.code}).`, `Could not load sources (${r.code}).`)} /> : (
        <Table
          head={[T(lang, "الرمز", "Code"), T(lang, "الاسم", "Name"), T(lang, "الناشر", "Publisher"), T(lang, "نوع المصدر", "Source type"), T(lang, "الفئة", "Category"), T(lang, "نشط", "Active")]}
          rows={rowsOf(r).map((x) => [
            <code key="c" dir="ltr">{String(x.code)}</code>, String(x.name ?? "—"), String(x.publisher ?? "—"), String(x.source_type ?? "—"), String(x.source_category ?? "—"),
            x.is_active ? T(lang, "نعم", "Yes") : T(lang, "لا", "No"),
          ])}
          empty={T(lang, "لا توجد مصادر تنظيمية مسجلة.", "No regulatory sources are registered.")}
        />
      )}
      {canWrite && (
        <Section title={T(lang, "إضافة مصدر", "Add a source")}>
          <ActionPanel lang={lang} title={T(lang, "مصدر جديد", "New source")} endpoint="/api/v1/wf6/regulatory/sources" submitLabel={T(lang, "حفظ المصدر", "Save source")}
            fields={[
              { name: "code", label: T(lang, "الرمز (فريد)", "Code (unique)"), required: true, dir: "ltr" },
              { name: "name", label: T(lang, "الاسم", "Name"), required: true },
              { name: "publisher", label: T(lang, "الناشر", "Publisher") },
              { name: "source_type", label: T(lang, "نوع المصدر", "Source type"), required: true, dir: "ltr" },
              { name: "source_category", label: T(lang, "الفئة", "Category"), dir: "ltr" },
            ]} />
        </Section>
      )}
      <Gap lang={lang} id="GAP-6C1-01" ar="لا يوجد في واجهة 6B تعديل أو تعطيل للمصدر، وقراءة AUTH_APPROVER وANALYST غير مخدومة بعد." en="6B has no update or disable route for a source, and read access for AUTH_APPROVER and ANALYST is not served." />
    </Frame>
  );
}
