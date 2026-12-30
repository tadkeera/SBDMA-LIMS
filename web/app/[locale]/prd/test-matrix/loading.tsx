import { getLang } from "@/lib/lang";

// Loading state for /prd/test-matrix (Station 2C-2). Shown while the server reads the data.
export default async function Loading() {
  const lang = await getLang();
  return (
    <div className="state card" role="status" aria-live="polite">
      {lang === "ar" ? "جارٍ التحميل…" : "Loading…"}
    </div>
  );
}
