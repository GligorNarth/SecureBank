import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { redirect } from "next/navigation"
import AdminActions from "@/components/dashboard/AdminActions"
import RecoveryTokenLookup from "@/components/dashboard/RecoveryTokenLookup"
import AuditChainVerifier from "@/components/dashboard/AuditChainVerifier"
import InteractionControls from "@/components/dashboard/InteractionControls"

export default async function AdminPage() {
  const session = await auth()
  if (!session) redirect("/login")
  if (session.user.role !== "ADMIN") redirect("/dashboard")

  const [users, flaggedTransactions, auditLogs, quarantineVaults] = await Promise.all([
    prisma.user.findMany({
      include: { accounts: true, kycRecord: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.transaction.findMany({
      where: { isFlagged: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.auditLog.findMany({
      include: { user: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.quarantineVault.findMany({
      orderBy: { createdAt: "desc" },
    }),
  ])

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Admin Panel</h1>
        <p className="text-gray-600 mt-1">System overview and security monitoring</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <p className="text-gray-600 text-sm">Total Users</p>
          <p className="text-4xl font-bold text-gray-900 mt-2">{users.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <p className="text-gray-600 text-sm">Flagged Transactions</p>
          <p className="text-4xl font-bold text-red-600 mt-2">{flaggedTransactions.length}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <p className="text-gray-600 text-sm">Quarantined Accounts</p>
          <p className="text-4xl font-bold text-yellow-600 mt-2">
            {users.filter(u => u.status === "QUARANTINED").length}
          </p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <p className="text-gray-600 text-sm">Audit Log Entries</p>
          <p className="text-4xl font-bold text-blue-600 mt-2">{auditLogs.length}</p>
        </div>
      </div>

      {/* Users with Actions */}
            <InteractionControls users={users.map(u => ({ id: u.id, name: u.name, email: u.email }))} />
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">All Users</h2>
        </div>
        <div className="divide-y divide-gray-200">
          {users.map((user) => (
            <div key={user.id} className="p-6 flex items-center justify-between">
              <div>
                <p className="text-gray-900 font-medium">{user.name}</p>
                <p className="text-gray-600 text-sm">{user.email}</p>
                <p className="text-gray-500 text-xs mt-1">ID: {user.id}</p>
              </div>
              <div className="flex items-center gap-3 flex-wrap justify-end">
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  user.status === "QUARANTINED"
                    ? "bg-red-500/20 text-red-600"
                    : "bg-green-500/20 text-green-600"
                }`}>
                  {user.status}
                </span>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  user.role === "ADMIN"
                    ? "bg-purple-500/20 text-purple-600"
                    : "bg-gray-500/20 text-gray-600"
                }`}>
                  {user.role}
                </span>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  user.twoFactorEnabled
                    ? "bg-green-500/20 text-green-600"
                    : "bg-yellow-500/20 text-yellow-600"
                }`}>
                  {user.twoFactorEnabled ? "2FA On" : "2FA Off"}
                </span>
                <span className="text-gray-600 text-sm">
                  ${user.accounts[0]?.balance.toFixed(2) ?? "0.00"}
                </span>
                <AdminActions
                  userId={user.id}
                  userName={user.name}
                  status={user.status}
                  kycStatus={user.kycRecord?.status ?? null}
                  trustScore={user.trustScore}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quarantine Vaults */}
      {quarantineVaults.length > 0 && (
        <div className="bg-white border border-red-800 rounded-2xl overflow-hidden">
          <div className="p-6 border-b border-red-800">
            <h2 className="text-lg font-semibold text-red-600">🔒 Quarantine Vaults</h2>
          </div>
          <div className="divide-y divide-gray-200">
            {quarantineVaults.map((vault) => (
              <div key={vault.id} className="p-6 flex items-center justify-between">
                <div>
                  <p className="text-gray-900 font-medium">User: {vault.userId}</p>
                  <p className="text-red-600 text-sm mt-1">{vault.reason}</p>
                  <p className="text-gray-600 text-xs mt-1">
                    {new Date(vault.createdAt).toLocaleString()}
                    {vault.restoredAt && ` → Restored: ${new Date(vault.restoredAt).toLocaleString()}`}
                  </p>
                </div>
                <p className="text-yellow-600 font-bold text-xl">${vault.amount.toFixed(2)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Flagged Transactions */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">🚨 Flagged Transactions</h2>
        </div>
        <div className="divide-y divide-gray-200">
          {flaggedTransactions.length === 0 ? (
            <p className="p-6 text-gray-600 text-sm">No flagged transactions.</p>
          ) : (
            flaggedTransactions.map((tx) => (
              <div key={tx.id} className="p-6 flex items-center justify-between">
                <div>
                  <p className="text-gray-900 font-medium">{tx.description}</p>
                  <p className="text-red-600 text-sm mt-1">⚠ {tx.flagReason}</p>
                  <p className="text-gray-600 text-xs mt-1">
                    {new Date(tx.createdAt).toLocaleString()} · IP: {tx.ipAddress ?? "unknown"}
                  </p>
                </div>
                <p className="text-red-600 font-bold text-lg">${tx.amount.toFixed(2)}</p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Audit Log */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">📋 Audit Log</h2>
        </div>
        <div className="divide-y divide-gray-200">
          {auditLogs.map((log) => (
            <div key={log.id} className="p-6 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <span className={`px-2 py-1 text-xs rounded font-mono ${
                    log.severity === "CRITICAL"
                      ? "bg-red-500/20 text-red-600"
                      : log.severity === "WARNING"
                      ? "bg-yellow-500/20 text-yellow-600"
                      : "bg-blue-500/20 text-blue-600"
                  }`}>
                    {log.action}
                  </span>
                  <p className="text-gray-900 text-sm">{log.user.name}</p>
                </div>
                <p className="text-gray-600 text-sm mt-1">{log.details}</p>
                <p className="text-gray-500 text-xs mt-1">
                  {new Date(log.createdAt).toLocaleString()} · IP: {log.ip ?? "unknown"}
                </p>
              </div>
              <span className={`px-2 py-1 text-xs rounded ${
                log.severity === "CRITICAL"
                  ? "bg-red-500/20 text-red-600"
                  : log.severity === "WARNING"
                  ? "bg-yellow-500/20 text-yellow-600"
                  : "bg-gray-500/20 text-gray-600"
              }`}>
                {log.severity}
              </span>
            </div>
          ))}
        </div>
      </div>
        <AuditChainVerifier />
      <RecoveryTokenLookup />
      
    </div>
  )
}
