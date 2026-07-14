"use client"

// Context i18n pentru componente client: păstrează limba, oferă `t()` și un setter care
// scrie cookie-ul `lang` (citit de server) + localStorage și reîmprospătează componentele server.
import { createContext, useContext, useState, useCallback, useEffect } from "react"
import { useRouter } from "next/navigation"
import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from "@/lib/i18n/config"
import { translate } from "@/lib/i18n/dictionaries"

type Ctx = {
  locale: Locale
  setLocale: (l: Locale) => void
  toggleLocale: () => void
  t: (key: string, vars?: Record<string, string | number>) => string
}

const LanguageContext = createContext<Ctx | null>(null)

export default function LanguageProvider({
  initialLocale = defaultLocale,
  children,
}: {
  initialLocale?: Locale
  children: React.ReactNode
}) {
  const router = useRouter()
  const [locale, setLocaleState] = useState<Locale>(initialLocale)

  // Sincronizează cu localStorage la montare (în caz că diferă de cookie).
  useEffect(() => {
    const stored = typeof window !== "undefined" ? window.localStorage.getItem(LOCALE_COOKIE) : null
    if (isLocale(stored) && stored !== locale) applyLocale(stored)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const applyLocale = useCallback((l: Locale) => {
    setLocaleState(l)
    if (typeof document !== "undefined") {
      document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`
      window.localStorage.setItem(LOCALE_COOKIE, l)
    }
    // Reîmprospătează componentele server (citesc limba din cookie).
    router.refresh()
  }, [router])

  const toggleLocale = useCallback(() => {
    applyLocale(locale === "en" ? "ro" : "en")
  }, [locale, applyLocale])

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale],
  )

  return (
    <LanguageContext.Provider value={{ locale, setLocale: applyLocale, toggleLocale, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage(): Ctx {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider")
  return ctx
}

// Scurtătură pentru traduceri în componente client.
export function useT() {
  return useLanguage().t
}
