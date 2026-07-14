import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import { decrypt } from "@/lib/services/encryption"
import { getT } from "@/lib/i18n/server"

export default async function TransactionsPage() {
  const session = await auth()
  if (!session) redirect("/login")

  const t = await getT()

  const account = await prisma.account.findFirst({
    where: { userId: session.user.id },
    include: {
      transactions: {
        orderBy: { createdAt: "desc" },
        take: 50,
      },
      received: {
        orderBy: { createdAt: "desc" },
        take: 50,
      },
    },
  })

  const allTransactions = [
    ...(account?.transactions ?? []).map((tx) => ({
      ...tx,
      type: "sent",
      description: (() => { try { return decrypt(tx.description) } catch { return tx.description } })(),
    })),
    ...(account?.received ?? []).map((tx) => ({
      ...tx,
      type: "received",
      description: (() => { try { return decrypt(tx.description) } catch { return tx.description } })(),
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">{t("transactions.title")}</h1>
        <p className="text-gray-600 mt-1">{t("transactions.subtitle")}</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">{t("transactions.all")}</h2>
          <span className="text-gray-600 text-sm">{allTransactions.length} {t("transactions.total")}</span>
        </div>

        {allTransactions.length === 0 ? (
          <div className="p-6">
            <p className="text-gray-600 text-sm">{t("transactions.none")}</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {allTransactions.map((tx) => (
              <div key={tx.id} className="p-6 flex items-center justify-between hover:bg-gray-100/50 transition">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg ${tx.type === "sent" ? "bg-red-500/20" : "bg-green-500/20"}`}>
                    {tx.type === "sent" ? "↑" : "↓"}
                  </div>
                  <div>
                    <p className="text-gray-900 font-medium">{tx.description}</p>
                    <p className="text-gray-600 text-xs mt-1">
                      {new Date(tx.createdAt).toLocaleString()}
                    </p>
                    {tx.isFlagged && (
                      <span className="text-xs text-red-600 mt-1 block">
                        ⚠ Flagged: {tx.flagReason}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className={`font-bold text-lg ${tx.type === "sent" ? "text-red-600" : "text-green-600"}`}>
                    {tx.type === "sent" ? "-" : "+"}${tx.amount.toFixed(2)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
