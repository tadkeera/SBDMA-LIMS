import type { Lang } from "@/lib/i18n";

// Station 6C-1 shared notices. Plain server components (no client state).

/** Every M18 output carries this label (owner file 38, section 2). */
export function AdvisoryBanner({ lang }: { lang: Lang }) {
  return (
    <div className="card" role="note" data-testid="advisory-banner" style={{ borderInlineStart: "4px solid #b26a00" }}>
      <strong>Advisory Only — Local Deterministic Engine</strong>
      {lang === "ar" && <div className="small">استشاري فقط — المحرك المحلي الحتمي</div>}
      <p className="small">
        {lang === "ar"
          ? "هذه المخرجات ليست قراراً منظَّماً ولا تُحفظ تلقائياً في أي سجل معتمد، ولا تُرسل إلى أي مزوّد خارجي."
          : "These outputs are not a structured decision and are never saved automatically to an approved record. No external provider is used."}
      </p>
    </div>
  );
}

/** A named limitation of the 6B API for this screen. Shown in the page, and listed in the 6C-1 report. */
export function Gap({ lang, id, ar, en }: { lang: Lang; id: string; ar: string; en: string }) {
  return (
    <p className="small muted" data-gap={id}>
      <code dir="ltr">{id}</code> {lang === "ar" ? ar : en}
    </p>
  );
}
