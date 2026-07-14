// Configurare i18n — limbi suportate și limba implicită.
export const locales = ["en", "ro"] as const
export type Locale = (typeof locales)[number]
export const defaultLocale: Locale = "en"

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "en" || value === "ro"
}

// Numele cookie-ului în care se reține limba aleasă (citibil și pe server).
export const LOCALE_COOKIE = "lang"
