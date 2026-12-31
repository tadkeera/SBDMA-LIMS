// PG-RES-STOCK (M08, 3C-4). Inventory balance per lot, reagents and standards. Read only here; movements are on PG-RES-ISSUE.
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { short, dashOr } from "@/lib/w1/les";
import { type LotRow, resLabel, daysLeft, RES_NOTE } from "@/lib/w1/res";

export default async function Page() {
  const g = await guard("/res/stock");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const [rl, sl] = await Promise.all([apiGet<LotRow[]>("/api/v1/wf3/lots/reagent"), apiGet<LotRow[]>("/api/v1/wf3/lots/standard")]);
  const rows = (kind: string, r: typeof rl) => (r.ok ? r.data.map((l) => [
    kind, <code key="n" dir="ltr">{l.lot_no}</code>, short(l.item_id), resLabel(l.status), String(l.balance), dashOr(l.expires_on?.slice(0, 10) ?? null),
    daysLeft(l.expires_on) == null ? "—" : String(daysLeft(l.expires_on)),
  ]) : []);
  const head = [T(lang, "النوع", "Kind"), T(lang, "رقم الدفعة", "Lot no"), T(lang, "المعرّف", "Item"), T(lang, "الحالة", "Status"), T(lang, "الرصيد", "Balance"), T(lang, "الانتهاء", "Expires"), T(lang, "الأيام المتبقية", "Days left")];
  const kReag = T(lang, "كاشف", "Reagent"), kStd = T(lang, "مادة قياسية", "Standard");
  return (
    <Frame g={g}>
      <Section title={T(lang, "الأرصدة الحالية", "Current balances")}>
        {!rl.ok || !sl.ok ? <ErrorState text={T(lang, "تعذر تحميل الأرصدة.", "Could not load balances.")} /> : (
          <Table head={head} rows={[...rows(kReag, rl), ...rows(kStd, sl)]}
            empty={T(lang, "لا توجد دفعات بعد.", "No lots yet.")} />
        )}
      </Section>
      <p role="note">{lang === "ar" ? RES_NOTE.ar : RES_NOTE.en}</p>
    </Frame>
  );
}
