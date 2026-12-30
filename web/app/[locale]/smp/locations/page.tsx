import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";

// PG-SMP-LOCATIONS. Read-only in this release: no create, update or disable RPC exists for locations yet.
// The occupancy count uses each sample's latest movement destination.
export default async function LocationsPage() {
  const g = await guard("/smp/locations");
  const { lang } = g;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const [locs, sites, moves] = await Promise.all([
    supa.from("locations").select("id, code, type, conditions, site_id").order("code").limit(500),
    supa.from("sites").select("id, code, name").limit(50),
    supa.from("sample_movements").select("sample_id, to_location, occurred_at").order("occurred_at", { ascending: false }).limit(5000),
  ]);
  const err = locs.error || sites.error || moves.error;
  const latest = new Map<string, string>();
  for (const m of (moves.data ?? []) as { sample_id: string; to_location: string }[]) {
    if (!latest.has(m.sample_id)) latest.set(m.sample_id, m.to_location);
  }
  const occupancy: Record<string, number> = {};
  for (const loc of latest.values()) occupancy[loc] = (occupancy[loc] ?? 0) + 1;
  const siteName = new Map((sites.data ?? []).map((s) => [s.id, s.code]));
  return (
    <Frame g={g}>
      {err && <ErrorState text={T(lang, "تعذر تحميل المواقع. رمز التتبع مسجّل.", "Could not load locations. The error is logged.")} />}
      <Section title={T(lang, "دليل المواقع", "Location directory")}>
        <Table
          head={[T(lang, "الرمز", "Code"), T(lang, "الموقع", "Site"), T(lang, "النوع", "Type"), T(lang, "الشروط", "Conditions"), T(lang, "عدد العينات الحالية", "Samples now")]}
          rows={(locs.data ?? []).map((l) => [
            <code key="c" dir="ltr">{l.code}</code>, siteName.get(l.site_id) ?? "—", l.type ?? "—", l.conditions ?? "—", occupancy[l.id] ?? 0,
          ])}
          empty={T(lang, "لا توجد مواقع تخزين معرّفة لهذا الموقع.", "No storage locations are defined for this site.")}
        />
      </Section>
      <p className="small muted">{T(lang, "إضافة المواقع وتعديلها وتعطيلها غير مبنية بعد في هذا الإصدار (لا توجد دوال كتابة للمواقع). التعطيل سيمنع وجود عينات نشطة.", "Adding, editing and disabling locations is not built in this release (no write RPC for locations). Disabling will block when active samples are present.")}</p>
    </Frame>
  );
}
