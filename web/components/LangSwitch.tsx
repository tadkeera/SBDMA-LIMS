import { setLanguage } from "@/lib/actions";
import { getLang, t } from "@/lib/lang";

/** Switches between Arabic (RTL, default) and English (LTR). Works without JavaScript. */
export default async function LangSwitch() {
  const lang = await getLang();
  const next = lang === "ar" ? "en" : "ar";
  return (
    <form action={setLanguage}>
      <input type="hidden" name="lang" value={next} />
      <button className="btn" type="submit">
        {t(lang).shell.language}
      </button>
    </form>
  );
}
