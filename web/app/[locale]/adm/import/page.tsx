// PG-ADM-IMPORT (M24, Station 5C-3, DEC-98). Reads: import batches. Writes: POST /api/v1/wf5/import-batches, which records a
// DRY RUN only (GAP-W5-IMPORT-COMMIT stays open). Regulated entities are listed so the server's refusal can be shown;
// the route and ck_import_blocks_regulated_records refuse them and no row is created.
import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

const ALLOWED = ["departments", "sites", "locations", "products", "manufacturers", "dosage_forms", "reagents", "instruments"];
const REGULATED = ["samples", "test_results", "certificates", "electronic_signatures", "audit_events", "custody_events", "ai_policy_events"];

export default function Page() {
  return (
    <AdmScreen
      route="/adm/import"
      id="PG-ADM-IMPORT"
      writeRoles={["SUPER_ADMIN", "QA_OFFICER"]}
      reads={[{ key: "batches", ar: "دفعات الاستيراد", en: "Import batches", path: "/api/v1/wf5/import-batches" }]}
      notes={[{ ar: "تسجيل دفعة تجريبية (dry-run) فقط؛ الاعتماد والتنفيذ الفعلي للاستيراد مؤجّلان (GAP-W5-IMPORT-COMMIT). الكيانات المنظّمة (السجلات التنظيمية) محجوبة من الخادم.", en: "Only dry-run batches can be recorded; approval and real import are deferred (GAP-W5-IMPORT-COMMIT). Regulated record types are refused by the server." }]}
    >
      {(ctx) => {
        const ar = ctx.lang === "ar";
        const targets = [
          ...ALLOWED.map((t) => ({ value: t, label: t })),
          ...REGULATED.map((t) => ({ value: t, label: ar ? `${t} (محجوب)` : `${t} (blocked)` })),
        ];
        return (
          <AdmForm
            spec={{
              id: "f-import-dryrun",
              lang: ctx.lang,
              heading: ar ? "تسجيل دفعة تجريبية (dry-run)" : "Record a dry-run batch",
              submit: ar ? "تسجيل الدفعة" : "Record batch",
              endpoint: "/api/v1/wf5/import-batches",
              fields: [
                { name: "batch_code", label: ar ? "رمز الدفعة" : "Batch code", kind: "text" },
                { name: "target_entity", label: ar ? "الكيان" : "Entity", kind: "select", options: targets },
                { name: "content_hash", label: ar ? "بصمة المحتوى (sha256 بالستة عشري)" : "Content hash (sha256 hex)", kind: "text" },
                { name: "total_rows", label: ar ? "إجمالي الصفوف" : "Total rows", kind: "number" },
                { name: "valid_rows", label: ar ? "الصفوف الصالحة" : "Valid rows", kind: "number" },
                { name: "error_rows", label: ar ? "صفوف الأخطاء" : "Error rows", kind: "number" },
                { name: "reason", label: ar ? "السبب (5 أحرف على الأقل)" : "Reason (at least 5 characters)", kind: "reason" },
              ],
            }}
          />
        );
      }}
    </AdmScreen>
  );
}
