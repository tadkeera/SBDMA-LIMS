"use client";
// Generic write form for the Station 5C-1 M15 screens (DEC-96). POSTs JSON to a /api/v1/wf5 route. The server decides:
// a refusal is shown with its error code, never hidden. A CSV response is downloaded under the server's file name.
import { useState } from "react";
import { useRouter } from "next/navigation";

export type Field = {
  name: string;
  label: string;
  kind: "text" | "select" | "reason" | "number";
  options?: { value: string; label: string; /** Values copied into other fields when this option is chosen (e.g. the current version). */ extra?: Record<string, string> }[];
  bool?: boolean;
  /** An empty optional field is left out of the body (the server then applies its default). */
  optional?: boolean;
};
export type FormSpec = {
  id: string;
  lang: "ar" | "en";
  heading: string;
  submit: string;
  endpoint: string;
  /** HTTP method (default POST). PATCH is used for a per-record update. */
  method?: "POST" | "PATCH";
  /** Name of a select field whose value is appended to the endpoint as /<value> and kept out of the body. */
  pathField?: string;
  fields: Field[];
  download?: string;
  note?: string;
};

export default function AdmForm({ spec }: { spec: FormSpec }) {
  const ar = spec.lang === "ar";
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {};
    for (const f of spec.fields) {
      const first = f.options?.[0];
      v[f.name] = first?.value ?? "";
      Object.assign(v, first?.extra ?? {});
    }
    return v;
  });
  const pick = (f: Field, value: string) => {
    const opt = f.options?.find((o) => o.value === value);
    setValues((prev) => ({ ...prev, [f.name]: value, ...(opt?.extra ?? {}) }));
  };
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const body: Record<string, unknown> = {};
    let path = spec.endpoint;
    for (const f of spec.fields) {
      const raw = values[f.name] ?? "";
      if (f.name === spec.pathField) {
        path = `${spec.endpoint}/${encodeURIComponent(raw)}`;
        continue;
      }
      if (f.optional && raw === "") continue;
      body[f.name] = f.bool ? raw === "true" : f.kind === "number" ? Number(raw) : raw;
    }
    try {
      const r = await fetch(path, { method: spec.method ?? "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (r.ok && spec.download) {
        const blob = await r.blob();
        const m = /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = m?.[1] ?? spec.download;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setMsg({ tone: "ok", text: ar ? "تم تنزيل الملف." : "File downloaded." });
      } else if (r.ok) {
        setMsg({ tone: "ok", text: ar ? "تم التنفيذ." : "Done." });
        router.refresh();
      } else {
        const j = await r.json().catch(() => null);
        const code = j?.error?.code ?? `HTTP_${r.status}`;
        setMsg({ tone: "err", text: ar ? `تم الرفض من الخادم (${code}).` : `Refused by the server (${code}).` });
      }
    } catch {
      setMsg({ tone: "err", text: ar ? "تعذر الاتصال بالخادم." : "Could not reach the server." });
    }
    setBusy(false);
  }

  return (
    <form className="card" onSubmit={submit} aria-label={spec.heading} id={spec.id}>
      <h2>{spec.heading}</h2>
      {spec.note ? <p className="muted">{spec.note}</p> : null}
      {spec.fields.map((f) => (
        <p key={f.name}>
          <label>
            {f.label}{" "}
            {f.kind === "select" ? (
              <select name={f.name} value={values[f.name]} onChange={(e) => pick(f, e.target.value)} dir="ltr">
                {(f.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            ) : (
              <input
                name={f.name}
                type="text"
                value={values[f.name]}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                dir={f.kind === "reason" ? undefined : "ltr"}
                inputMode={f.kind === "number" ? "numeric" : undefined}
              />
            )}
          </label>
        </p>
      ))}
      <button type="submit" disabled={busy}>{busy ? (ar ? "جارٍ التنفيذ…" : "Working…") : spec.submit}</button>
      {msg ? <p role={msg.tone === "err" ? "alert" : "status"} className={msg.tone === "err" ? "card alert" : "card"}>{msg.text}</p> : null}
    </form>
  );
}
