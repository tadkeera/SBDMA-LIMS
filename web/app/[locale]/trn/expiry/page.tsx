import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-TRN-EXPIRY (M13). Expiry is computed from expires_at on the server date: expired, due within 60 days, or valid. Renewal: POST /api/v1/training-records (TRAINING_COORDINATOR).
export default async function ExpiryPage() {
  const g = await guard("/trn/expiry");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canRenew = !!user?.roles.includes("TRAINING_COORDINATOR");
  const [rec, courses] = await Promise.all([apiGet<Record<string, unknown>[]>("/api/v1/training-records"), apiGet<Record<string, unknown>[]>("/api/v1/training-courses")]);
  const cs = new Map(rowsOf(courses).map((c) => [String(c.id), `${c.code} · ${c.title}`]));
  const now = Date.now();
  const stateOf = (exp: string | null) => {
    if (!exp) return { tone: "ok" as const, label: T(lang, "بلا انتهاء", "No expiry") };
    const t = new Date(exp).getTime();
    if (t < now) return { tone: "bad" as const, label: T(lang, "منتهية", "Expired") };
    if (t - now < 60 * 86400000) return { tone: "warn" as const, label: T(lang, "تنتهي خلال 60 يوماً", "Expires within 60 days") };
    return { tone: "ok" as const, label: T(lang, "سارية", "Valid") };
  };
  return (
    <Frame g={g}>
      {!rec.ok ? <ErrorState text={T(lang, `تعذر تحميل السجلات (${rec.code}).`, `Could not load records (${rec.code}).`)} /> : (
        <Table head={[T(lang, "المستخدم", "User"), T(lang, "الدورة", "Course"), T(lang, "أُكملت", "Completed"), T(lang, "تنتهي", "Expires"), T(lang, "الحالة", "Status")]}
          rows={rowsOf(rec).map((x) => {
            const s = stateOf(x.expires_at as string | null);
            return [String(x.user_id).slice(0, 8), cs.get(String(x.course_id)) ?? "—", fmtDate(String(x.completed_at), lang), fmtDate(x.expires_at as string | null, lang), <Badge key="s" tone={s.tone}>{s.label}</Badge>];
          })}
          empty={T(lang, "لا توجد سجلات تدريب.", "No training records.")} />
      )}
      {canRenew && (
        <Section title={T(lang, "تجديد الاعتماد (تسجيل إكمال جديد)", "Renew (record a new completion)")}>
          <ApiForm lang={lang} endpoint="/api/v1/training-records" submitLabel={T(lang, "تسجيل التجديد", "Record renewal")}
            fields={[
              { name: "user_id", label: T(lang, "معرّف المستخدم (UUID)", "User ID (UUID)"), type: "text", required: true, dir: "ltr" },
              { name: "course_id", label: T(lang, "الدورة", "Course"), type: "select", required: true, options: rowsOf(courses).map((c) => ({ value: String(c.id), label: `${c.code} · ${c.title}` })) },
              { name: "completed_at", label: T(lang, "تاريخ الإكمال", "Completed on"), type: "datetime", required: true },
              { name: "expires_at", label: T(lang, "تاريخ الانتهاء الجديد", "New expiry date"), type: "datetime" },
            ]} />
        </Section>
      )}
      <p className="small muted"><Link href={`/${lang}/trn/matrix`}>{T(lang, "العودة إلى مصفوفة التدريب", "Back to the training matrix")}</Link></p>
    </Frame>
  );
}
