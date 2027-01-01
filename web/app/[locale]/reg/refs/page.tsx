import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { Gap } from "@/components/w6/Notices";

// PG-REG-REFS (M17, Station 6C-1). The 6B API records a reference (POST) for QA_OFFICER but has no list route,
// so this page cannot show the reference register yet. The gap is stated on the page (GAP-6C1-03).
export default async function RegRefsPage() {
  const g = await guard("/reg/refs");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canWrite = hasRole(user, "QA_OFFICER");
  return (
    <Frame g={g}>
      {canWrite && <Section title={T(lang, "تسجيل مرجع", "Record a reference")}>
        <ActionPanel lang={lang} title={T(lang, "مرجع جديد", "New reference")} endpoint="/api/v1/wf6/regulatory/references" submitLabel={T(lang, "حفظ المرجع", "Save reference")}
          fields={[
            { name: "edition_id", label: T(lang, "معرّف الإصدار", "Edition id"), required: true, dir: "ltr" },
            { name: "document_ref", label: T(lang, "مرجع الوثيقة", "Document reference"), dir: "ltr" },
            { name: "monograph_ref", label: T(lang, "مرجع المونوغراف", "Monograph reference"), dir: "ltr" },
            { name: "section_ref", label: T(lang, "مرجع القسم", "Section reference"), dir: "ltr" },
            { name: "page_ref", label: T(lang, "رقم الصفحة", "Page"), dir: "ltr" },
            { name: "content_uri", label: T(lang, "مسار المحتوى (محلي فقط)", "Content path (local only)"), dir: "ltr" },
            { name: "checksum", label: T(lang, "بصمة SHA-256", "SHA-256 checksum"), dir: "ltr" },
            { name: "access_class", label: T(lang, "فئة الوصول", "Access class"), dir: "ltr" },
          ]} />
      </Section>}
      <Gap lang={lang} id="GAP-6C1-03" ar="لا توجد قائمة قراءة للمراجع في واجهة 6B، ولا ربط بالمواصفات، ولا معاينة أو تنزيل للملف. قراءة الأدوار غير QA_OFFICER غير مخدومة." en="6B has no list route for references, no link to specifications, and no file preview or download. Reader roles other than QA_OFFICER are not served." />
    </Frame>
  );
}
