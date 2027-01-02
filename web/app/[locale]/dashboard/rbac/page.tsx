import { localePath } from "@/lib/paths";
import { IS_PRODUCTION } from "@/lib/env-mode";
import { getLang, t } from "@/lib/lang";
import { getSessionUser } from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

const ACTIONS = ["view", "create", "edit", "assign", "execute", "review", "approve_sign", "export", "admin"] as const;
const LABELS: Record<(typeof ACTIONS)[number], string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  assign: "Assign",
  execute: "Execute",
  review: "Review",
  approve_sign: "Approve / Sign",
  export: "Export",
  admin: "Admin",
};

type Grant = {
  scope_note: string | null;
  roles: { code: string; name: string } | { code: string; name: string }[] | null;
  permissions: { code: string } | { code: string }[] | null;
};
const first = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

// Roles 9..13 come from role descriptions, not from the approved matrix (see docs/RBAC_MATRIX.md).
const DERIVED = new Set(["AUDITOR", "INSTRUMENT_OFFICER", "INVENTORY_OFFICER", "TRAINING_COORDINATOR", "AI_SERVICE"]);

export default async function RbacPage() {
  const user = await getSessionUser();
  if (!user) redirect(await localePath("/auth/login"));
  const lang = await getLang();
  const d = t(lang);
  // System administration is the Super Administrator role (MBS §15.3). RLS (roles_read_superadmin etc.) enforces it too.
  if (!user.roles.includes("SUPER_ADMIN")) {
    return <p className="card">{d.rbac.noAccess}</p>;
  }

  const supa = await createSupabaseServerClient();
  const { data: rolesData } = await supa.from("roles").select("id, code, name").order("code");
  const { data: grantsData } = await supa
    .from("role_permissions")
    .select("scope_note, roles(code, name), permissions(code)");

  const roles = (rolesData ?? []) as { id: string; code: string; name: string }[];
  const grants = (grantsData ?? []) as unknown as Grant[];
  const cell = new Map<string, string | null>();
  for (const g of grants) {
    const rc = first(g.roles)?.code;
    const pc = first(g.permissions)?.code;
    if (rc && pc) cell.set(`${rc}|${pc}`, g.scope_note);
  }

  return (
    <>
      <div>
        <h1>{d.rbac.title}</h1>
        <p className="muted">{IS_PRODUCTION ? d.rbac.introLive : d.rbac.intro}</p>
        <p className="muted">{d.rbac.derivedNote}</p>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{d.rbac.role}</th>
              {ACTIONS.map((a) => (
                <th key={a} className="center">
                  {LABELS[a]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roles.map((r) => (
              <tr key={r.code}>
                <td>
                  <strong>{r.name}</strong>
                  <div className="muted" dir="ltr" style={{ fontSize: "0.8rem" }}>
                    {r.code}
                    {DERIVED.has(r.code) ? " · derived" : ""}
                  </div>
                </td>
                {ACTIONS.map((a) => {
                  const key = `${r.code}|${a}`;
                  if (!cell.has(key)) {
                    return (
                      <td key={a} className="center">
                        <span className="dash">—</span>
                      </td>
                    );
                  }
                  const scope = cell.get(key) ?? "";
                  const conditional = scope.toLowerCase().includes("delegat");
                  return (
                    <td key={a} className="center" title={scope}>
                      <span className={conditional ? "dot delegated" : "dot"}>✓</span>
                      <div className="muted" style={{ fontSize: "0.72rem", maxWidth: 150 }}>
                        {scope}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
