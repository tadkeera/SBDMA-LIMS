import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, Empty, ErrorState, Badge } from "@/lib/w1/ui";
import { fmtDateTime } from "@/lib/w1/format";
import { endOtherSessions } from "@/lib/w1/account-actions";

// PG-AUTH-SESSIONS. Own sessions and devices (RLS on sync_devices: own rows; SUPER_ADMIN sees all).
export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ ended?: string }> }) {
  const g = await guard("/auth/sessions");
  const { lang, user } = g;
  const { ended } = await searchParams;
  const supa = await createSupabaseServerClient();
  const [{ data: { user: authUser } }, dev] = await Promise.all([
    supa.auth.getUser(),
    supa.rpc("wf_list_sync_devices", { p_limit: 100 }), // DEC-67: read via EXECUTE-only function (0048)
  ]);
  const devices = (dev.data ?? []) as { device_fingerprint: string; status: string; last_seen_at: string; registered_at: string }[];
  return (
    <Frame g={g}>
      {ended && <div className="state card" role="status">{T(lang, "تم إنهاء الجلسات الأخرى.", "Other sessions ended.")}</div>}
      <Section title={T(lang, "الجلسة الحالية", "Current session")}>
        <p className="small">
          {T(lang, "آخر تسجيل دخول", "Last sign-in")}: {fmtDateTime(authUser?.last_sign_in_at, lang)} · {user?.displayName}
        </p>
        <form action={endOtherSessions}>
          <button className="btn" type="submit">{T(lang, "إنهاء كل الجلسات الأخرى", "End all other sessions")}</button>
        </form>
        <p className="small muted">
          {T(lang, "إلغاء جهاز أوفلاين وتفعيل مسح البيانات المحلية (wipe_on_logout) غير مبنيين بعد؛ لا يوجد وضع أوفلاين في هذا الإصدار.", "Revoking an offline device and wipe-on-logout are not built yet; this release has no offline mode.")}
        </p>
      </Section>
      <Section title={T(lang, "الأجهزة المسجلة للمزامنة الأوفلاين", "Devices registered for offline sync")}>
        {dev.error ? (
          <ErrorState text={T(lang, "تعذر تحميل الأجهزة.", "Could not load devices.")} />
        ) : devices.length === 0 ? (
          <Empty text={T(lang, "لا توجد أجهزة مسجلة للمزامنة الأوفلاين.", "No devices are registered for offline sync.")} />
        ) : (
          <Table
            head={[T(lang, "البصمة", "Fingerprint"), T(lang, "الحالة", "Status"), T(lang, "آخر نشاط", "Last seen"), T(lang, "تاريخ التسجيل", "Registered")]}
            rows={devices.map((d) => [
              <code key="f" dir="ltr">{String(d.device_fingerprint).slice(0, 12)}…</code>,
              <Badge key="s" tone={d.status === "Active" ? "ok" : "warn"}>{String(d.status)}</Badge>,
              fmtDateTime(d.last_seen_at, lang),
              fmtDateTime(d.registered_at, lang),
            ])}
            empty={T(lang, "لا توجد أجهزة.", "No devices.")}
          />
        )}
      </Section>
    </Frame>
  );
}
