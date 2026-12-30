import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T, blindFor } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState } from "@/lib/w1/ui";
import { fmtDateTime } from "@/lib/w1/format";
import { SAMPLE_STATUSES } from "@/lib/w1/statuses";

// PG-SMP-REGISTER. Search and filter; blinding applies for ANALYST (product name is replaced by its code).
export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; from?: string; to?: string }> }) {
  const g = await guard("/smp/register");
  const { lang, user } = g;
  const sp = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  let query = supa
    .from("samples")
    .select("id, sample_no, status, type, created_at, test_requests(request_no), products(code, name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (sp.status && SAMPLE_STATUSES.includes(sp.status)) query = query.eq("status", sp.status);
  if (sp.q) query = query.ilike("sample_no", `%${sp.q.replace(/[%_]/g, "")}%`);
  if (sp.from && sp.to && sp.from > sp.to) {
    return <Frame g={g}><ErrorState text={T(lang, "تاريخ البداية يجب أن يكون قبل تاريخ النهاية.", "The start date must be before the end date.")} /></Frame>;
  }
  if (sp.from) query = query.gte("created_at", sp.from);
  if (sp.to) query = query.lte("created_at", `${sp.to}T23:59:59Z`);
  const { data, error } = await query;
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const blinded = user?.roles.includes("ANALYST") ?? false;

  return (
    <Frame g={g}>
      <form className="card api-form" method="get">
        <div className="field"><label htmlFor="q">{T(lang, "بحث برقم العينة", "Search by sample number")}</label><input id="q" name="q" defaultValue={sp.q ?? ""} dir="ltr" /></div>
        <div className="field">
          <label htmlFor="status">{T(lang, "الحالة", "Status")}</label>
          <select id="status" name="status" defaultValue={sp.status ?? ""}>
            <option value="">{T(lang, "الكل", "All")}</option>
            {SAMPLE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="from">{T(lang, "من", "From")}</label><input id="from" name="from" type="date" defaultValue={sp.from ?? ""} /></div>
        <div className="field"><label htmlFor="to">{T(lang, "إلى", "To")}</label><input id="to" name="to" type="date" defaultValue={sp.to ?? ""} /></div>
        <button className="btn primary" type="submit">{T(lang, "تطبيق", "Apply")}</button>{" "}
        <Link href={`/${lang}/smp/register`}>{T(lang, "مسح الفلاتر", "Clear filters")}</Link>
      </form>
      {error ? (
        <ErrorState text={T(lang, "تعذر تحميل السجل. رمز التتبع مسجّل. أعد المحاولة.", "Could not load the register. The error is logged. Try again.")} />
      ) : (
        <Table
          head={[T(lang, "رقم العينة", "Sample"), T(lang, "طلب الفحص", "Request"), T(lang, "المنتج", "Product"), T(lang, "النوع", "Type"), T(lang, "الحالة", "Status"), T(lang, "تاريخ الإنشاء", "Created"), ""]}
          rows={rows.map((r) => {
            const b = blindFor(r, user);
            const tr = (Array.isArray(r.test_requests) ? r.test_requests[0] : r.test_requests) as { request_no?: string } | null;
            const pr = (Array.isArray(r.products) ? r.products[0] : r.products) as { code?: string; name?: string } | null;
            const prodLabel = blinded ? pr?.code ?? "—" : pr?.name ?? "—";
            return [
              <code key="s" dir="ltr">{String(r.sample_no)}</code>,
              tr?.request_no ?? "—",
              prodLabel,
              String(r.type ?? "—"),
              <Badge key="st" tone={r.status === "Rejected" ? "bad" : r.status === "On_Hold" ? "warn" : undefined}>{String(r.status)}</Badge>,
              fmtDateTime(String(r.created_at), lang),
              <Link key="o" href={`/${lang}/smp/detail?id=${b.id}`}>{T(lang, "فتح", "Open")}</Link>,
            ];
          })}
          empty={T(lang, "لا توجد عينات مطابقة للتصفية الحالية.", "No samples match the current filters.")}
        />
      )}
      {blinded && <p className="small muted">{T(lang, "عرض المحلل: تُحجب هوية الجهة الطالبة والمصنّع (BR-15).", "Analyst view: requester and manufacturer identities are blinded (BR-15).")}</p>}
    </Frame>
  );
}
