"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { useLanguage } from "@/components/LanguageProvider"

const links = [
  { href: "/dashboard", icon: "🏠", key: "nav.dashboard" },
  { href: "/transactions", icon: "💳", key: "nav.transactions" },
  { href: "/transfer", icon: "💸", key: "nav.transfer" },
  { href: "/virtual-cards", icon: "🃏", key: "nav.virtualCards" },
  { href: "/trusted-circles", icon: "🤝", key: "nav.trustedCircles" },
  { href: "/settings", icon: "⚙️", key: "nav.settings" },
  { href: "/security-inbox", icon: "🛡️", key: "nav.securityInbox" },
  { href: "/admin", icon: "👮", key: "nav.admin" },
]

export default function Sidebar() {
  const pathname = usePathname()
  const { locale, toggleLocale, t } = useLanguage()

  return (
    <aside className="w-64 min-h-screen bg-white border-r border-gray-200 flex flex-col">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">B</span>
            </div>
            <span className="text-gray-900 font-bold text-lg">SecureBank</span>
          </div>
          {/* Comutator de limbă RO / EN */}
          <button
            onClick={toggleLocale}
            title={t("common.language")}
            aria-label={t("common.language")}
            className="px-2 py-1 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-gray-900 text-xs font-semibold transition"
          >
            {locale === "en" ? "🇬🇧 EN" : "🇷🇴 RO"}
          </button>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`block px-4 py-3 rounded-lg text-sm font-medium transition ${
              pathname === link.href
                ? "bg-blue-600 text-white"
                : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
            }`}
          >
            {link.icon} {t(link.key)}
          </Link>
        ))}
      </nav>

      <div className="p-4 border-t border-gray-200">
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full px-4 py-3 text-sm font-medium text-red-600 hover:bg-gray-100 rounded-lg transition text-left"
        >
          🚪 {t("common.signOut")}
        </button>
      </div>
    </aside>
  )
}
