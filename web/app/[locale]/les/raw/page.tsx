import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { LES_ERR, OWNER_LABEL, UUID_RE, short, type RunDoc } from "@/lib/w1/les";

// PG-LES-RAW (M10, Station 3C-3). Metadata and SHA-256 hash only. File bytes are NOT uploaded (GAP-3C3-RAW-BYTES).
export default async function RawPage({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/les/raw");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const run = sp.run ?? "";
  if (!UUID_RE.test(run)) {
    return <Frame g={g}><Empty text={T(lang, "اختر تشغيلاً من «مساحة تنفيذ التشغيل» أولاً.", "Choose a run from the run workspace first.")} /></Frame>;
  }
  const canWrite = hasRole(user, "ANALYST");
  const docs = await apiGet<RunDoc[]>(`/api/v1/wf3/runs/${run}/documents`);
  return (
    <Frame g={g}>
      <p><Link href="/les/run">{T(lang, "← مساحة تنفيذ التشغيل", "← Run workspace")}</Link></p>
      <p role="note" className="card">{lang === "ar" ? OWNER_LABEL.ar : OWNER_LABEL.en}</p>
      <p role="note" className="card">{T(lang, "يُسجَّل هنا البيانات الوصفية والبصمة (SHA-256) فقط. رفع ملف البيانات الخام مؤجَّل ولا يتم تخزين أي بايت للملف.", "Metadata and hash only; file upload deferred. No file bytes are stored by this screen.")}</p>
      {!docs.ok ? <ErrorState text={LES_ERR(lang, T(lang, "البيانات الخام", "the raw data"), docs.code)} /> : (
        <Table
          head={[T(lang, "النوع", "Kind"), T(lang, "العنوان", "Title"), T(lang, "البصمة SHA-256", "SHA-256"), T(lang, "الحالة", "Status"), T(lang, "سُجّل", "Recorded")]}
          rows={docs.data.map((d) => [
            d.kind,
            d.title,
            <code key="h" dir="ltr">{short(d.content_hash)}</code>,
            d.status ?? "—",
            <span key="t" dir="ltr">{d.created_at}</span>,
          ])}
          empty={T(lang, "لا توجد بيانات خام مسجّلة لهذا التشغيل.", "No raw data is registered for this run.")} />
      )}
      {canWrite && (
        <Section title={T(lang, "تسجيل بيانات وصفية للبيانات الخام", "Register raw-data metadata")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/raw" hidden={{ run_id: run }} submitLabel={T(lang, "تسجيل البيانات الوصفية", "Register metadata")} refreshOnSuccess
            fields={[
              { name: "title", label: T(lang, "عنوان الملف", "File title"), type: "text", required: true },
              { name: "storage_key", label: T(lang, "مرجع التخزين (بيانات وصفية فقط)", "Storage reference (metadata only)"), type: "text", required: true, dir: "ltr" },
              { name: "content_hash", label: T(lang, "بصمة SHA-256 (64 حرفاً hex)", "SHA-256 (64 hex characters)"), type: "text", required: true, dir: "ltr" },
            ]} />
        </Section>
      )}
    </Frame>
  );
}
