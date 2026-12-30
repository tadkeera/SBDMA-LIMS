import Link from "next/link";
import QRCode from "qrcode";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Section, Empty, ErrorState } from "@/lib/w1/ui";
import { fmtDateTime } from "@/lib/w1/format";
import PrintButton from "./PrintButton";

// PG-SMP-QR. The QR encodes the sample's random UUID only (not guessable, no business data). Draft and Rejected samples cannot be labelled.
export default async function QrPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/smp/qr");
  const { lang, user } = g;
  const { id } = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  if (!id) return <Frame g={g}><Empty text={T(lang, "افتح عينة من سجل العينات لطباعة ملصقها.", "Open a sample from the register to print its label.")} /></Frame>;
  const supa = await createSupabaseServerClient();
  const { data: s, error } = await supa
    .from("samples")
    .select("id, sample_no, status, type, created_at, request_id, product_id, products(name, code)")
    .eq("id", id)
    .maybeSingle();
  if (error) return <Frame g={g}><ErrorState text={T(lang, "تعذر تحميل بيانات الملصق. رمز التتبع مسجّل.", "Could not load the label data. The error is logged.")} /></Frame>;
  if (!s) return <Frame g={g}><ErrorState text={T(lang, "العينة غير موجودة أو لا تملك صلاحية عرضها.", "The sample does not exist or you may not view it.")} /></Frame>;
  if (["Draft", "Rejected"].includes(s.status)) {
    return <Frame g={g}><ErrorState text={T(lang, "لا يمكن طباعة ملصق لعينة بحالة Draft أو Rejected.", "A label cannot be printed for a sample in Draft or Rejected status.")} /></Frame>;
  }
  const svg = await QRCode.toString(`sample:${s.id}`, { type: "svg", margin: 1, width: 180, errorCorrectionLevel: "M" });
  const analyst = hasRole(user, "ANALYST") && !hasRole(user, "RECEPTION_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR");
  const pr = (Array.isArray(s.products) ? s.products[0] : s.products) as { name?: string; code?: string } | null;
  // BR-15: the label never prints the requester or manufacturer. For analysts the product is shown by code only.
  const product = analyst ? pr?.code ?? "—" : pr?.name ?? "—";
  return (
    <Frame g={g}>
      <Section title={T(lang, "معاينة الملصق", "Label preview")}>
        <div className="label card" style={{ maxWidth: 360, display: "flex", gap: "1rem", alignItems: "center" }}>
          <div dangerouslySetInnerHTML={{ __html: svg }} aria-label="QR" role="img" />
          <div>
            <div><strong dir="ltr">{s.sample_no}</strong> <span className="badge">SIMULATED</span></div>
            <div className="small">{T(lang, "النوع", "Type")}: {s.type ?? "—"}</div>
            <div className="small">{T(lang, "المنتج", "Product")}: {product}</div>
            <div className="small">{T(lang, "تاريخ الاستلام", "Received")}: {fmtDateTime(s.created_at, lang)}</div>
          </div>
        </div>
        <div style={{ marginTop: ".75rem" }}>
          <PrintButton label={T(lang, "طباعة الملصق", "Print label")} />{" "}
          <Link href={`/${lang}/smp/detail?id=${id}`}>{T(lang, "العودة لبطاقة العينة", "Back to sample card")}</Link>
        </div>
      </Section>
      <p className="small muted">{T(lang, "إعادة الطباعة بسبب موثق وتسجيل حدث الطباعة في audit_events غير مبنيين بعد في هذا الإصدار.", "Reprinting with a documented reason and logging each print event are not built in this release.")}</p>
    </Frame>
  );
}
