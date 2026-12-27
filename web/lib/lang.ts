import { cookies } from "next/headers";
import { LANG_COOKIE, dict, type Lang } from "./i18n";

/** Arabic is the default (RTL). English switches to LTR. */
export async function getLang(): Promise<Lang> {
  const store = await cookies();
  return store.get(LANG_COOKIE)?.value === "en" ? "en" : "ar";
}

export function t(lang: Lang) {
  return dict[lang];
}
