"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Switches the URL locale segment (/ar/... <-> /en/...). proxy.ts then binds the sbdma_lang cookie to it. */
export default function LangSwitch({ current }: { current: "ar" | "en" }) {
  const pathname = usePathname() || `/${current}`;
  const next = current === "ar" ? "en" : "ar";
  const rest = pathname.replace(new RegExp(`^/${current}(?=/|$)`), "") || "";
  return (
    <Link className="btn" href={`/${next}${rest}`} hrefLang={next}>
      {next === "en" ? "English" : "العربية"}
    </Link>
  );
}
