import { localePath } from "@/lib/paths";
import { redirect } from "next/navigation";
import { getLang, t } from "@/lib/lang";
import { getSessionUser } from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Row = {
  sample_no: string;
  type: string | null;
  status: string | null;
  created_at: string;
  test_requests: { request_no: string } | { request_no: string }[] | null;
  products: { code: string } | { code: string }[] | null;
};

const first = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

export default async function SamplesPage() {
  const user = await getSessionUser();
  if (!user) redirect(await localePath("/auth/login"));
  const lang = await getLang();
  const d = t(lang);
  if (!user.permissions.includes("view")) {
    return <p className="card">{d.common.forbidden}</p>;
  }

  // RLS (samples_read_view) applies: the user's own client returns rows only with the view permission.
  const supa = await createSupabaseServerClient();
  const { data, error } = await supa
    .from("samples")
    .select("sample_no, type, status, created_at, test_requests(request_no), products(code)")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <>
      <div>
        <h1>{d.samples.title}</h1>
        <p className="muted">{d.samples.intro}</p>
      </div>
      {error ? (
        <p className="card">{d.common.error}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{d.samples.sampleNo}</th>
                <th>{d.samples.request}</th>
                <th>{d.samples.product}</th>
                <th>{d.samples.type}</th>
                <th>{d.samples.status}</th>
                <th>{d.samples.created}</th>
              </tr>
            </thead>
            <tbody>
              {(data as Row[] | null)?.length ? (
                (data as Row[]).map((s) => (
                  <tr key={s.sample_no}>
                    <td dir="ltr">{s.sample_no}</td>
                    <td dir="ltr">{first(s.test_requests)?.request_no ?? "—"}</td>
                    <td dir="ltr">{first(s.products)?.code ?? "—"}</td>
                    <td>{s.type ?? "—"}</td>
                    <td>{s.status ?? "—"}</td>
                    <td dir="ltr">{new Date(s.created_at).toISOString().slice(0, 16).replace("T", " ")}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="muted">
                    {d.samples.empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
