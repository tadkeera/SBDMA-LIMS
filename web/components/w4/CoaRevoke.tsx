"use client";
// Revoke one CoA version (AUTH_APPROVER, DEC-88 §2). Reason, password re-entry and a CoA Revoke signature.
// The form does not block short reasons: the database refuses them (REASON_REQUIRED) and the screen shows that refusal.
import { useState } from "react";
import { refusalText, type Lang } from "@/lib/w4/coa";

export type ActiveVersion = { version_id: string; certificate_no: string; version_no: number };

export default function CoaRevoke({ lang, versions }: { lang: Lang; versions: ActiveVersion[] }) {
  const ar = lang === "ar";
  const [versionId, setVersionId] = useState(versions[0]?.version_id ?? "");
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setDone(null);
    const body: Record<string, string> = { reason };
    if (password) body.password = password;
    const r = await fetch(`/api/v1/wf4/coa/versions/${versionId}/revoke`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    const json = await r.json().catch(() => null);
    setPassword("");
    setBusy(false);
    if (r.ok && json?.ok) setDone(ar ? "تم الإبطال وتوقيعه." : "Revoked and signed.");
    else setError(refusalText(lang, json?.error?.code));
  }

  if (!versions.length) return <p className="muted">{ar ? "لا توجد نسخ نشطة للإبطال." : "No active versions to revoke."}</p>;

  return (
    <form className="card" onSubmit={submit} aria-label={ar ? "إبطال نسخة" : "Revoke version"}>
      <label>
        {ar ? "النسخة" : "Version"}{" "}
        <select id="f-version" value={versionId} onChange={(e) => setVersionId(e.target.value)} dir="ltr">
          {versions.map((v) => <option key={v.version_id} value={v.version_id}>{`${v.certificate_no} v${v.version_no}`}</option>)}
        </select>
      </label>
      <p>
        <label>
          {ar ? "سبب الإبطال (15 حرفاً على الأقل)" : "Revocation reason (at least 15 characters)"}<br />
          <textarea id="f-reason" rows={3} cols={60} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <br /><span className="muted">{reason.trim().length} / 15</span>
      </p>
      <p>
        <label>
          {ar ? "كلمة المرور لتوقيع الإبطال" : "Password to sign the revocation"}{" "}
          <input id="f-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
      </p>
      <button type="submit" id="f-revoke" disabled={busy || !versionId}>
        {busy ? (ar ? "جارٍ الإبطال…" : "Revoking…") : (ar ? "إبطال النسخة" : "Revoke version")}
      </button>
      <p className="muted">{ar ? "المعنى المسجَّل: CoA Revoke." : "Signature meaning recorded: CoA Revoke."}</p>
      {error ? <p role="alert" className="card">{error}</p> : null}
      {done ? <p role="status" className="card">{done}</p> : null}
    </form>
  );
}
