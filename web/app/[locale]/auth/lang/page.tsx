import Link from "next/link";
import { getLang } from "@/lib/lang";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section } from "@/lib/w1/ui";
import { SITE_TZ } from "@/lib/w1/format";

// PG-AUTH-LANG. Public. The language is the URL segment (/ar or /en); proxy.ts binds the cookie to it.
export default async function LangPage() {
  const g = await guard("/auth/lang");
  const lang = await getLang();
  const sample = new Date(Date.UTC(2026, 11, 28, 9, 30));
  const dateAr = new Intl.DateTimeFormat("ar-YE-u-nu-latn", { timeZone: SITE_TZ, dateStyle: "long", timeStyle: "short" }).format(sample);
  const dateEn = new Intl.DateTimeFormat("en-GB", { timeZone: SITE_TZ, dateStyle: "long", timeStyle: "short" }).format(sample);
  return (
    <Frame g={g}>
      <Section title={T(lang, "اختيار اللغة", "Choose language")}>
        <p className="small">{T(lang, "يتم حفظ التفضيل محلياً وفي المسار. تغيير اللغة لا يُفقد الصفحة الحالية.", "The choice is kept in the address and locally. Changing language keeps the current page.")}</p>
        <ul>
          <li><Link href="/ar/auth/lang" hrefLang="ar">العربية (RTL) — افتراضي</Link></li>
          <li><Link href="/en/auth/lang" hrefLang="en">English (LTR)</Link></li>
        </ul>
      </Section>
      <Section title={T(lang, "معاينة التنسيق", "Format preview")}>
        <p>{T(lang, "التاريخ والوقت", "Date and time")}: {lang === "ar" ? dateAr : dateEn}</p>
        <p>{T(lang, "الأرقام", "Numbers")}: {new Intl.NumberFormat(lang === "ar" ? "ar-YE-u-nu-latn" : "en-GB").format(1234567.89)}</p>
        <p className="small muted">{T(lang, `المنطقة الزمنية للموقع: ${SITE_TZ}. التخزين دائماً UTC (BR-13).`, `Site time zone: ${SITE_TZ}. Storage is always UTC (BR-13).`)}</p>
      </Section>
    </Frame>
  );
}
