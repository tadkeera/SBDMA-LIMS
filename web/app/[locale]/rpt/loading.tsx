import { getLang } from "@/lib/lang";

// Loading state for the report screens (M14, Station 4C-3). Also shown while the custody report loads.
export default async function Loading() {
  const lang = await getLang();
  return (
    <div className="state card" role="status" aria-live="polite">
      {lang === "ar" ? "جارٍ تحميل التقرير…" : "Loading report…"}
    </div>
  );
}
