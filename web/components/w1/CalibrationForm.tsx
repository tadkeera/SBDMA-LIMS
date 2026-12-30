"use client";
import { useState, type FormEvent } from "react";

// PG-RES-CALIBRATION: two steps through /api/v1 only. (1) POST /api/v1/evidence (kind CALIBRATION_CERT, SHA-256 on the server).
// (2) POST /api/v1/instruments/{id}/calibrations with the returned document id. A failed step stops the flow; nothing is written to tables from the browser.
type Inst = { id: string; asset_code: string };

export default function CalibrationForm({ lang, instruments }: { lang: "ar" | "en"; instruments: Inst[] }) {
  const ar = lang === "ar";
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const instrumentId = String(f.get("instrument_id") ?? "");
    const file = f.get("file") as File | null;
    const performed = String(f.get("performed_at") ?? "");
    const due = String(f.get("due_at") ?? "");
    const outcome = String(f.get("outcome") ?? "");
    setBusy(true); setMsg(null);
    try {
      if (!instrumentId || !file || file.size === 0 || !performed || !due) {
        throw new Error(ar ? "أكمل الجهاز والشهادة وتاريخي المعايرة والاستحقاق." : "Complete the instrument, certificate and both dates.");
      }
      const up = new FormData();
      up.append("kind", "CALIBRATION_CERT");
      up.append("title", String(f.get("title") ?? "") || "Calibration certificate");
      up.append("file", file);
      const r1 = await fetch("/api/v1/evidence", { method: "POST", body: up, headers: { "x-correlation-id": crypto.randomUUID() } });
      const j1 = await r1.json().catch(() => null);
      if (!r1.ok || !j1?.ok) throw new Error(`${j1?.error?.code ?? "HTTP " + r1.status}: ${j1?.error?.message ?? (ar ? "تعذر رفع الشهادة." : "Certificate upload failed.")}`);
      const docId = j1.data.document_id as string;
      const iso = (v: string) => new Date(v + "+03:00").toISOString();
      const r2 = await fetch(`/api/v1/instruments/${instrumentId}/calibrations`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-correlation-id": crypto.randomUUID() },
        body: JSON.stringify({ performed_at: iso(performed), due_at: iso(due), outcome, certificate_document_id: docId }),
      });
      const j2 = await r2.json().catch(() => null);
      if (!r2.ok || !j2?.ok) throw new Error(`${j2?.error?.code ?? "HTTP " + r2.status}: ${j2?.error?.message ?? (ar ? "تعذر تسجيل المعايرة." : "Could not record the calibration.")}`);
      setMsg({ ok: true, text: ar ? "تم رفع الشهادة وتسجيل المعايرة." : "Certificate uploaded and calibration recorded." });
      form.reset();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card api-form" onSubmit={submit} aria-busy={busy}>
      <div className="field"><label htmlFor="cal-inst">{ar ? "الجهاز *" : "Instrument *"}</label>
        <select id="cal-inst" name="instrument_id" required disabled={busy} defaultValue="">
          <option value="">{ar ? "اختر" : "Choose"}</option>
          {instruments.map((i) => <option key={i.id} value={i.id}>{i.asset_code}</option>)}
        </select></div>
      <div className="field"><label htmlFor="cal-outcome">{ar ? "النتيجة *" : "Outcome *"}</label>
        <select id="cal-outcome" name="outcome" required disabled={busy} defaultValue="PASS">
          <option value="PASS">PASS</option><option value="FAIL">FAIL</option>
        </select></div>
      <div className="field"><label htmlFor="cal-perf">{ar ? "تاريخ المعايرة *" : "Calibration date *"}</label>
        <input id="cal-perf" name="performed_at" type="datetime-local" required disabled={busy} /></div>
      <div className="field"><label htmlFor="cal-due">{ar ? "تاريخ الاستحقاق التالي *" : "Next due date *"}</label>
        <input id="cal-due" name="due_at" type="datetime-local" required disabled={busy} /></div>
      <div className="field"><label htmlFor="cal-title">{ar ? "عنوان الشهادة" : "Certificate title"}</label>
        <input id="cal-title" name="title" type="text" disabled={busy} /></div>
      <div className="field"><label htmlFor="cal-file">{ar ? "ملف الشهادة (PDF أو PNG أو JPEG) *" : "Certificate file (PDF, PNG or JPEG) *"}</label>
        <input id="cal-file" name="file" type="file" accept="application/pdf,image/png,image/jpeg" required disabled={busy} /></div>
      <button type="submit" disabled={busy}>{busy ? (ar ? "جارٍ الحفظ…" : "Saving…") : (ar ? "رفع الشهادة وتسجيل المعايرة" : "Upload certificate and record calibration")}</button>
      {msg && <p role="status" className={msg.ok ? "msg ok" : "msg err"}>{msg.text}</p>}
    </form>
  );
}
