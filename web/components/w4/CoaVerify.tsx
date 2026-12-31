"use client";
// Public verification (AT-12, DEC-88 §2). No sign-in. Shows only the seven non-confidential fields.
import { useEffect, useState } from "react";
import { refusalText, type Lang, type VerifyResult } from "@/lib/w4/coa";

const FIELDS: [keyof VerifyResult, [string, string]][] = [
  ["status", ["الحالة", "Status"]], ["certificate_no", ["رقم الشهادة", "Certificate no."]], ["version_no", ["الإصدار", "Version"]],
  ["issued_at", ["تاريخ الإصدار", "Issued"]], ["revoked_at", ["تاريخ الإبطال", "Revoked"]],
  ["content_hash_prefix", ["بصمة SHA-256 (أول 12)", "SHA-256 prefix (first 12)"]], ["verified_at", ["وقت التحقق", "Verified at"]],
];

export default function CoaVerify({ lang, initialToken }: { lang: Lang; initialToken: string }) {
  const ar = lang === "ar";
  const [token, setToken] = useState(initialToken);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResult | null>(null);

  async function verify(value: string) {
    setBusy(true); setError(null); setResult(null);
    const r = await fetch(`/api/v1/wf4/coa/verify?token=${encodeURIComponent(value)}`, { cache: "no-store" });
    const json = await r.json().catch(() => null);
    setBusy(false);
    if (r.ok && json?.ok) setResult(json.data as VerifyResult);
    else setError(refusalText(lang, json?.error?.code));
  }

  useEffect(() => { if (initialToken) void verify(initialToken); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const tone = result?.status === "Valid" ? "ok" : result?.status === "Revoked" ? "bad" : "warn";
  return (
    <div>
      <form className="card" onSubmit={(e) => { e.preventDefault(); void verify(token); }} aria-label={ar ? "التحقق من الشهادة" : "Verify certificate"}>
        <label>
          {ar ? "رمز التحقق من الشهادة" : "Certificate verification key"}{" "}
          <input id="f-token" type="text" dir="ltr" autoComplete="off" spellCheck={false} value={token} onChange={(e) => setToken(e.target.value)} size={48} />
        </label>{" "}
        <button type="submit" id="f-verify" disabled={busy}>{busy ? (ar ? "جارٍ التحقق…" : "Checking…") : (ar ? "تحقق" : "Verify")}</button>
      </form>
      {error ? <p role="alert" className="card">{error}</p> : null}
      {result ? (
        <section className="card" aria-live="polite">
          <p><span className={`badge ${tone}`} id="verify-status">{result.status}</span></p>
          <dl>
            {FIELDS.map(([k, [a, e]]) => (
              <div key={k}><dt>{ar ? a : e}</dt><dd dir="ltr" data-field={k}>{result[k] === null || result[k] === undefined ? "—" : String(result[k])}</dd></div>
            ))}
          </dl>
        </section>
      ) : null}
    </div>
  );
}
