import { getLang } from "@/lib/lang";

// Loading state for the M12 CoA screens (Station 4C-2, DEC-88).
export default async function Loading() {
  const lang = await getLang();
  return (
    <div className="state card" role="status" aria-live="polite">
      {lang === "ar" ? "جارٍ التحميل…" : "Loading…"}
    </div>
  );
}
