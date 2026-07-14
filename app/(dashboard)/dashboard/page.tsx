import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import { decrypt } from "@/lib/services/encryption"
import { getT } from "@/lib/i18n/server"
import LiveInteractionIndicator from "@/components/dashboard/LiveInteractionIndicator"

export default async function DashboardPage() {
  const session = await auth()
  if (!session) redirect("/login")

  const t = await getT()

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      accounts: {
        include: {
          transactions: {
            orderBy: { createdAt: "desc" },
            take: 5,
          },
        },
      },
    },
  })

  const account = user?.accounts[0]
  const displayAccountNumber = account?.accountNumber
    ? (() => { try { return decrypt(account.accountNumber) } catch { return account.accountNumber } })()
    : "N/A"
  // Descrierile tranzacțiilor sunt criptate AES-256-GCM în DB; le decriptăm pentru afișare (plaintext în UI).
  const recentTransactions = (account?.transactions ?? []).map((tx) => ({
    ...tx,
    description: (() => { try { return decrypt(tx.description) } catch { return tx.description } })(),
  }))

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          {t("dashboard.welcome", { name: session.user?.name ?? "" })} 👋
        </h1>
        <p className="text-gray-600 mt-1">{t("dashboard.overview")}</p>
      </div>

      <LiveInteractionIndicator />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="md:col-span-2 bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl p-6 text-white">
          <p className="text-blue-200 text-sm font-medium">{t("dashboard.totalBalance")}</p>
          <p className="text-4xl font-bold mt-2">
            ${account?.balance.toFixed(2) ?? "0.00"}
          </p>
          <p className="text-blue-200 text-sm mt-4">
            {t("dashboard.account")}: {displayAccountNumber}
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <p className="text-gray-600 text-sm font-medium">{t("dashboard.securityStatus")}</p>
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-green-600">✓</span>
              <span className="text-gray-700 text-sm">{t("dashboard.accountActive")}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={session.user?.twoFactorEnabled ? "text-green-600" : "text-yellow-600"}>
                {session.user?.twoFactorEnabled ? "✓" : "⚠"}
              </span>
              <span className="text-gray-700 text-sm">
                {t("dashboard.twoFA")} {session.user?.twoFactorEnabled ? t("status.enabled") : t("status.disabled")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-green-600">✓</span>
              <span className="text-gray-700 text-sm">{t("dashboard.encryptedStorage")}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{t("dashboard.recentTransactions")}</h2>
        {recentTransactions.length === 0 ? (
          <p className="text-gray-600 text-sm">{t("dashboard.noTransactions")}</p>
        ) : (
          <div className="space-y-3">
            {recentTransactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between py-3 border-b border-gray-200 last:border-0"
              >
                <div>
                  <p className="text-gray-900 text-sm font-medium">{tx.description}</p>
                  <p className="text-gray-600 text-xs mt-1">
                    {new Date(tx.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-gray-900 font-semibold">${tx.amount.toFixed(2)}</p>
                  {tx.isFlagged && (
                    <span className="text-xs text-red-600">⚠ {t("dashboard.flagged")}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
