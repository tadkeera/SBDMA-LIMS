import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/adm/monitor"
    id="PG-ADM-MONITOR"
    reads={[
    { key: "snapshots", ar: "لقطات المراقبة", en: "Monitoring snapshots", path: "/api/v1/wf5/monitoring" },
    ]}>
    {(ctx) => (
      <>
      {ctx.canWrite ? <AdmForm spec={{ id: "f-monitor", lang: ctx.lang, heading: ctx.lang === "ar" ? "التقاط لقطة مراقبة" : "Capture a monitoring snapshot", submit: ctx.lang === "ar" ? "التقاط" : "Capture", endpoint: "/api/v1/wf5/monitoring", fields: [] }} /> : null}
      </>
    )}
    </AdmScreen>
  );
}
