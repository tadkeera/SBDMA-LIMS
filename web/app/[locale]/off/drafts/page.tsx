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
    </Frame>
  );
}
