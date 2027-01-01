import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import { Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-REG-LICENSE (M17, Station 6C-1). Read-only view of licence and access metadata per edition.
// Roles: QA_OFFICER, SUPER_ADMIN, LAB_DIRECTOR, AUDITOR. 6B has no licence update route (GAP-6C1-04).
export default async function RegLicensePage() {
  const g = await guard("/reg/license");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const eds = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/regulatory/editions");
  return (
    <Frame g={g}>
      <Section title={T(lang, "التراخيص وحالة الوصول", "Licences and access status")}>
        {!eds.ok ? <ErrorState text={T(lang, `تعذر تحميل البيانات (${eds.code}).`, `Could not load data (${eds.code}).`)} /> : (
          <Table
            head={[T(lang, "الإصدار", "Edition"), T(lang, "مرجع الترخيص", "Licence reference"), T(lang, "حالة الوصول", "Access status"), T(lang, "سريان إلى", "Effective to"), T(lang, "التحقق", "Verification")]}
            rows={rowsOf(eds).map((x) => [String(x.edition_label), String(x.license_reference ?? "—"), String(x.access_status ?? "—"), String(x.effective_to ?? "—"), String(x.verification_status ?? "—")])}
            empty={T(lang, "لا توجد بيانات ترخيص.", "No licence data.")}
          />
        )}
      </Section>
      <Gap lang={lang} id="GAP-6C1-04" ar="تعديل الترخيص وتنبيه انتهاء الصلاحية غير متاحين في واجهة 6B؛ الشاشة للعرض فقط." en="Licence edits and expiry alerts are not available in the 6B API; this screen is read-only." />
    </Frame>
  );
}
