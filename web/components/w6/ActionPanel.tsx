"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

// Station 6C-1 generic action panel. Calls one /api/v1/wf6 route (POST or GET) and shows the result.
// The browser never calls /rest/v1. Refusal texts come from a fixed whitelist of codes (no raw server text).
// An optional path parameter replaces {id} in the endpoint. Shown results are primitive fields only.

export type PanelField = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "textarea" | "json" | "select" | "boolean";
  required?: boolean;
  options?: { value: string; label: string }[];
  dir?: "ltr" | "rtl";
  placeholder?: string;
};

type Props = {
  lang: "ar" | "en";
  title: string;
  endpoint: string;
  method?: "GET" | "POST";
  fields?: PanelField[];
  pathParam?: { label: string; placeholder?: string };
  submitLabel: string;
  hidden?: Record<string, unknown>;
  note?: string;
  confirm?: string;
};

const LABELS: Record<string, { ar: string; en: string }> = {
  FORBIDDEN_ROLE: { ar: "دورك لا يسمح بهذا الإجراء.", en: "Your role does not allow this action." },
  AI_OUTPUT_BLOCKED: { ar: "تم رفض المخرج: الإجراء محظور على مخرجات الذكاء الاصطناعي، وتم تسجيل الحدث في سجل انتهاكات السياسة.", en: "Output refused: this action is blocked for AI output, and the event was logged in the policy-event register." },
  OFFLINE_OPERATION_PROHIBITED: { ar: "العملية محظورة في وضع العمل دون اتصال.", en: "This operation is prohibited in offline mode." },
  SELF_APPROVAL_FORBIDDEN: { ar: "لا يجوز لمنشئ السجل اعتماده بنفسه.", en: "The creator of a record cannot approve it." },
  SESSION_NOT_OWNED_OR_CLOSED: { ar: "الجلسة مغلقة أو ليست لك.", en: "The session is closed or is not yours." },
  FEEDBACK_ONLY_OWN_ASSISTANT_MESSAGE: { ar: "لا يمكن التقييم إلا على إجاباتك.", en: "You can rate only your own answers." },
  DEPLOYMENT_TYPE_NOT_ALLOWED: { ar: "نوع النشر غير مسموح: لا يُستخدم أي مزوّد خارجي.", en: "This deployment type is not allowed: no external provider is used." },
  VALIDATION: { ar: "بيانات غير صالحة. راجع الحقول المعلّمة.", en: "Invalid data. Check the marked fields." },
  INVALID_INPUT: { ar: "قيمة غير صالحة.", en: "Invalid value." },
  NOT_FOUND: { ar: "السجل غير موجود.", en: "The record was not found." },
  STATE_CONFLICT: { ar: "الحالة الحالية لا تسمح بهذا الإجراء.", en: "The current state does not allow this action." },
  CHECK_VIOLATION: { ar: "القيمة تخالف قاعدة الحفظ.", en: "The value breaks a saving rule." },
  BAD_JSON: { ar: "نص JSON غير صالح.", en: "The JSON text is not valid." },
  UNAUTHENTICATED: { ar: "انتهت الجلسة. سجّل الدخول مجدداً.", en: "Your session expired. Sign in again." },
  INTERNAL: { ar: "تعذر إكمال الطلب. أعد المحاولة لاحقاً.", en: "The request could not be completed. Try again later." },
  // Station 6C-3 (M21) refusal codes (whitelist; raw server text is never shown).
  CHECKSUM_NOT_SHA256: { ar: "البصمة يجب أن تكون SHA-256 من 64 خانة سداسية عشرية.", en: "The checksum must be a 64-character hexadecimal SHA-256." },
  INVALID_CHECKSUM_SHA256: { ar: "البصمة يجب أن تكون SHA-256 من 64 خانة سداسية عشرية.", en: "The checksum must be a 64-character hexadecimal SHA-256." },
  TEST_APPROVED_IMMUTABLE: { ar: "الاختبار معتمد ولا يمكن تعديله.", en: "The test is approved and cannot be changed." },
  TEST_NOT_EXECUTED: { ar: "لا يمكن اعتماد اختبار لم يُنفَّذ بعد (Pass أو Fail مطلوب).", en: "A test that has not been executed (Pass or Fail) cannot be approved." },
  TEST_NOT_FOUND: { ar: "الاختبار غير موجود.", en: "The test was not found." },
  ALREADY_APPROVED: { ar: "تم الاعتماد مسبقاً.", en: "Already approved." },
  INVALID_DECISION: { ar: "القرار غير صالح (Approved أو Rejected).", en: "The decision is not valid (Approved or Rejected)." },
  CHANGE_NOT_FOUND: { ar: "طلب التغيير غير موجود.", en: "The change request was not found." },
  INVALID_STATE: { ar: "الحالة الحالية لا تسمح بهذا الإجراء.", en: "The current state does not allow this action." },
  DOCUMENT_APPROVED_IMMUTABLE: { ar: "المستند معتمد ولا يمكن تعديله دون Change Control.", en: "The document is approved and cannot be changed without Change Control." },
  DOCUMENT_NOT_FOUND: { ar: "المستند غير موجود.", en: "The document was not found." },
  DEVIATION_NOT_FOUND: { ar: "الانحراف غير موجود.", en: "The deviation was not found." },
  INVALID_PHASE: { ar: "المرحلة غير صالحة (IQ أو OQ أو PQ).", en: "The phase is not valid (IQ, OQ or PQ)." },
  INVALID_TEST_STATUS: { ar: "حالة الاختبار غير صالحة (Planned أو Pass أو Fail).", en: "The test status is not valid (Planned, Pass or Fail)." },
  PROJECT_NOT_FOUND: { ar: "مشروع التحقق غير موجود.", en: "The validation project was not found." },
};

export function refusalText(lang: "ar" | "en", code: string, status: number): string {
  const known = LABELS[code];
  if (known) return lang === "ar" ? known.ar : known.en;
  return lang === "ar" ? `تم رفض الطلب (${status}).` : `The request was refused (${status}).`;
}

function summarize(data: unknown): [string, string][] {
  if (data === null || data === undefined) return [];
  if (typeof data !== "object") return [["value", String(data)]];
  if (Array.isArray(data)) return [["count", String(data.length)]];
  return Object.entries(data as Record<string, unknown>)
    .filter(([, v]) => ["string", "number", "boolean"].includes(typeof v))
    .map(([k, v]) => [k, String(v)]);
}

export default function ActionPanel(p: Props) {
  const router = useRouter();
  const ar = p.lang === "ar";
  const [busy, setBusy] = useState(false);
  const [pathValue, setPathValue] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string; rows?: [string, string][]; corr?: string } | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (p.confirm && !window.confirm(p.confirm)) return;
    const form = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { ...(p.hidden ?? {}) };
    for (const f of p.fields ?? []) {
      const raw = String(form.get(f.name) ?? "").trim();
      if (raw === "") {
        if (f.required) {
          setResult({ ok: false, text: ar ? "حقل مطلوب غير مكتمل." : "A required field is empty." });
          return;
        }
        continue;
      }
      if (f.type === "number") body[f.name] = Number(raw);
      else if (f.type === "boolean" || (f.type === "select" && (raw === "true" || raw === "false"))) body[f.name] = raw === "true";
      else if (f.type === "json") {
        try {
          body[f.name] = JSON.parse(raw);
        } catch {
          setResult({ ok: false, text: refusalText(p.lang, "BAD_JSON", 400) });
          return;
        }
      } else body[f.name] = raw;
    }
    let url = p.endpoint;
    if (p.pathParam) {
      const id = pathValue.trim();
      if (!id) {
        setResult({ ok: false, text: ar ? "أدخل المعرّف أولاً." : "Enter the identifier first." });
        return;
      }
      url = url.replace("{id}", encodeURIComponent(id));
    }
    const corr = crypto.randomUUID();
    setBusy(true);
    setResult(null);
    try {
      const init: RequestInit = { method: p.method ?? "POST", headers: { "x-correlation-id": corr } };
      if ((p.method ?? "POST") !== "GET") {
        (init.headers as Record<string, string>)["Content-Type"] = "application/json";
        init.body = JSON.stringify(body);
      }
      const r = await fetch(url, init);
      const json = await r.json().catch(() => null);
      if (r.ok && json?.ok) {
        const rows = summarize(json.data);
        setResult({ ok: true, text: ar ? "تم." : "Done.", rows, corr: json.correlation_id ?? corr });
        router.refresh();
      } else {
        const code = json?.error?.code ?? `HTTP_${r.status}`;
        setResult({ ok: false, text: refusalText(p.lang, code, r.status), corr: json?.correlation_id ?? corr });
      }
    } catch {
      setResult({ ok: false, text: ar ? "تعذر الوصول إلى الخادم." : "The server could not be reached." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit} style={{ display: "grid", gap: 8 }} data-testid={`panel-${p.title}`}>
      <strong>{p.title}</strong>
      {p.note && <p className="small muted">{p.note}</p>}
      {p.pathParam && (
        <label>
          {p.pathParam.label}
          <input dir="ltr" value={pathValue} placeholder={p.pathParam.placeholder} onChange={(e) => setPathValue(e.target.value)} />
        </label>
      )}
      {(p.fields ?? []).map((f) => (
        <label key={f.name}>
          {f.label}
          {f.type === "select" ? (
            <select name={f.name} defaultValue="" required={f.required}>
              <option value="">{ar ? "اختر" : "Select"}</option>
              {(f.options ?? []).map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          ) : f.type === "textarea" || f.type === "json" ? (
            <textarea name={f.name} dir={f.dir ?? (f.type === "json" ? "ltr" : undefined)} rows={f.type === "json" ? 5 : 3} required={f.required} placeholder={f.placeholder} />
          ) : (
            <input name={f.name} type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} dir={f.dir} required={f.required} placeholder={f.placeholder} />
          )}
        </label>
      ))}
      <div>
        <button type="submit" disabled={busy}>{busy ? (ar ? "جارٍ الإرسال…" : "Sending…") : p.submitLabel}</button>
      </div>
      {result && (
        <div role={result.ok ? "status" : "alert"} className={result.ok ? "small" : "small"}>
          <div>{result.text}</div>
          {result.rows && result.rows.length > 0 && (
            <ul className="small">
              {result.rows.map(([k, v]) => (
                <li key={k}><code dir="ltr">{k}</code>: <span dir="ltr">{v}</span></li>
              ))}
            </ul>
          )}
          {result.corr && <div className="small muted" dir="ltr">ref: {result.corr}</div>}
        </div>
      )}
    </form>
  );
}
