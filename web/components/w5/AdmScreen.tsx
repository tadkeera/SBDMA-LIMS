// Shared server view for the Station 5C-1 M15 screens (DEC-96). Reads go through /api/v1/wf5/ (the caller's session
// cookie is forwarded, so the route role checks and the database apply, not the page). Writes go through AdmForm.
import type { ReactNode } from "react";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Forbidden, Std21, Section } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import type { Lang } from "@/lib/i18n";

export type Row = Record<string, unknown>;
export type ReadSpec = { key: string; ar: string; en: string; path: string };
export type Ctx = { lang: Lang; rows: Record<string, Row[]>; ok: Record<string, boolean>; canWrite: boolean; roles: string[] };

const clip = (s: string) => (s.length > 160 ? `${s.slice(0, 157)}…` : s);
export const cell = (v: unknown): string => {
  if (v === null || v === undefined) return "—";
  if (typeof v === "object") return clip(JSON.stringify(v));
  return clip(String(v));
};

/** Generic table: columns are the union of the row keys, in first-seen order. */
export function RowTable({ rows, lang, empty }: { rows: Row[]; lang: Lang; empty?: string }) {
  const keys: string[] = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!keys.includes(k)) keys.push(k);
  return (
    <Table
      head={keys}
      rows={rows.map((r) => keys.map((k) => <span key={k} dir={typeof r[k] === "number" ? "ltr" : undefined}>{cell(r[k])}</span>))}
      empty={empty ?? T(lang, "لا توجد سجلات.", "No records.")}
    />
  );
}

export async function AdmScreen({
  route, id, reads, report, source, notes, children, writeRoles,
}: {
  route: string;
  id: string;
  reads: ReadSpec[];
  /** Roles that may see the write controls (default SUPER_ADMIN). The server still decides (DEC-96). */
  writeRoles?: string[];
  report?: boolean;
  source?: string;
  notes?: { ar: string; en: string }[];
  children?: (ctx: Ctx) => ReactNode;
}) {
  void id;
  const g = await guard(route);
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const title = lang === "ar" ? g.page.ar : g.page.en;
  const results = await Promise.all(reads.map((r) => apiGet<unknown>(r.path)));
  const rows: Record<string, Row[]> = {};
  const ok: Record<string, boolean> = {};
  reads.forEach((r, i) => {
    const res = results[i];
    ok[r.key] = res.ok;
    if (res.ok) rows[r.key] = Array.isArray(res.data) ? (res.data as Row[]) : [res.data as Row];
    else rows[r.key] = [];
  });
  const roles = g.user?.roles ?? [];
  const canWrite = roles.some((r) => (writeRoles ?? ["SUPER_ADMIN"]).includes(r));

  return (
    <Frame g={g}>
      <h1>{title}</h1>
      {report ? <Std21 lang={lang} source={source ?? route} /> : null}
      {(notes ?? []).map((n, i) => (
        <p key={i} className="muted">{T(lang, n.ar, n.en)}</p>
      ))}
      {reads.map((r, i) => {
        const res = results[i];
        return (
          <Section key={r.key} title={T(lang, r.ar, r.en)}>
            {res.ok ? (
              <RowTable rows={rows[r.key]} lang={lang} />
            ) : res.status === 403 ? (
              <Forbidden lang={lang} />
            ) : (
              <ErrorState text={T(lang, `تعذر تحميل البيانات. (${res.code})`, `Could not load the data. (${res.code})`)} />
            )}
          </Section>
        );
      })}
      {children ? children({ lang, rows, ok, canWrite, roles }) : null}
    </Frame>
  );
}
