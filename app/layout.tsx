import type { Metadata } from "next"
import { Geist } from "next/font/google"
import "./globals.css"
import Providers from "@/components/Providers"
import { getLocale } from "@/lib/i18n/server"

const geist = Geist({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "SecureBank",
  description: "Secure Banking Application",
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const locale = await getLocale()
  return (
    <html lang={locale}>
      <body className={geist.className}>
        <Providers initialLocale={locale}>{children}</Providers>
      </body>
    </html>
  )
}
