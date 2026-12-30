import { getLang } from "@/lib/lang";

// Loading state for Station 3C-1 (M06) pages. Shown while the server reads the data.
export default async function Loading() {
  const lang = await getLang();
  return (
    <div className="state card" role="status" aria-live="polite">
      {lang === "ar" ? "جارٍ التحميل…" : "Loading…"}
    </div>
  );
}
