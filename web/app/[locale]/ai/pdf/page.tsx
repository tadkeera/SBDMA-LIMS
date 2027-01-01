import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { AdvisoryBanner, Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-AI-PDF (M18, Station 6C-1). A PDF extraction is saved as a DRAFT only (is_binding = false, review PENDING_HUMAN_REVIEW).
// Nothing is applied to a specification, a result or a CoA automatically (AT-20). Reject: QA_OFFICER.
export default async function AiPdfPage() {
  const g = await guard("/ai/pdf");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/ai/pdf-drafts");
  return (
    <Frame g={g}>
      <AdvisoryBanner lang={lang} />
      <Section title={T(lang, "مسودات الاستخلاص", "Extraction drafts")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل المسودات (${r.code}).`, `Could not load drafts (${r.code}).`)} /> : (
          <Table
            head={[T(lang, "معرّف المسودة", "Draft id"), T(lang, "مرجع الوثيقة", "Document ref"), T(lang, "المحرك", "Engine"), T(lang, "الحالة", "Review status"), T(lang, "ملزِم", "Binding"), T(lang, "تاريخ الإنشاء", "Created")]}
            rows={rowsOf(r).map((x) => [<code key="d" dir="ltr">{String(x.id)}</code>, String(x.document_ref), String(x.extraction_engine), String(x.review_status), x.is_binding ? T(lang, "نعم", "Yes") : T(lang, "لا", "No"), String(x.created_at ?? "—")])}
            empty={T(lang, "لا توجد مسودات.", "No drafts.")}
          />
        )}
      </Section>
      <Section title={T(lang, "حفظ مسودة استخلاص", "Save an extraction draft")}>
        <ActionPanel lang={lang} title={T(lang, "مسودة جديدة (استشارية)", "New draft (advisory)")} endpoint="/api/v1/wf6/ai/pdf-drafts" submitLabel={T(lang, "حفظ كمسودة", "Save as draft")}
          note={T(lang, "تُحفظ المسودة فقط وتنتظر المراجعة البشرية. لا يُطبَّق شيء تلقائياً.", "Only a draft is saved and waits for human review. Nothing is applied automatically.")}
          fields={[
            { name: "document_ref", label: T(lang, "مرجع الوثيقة", "Document reference"), required: true, dir: "ltr" },
            { name: "payload", label: T(lang, "القيم المستخلصة (JSON)", "Extracted values (JSON)"), type: "json", required: true, placeholder: '{"field": "value"}' },
            { name: "reason", label: T(lang, "سبب الاستخلاص (5 أحرف على الأقل)", "Reason (at least 5 characters)"), required: true },
          ]} />
        {hasRole(user, "QA_OFFICER") && (
          <ActionPanel lang={lang} title={T(lang, "رفض مسودة", "Reject a draft")} endpoint="/api/v1/wf6/ai/pdf-drafts/{id}/reject" pathParam={{ label: T(lang, "معرّف المسودة", "Draft id"), placeholder: "uuid" }} submitLabel={T(lang, "رفض المسودة", "Reject draft")} />
        )}
      </Section>
      <Gap lang={lang} id="GAP-6C1-09" ar="لا يوجد رفع ملف PDF أو استخلاص آلي في واجهة 6B، ولا عرض للصفحة ودرجة الثقة لكل قيمة؛ يُدخل المستخدم القيم يدوياً كـ JSON." en="6B has no PDF upload or automatic extraction, and no page or confidence view per value; the user enters values as JSON." />
    </Frame>
  );
}
