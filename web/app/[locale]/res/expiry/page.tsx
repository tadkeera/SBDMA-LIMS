// PG-RES-EXPIRY (M08, 3C-4). Expired and expiring lots in the 7, 30 and 60 day windows. The DB already blocks issue of expired lots (LOT_EXPIRED).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState, Kpi } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { short, dashOr } from "@/lib/w1/les";
import { type LotRow, resLabel, daysLeft, RES_NOTE } from "@/lib/w1/res";

export default async function Page() {
  const g = await guard("/res/expiry");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isInv = hasRole(user, "INVENTORY_OFFICER");
  const [rl, sl] = await Promise.all([apiGet<LotRow[]>("/api/v1/wf3/lots/reagent"), apiGet<LotRow[]>("/api/v1/wf3/lots/standard")]);
  if (!rl.ok || !sl.ok) return <Frame g={g}><Section title={T(lang, "تنبيهات الانتهاء", "Expiry alerts")}><ErrorState text={T(lang, "تعذر تحميل الدفعات.", "Could not load lots.")} /></Section></Frame>;
  const all = [
    ...rl.data.map((l) => ({ ...l, kind: "reagent" as const })),
    ...sl.data.map((l) => ({ ...l, kind: "standard" as const })),
  ]
    .map((l) => ({ ...l, days: daysLeft(l.expires_on) }))
    .filter((l) => l.days != null && l.balance >= 0 && l.days <= 60 && l.status !== "Disposed" && l.status !== "Depleted")
    .sort((a, b) => (a.days ?? 0) - (b.days ?? 0));
  const expired = all.filter((l) => (l.days ?? 0) < 0).length;
  const w7 = all.filter((l) => (l.days ?? 0) >= 0 && (l.days ?? 0) <= 7).length;
  const w30 = all.filter((l) => (l.days ?? 0) > 7 && (l.days ?? 0) <= 30).length;
  const w60 = all.filter((l) => (l.days ?? 0) > 30 && (l.days ?? 0) <= 60).length;
  return (
    <Frame g={g}>
      <Section title={T(lang, "ملخص الانتهاء", "Expiry summary")}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Kpi label={T(lang, "منتهية", "Expired")} value={String(expired)} />
          <Kpi label={T(lang, "خلال 7 أيام", "Within 7 days")} value={String(w7)} />
          <Kpi label={T(lang, "خلال 30 يوماً", "Within 30 days")} value={String(w30)} />
          <Kpi label={T(lang, "خلال 60 يوماً", "Within 60 days")} value={String(w60)} />
        </div>
      </Section>
      <Section title={T(lang, "الدفعات", "Lots")}>
        <Table head={[T(lang, "النوع", "Kind"), T(lang, "رقم الدفعة", "Lot no"), T(lang, "المعرّف", "Item"), T(lang, "الحالة", "Status"), T(lang, "الانتهاء", "Expires"), T(lang, "الأيام المتبقية", "Days left"), isInv ? T(lang, "إجراء", "Action") : ""]}
          rows={all.map((l) => [
            l.kind === "reagent" ? T(lang, "كاشف", "Reagent") : T(lang, "مادة قياسية", "Standard"),
            <code key="n" dir="ltr">{l.lot_no}</code>, short(l.item_id), resLabel(l.status), dashOr(l.expires_on?.slice(0, 10) ?? null), String(l.days),
            isInv ? (
              <ApiForm key={l.lot_id} lang={lang} endpoint={`/api/v1/wf3/lots/${l.kind}/${l.lot_id}/status`} submitLabel={T(lang, "حجر / حجب", "Quarantine / hold")} refreshOnSuccess
                fields={[{ name: "status", label: T(lang, "الحالة", "Status"), type: "select", required: true, options: [{ value: "On_Hold", label: resLabel("On_Hold") }, { value: "Quarantine", label: resLabel("Quarantine") }] },
                         { name: "reason", label: T(lang, "السبب", "Reason"), type: "text" }]} />
            ) : null,
          ])}
          empty={T(lang, "لا توجد دفعات منتهية أو قريبة الانتهاء.", "No expired or expiring lots.")} />
      </Section>
      <p role="note">{lang === "ar" ? RES_NOTE.ar : RES_NOTE.en}</p>
    </Frame>
  );
}
