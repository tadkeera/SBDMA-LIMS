// PG-RES-STD-LOTS (M08, 3C-4). Standard lots and CoA. A lot needs a CoA before QA can release it (COA_REQUIRED, DB rule).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { short, dashOr } from "@/lib/w1/les";
import { type RefStandard, type LotRow, type CoaRow, RELEASABLE_STATUSES, resLabel, daysLeft, RES_NOTE } from "@/lib/w1/res";

export default async function Page() {
  const g = await guard("/res/std-lots");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isInv = hasRole(user, "INVENTORY_OFFICER");
  const isQa = hasRole(user, "QA_OFFICER");
  const [lots, stds, coas] = await Promise.all([
    apiGet<LotRow[]>("/api/v1/wf3/lots/standard"),
    apiGet<RefStandard[]>("/api/v1/wf3/reference-standards"),
    apiGet<CoaRow[]>("/api/v1/wf3/coa"),
  ]);
  const nameOf = (id: string) => (stds.ok ? stds.data.find((x) => x.id === id)?.name ?? short(id) : short(id));
  return (
    <Frame g={g}>
      <Section title={T(lang, "دفعات المواد القياسية", "Standard lots")}>
        {!lots.ok ? <ErrorState text={T(lang, `تعذر تحميل الدفعات. (${lots.code})`, `Could not load the lots. (${lots.code})`)} /> : (
          <Table
            head={[T(lang, "رقم الدفعة", "Lot no"), T(lang, "المادة", "Standard"), T(lang, "الحالة", "Status"), T(lang, "صالحة حتى", "Valid until"), T(lang, "الأيام المتبقية", "Days left"), T(lang, "الرصيد", "Balance"), (isInv || isQa) ? T(lang, "إجراء", "Action") : ""]}
            rows={lots.data.map((l) => {
              const d = daysLeft(l.expires_on);
              return [
                <code key="n" dir="ltr">{l.lot_no}</code>, nameOf(l.item_id), resLabel(l.status), dashOr(l.expires_on?.slice(0, 10) ?? null),
                d == null ? "—" : String(d), String(l.balance),
                (isInv || isQa) ? (
                  <ApiForm key="f" lang={lang} endpoint={`/api/v1/wf3/lots/standard/${l.lot_id}/status`} submitLabel={T(lang, "تطبيق", "Apply")} refreshOnSuccess
                    fields={[{ name: "status", label: T(lang, "الحالة", "Status"), type: "select", required: true,
                               options: RELEASABLE_STATUSES.filter((s) => (s === "Released" ? isQa : true)).map((s) => ({ value: s, label: resLabel(s) })) },
                             { name: "reason", label: T(lang, "السبب", "Reason"), type: "text" }]} />
                ) : null,
              ];
            })}
            empty={T(lang, "لا توجد دفعات مواد قياسية بعد.", "No standard lots yet.")} />
        )}
      </Section>
      {isInv && stds.ok && stds.data.length > 0 && (
        <Section title={T(lang, "تسجيل دفعة مادة قياسية", "Register a standard lot")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/standard-lots" submitLabel={T(lang, "تسجيل", "Register")} refreshOnSuccess
            fields={[{ name: "standard_id", label: T(lang, "المادة", "Standard"), type: "select", required: true, options: stds.data.map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })) },
                     { name: "lot_no", label: T(lang, "رقم الدفعة", "Lot no"), type: "text", required: true, dir: "ltr" },
                     { name: "valid_until", label: T(lang, "صالحة حتى", "Valid until"), type: "date", required: true },
                     { name: "coa_document_id", label: T(lang, "شهادة التحليل", "CoA"), type: "select",
                       options: (coas.ok ? coas.data : []).map((c) => ({ value: c.id, label: `${c.title} · ${c.version_label ?? ""}` })) }]} />
        </Section>
      )}
      {(isInv || isQa) && stds.ok && stds.data.length > 0 && (
        <Section title={T(lang, "تسجيل شهادة تحليل (CoA)", "Record a CoA")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/coa" submitLabel={T(lang, "تسجيل", "Record")} refreshOnSuccess
            fields={[{ name: "standard_id", label: T(lang, "المادة", "Standard"), type: "select", required: true, options: stds.data.map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })) },
                     { name: "title", label: T(lang, "عنوان الشهادة", "CoA title"), type: "text", required: true },
                     { name: "version_label", label: T(lang, "رقم الإصدار", "Version label"), type: "text", required: true },
                     { name: "content_hash", label: T(lang, "بصمة SHA-256 (64 حرف)", "SHA-256 (64 hex)"), type: "text", required: true, dir: "ltr" }]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? RES_NOTE.ar : RES_NOTE.en}</p>
    </Frame>
  );
}
