// PG-COA-REVOKE (M12, 4C-2, DEC-88). Revocation history for everyone allowed; AUTH_APPROVER executes a revocation (AT-11).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import CoaRevoke, { type ActiveVersion } from "@/components/w4/CoaRevoke";
import type { CoaCertificate } from "@/lib/w4/coa";

const shortDate = (v: string | null) => (v ? v.slice(0, 16).replace("T", " ") : "—");

export default async function Page() {
  const g = await guard("/coa/revoke");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canRevoke = hasRole(user, "AUTH_APPROVER");
  const list = await apiGet<CoaCertificate[]>("/api/v1/wf4/coa");
  if (!list.ok) {
    return <Frame g={g}><h1>{T(lang, "إبطال الشهادات", "CoA revocation")}</h1>
      <ErrorState text={T(lang, `تعذر تحميل الشهادات. (${list.code})`, `Could not load certificates. (${list.code})`)} /></Frame>;
  }
  const all = list.data.flatMap((c) => c.versions.map((v) => ({ c, v })));
  const revoked = all.filter(({ v }) => v.revoked_at);
  const active: ActiveVersion[] = all.filter(({ v }) => !v.revoked_at)
    .map(({ c, v }) => ({ version_id: v.version_id, certificate_no: c.certificate_no, version_no: v.version_no }));
  return (
    <Frame g={g}>
      <h1>{T(lang, "إبطال شهادات التحليل", "CoA revocation")}</h1>
      <h2>{T(lang, "سجل الإبطال", "Revocation history")}</h2>
      <Table
        head={[T(lang, "رقم الشهادة", "Certificate no."), T(lang, "الإصدار", "Version"), T(lang, "تاريخ الإبطال", "Revoked")]}
        rows={revoked.map(({ c, v }) => [<span dir="ltr" key="n">{c.certificate_no}</span>, <span dir="ltr" key="v">{v.version_no}</span>, shortDate(v.revoked_at)])}
        empty={T(lang, "لا توجد نسخ مبطلة.", "No revoked versions.")} />
      <h2>{T(lang, "تنفيذ إبطال", "Revoke a version")}</h2>
      {canRevoke ? <CoaRevoke lang={lang} versions={active} /> : (
        <p className="card muted">{T(lang, "عرض فقط. تنفيذ الإبطال للمفوَّض بالاعتماد (AUTH_APPROVER).", "View only. Revocation is executed by AUTH_APPROVER.")}</p>
      )}
    </Frame>
  );
}
