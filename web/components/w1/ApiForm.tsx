"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export type FieldDef = {
  name: string;
  label: string;
  type?: "text" | "number" | "select" | "textarea" | "email" | "password";
  required?: boolean;
  options?: { value: string; label: string }[];
  minLength?: number;
  step?: string;
  min?: number;
  defaultValue?: string;
  hint?: string;
  dir?: "ltr" | "rtl";
};

type Props = {
  lang: "ar" | "en";
  endpoint: string;
  method?: "POST" | "PUT";
  fields: FieldDef[];
  hidden?: Record<string, string | number>;
  submitLabel: string;
  successHref?: string;
  refreshOnSuccess?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  confirm?: string;
};

/**
 * Generic write form. Calls an /api/v1 route with the session cookie and a fresh correlation id.
 * The server validates everything again (zod) and the database enforces RBAC. The form only shows errors.
 */
export default function ApiForm(p: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string; corr?: string } | null>(null);
  const ar = p.lang === "ar";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (p.confirm && !window.confirm(p.confirm)) return;
    const form = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { ...(p.hidden ?? {}) };
    for (const f of p.fields) {
      const raw = String(form.get(f.name) ?? "").trim();
      if (raw === "") continue;
      body[f.name] = f.type === "number" ? Number(raw) : raw;
    }
    const corr = crypto.randomUUID();
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(p.endpoint, {
        method: p.method ?? "POST",
        headers: { "Content-Type": "application/json", "x-correlation-id": corr },
        body: JSON.stringify(body),
      });
      const json = await r.json().catch(() => null);
      const id = json?.correlation_id ?? corr;
      if (r.ok && json?.ok) {
        setMsg({ kind: "ok", text: ar ? "تم الحفظ بنجاح." : "Saved.", corr: id });
        if (p.successHref) router.push(p.successHref);
        else if (p.refreshOnSuccess !== false) router.refresh();
      } else {
        const code = json?.error?.code ?? `HTTP ${r.status}`;
        const detail = json?.error?.message ?? (ar ? "تعذر الحفظ." : "Could not save.");
        setMsg({ kind: "err", text: `${code}: ${detail}`, corr: id });
      }
    } catch {
      setMsg({ kind: "err", text: ar ? "تعذر الاتصال بالخادم. الحفظ يحتاج اتصالاً (أونلاين فقط)." : "Cannot reach the server. Saving needs a connection (online only).", corr: corr });
    } finally {
      setBusy(false);
    }
  }

  const blocked = p.disabled;
  return (
    <form onSubmit={submit} className="api-form" noValidate>
      {p.fields.map((f) => (
        <div className="field" key={f.name}>
          <label htmlFor={`f-${f.name}`}>
            {f.label}
            {f.required && <span aria-hidden="true"> *</span>}
          </label>
          {f.type === "select" ? (
            <select id={`f-${f.name}`} name={f.name} required={f.required} defaultValue={f.defaultValue} disabled={blocked || busy}>
              <option value="">{ar ? "— اختر —" : "— choose —"}</option>
              {f.options?.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          ) : f.type === "textarea" ? (
            <textarea id={`f-${f.name}`} name={f.name} required={f.required} minLength={f.minLength} defaultValue={f.defaultValue} disabled={blocked || busy} dir={f.dir} rows={3} />
          ) : (
            <input
              id={`f-${f.name}`}
              name={f.name}
              type={f.type ?? "text"}
              required={f.required}
              minLength={f.minLength}
              step={f.step}
              min={f.min}
              defaultValue={f.defaultValue}
              disabled={blocked || busy}
              dir={f.dir ?? (f.type === "number" || f.type === "email" ? "ltr" : undefined)}
            />
          )}
          {f.hint && <div className="hint small muted">{f.hint}</div>}
        </div>
      ))}
      {blocked && p.disabledReason && <div className="state card muted">{p.disabledReason}</div>}
      <button className="btn primary" type="submit" disabled={blocked || busy}>
        {busy ? (ar ? "جارٍ الحفظ…" : "Saving…") : p.submitLabel}
      </button>
      {msg && (
        <div className={msg.kind === "ok" ? "state card" : "state card alert"} role={msg.kind === "err" ? "alert" : "status"}>
          {msg.text}
          {msg.corr && <div className="small muted">{ar ? "رمز التتبع" : "Correlation ID"}: <code dir="ltr">{msg.corr}</code></div>}
        </div>
      )}
    </form>
  );
}
