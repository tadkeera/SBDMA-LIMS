// PG-RES-REAGENT-LOTS (M08, 3C-4). Reagent lots. INVENTORY_OFFICER registers and holds. QA_OFFICER releases. Expired or held lots are blocked from issue by the DB (BR-01).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { short, dashOr } from "@/lib/w1/les";
import { type Reagent, type LotRow, RELEASABLE_STATUSES, resLabel, daysLeft, RES_NOTE } from "@/lib/w1/res";

export default async function Page() {
  const g = await guard("/res/reagent-lots");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isInv = hasRole(user, "INVENTORY_OFFICER");
  const isQa = hasRole(user, "QA_OFFICER");
  const [lots, items] = await Promise.all([apiGet<LotRow[]>("/api/v1/wf3/lots/reagent"), apiGet<Reagent[]>("/api/v1/wf3/reagents")]);
  const nameOf = (id: string) => (items.ok ? items.data.find((x) => x.id === id)?.name ?? short(id) : short(id));
  return (
    <Frame g={g}>
      <Section title={T(lang, "دفعات الكواشف", "Reagent lots")}>
        {!lots.ok ? <ErrorState text={T(lang, `تعذر تحميل الدفعات. (${lots.code})`, `Could not load the lots. (${lots.code})`)} /> : (
          <Table
            head={[T(lang, "رقم الدفعة", "Lot no"), T(lang, "الكاشف", "Reagent"), T(lang, "الحالة", "Status"), T(lang, "الانتهاء", "Expires"), T(lang, "الأيام المتبقية", "Days left"), T(lang, "الرصيد", "Balance"), (isInv || isQa) ? T(lang, "إجراء", "Action") : ""]}
            rows={lots.data.map((l) => {
              const d = daysLeft(l.expires_on);
              return [
                <code key="n" dir="ltr">{l.lot_no}</code>, nameOf(l.item_id), resLabel(l.status), dashOr(l.expires_on?.slice(0, 10) ?? null),
                d == null ? "—" : String(d), String(l.balance),
                (isInv || isQa) ? (
                  <ApiForm key="f" lang={lang} endpoint={`/api/v1/wf3/lots/reagent/${l.lot_id}/status`} submitLabel={T(lang, "تطبيق", "Apply")} refreshOnSuccess
                    fields={[{ name: "status", label: T(lang, "الحالة", "Status"), type: "select", required: true,
                               options: RELEASABLE_STATUSES.filter((s) => (s === "Released" ? isQa : true)).map((s) => ({ value: s, label: resLabel(s) })) },
                             { name: "reason", label: T(lang, "السبب (للحجر والحجب)", "Reason (for hold or quarantine)"), type: "text" }]} />
                ) : null,
              ];
            })}
            empty={T(lang, "لا توجد دفعات كواشف مسجلة بعد.", "No reagent lots are recorded yet.")} />
        )}
      </Section>
      {isInv && items.ok && items.data.length > 0 && (
        <Section title={T(lang, "تسجيل دفعة بلا استلام", "Register a lot without receipt")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/reagent-lots" submitLabel={T(lang, "تسجيل", "Register")} refreshOnSuccess
            fields={[{ name: "reagent_id", label: T(lang, "الكاشف", "Reagent"), type: "select", required: true, options: items.data.map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })) },
                     { name: "lot_no", label: T(lang, "رقم الدفعة", "Lot no"), type: "text", required: true, dir: "ltr" },
                     { name: "expiry_at", label: T(lang, "تاريخ الانتهاء", "Expiry"), type: "datetime", required: true }]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? RES_NOTE.ar : RES_NOTE.en}</p>
    </Frame>
  );
}
