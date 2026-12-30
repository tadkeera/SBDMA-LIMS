"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

/** Uploads evidence to /api/v1/samples/{id}/evidence (multipart). The server computes SHA-256 and registers it. */
export default function EvidenceForm({ lang, sampleId, expectedVersion }: { lang: "ar" | "en"; sampleId: string; expectedVersion: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string; corr?: string } | null>(null);
  const ar = lang === "ar";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.set("expected_version", String(expectedVersion));
    const corr = crypto.randomUUID();
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(`/api/v1/samples/${sampleId}/evidence`, { method: "POST", headers: { "x-correlation-id": corr }, body: fd });
      const json = await r.json().catch(() => null);
      const id = json?.correlation_id ?? corr;
      if (r.ok && json?.ok) {
        const hash = json?.data?.content_hash ?? json?.data?.hash ?? "";
        setMsg({ kind: "ok", text: `${ar ? "تم رفع الدليل وتسجيل البصمة SHA-256" : "Evidence uploaded and SHA-256 recorded"}${hash ? `: ${hash}` : ""}`, corr: id });
        form.reset();
        router.refresh();
      } else {
        setMsg({ kind: "err", text: `${json?.error?.code ?? `HTTP ${r.status}`}: ${json?.error?.message ?? (ar ? "تعذر رفع الدليل." : "Upload failed.")}`, corr: id });
      }
    } catch {
      setMsg({ kind: "err", text: ar ? "تعذر الاتصال بالخادم." : "Cannot reach the server.", corr });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="api-form">
      <div className="field">
        <label htmlFor="ev-title">{ar ? "عنوان الدليل" : "Evidence title"} *</label>
        <input id="ev-title" name="title" type="text" required maxLength={200} disabled={busy} />
      </div>
      <div className="field">
        <label htmlFor="ev-file">{ar ? "الملف (PDF أو PNG أو JPEG، 10 ميغابايت كحد أقصى)" : "File (PDF, PNG or JPEG, max 10 MB)"} *</label>
        <input id="ev-file" name="file" type="file" accept="application/pdf,image/png,image/jpeg" required disabled={busy} />
      </div>
      <button className="btn primary" type="submit" disabled={busy}>{busy ? (ar ? "جارٍ الرفع…" : "Uploading…") : ar ? "رفع الدليل" : "Upload evidence"}</button>
      {msg && (
        <div className={msg.kind === "ok" ? "state card" : "state card alert"} role={msg.kind === "err" ? "alert" : "status"}>
          {msg.text}
          {msg.corr && <div className="small muted">{ar ? "رمز التتبع" : "Correlation ID"}: <code dir="ltr">{msg.corr}</code></div>}
        </div>
      )}
    </form>
  );
}
