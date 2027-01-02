// PG-COA-VERIFY (M12, 4C-2, DEC-88). PUBLIC: no sign-in (proxy.ts allows this path). Seven non-confidential fields only.
import Link from "next/link";
import { getLang } from "@/lib/lang";
import { IS_PRODUCTION } from "@/lib/env-mode";
import { T } from "@/lib/w1/core";
import CoaVerify from "@/components/w4/CoaVerify";

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const lang = await getLang();
  const { token } = await searchParams;
  const initial = typeof token === "string" ? token : "";
  const q = initial ? `?token=${encodeURIComponent(initial)}` : "";
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: 16 }}>
      <h1>{T(lang, "التحقق العام من شهادة التحليل", "Public verification of a certificate of analysis")}</h1>
      {!IS_PRODUCTION && <p className="card muted">{T(lang, "بيانات تجريبية (SIMULATED). تُعرض الحالة وحقول غير سرية فقط.", "Demonstration data (SIMULATED). Only the status and non-confidential fields are shown.")}</p>}
      <p>
        <Link href={`/ar/coa/verify${q}`}>العربية</Link> · <Link href={`/en/coa/verify${q}`}>English</Link>
      </p>
      <CoaVerify lang={lang} initialToken={initial} />
    </main>
  );
}
