import { getLang } from "@/lib/lang";

// Loading state for the M11 review screens (Station 4C-1, DEC-87). Shown while the server reads the sample and its results.
export default async function Loading() {
  const lang = await getLang();
  return (
    <div className="state card" role="status" aria-live="polite">
      {lang === "ar" ? "جارٍ التحميل…" : "Loading…"}
    </div>
  );
}
