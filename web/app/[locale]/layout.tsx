import { notFound } from "next/navigation";
import "../globals.css";

// Locale segment: "ar" (default, RTL) or "en" (LTR). proxy.ts keeps the sbdma_lang cookie equal to this segment.
export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "ar" && locale !== "en") notFound();
  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body>{children}</body>
    </html>
  );
}
