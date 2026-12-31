"use client";
// Issue a CoA for one approved sample (AT-11, DEC-88 §2). The verification key is shown ONCE, in this component's state only.
// Dismissing the panel clears it. It is never stored, logged, or sent anywhere else.
import { useState } from "react";
import { refusalText, type IssuedCoa, type Lang, type SampleRow } from "@/lib/w4/coa";

export default function CoaIssue({ lang, samples }: { lang: Lang; samples: SampleRow[] }) {
  const ar = lang === "ar";
  const [sampleId, setSampleId] = useState(samples[0]?.id ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedCoa | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const body: Record<string, string> = { sample_id: sampleId };
    if (password) body.password = password;
    const r = await fetch("/api/v1/wf4/coa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const json = await r.json().catch(() => null);
    setPassword("");
    setBusy(false);
    if (r.ok && json?.ok) setIssued(json.data as IssuedCoa);
    else setError(refusalText(lang, json?.error?.code));
  }

  async function copyKey() {
    if (!issued) return;
    try { await navigator.clipboard.writeText(issued.verification_token); setCopied(true); } catch { setCopied(false); }
  }

  if (issued) {
    const token = issued.verification_token;
    return (
      <section className="card" aria-labelledby="coa-issued">
        <h2 id="coa-issued">{ar ? "تم إصدار الشهادة" : "Certificate issued"}</h2>
        <dl>
          <dt>{ar ? "رقم الشهادة" : "Certificate no."}</dt><dd dir="ltr"><code id="coa-no">{issued.certificate_no}</code></dd>
          <dt>{ar ? "الإصدار" : "Version"}</dt><dd dir="ltr">{issued.version_no}</dd>
          <dt>SHA-256</dt><dd dir="ltr"><code id="coa-hash">{issued.content_hash}</code></dd>
          <dt>{ar ? "معرّف التوقيع" : "Signature id"}</dt><dd dir="ltr"><code>{issued.signature_id}</code></dd>
        </dl>
        <div role="alert" className="card">
          <strong>{ar ? "مفتاح التحقق يظهر مرة واحدة فقط." : "The verification key is shown once only."}</strong>{" "}
          {ar ? "احفظه الآن. لن يُعرض مرة أخرى، ولا يُخزَّن في النظام إلا بصمته SHA-256." : "Save it now. It will not be shown again. Only its SHA-256 is stored."}
        </div>
        <p><code id="coa-key" dir="ltr" style={{ wordBreak: "break-all" }}>{token}</code></p>
        <p>
          <button type="button" onClick={copyKey}>{ar ? "نسخ المفتاح" : "Copy key"}</button>{" "}
          {copied ? <span role="status">{ar ? "تم النسخ" : "Copied"}</span> : null}
        </p>
        <p>
          <a href={`/api/v1/wf4/coa/${issued.certificate_id}/pdf?token=${encodeURIComponent(token)}`}>
            {ar ? "تنزيل الشهادة (PDF) برمز التحقق" : "Download the certificate (PDF) with the verification code"}
          </a>
        </p>
        <p>
          <a id="coa-verify-link" href={`/${lang}/coa/verify?token=${encodeURIComponent(token)}`}>
            {ar ? "رابط التحقق العام" : "Public verification link"}
          </a>
        </p>
        <button type="button" onClick={() => { setIssued(null); setCopied(false); }}>
          {ar ? "تم، أخفِ المفتاح" : "Done, hide the key"}
        </button>
      </section>
    );
  }

  if (!samples.length) return <p className="muted">{ar ? "لا توجد عينات معتمدة بانتظار شهادة." : "No approved samples are waiting for a certificate."}</p>;

  return (
    <form className="card" onSubmit={submit} aria-label={ar ? "إصدار شهادة" : "Issue certificate"}>
      <label>
        {ar ? "العينة المعتمدة" : "Approved sample"}{" "}
        <select id="f-sample" value={sampleId} onChange={(e) => setSampleId(e.target.value)} dir="ltr">
          {samples.map((s) => <option key={s.id} value={s.id}>{s.sample_no}</option>)}
        </select>
      </label>{" "}
      <label>
        {ar ? "كلمة المرور لتوقيع الإصدار" : "Password to sign the issue"}{" "}
        <input id="f-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>{" "}
      <button type="submit" id="f-issue" disabled={busy || !sampleId}>
        {busy ? (ar ? "جارٍ الإصدار…" : "Issuing…") : (ar ? "إصدار الشهادة" : "Issue CoA")}
      </button>
      <p className="muted">{ar ? "المعنى المسجَّل في التوقيع: CoA Issue (ثابت في قاعدة البيانات)." : "Signature meaning recorded: CoA Issue (fixed by the database)."}</p>
      {error ? <p role="alert" className="card">{error}</p> : null}
    </form>
  );
}
