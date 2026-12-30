import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-PRD-FORMS (M03). The F5 list of pharmaceutical forms is provisional (DEC-36). Create through POST /api/v1/dosage-forms.
export default async function FormsPage() {
  const g = await guard("/prd/forms");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/dosage-forms");
  const canWrite = !!user?.roles.some((x) => ["QA_OFFICER", "DEPT_MANAGER", "SUPER_ADMIN"].includes(x));
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الأشكال الصيدلانية (${r.code}).`, `Could not load dosage forms (${r.code}).`)} /> : (
        <Table head={[T(lang, "الرمز", "Code"), T(lang, "الاسم (عربي)", "Name (Arabic)"), T(lang, "الاسم (إنجليزي)", "Name (English)")]}
          rows={rowsOf(r).map((f) => [String(f.code), String(f.name_ar ?? ""), String(f.name_en ?? "")])}
          empty={T(lang, "لا توجد أشكال صيدلانية معرّفة بعد (بانتظار اعتماد قائمة F5).", "No dosage forms are defined yet (waiting for the F5 list approval).")} />
      )}
      {canWrite && (
        <Section title={T(lang, "إضافة شكل صيدلاني", "Add a dosage form")}>
          <ApiForm lang={lang} endpoint="/api/v1/dosage-forms" submitLabel={T(lang, "حفظ", "Save")}
            fields={[
              { name: "code", label: T(lang, "الرمز", "Code"), type: "text", required: true, dir: "ltr" },
              { name: "name_ar", label: T(lang, "الاسم بالعربية", "Name in Arabic"), type: "text", required: true },
              { name: "name_en", label: T(lang, "الاسم بالإنجليزية", "Name in English"), type: "text", required: true, dir: "ltr" },
            ]} />
        </Section>
      )}
      <p className="small muted">{T(lang, "تعديل الشكل الصيدلاني أو تعطيله غير متاح بعد (GAP-2C2-DOSAGE-FORM-EDIT).", "Editing or disabling a dosage form is not available yet (GAP-2C2-DOSAGE-FORM-EDIT).")}</p>
    </Frame>
  );
}
