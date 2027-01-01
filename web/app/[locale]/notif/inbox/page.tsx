import { AdmScreen } from "@/components/w5/AdmScreen";
import NotifInbox from "@/components/w5/NotifInbox";

export default function Page() {
  return (
    <AdmScreen
      route="/notif/inbox"
      id="PG-NOTIF-INBOX"
      reads={[{ key: "notifs", ar: "إشعاراتي", en: "My notifications", path: "/api/v1/wf5/notifications" }]}
      notes={[{ ar: "تعرض هذه الصفحة إشعاراتك أنت فقط.", en: "This page shows only your own notifications." }]}
    >
      {(ctx) => <NotifInbox lang={ctx.lang} rows={ctx.rows.notifs ?? []} />}
    </AdmScreen>
  );
}
