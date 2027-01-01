// PG-ADM-SITES (M24, Station 5C-3, DEC-98). Reads: sites and locations. Writes: POST /api/v1/wf5/sites (wf_upsert_site)
// and POST /api/v1/wf5/locations (wf_upsert_location). Both are SUPER_ADMIN only; the server refuses other roles.
import { AdmScreen, type Row } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
      route="/adm/sites"
      id="PG-ADM-SITES"
      writeRoles={["SUPER_ADMIN"]}
      reads={[
        { key: "sites", ar: "المواقع", en: "Sites", path: "/api/v1/wf5/sites" },
        { key: "locations", ar: "الأماكن", en: "Locations", path: "/api/v1/wf5/locations" },
      ]}
      notes={[{ ar: "إضافة موقع أو تحديثه بالرمز نفسه، وإضافة مكان داخل موقع. الكتابة لمدير النظام فقط.", en: "Create or update a site by its code, and add a location inside a site. Writes are for the system administrator only." }]}
    >
      {(ctx) => {
        const sites: Row[] = ctx.rows.sites ?? [];
        const ar = ctx.lang === "ar";
        return (
          <>
            <AdmForm
              spec={{
                id: "f-site-upsert",
                lang: ctx.lang,
                heading: ar ? "إضافة موقع أو تحديثه" : "Create or update a site",
                submit: ar ? "حفظ الموقع" : "Save site",
                endpoint: "/api/v1/wf5/sites",
                fields: [
                  { name: "code", label: ar ? "الرمز" : "Code", kind: "text" },
                  { name: "name", label: ar ? "الاسم" : "Name", kind: "text" },
                  { name: "timezone", label: ar ? "المنطقة الزمنية (اختياري)" : "Time zone (optional)", kind: "text", optional: true },
                  { name: "reason", label: ar ? "السبب (5 أحرف على الأقل)" : "Reason (at least 5 characters)", kind: "reason" },
                ],
              }}
            />
            <AdmForm
              spec={{
                id: "f-location-upsert",
                lang: ctx.lang,
                heading: ar ? "إضافة مكان داخل موقع" : "Add a location to a site",
                submit: ar ? "حفظ المكان" : "Save location",
                endpoint: "/api/v1/wf5/locations",
                fields: [
                  { name: "site_id", label: ar ? "الموقع" : "Site", kind: "select", options: sites.map((s) => ({ value: String(s.id), label: `${String(s.code)} · ${String(s.name)}` })) },
                  { name: "code", label: ar ? "رمز المكان" : "Location code", kind: "text" },
                  { name: "type", label: ar ? "النوع (اختياري)" : "Type (optional)", kind: "text", optional: true },
                  { name: "conditions", label: ar ? "شروط التخزين (اختياري)" : "Storage conditions (optional)", kind: "text", optional: true },
                  { name: "reason", label: ar ? "السبب (5 أحرف على الأقل)" : "Reason (at least 5 characters)", kind: "reason" },
                ],
              }}
            />
          </>
        );
      }}
    </AdmScreen>
  );
}
