import { getLang, t } from "@/lib/lang";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function count(table: string): Promise<number> {
  const supa = await createSupabaseServerClient();
  const { count: n } = await supa.from(table).select("id", { count: "exact", head: true });
  return n ?? 0;
}

export default async function DashboardPage() {
  const lang = await getLang();
  const d = t(lang).dashboard;
  const supa = await createSupabaseServerClient();

  const [samples, requests, products] = await Promise.all([
    count("samples"),
    count("test_requests"),
    count("products"),
  ]);
  const { data: latest } = await supa
    .from("samples")
    .select("sample_no, status, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  const kpis: [string, number][] = [
    [d.kpiSamples, samples],
    [d.kpiRequests, requests],
    [d.kpiProducts, products],
  ];

  return (
    <>
      <div>
        <h1>{d.title}</h1>
        <p className="muted">{d.intro}</p>
      </div>
      <div className="kpis">
        {kpis.map(([label, value]) => (
          <div className="card kpi" key={label}>
            <div className="value">{value}</div>
            <div className="label">{label}</div>
          </div>
        ))}
      </div>
      <section className="card">
        <h2>{d.recent}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t(lang).samples.sampleNo}</th>
                <th>{t(lang).samples.status}</th>
                <th>{t(lang).samples.created}</th>
              </tr>
            </thead>
            <tbody>
              {(latest ?? []).map((s) => (
                <tr key={s.sample_no}>
                  <td dir="ltr">{s.sample_no}</td>
                  <td>{s.status}</td>
                  <td dir="ltr">{new Date(s.created_at).toISOString().slice(0, 16).replace("T", " ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
