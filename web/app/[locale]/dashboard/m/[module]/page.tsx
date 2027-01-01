import { localePath } from "@/lib/paths";
import { notFound, redirect } from "next/navigation";
import { getLang, t } from "@/lib/lang";
import { getSessionUser } from "@/lib/session";
import { canSee } from "@/lib/nav";
import { moduleByKey, rowsFromRpc } from "@/lib/modules";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Forbidden } from "@/lib/w1/ui";

const fmt = (v: unknown) => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 16).replace("T", " ");
  return String(v);
};

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect(await localePath("/auth/login"));
  const { module: key } = await params;
  const mod = moduleByKey(key);
  if (!mod) notFound();
  const lang = await getLang();
  const d = t(lang);
  if (!canSee(mod, user)) return <Forbidden lang={lang} />;

  // RLS applies to every row returned; the gate above only controls the screen.
  const supa = await createSupabaseServerClient();
  let data: unknown; let error: unknown;
  if (mod.rpc) {
    const r = await supa.rpc(mod.rpc);
    data = rowsFromRpc(r.data); error = r.error;
  } else {
    const r = await supa.from(mod.table).select(mod.select).order(mod.orderBy, { ascending: false }).limit(200);
    data = r.data; error = r.error;
  }
  const rows = (data ?? []) as Record<string, unknown>[];
  const title = lang === "ar" ? mod.ar : mod.en;

  return (
    <>
      <div>
        <h1>{title}</h1>
        <p className="muted">
          {d.module.scope} {d.module.count}: <strong>{rows.length}</strong>
        </p>
      </div>
      {error ? (
        <p className="card">{d.common.error}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {mod.columns.map((c) => (
                  <th key={c.key}>{lang === "ar" ? c.ar : c.en}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((r, i) => (
                  <tr key={i}>
                    {mod.columns.map((c) => (
                      <td key={c.key} dir="auto">{fmt(r[c.key])}</td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={mod.columns.length} className="muted">{d.module.empty}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
