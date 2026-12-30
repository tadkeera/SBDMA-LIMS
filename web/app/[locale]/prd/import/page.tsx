import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-PRD-IMPORT (M03). Soft disable only (active = false); no delete control or route exists (DEC-09). Hidden from ANALYST (BR-15).
export default async function ImportPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const g = await guard("/prd/import");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const sp = await searchParams;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/requesters");
  const canWrite = !!user?.roles.includes("RECEPTION_OFFICER");
  const rows = rowsOf(r);
  const editing = canWrite && sp.edit ? rows.find((x) => String(x.id) === sp.edit) : undefined;
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الجهات الطالبة (${r.code}).`, `Could not load requesters (${r.code}).`)} /> : (
        <Table head={[T(lang, "الرمز", "Code"), T(lang, "الاسم", "Name"), T(lang, "التواصل", "Contact"), T(lang, "الحالة", "Status"), ...(canWrite ? [T(lang, "إجراء", "Action")] : [])]}
          rows={rows.map((x) => [
            <code key="c" dir="ltr">{String(x.code)}</code>, String(x.name), String(x.contact ?? "—"),
            <Badge key="s" tone={x.active ? "ok" : "warn"}>{x.active ? T(lang, "نشطة", "Active") : T(lang, "معطّلة", "Disabled")}</Badge>,
            ...(canWrite ? [<Link key="e" href={`/${lang}/prd/import?edit=${String(x.id)}`}>{T(lang, "تعديل", "Edit")}</Link>] : []),
          ])}
          empty={T(lang, "لا توجد جهات طالبة أو مستوردون مسجلون.", "No requesters or importers are registered.")} />
      )}
      {canWrite && !editing && (
        <Section title={T(lang, "تسجيل جهة طالبة / مستورد", "Register a requester or importer")}>
          <ApiForm lang={lang} endpoint="/api/v1/requesters" submitLabel={T(lang, "حفظ", "Save")}
            fields={[
              { name: "code", label: T(lang, "الرمز (فريد)", "Code (unique)"), type: "text", required: true, dir: "ltr" },
              { name: "name", label: T(lang, "الاسم", "Name"), type: "text", required: true },
              { name: "contact", label: T(lang, "بيانات التواصل", "Contact"), type: "text" },
            ]} />
        </Section>
      )}
      {editing && (
        <Section title={T(lang, "تعديل جهة طالبة", "Edit requester")}>
          <ApiForm lang={lang} method="PATCH" endpoint={`/api/v1/requesters/${String(editing.id)}`} submitLabel={T(lang, "حفظ التعديل", "Save changes")}
            hidden={{ expected_version: Number(editing.version) }}
            fields={[
              { name: "code", label: T(lang, "الرمز", "Code"), type: "text", required: true, dir: "ltr", defaultValue: String(editing.code) },
              { name: "name", label: T(lang, "الاسم", "Name"), type: "text", required: true, defaultValue: String(editing.name) },
              { name: "contact", label: T(lang, "بيانات التواصل", "Contact"), type: "text", defaultValue: String(editing.contact ?? "") },
              { name: "active", label: T(lang, "الحالة (تعطيل ناعم، بلا حذف)", "Status (soft disable, no delete)"), type: "select", required: true, defaultValue: editing.active ? "true" : "false",
                options: [{ value: "true", label: T(lang, "نشطة", "Active") }, { value: "false", label: T(lang, "معطّلة", "Disabled") }] },
            ]} />
        </Section>
      )}
      {!r.ok ? null : rows.length === 0 && <Empty text={T(lang, "لا توجد جهات طالبة بعد.", "No requesters yet.")} />}
    </Frame>
  );
}
