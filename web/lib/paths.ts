import { getLang } from "./lang";

/** Builds a locale-prefixed path from the current locale cookie (synced to the URL by proxy.ts). */
export async function localePath(path: string): Promise<string> {
  return `/${await getLang()}${path}`;
}
