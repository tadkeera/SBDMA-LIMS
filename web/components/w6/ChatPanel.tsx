"use client";

import { useState } from "react";
import { refusalText } from "@/components/w6/ActionPanel";

// PG-AI-CHAT session flow (Station 6C-1): start session, ask, rate the answer, close. Only the API fields are shown.
// The 6B ask route returns a status, the assistant message id and a citation count. It does not return the answer text,
// so the panel says so (GAP-6C1-ANSWER-TEXT). Nothing is saved to a structured table from this panel.

type Props = { lang: "ar" | "en" };
type Line = { kind: "user" | "system" | "error"; text: string };

const STATUS: Record<string, { ar: string; en: string }> = {
  CITED: { ar: "تم الاستشهاد بمصادر مسموح بها.", en: "Answer cites sources you are allowed to read." },
  NO_VISIBLE_SOURCE: { ar: "لا توجد مصادر مرئية لك تجيب عن هذا السؤال.", en: "No source visible to you answers this question." },
};

export default function ChatPanel({ lang }: Props) {
  const ar = lang === "ar";
  const [purpose, setPurpose] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [lastMessage, setLastMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<Line[]>([]);

  async function call(method: string, url: string, body?: unknown) {
    const headers: Record<string, string> = { "x-correlation-id": crypto.randomUUID() };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const r = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const json = await r.json().catch(() => null);
    return { ok: r.ok && !!json?.ok, status: r.status, data: json?.data, code: json?.error?.code as string | undefined };
  }

  async function start() {
    setBusy(true);
    const r = await call("POST", "/api/v1/wf6/ai/sessions", { purpose: purpose.trim() || "Advisory question (SIMULATED-6C1)" });
    setBusy(false);
    if (r.ok && typeof r.data === "string") {
      setSessionId(r.data);
      setLog([{ kind: "system", text: ar ? "بدأت جلسة استشارية. الإجابات استشارية فقط." : "Advisory session started. Answers are advisory only." }]);
    } else setLog((l) => [...l, { kind: "error", text: refusalText(lang, r.code ?? "", r.status) }]);
  }

  async function ask() {
    if (!sessionId || question.trim().length < 3) return;
    const q = question.trim();
    setBusy(true);
    const r = await call("POST", `/api/v1/wf6/ai/sessions/${sessionId}/questions`, { question: q });
    setBusy(false);
    setQuestion("");
    if (r.ok && r.data && typeof r.data === "object") {
      const d = r.data as { status?: string; message_id?: string; citations?: number };
      setLastMessage(d.message_id ?? null);
      const st = STATUS[d.status ?? ""] ?? { ar: "تمت معالجة السؤال.", en: "The question was processed." };
      setLog((l) => [
        ...l,
        { kind: "user", text: q },
        { kind: "system", text: `${ar ? st.ar : st.en} ${ar ? "عدد الاستشهادات" : "Citations"}: ${d.citations ?? 0}.` },
        ...(typeof (d as { answer?: unknown }).answer === "string" ? [{ kind: "system" as const, text: `${ar ? "الإجابة المحلية (حتمية، لا تُحفظ):" : "Local answer (deterministic, not saved):"} ${(d as { answer: string }).answer}` }] : []),
      ]);
    } else setLog((l) => [...l, { kind: "user", text: q }, { kind: "error", text: refusalText(lang, r.code ?? "", r.status) }]);
  }

  async function rate(rating: "USEFUL" | "NOT_USEFUL" | "WRONG_SOURCE") {
    if (!lastMessage) return;
    const r = await call("POST", `/api/v1/wf6/ai/messages/${lastMessage}/feedback`, { rating });
    setLog((l) => [...l, { kind: r.ok ? "system" : "error", text: r.ok ? (ar ? "تم تسجيل التقييم." : "Rating recorded.") : refusalText(lang, r.code ?? "", r.status) }]);
  }

  async function close() {
    if (!sessionId) return;
    const r = await call("POST", `/api/v1/wf6/ai/sessions/${sessionId}/close`);
    setLog((l) => [...l, { kind: r.ok ? "system" : "error", text: r.ok ? (ar ? "أُغلقت الجلسة." : "Session closed.") : refusalText(lang, r.code ?? "", r.status) }]);
    if (r.ok) {
      setSessionId(null);
      setLastMessage(null);
    }
  }

  return (
    <section className="card" style={{ display: "grid", gap: 8 }} data-testid="chat-panel">
      {!sessionId ? (
        <>
          <label>
            {ar ? "غرض الجلسة" : "Session purpose"}
            <input value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={200} />
          </label>
          <button type="button" onClick={start} disabled={busy}>{ar ? "بدء جلسة استشارية" : "Start advisory session"}</button>
        </>
      ) : (
        <>
          <div className="small muted" dir="ltr">session: {sessionId}</div>
          <label>
            {ar ? "سؤالك (3 أحرف على الأقل)" : "Your question (at least 3 characters)"}
            <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={500} />
          </label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={ask} disabled={busy || question.trim().length < 3}>{ar ? "اسأل" : "Ask"}</button>
            <button type="button" onClick={close} disabled={busy}>{ar ? "إغلاق الجلسة" : "Close session"}</button>
          </div>
          {lastMessage && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span className="small">{ar ? "قيّم آخر إجابة:" : "Rate the last answer:"}</span>
              <button type="button" onClick={() => rate("USEFUL")}>{ar ? "مفيد" : "Useful"}</button>
              <button type="button" onClick={() => rate("NOT_USEFUL")}>{ar ? "غير مفيد" : "Not useful"}</button>
              <button type="button" onClick={() => rate("WRONG_SOURCE")}>{ar ? "مصدر خاطئ" : "Wrong source"}</button>
            </div>
          )}
        </>
      )}
      <ol className="small" style={{ listStyle: "none", padding: 0, display: "grid", gap: 4 }}>
        {log.map((l, i) => (
          <li key={i} role={l.kind === "error" ? "alert" : undefined} className={l.kind === "user" ? "" : "muted"}>
            {l.text}
          </li>
        ))}
      </ol>
    </section>
  );
}
