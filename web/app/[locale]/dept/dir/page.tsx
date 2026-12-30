import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-DEPT-DIR (M04). Every role with view. Creating or deleting departments is an admin function (PG-ADM-DEPTS), not here.
export default async function DeptDirPage() {
  const g = await guard("/dept/dir");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/departments");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل دليل الأقسام (${r.code}).`, `Could not load the department directory (${r.code}).`)} /> : (
        <Table head={[T(lang, "الرمز", "Code"), T(lang, "الاسم", "Name"), T(lang, "مدير القسم", "Department manager")]}
          rows={rowsOf(r).map((d) => [
            <Link key="c" href={`/${lang}/dept/config?id=${String(d.id)}`}><code dir="ltr">{String(d.code)}</code></Link>,
            String(d.name), d.manager_id ? T(lang, "معيّن", "Assigned") : T(lang, "غير معيّن", "Not assigned"),
          ])}
          empty={T(lang, "لا توجد أقسام مختبرية مسجلة في هذا الموقع.", "No laboratory departments are registered for this site.")} />
      )}
    </Frame>
  );
}
