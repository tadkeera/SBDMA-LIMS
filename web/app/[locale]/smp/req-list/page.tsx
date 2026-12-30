import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { fmtDateTime } from "@/lib/w1/format";

// PG-SMP-REQ-LIST. A Draft can be submitted here by reception. Submitted requests are received on the intake page.
export default async function ReqListPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const g = await guard("/smp/req-list");
  const { lang, user } = g;
  const sp = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  let q = supa.from("test_requests").select("id, request_no, status, reason, version, created_at, requesters(code, name)").order("created_at", { ascending: false }).limit(200);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.q) q = q.ilike("request_no", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data, error } = await q;
  const canSubmit = user?.roles.includes("RECEPTION_OFFICER") ?? false;
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  return (
    <Frame g={g}>
      <form className="card api-form" method="get">
        <div className="field"><label htmlFor="q">{T(lang, "بحث برقم الطلب", "Search by request number")}</label><input id="q" name="q" defaultValue={sp.q ?? ""} dir="ltr" /></div>
        <div className="field">
          <label htmlFor="status">{T(lang, "الحالة", "Status")}</label>
          <select id="status" name="status" defaultValue={sp.status ?? ""}>
            <option value="">{T(lang, "الكل", "All")}</option>
            <option value="Draft">Draft</option>
            <option value="Submitted">Submitted</option>
          </select>
        </div>
        <button className="btn primary" type="submit">{T(lang, "تطبيق", "Apply")}</button>
        {canSubmit && <> {" "}<Link className="btn" href={`/${lang}/smp/req-new`}>{T(lang, "طلب جديد", "New request")}</Link></>}
      </form>
      {error ? (
        <ErrorState text={T(lang, "تعذر تحميل الطلبات. رمز التتبع مسجّل.", "Could not load requests. The error is logged.")} />
      ) : (
        <Table
          head={[T(lang, "رقم الطلب", "Request"), T(lang, "الجهة الطالبة", "Requester"), T(lang, "السبب", "Reason"), T(lang, "الحالة", "Status"), T(lang, "تاريخ الإنشاء", "Created"), T(lang, "إجراء", "Action")]}
          rows={rows.map((r) => {
            const rq = (Array.isArray(r.requesters) ? r.requesters[0] : r.requesters) as { code?: string; name?: string } | null;
            const isDraft = r.status === "Draft";
            return [
              <code key="n" dir="ltr">{String(r.request_no)}</code>,
              rq ? `${rq.code ?? ""} ${rq.name ?? ""}`.trim() : "—",
              String(r.reason ?? ""),
              <Badge key="s" tone={r.status === "Submitted" ? "ok" : undefined}>{String(r.status)}</Badge>,
              fmtDateTime(String(r.created_at), lang),
              isDraft && canSubmit ? (
                <ApiForm key="a" lang={lang} endpoint={`/api/v1/requests/${r.id}/submit`} fields={[]} hidden={{ expected_version: Number(r.version) }} submitLabel={T(lang, "إرسال الطلب", "Submit request")} />
              ) : r.status === "Submitted" ? (
                <Link key="r" href={`/${lang}/smp/intake?request=${r.id}`}>{T(lang, "استلام العينات", "Receive samples")}</Link>
              ) : (
                "—"
              ),
            ];
          })}
          empty={T(lang, "لا توجد طلبات فحص مطابقة لمعايير البحث.", "No test requests match the search.")}
        />
      )}
    </Frame>
  );
}
