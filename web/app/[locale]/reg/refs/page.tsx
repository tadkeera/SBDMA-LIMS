import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-REG-REFS (M17, Station 6C-1). The reference list reads /api/v1/wf6/regulatory/references (6D-FIX, GAP-6C1-03).
// Recording a reference (POST) is for QA_OFFICER.
export default async function RegRefsPage() {
  const g = await guard("/reg/refs");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canWrite = hasRole(user, "QA_OFFICER");
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/regulatory/references");
  return (
    <Frame g={g}>
      <Section title={T(lang, "قائمة المراجع", "Reference register")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل المراجع (${r.code}).`, `Could not load references (${r.code}).`)} /> : (
          <Table
            head={[T(lang, "معرّف المرجع", "Reference id"), T(lang, "معرّف الإصدار", "Edition id"), T(lang, "الوثيقة", "Document"), T(lang, "المونوغراف", "Monograph"), T(lang, "القسم", "Section"), T(lang, "الصفحة", "Page"), T(lang, "فئة الوصول", "Access class"), T(lang, "بصمة SHA-256", "SHA-256")]}
            rows={rowsOf(r).map((x) => [
              <code key="i" dir="ltr">{String(x.id ?? "—").slice(0, 8)}</code>,
              <code key="e" dir="ltr">{String(x.edition_id ?? "—").slice(0, 8)}</code>,
              <span key="d" dir="ltr">{String(x.document_ref ?? "—")}</span>,
              <span key="m" dir="ltr">{String(x.monograph_ref ?? "—")}</span>,
              <span key="s" dir="ltr">{String(x.section_ref ?? "—")}</span>,
              <span key="p" dir="ltr">{String(x.page_ref ?? "—")}</span>,
              <span key="a" dir="ltr">{String(x.access_class ?? "—")}</span>,
              <span key="c" dir="ltr">{String(x.checksum ?? "—").slice(0, 12)}</span>,
            ])}
            empty={T(lang, "لا توجد مراجع مسجّلة.", "No references are recorded.")}
          />
        )}
      </Section>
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
    </Frame>
  );
}
