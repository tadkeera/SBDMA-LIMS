import { guard } from "@/lib/w1/core";
import { Frame } from "@/lib/w1/ui";
import { BlockedOffline, Gap } from "@/components/w6/Notices";
import { DraftsPanel } from "@/components/w6/OfflinePanels";

// PG-OFF-DRAFTS (M20, Station 6C-2). Roles: ANALYST, RECEPTION_OFFICER. Drafts live in IndexedDB on this device.
// Sending to the queue is POST /api/v1/wf6/offline/queue (server gate and policy checks apply).
export default async function OffDraftsPage() {
  const g = await guard("/off/drafts");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  return (
    <Frame g={g}>
      <BlockedOffline lang={lang} />
      <DraftsPanel lang={lang} />
      <Gap lang={lang} id="GAP-6C2-06" ar="قاعدة السياسة الحية موجودة لـ ANALYST (RECORD_NOTE) فقط؛ RECEPTION_OFFICER يُرفض إرسال مسوداته بـ OFFLINE_POLICY_NOT_ALLOWED." en="The live policy rule covers ANALYST (RECORD_NOTE) only; RECEPTION_OFFICER drafts are refused with OFFLINE_POLICY_NOT_ALLOWED." />
    </Frame>
  );
}
