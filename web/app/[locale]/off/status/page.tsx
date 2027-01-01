import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { Gap } from "@/components/w6/Notices";
import { ConnectionBadge, WipeLocalButton } from "@/components/w6/OfflinePanels";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// GAP-6C2-03 (6D-FIX): SUPER_ADMIN, QA_OFFICER and AUDITOR read all devices (wf_list_sync_devices via /devices/all).
const ALL_DEVICES = (roles: string[]) => roles.some((r) => ["SUPER_ADMIN", "QA_OFFICER", "AUDITOR"].includes(r));

// PG-OFF-STATUS (M20, Station 6C-2). Reads /api/v1/wf6/offline/devices (the caller's own devices).
// Register: owner roles. Revoke (AT-26): SUPER_ADMIN, QA_OFFICER (DB guard of wf6_off_revoke_device).
export default async function OffStatusPage() {
  const g = await guard("/off/status");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const seeAll = ALL_DEVICES(user?.roles ?? []);
  const r = await apiGet<Record<string, unknown>[]>(seeAll ? "/api/v1/wf6/offline/devices/all" : "/api/v1/wf6/offline/devices");
  const isOwner = hasRole(user, "ANALYST") || hasRole(user, "RECEPTION_OFFICER");
  const canRevoke = hasRole(user, "SUPER_ADMIN") || hasRole(user, "QA_OFFICER");
  return (
    <Frame g={g}>
      <ConnectionBadge lang={lang} />
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الأجهزة (${r.code}).`, `Could not load devices (${r.code}).`)} /> : (
        <Table
          head={[T(lang, "معرّف الجهاز", "Device id"), T(lang, "البصمة", "Fingerprint"), T(lang, "الحالة", "Status"), T(lang, "مسجّل (UTC)", "Registered (UTC)"), T(lang, "آخر ظهور (UTC)", "Last seen (UTC)"), T(lang, "أُلغي (UTC)", "Revoked (UTC)")]}
          rows={rowsOf(r).map((x) => [
            <code key="i" dir="ltr">{String(x.device_id ?? "—").slice(0, 8)}</code>,
            <span key="f" dir="ltr">{String(x.device_fingerprint ?? "—")}</span>,
            String(x.device_status ?? x.status ?? "—"),
            <span key="r" dir="ltr">{String(x.registered_at ?? "—").slice(0, 19)}</span>,
            <span key="l" dir="ltr">{String(x.last_seen_at ?? "—").slice(0, 19)}</span>,
            <span key="v" dir="ltr">{x.revoked_at ? String(x.revoked_at).slice(0, 19) : "—"}</span>,
          ])}
          empty={T(lang, "لا توجد أجهزة مسجّلة لك. الوضع المتصل فقط.", "No devices are registered to you. Online mode only.")}
        />
      )}
      {isOwner && (
        <Section title={T(lang, "تسجيل جهاز للعمل المحدود دون اتصال", "Register a device for limited offline work")}>
          <ActionPanel lang={lang} title={T(lang, "تسجيل جهاز", "Register device")} endpoint="/api/v1/wf6/offline/devices" submitLabel={T(lang, "تسجيل", "Register")}
            fields={[{ name: "device_fingerprint", label: T(lang, "بصمة الجهاز", "Device fingerprint"), required: true, dir: "ltr" }]} />
        </Section>
      )}
      {canRevoke && (
        <Section title={T(lang, "إلغاء تخويل جهاز (AT-26)", "Revoke a device (AT-26)")}>
          <ActionPanel lang={lang} title={T(lang, "إلغاء التخويل", "Revoke")} endpoint="/api/v1/wf6/offline/devices/{id}/revoke"
            pathParam={{ label: T(lang, "معرّف الجهاز (UUID)", "Device id (UUID)"), placeholder: "00000000-0000-0000-0000-000000000000" }}
            submitLabel={T(lang, "إلغاء التخويل", "Revoke device")}
            confirm={T(lang, "إلغاء تخويل هذا الجهاز؟ تُرفض مزامنته فوراً وتُمسح بياناته المحلية.", "Revoke this device? Its sync is refused at once and local data is cleared.")} />
        </Section>
      )}
      <Section title={T(lang, "مسح محلي", "Local wipe")}>
        <WipeLocalButton lang={lang} />
      </Section>
      <Gap lang={lang} id="GAP-6C2-08" ar="لا يوجد مسح تلقائي عند تسجيل الخروج؛ الزر أعلاه يمسح هذا الجهاز يدوياً فقط." en="No automatic wipe on sign-out; the button above wipes this device manually only." />
    </Frame>
  );
}
