// Shared view for the ten M14 report screens (Station 4C-3, DEC-89). Server component: reads through /api/v1/wf4/reports.
// Every screen shows the PROVISIONAL tag (DEC-36) and a CSV export link (STD-21 header from the route).
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Std21, Badge, Forbidden } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { REPORT_SCREENS, KEY_LABELS, type ReportEnvelope } from "@/lib/w4/reports";

const cell = (v: unknown): string => (v === null || v === undefined ? "—" : String(v));

export async function ReportView({ id }: { id: string }) {
  const screen = REPORT_SCREENS.find((s) => s.id === id);
  if (!screen) throw new Error(`unknown report screen ${id}`);
  const g = await guard(screen.route);
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const title = lang === "ar" ? g.page.ar : g.page.en;
  const r = await apiGet<ReportEnvelope>(`/api/v1/wf4/reports/${screen.slug}`);
  const csvHref = `/api/v1/wf4/reports/${screen.slug}?format=csv`;

  if (!r.ok) {
    return (
      <Frame g={g}>
        <h1>{title}</h1>
        {r.status === 403 ? <Forbidden lang={lang} /> : (
          <ErrorState text={T(lang, `تعذر تحميل التقرير. (${r.code})`, `Could not load the report. (${r.code})`)} />
        )}
      </Frame>
    );
  }

  const rows = r.data.rows ?? [];
  const keys: string[] = [];
  for (const row of rows) for (const k of Object.keys(row)) if (!keys.includes(k)) keys.push(k);
  const label = (k: string) => (KEY_LABELS[k] ? T(lang, KEY_LABELS[k][0], KEY_LABELS[k][1]) : k);

  return (
    <Frame g={g}>
      <h1>{title}</h1>
      <p>
        <Badge tone="warn">{T(lang, "مؤقت (PROVISIONAL, DEC-36)", "PROVISIONAL (DEC-36)")}</Badge>{" "}
        {T(lang, "الأرقام مؤقتة بانتظار تأكيد المختبر للمعادلات والصياغة. لا تُستخدم للاعتماد.",
          "Figures are provisional until the laboratory confirms the formulas and wording. Not for release.")}
      </p>
      {r.data.note ? <p className="muted">{T(lang, "ملاحظة", "Note")}: {r.data.note}</p> : null}
      <Std21 lang={lang} source={`${screen.fn} (wf4 reports, BR-15)`} />
      <p>
        <a href={csvHref} download>{T(lang, "تصدير CSV (STD-21، مؤقت)", "Export CSV (STD-21, provisional)")}</a>
      </p>
      <Table
        head={keys.map(label)}
        rows={rows.map((row) => keys.map((k) => <span key={k} dir={typeof row[k] === "number" ? "ltr" : undefined}>{cell(row[k])}</span>))}
        empty={T(lang, "لا توجد بيانات لهذا التقرير بعد.", "No data for this report yet.")} />
    </Frame>
  );
}
