import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-PRD-TEST-MATRIX (M03). Create/update: QA_OFFICER, DEPT_MANAGER. Approve: QA_OFFICER only (the API refuses others with 403 APPROVAL_REQUIRES_QA).
// The server refuses non-Effective method versions and out-of-effect spec versions (422).
export default async function MatrixPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const g = await guard("/prd/test-matrix");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const sp = await searchParams;
  const [mx, prods, mvs, svs] = await Promise.all([
    apiGet<Record<string, unknown>[]>("/api/v1/matrix-links"),
    apiGet<Record<string, unknown>[]>("/api/v1/products"),
    apiGet<Record<string, unknown>[]>("/api/v1/method-versions"),
    apiGet<Record<string, unknown>[]>("/api/v1/specification-versions"),
  ]);
  const canWrite = !!user?.roles.some((r) => ["QA_OFFICER", "DEPT_MANAGER"].includes(r));
  const rows = rowsOf(mx);
  const editing = canWrite && sp.edit ? rows.find((r) => String(r.id) === sp.edit) : undefined;
  const prodOpts = rowsOf(prods).map((p) => ({ value: String(p.id), label: `${p.code} · ${p.name}` }));
  const mvOpts = rowsOf(mvs).map((m) => ({ value: String(m.id), label: `${m.version_label} · ${m.approval_status}` }));
  const svOpts = rowsOf(svs).map((s) => ({ value: String(s.id), label: `${s.version_label} · ${s.effective_from ?? "—"} → ${s.effective_to ?? "—"}` }));
  const statusOpts = [{ value: "Draft", label: "Draft" }, ...(user?.roles.includes("QA_OFFICER") ? [{ value: "Approved", label: "Approved" }] : [])];
  return (
    <Frame g={g}>
      {!mx.ok ? <ErrorState text={T(lang, `تعذر تحميل المصفوفة (${mx.code}).`, `Could not load the matrix (${mx.code}).`)} /> : (
        <Table head={[T(lang, "المنتج", "Product"), T(lang, "نسخة الطريقة", "Method version"), T(lang, "حالة الطريقة الفعّالة", "Effective method status"), T(lang, "نسخة المواصفة المعتمدة", "Approved spec version"), T(lang, "سريان المواصفة", "Spec effective"), T(lang, "حالة الربط", "Link status"), ...(canWrite ? [T(lang, "إجراء", "Action")] : [])]}
          rows={rows.map((x) => [
            <code key="p" dir="ltr">{String(x.product_code ?? "—")}</code>, String(x.method_version_label ?? "—"),
            <Badge key="m" tone={x.method_approval_status === "Effective" ? "ok" : "warn"}>{String(x.method_approval_status ?? "—")}</Badge>,
            String(x.spec_version_label ?? "—"),
            `${x.spec_effective_from ?? "—"} → ${x.spec_effective_to ?? "—"}`,
            <Badge key="l" tone={x.approval_status === "Approved" ? "ok" : "warn"}>{String(x.approval_status)}</Badge>,
            ...(canWrite ? [<Link key="e" href={`/${lang}/prd/test-matrix?edit=${String(x.id)}`}>{T(lang, "تعديل", "Edit")}</Link>] : []),
          ])}
          empty={T(lang, "لم تُضبط مصفوفة الفحوصات بعد.", "The test matrix has not been set up yet.")} />
      )}
      {canWrite && !editing && (
        <Section title={T(lang, "ربط فحص بمنتج", "Link a test to a product")}>
          <ApiForm lang={lang} endpoint="/api/v1/matrix-links" submitLabel={T(lang, "حفظ الربط", "Save link")}
            fields={[
              { name: "product_id", label: T(lang, "المنتج", "Product"), type: "select", required: true, options: prodOpts },
              { name: "test_method_version_id", label: T(lang, "نسخة الطريقة", "Method version"), type: "select", required: true, options: mvOpts },
              { name: "specification_id", label: T(lang, "نسخة المواصفة", "Spec version"), type: "select", options: svOpts },
              { name: "approval_status", label: T(lang, "حالة الربط", "Link status"), type: "select", required: true, options: statusOpts },
            ]} />
        </Section>
      )}
      {editing && (
        <Section title={T(lang, "تعديل ربط", "Edit link")}>
          <ApiForm lang={lang} method="PATCH" endpoint={`/api/v1/matrix-links/${String(editing.id)}`} submitLabel={T(lang, "حفظ التعديل", "Save changes")}
            hidden={{ expected_version: Number(editing.version) }}
            fields={[
              { name: "product_id", label: T(lang, "المنتج", "Product"), type: "select", required: true, defaultValue: String(editing.product_id), options: prodOpts },
              { name: "test_method_version_id", label: T(lang, "نسخة الطريقة", "Method version"), type: "select", required: true, defaultValue: String(editing.test_method_version_id), options: mvOpts },
              { name: "specification_id", label: T(lang, "نسخة المواصفة", "Spec version"), type: "select", defaultValue: String(editing.specification_id ?? ""), options: svOpts },
              { name: "approval_status", label: T(lang, "حالة الربط", "Link status"), type: "select", required: true, defaultValue: String(editing.approval_status ?? "Draft"), options: statusOpts },
            ]} />
        </Section>
      )}
      <p className="small muted">{T(lang, "الربط المعتمد لا يغيّر نسخ المواصفات المثبّتة للعينات الجارية (BR-03).", "An approved link never changes the spec versions pinned to open samples (BR-03).")}</p>
    </Frame>
  );
}
