import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-TRN-COURSES (M13). Create (POST) and edit (PATCH with expected_version). Courses are deactivated, never deleted. Duplicate code: 409.
export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const g = await guard("/trn/courses");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const sp = await searchParams;
  const canWrite = !!user?.roles.some((r) => ["TRAINING_COORDINATOR", "QA_OFFICER"].includes(r));
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/training-courses");
  const rows = rowsOf(r);
  const editing = canWrite && sp.edit ? rows.find((x) => String(x.id) === sp.edit) : undefined;
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الدورات (${r.code}).`, `Could not load courses (${r.code}).`)} /> : (
        <Table head={[T(lang, "الرمز", "Code"), T(lang, "العنوان", "Title"), T(lang, "الحالة", "Status"), ...(canWrite ? [T(lang, "إجراء", "Action")] : [])]}
          rows={rows.map((x) => [<code key="c" dir="ltr">{String(x.code)}</code>, String(x.title),
            <Badge key="s" tone={x.active ? "ok" : "warn"}>{x.active ? T(lang, "نشطة", "Active") : T(lang, "معطّلة", "Inactive")}</Badge>,
            ...(canWrite ? [<Link key="e" href={`/${lang}/trn/courses?edit=${String(x.id)}`}>{T(lang, "تعديل", "Edit")}</Link>] : [])])}
          empty={T(lang, "لا توجد دورات بعد.", "No courses yet.")} />
      )}
      {canWrite && !editing && (
        <Section title={T(lang, "إضافة دورة", "Add a course")}>
          <ApiForm lang={lang} endpoint="/api/v1/training-courses" submitLabel={T(lang, "حفظ الدورة", "Save course")}
            fields={[
              { name: "code", label: T(lang, "الرمز (فريد)", "Code (unique)"), type: "text", required: true, dir: "ltr" },
              { name: "title", label: T(lang, "العنوان", "Title"), type: "text", required: true },
              { name: "description", label: T(lang, "الوصف", "Description"), type: "textarea" },
            ]} />
        </Section>
      )}
      {editing && (
        <Section title={T(lang, "تعديل دورة", "Edit course")}>
          <ApiForm lang={lang} method="PATCH" endpoint={`/api/v1/training-courses/${String(editing.id)}`} submitLabel={T(lang, "حفظ التعديل", "Save changes")}
            hidden={{ expected_version: Number(editing.version) }}
            fields={[
              { name: "title", label: T(lang, "العنوان", "Title"), type: "text", required: true, defaultValue: String(editing.title) },
              { name: "description", label: T(lang, "الوصف", "Description"), type: "textarea", defaultValue: String(editing.description ?? "") },
              { name: "active", label: T(lang, "الحالة (التعطيل بدل الحذف)", "Status (deactivate, never delete)"), type: "select", required: true, defaultValue: editing.active ? "true" : "false",
                options: [{ value: "true", label: T(lang, "نشطة", "Active") }, { value: "false", label: T(lang, "معطّلة", "Inactive") }] },
            ]} />
        </Section>
      )}
    </Frame>
  );
}
