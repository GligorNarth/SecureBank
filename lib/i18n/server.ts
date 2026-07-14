// Helper i18n pentru componente server și rute API: determină limba din cookie-ul `lang`
// (fallback pe header-ul HTTP Accept-Language), apoi oferă funcția de traducere.
import { cookies, headers } from "next/headers"
import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from "./config"
import { translate } from "./dictionaries"

// Determină limba pentru cererea curentă (componente server / route handlers).
export async function getLocale(): Promise<Locale> {
  const cookieStore = await cookies()
  const fromCookie = cookieStore.get(LOCALE_COOKIE)?.value
  if (isLocale(fromCookie)) return fromCookie

  const headerStore = await headers()
  const accept = headerStore.get("accept-language") ?? ""
  if (/\bro\b/i.test(accept)) return "ro"
  return defaultLocale
}

// Întoarce o funcție de traducere `t(key, vars?)` legată de limba cererii curente.
export async function getT() {
  const locale = await getLocale()
  return (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars)
}

// Variantă utilă în rute API care au deja un obiect Request (citește cookie/Accept-Language din el).
export function getLocaleFromRequest(req: Request): Locale {
  const cookieHeader = req.headers.get("cookie") ?? ""
  const m = cookieHeader.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`))
  if (m && isLocale(m[1])) return m[1]
  const accept = req.headers.get("accept-language") ?? ""
  if (/\bro\b/i.test(accept)) return "ro"
  return defaultLocale
}
