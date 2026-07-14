"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

interface Ticket {
  id: string
  status: string
  urgencyLevel: string
  triggerReason: string
  anomalousIP: string | null
  faceMatchScore: number | null
  vaultAmount: number | null
  recoveryToken: string | null
  reviewNotes: string | null
  createdAt: string | Date
  // Imagini de verificare KYC (base64) din QuarantineVault, pentru analiză side-by-side
  kycSelfiePhoto: string | null
  kycIdPhoto: string | null
  kycFaceMatchScore: number | null
  user: {
    id: string
    name: string
    email: string
    status: string
    trustScore: number
    twoFactorEnabled: boolean
    accounts: { balance: number }[]
  }
}

// Normalizează un string base64 într-un data URL afișabil (acceptă și valori cu prefix data: deja prezent).
function toImgSrc(b64: string): string {
  return b64.startsWith("data:") ? b64 : `data:image/jpeg;base64,${b64}`
}

interface GeneralUser {
  id: string
  name: string
  email: string
  trustScore: number
  status: string
  accounts: { balance: number }[]
}

interface AuditEntry {
  id: string
  action: string
  details: string | null
  ip: string | null
  severity: string
  createdAt: string
}

export default function SecurityInboxClient({
  activeTickets,
  generalUsers,
}: {
  activeTickets: Ticket[]
  generalUsers: GeneralUser[]
}) {
  const router = useRouter()
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)
  const [selectedUser, setSelectedUser] = useState<GeneralUser | null>(null)
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([])
  const [loadingAudit, setLoadingAudit] = useState(false)
  const [reviewNotes, setReviewNotes] = useState("")
  const [trustOverride, setTrustOverride] = useState<number | "">("")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"tickets" | "users">("tickets")

  const loadAuditLogs = async (userId: string) => {
    setLoadingAudit(true)
    const res = await fetch(`/api/admin/user-audit?userId=${userId}`)
    const data = await res.json()
    setAuditLogs(data.auditLogs ?? [])
    setLoadingAudit(false)
  }

  const selectTicket = (ticket: Ticket) => {
    setSelectedTicket(ticket)
    setSelectedUser(null)
    setMessage(null)
    setReviewNotes(ticket.reviewNotes ?? "")
    loadAuditLogs(ticket.user.id)
  }

  const selectUser = (user: GeneralUser) => {
    setSelectedUser(user)
    setSelectedTicket(null)
    setMessage(null)
    setTrustOverride("")
    loadAuditLogs(user.id)
  }

  const handleTicketUpdate = async (status: string) => {
    if (!selectedTicket) return
    setLoading(true)
    const res = await fetch("/api/admin/tickets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId: selectedTicket.id, status, reviewNotes }),
    })
    const data = await res.json()
    setMessage(res.ok ? `✅ Ticket marked as ${status}` : `❌ ${data.error}`)
    setLoading(false)
    router.refresh()
  }

  const handleRestore = async (userId: string) => {
    setLoading(true)
    const res = await fetch("/api/admin/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    })
    const data = await res.json()
    setMessage(res.ok ? `✅ Account restored! $${data.restoredAmount} returned.` : `❌ ${data.error}`)
    setLoading(false)
    router.refresh()
  }

  const handleTrustOverride = async (userId: string) => {
    if (trustOverride === "") return
    setLoading(true)
    const res = await fetch("/api/admin/trust-score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, manualScore: Number(trustOverride) }),
    })
    const data = await res.json()
    setMessage(res.ok ? `✅ Trust score set to ${data.trustScore}%` : `❌ ${data.error}`)
    setLoading(false)
    router.refresh()
  }

  const urgencyColors: Record<string, string> = {
    CRITICAL: "bg-red-500/20 text-red-600 border-red-500/50",
    HIGH: "bg-orange-500/20 text-orange-600 border-orange-500/50",
    MEDIUM: "bg-yellow-500/20 text-yellow-600 border-yellow-500/50",
    LOW: "bg-blue-500/20 text-blue-600 border-blue-500/50",
  }

  const getTrustColor = (score: number) => {
    if (score >= 80) return "text-green-600"
    if (score >= 60) return "text-yellow-600"
    if (score >= 40) return "text-orange-600"
    return "text-red-600"
  }

  const getTrustBg = (score: number) => {
    if (score >= 80) return "bg-green-500"
    if (score >= 60) return "bg-yellow-500"
    if (score >= 40) return "bg-orange-500"
    return "bg-red-500"
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">🛡️ Security Inbox</h1>
        <p className="text-gray-600 mt-1">Active security tickets and user trust management</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT PANEL */}
        <div className="lg:col-span-1 space-y-4">
          {/* Tabs */}
          <div className="flex bg-white border border-gray-200 rounded-xl p-1">
            <button
              onClick={() => setActiveTab("tickets")}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                activeTab === "tickets"
                  ? "bg-red-600 text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              🚨 Tickets ({activeTickets.length})
            </button>
            <button
              onClick={() => setActiveTab("users")}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                activeTab === "users"
                  ? "bg-blue-600 text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              👤 Users ({generalUsers.length})
            </button>
          </div>

          {/* Ticket List */}
          {activeTab === "tickets" && (
            <div className="space-y-2">
              {activeTickets.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center">
                  <p className="text-2xl mb-1">✅</p>
                  <p className="text-gray-600 text-sm">No active tickets</p>
                </div>
              ) : (
                activeTickets.map(ticket => (
                  <button
                    key={ticket.id}
                    onClick={() => selectTicket(ticket)}
                    className={`w-full text-left bg-white border rounded-2xl p-4 transition hover:border-red-500 ${
                      selectedTicket?.id === ticket.id ? "border-red-500" : "border-gray-200"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs border ${urgencyColors[ticket.urgencyLevel]}`}>
                        {ticket.urgencyLevel}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded ${
                        ticket.status === "OPEN" ? "bg-red-500/20 text-red-600" :
                        ticket.status === "UNDER_REVIEW" ? "bg-yellow-500/20 text-yellow-600" :
                        "bg-green-500/20 text-green-600"
                      }`}>
                        {ticket.status}
                      </span>
                    </div>
                    <p className="text-gray-900 font-medium text-sm">{ticket.user.name}</p>
                    <p className="text-gray-600 text-xs">{ticket.user.email}</p>
                    <p className="text-gray-500 text-xs mt-1 truncate">{ticket.triggerReason}</p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full ${getTrustBg(ticket.user.trustScore)}`}
                          style={{ width: `${ticket.user.trustScore}%` }}
                        />
                      </div>
                      <span className={`text-xs font-bold ${getTrustColor(ticket.user.trustScore)}`}>
                        {ticket.user.trustScore}%
                      </span>
                    </div>
                    {ticket.recoveryToken && (
                      <p className="text-orange-600 text-xs mt-1 font-mono">🎫 {ticket.recoveryToken}</p>
                    )}
                  </button>
                ))
              )}
            </div>
          )}

          {/* General Users List */}
          {activeTab === "users" && (
            <div className="space-y-2">
              {generalUsers.map(user => (
                <button
                  key={user.id}
                  onClick={() => selectUser(user)}
                  className={`w-full text-left bg-white border rounded-2xl p-4 transition hover:border-blue-500 ${
                    selectedUser?.id === user.id ? "border-blue-500" : "border-gray-200"
                  }`}
                >
                  <p className="text-gray-900 font-medium text-sm">{user.name}</p>
                  <p className="text-gray-600 text-xs">{user.email}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1 bg-gray-200 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full ${getTrustBg(user.trustScore)}`}
                        style={{ width: `${user.trustScore}%` }}
                      />
                    </div>
                    <span className={`text-xs font-bold ${getTrustColor(user.trustScore)}`}>
                      {user.trustScore}%
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT PANEL */}
        <div className="lg:col-span-2">
          {!selectedTicket && !selectedUser && (
            <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center">
              <p className="text-4xl mb-3">👈</p>
              <p className="text-gray-600">Select a ticket or user to view details</p>
            </div>
          )}

          {/* TICKET DETAIL VIEW */}
          {selectedTicket && (
            <div className="space-y-4">
              {message && (
                <div className={`p-3 rounded-lg text-sm ${
                  message.startsWith("✅")
                    ? "bg-green-500/10 border border-green-500/50 text-green-600"
                    : "bg-red-500/10 border border-red-500/50 text-red-600"
                }`}>
                  {message}
                </div>
              )}

              {/* Ticket Header */}
              <div className={`bg-white border rounded-2xl p-6 ${
                selectedTicket.urgencyLevel === "CRITICAL" ? "border-red-500/50" :
                selectedTicket.urgencyLevel === "HIGH" ? "border-orange-500/50" :
                "border-gray-200"
              }`}>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-1 rounded-full text-xs border font-bold ${urgencyColors[selectedTicket.urgencyLevel]}`}>
                        ⚠️ {selectedTicket.urgencyLevel}
                      </span>
                      <span className="text-gray-500 text-xs font-mono">#{selectedTicket.id.slice(-8)}</span>
                    </div>
                    <h2 className="text-xl font-bold text-gray-900">{selectedTicket.user.name}</h2>
                    <p className="text-gray-600 text-sm">{selectedTicket.user.email}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm ${
                    selectedTicket.status === "OPEN" ? "bg-red-500/20 text-red-600" :
                    selectedTicket.status === "UNDER_REVIEW" ? "bg-yellow-500/20 text-yellow-600" :
                    "bg-green-500/20 text-green-600"
                  }`}>
                    {selectedTicket.status}
                  </span>
                </div>

                {/* Incident Payload */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-gray-100 rounded-xl p-3">
                    <p className="text-gray-600 text-xs">Trust Score</p>
                    <p className={`text-2xl font-bold ${getTrustColor(selectedTicket.user.trustScore)}`}>
                      {selectedTicket.user.trustScore}%
                    </p>
                  </div>
                  <div className="bg-gray-100 rounded-xl p-3">
                    <p className="text-gray-600 text-xs">Vault Amount</p>
                    <p className="text-2xl font-bold text-yellow-600">
                      ${selectedTicket.vaultAmount?.toFixed(2) ?? "0.00"}
                    </p>
                  </div>
                  {selectedTicket.anomalousIP && (
                    <div className="bg-gray-100 rounded-xl p-3">
                      <p className="text-gray-600 text-xs">Anomalous IP</p>
                      <p className="text-red-600 text-sm font-mono">{selectedTicket.anomalousIP}</p>
                    </div>
                  )}
                  {selectedTicket.faceMatchScore !== null && (
                    <div className="bg-gray-100 rounded-xl p-3">
                      <p className="text-gray-600 text-xs">Face Match Score</p>
                      <p className={`text-sm font-bold ${(selectedTicket.faceMatchScore ?? 0) >= 70 ? "text-green-600" : "text-red-600"}`}>
                        {selectedTicket.faceMatchScore?.toFixed(0)}%
                      </p>
                    </div>
                  )}
                </div>

                <div className="bg-gray-100 rounded-lg p-3 mb-4">
                  <p className="text-gray-600 text-xs mb-1">Trigger Reason</p>
                  <p className="text-gray-900 text-sm">{selectedTicket.triggerReason}</p>
                </div>

                {/* KYC verification images — selfie live vs. ID document, side-by-side */}
                {(selectedTicket.kycSelfiePhoto || selectedTicket.kycIdPhoto) && (
                  <div className="bg-gray-100 rounded-lg p-3 mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-gray-600 text-xs">KYC Verification Images</p>
                      {selectedTicket.kycFaceMatchScore !== null && (
                        <span className={`text-xs font-bold ${(selectedTicket.kycFaceMatchScore ?? 0) >= 70 ? "text-green-600" : "text-red-600"}`}>
                          Face match: {selectedTicket.kycFaceMatchScore?.toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-gray-500 text-xs mb-1">📷 Live Selfie</p>
                        {selectedTicket.kycSelfiePhoto ? (
                          <img
                            src={toImgSrc(selectedTicket.kycSelfiePhoto)}
                            alt="Live selfie"
                            className="w-full h-40 object-cover rounded-lg border border-gray-200"
                          />
                        ) : (
                          <div className="w-full h-40 rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-gray-400 text-xs">
                            No selfie
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-gray-500 text-xs mb-1">🪪 ID Document</p>
                        {selectedTicket.kycIdPhoto ? (
                          <img
                            src={toImgSrc(selectedTicket.kycIdPhoto)}
                            alt="ID document"
                            className="w-full h-40 object-cover rounded-lg border border-gray-200"
                          />
                        ) : (
                          <div className="w-full h-40 rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-gray-400 text-xs">
                            No ID photo
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {selectedTicket.recoveryToken && (
                  <div className="bg-orange-500/10 border border-orange-500/50 rounded-lg p-3 mb-4 text-center">
                    <p className="text-gray-600 text-xs mb-1">Recovery Token</p>
                    <p className="text-orange-600 font-mono font-bold text-xl tracking-widest">
                      {selectedTicket.recoveryToken}
                    </p>
                  </div>
                )}

                {/* Review Notes */}
                {selectedTicket.status !== "RESOLVED" && selectedTicket.status !== "REJECTED" && (
                  <div className="space-y-3">
                    <textarea
                      value={reviewNotes}
                      onChange={e => setReviewNotes(e.target.value)}
                      className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 resize-none"
                      placeholder="Add review notes..."
                      rows={2}
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => handleTicketUpdate("UNDER_REVIEW")}
                        disabled={loading}
                        className="py-2 bg-yellow-600/20 hover:bg-yellow-600/40 border border-yellow-600/50 text-yellow-600 rounded-lg text-xs transition disabled:opacity-50"
                      >
                        👁️ Under Review
                      </button>
                      <button
                        onClick={() => handleRestore(selectedTicket.user.id)}
                        disabled={loading || selectedTicket.user.status !== "QUARANTINED"}
                        className="py-2 bg-green-600/20 hover:bg-green-600/40 border border-green-600/50 text-green-600 rounded-lg text-xs transition disabled:opacity-50"
                      >
                        ✅ Approve & Restore
                      </button>
                      <button
                        onClick={() => handleTicketUpdate("REJECTED")}
                        disabled={loading}
                        className="py-2 bg-red-600/20 hover:bg-red-600/40 border border-red-600/50 text-red-600 rounded-lg text-xs transition disabled:opacity-50"
                      >
                        ❌ Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Audit Log */}
              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-gray-200">
                  <h3 className="text-gray-900 font-semibold text-sm">📋 User Audit Trail</h3>
                </div>
                {loadingAudit ? (
                  <div className="p-4 text-center text-gray-600 text-sm">Loading...</div>
                ) : (
                  <div className="divide-y divide-gray-200 max-h-48 overflow-y-auto">
                    {auditLogs.map(log => (
                      <div key={log.id} className="p-3 flex items-start justify-between">
                        <div>
                          <span className={`px-1.5 py-0.5 text-xs rounded font-mono ${
                            log.severity === "CRITICAL" ? "bg-red-500/20 text-red-600" :
                            log.severity === "WARNING" ? "bg-yellow-500/20 text-yellow-600" :
                            "bg-blue-500/20 text-blue-600"
                          }`}>
                            {log.action}
                          </span>
                          <p className="text-gray-600 text-xs mt-0.5">{log.details}</p>
                          <p className="text-gray-500 text-xs">{new Date(log.createdAt).toLocaleString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* GENERAL USER VIEW */}
          {selectedUser && (
            <div className="space-y-4">
              {message && (
                <div className={`p-3 rounded-lg text-sm ${
                  message.startsWith("✅")
                    ? "bg-green-500/10 border border-green-500/50 text-green-600"
                    : "bg-red-500/10 border border-red-500/50 text-red-600"
                }`}>
                  {message}
                </div>
              )}

              <div className="bg-white border border-gray-200 rounded-2xl p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-1">{selectedUser.name}</h2>
                <p className="text-gray-600 text-sm mb-4">{selectedUser.email}</p>

                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="bg-gray-100 rounded-xl p-3 text-center">
                    <p className="text-gray-600 text-xs">Balance</p>
                    <p className="text-gray-900 font-bold">${selectedUser.accounts[0]?.balance.toFixed(2) ?? "0.00"}</p>
                  </div>
                  <div className="bg-gray-100 rounded-xl p-3 text-center">
                    <p className="text-gray-600 text-xs">Status</p>
                    <p className={`font-bold text-sm ${selectedUser.status === "ACTIVE" ? "text-green-600" : "text-red-600"}`}>
                      {selectedUser.status}
                    </p>
                  </div>
                  <div className="bg-gray-100 rounded-xl p-3 text-center">
                    <p className="text-gray-600 text-xs">Trust Score</p>
                    <p className={`font-bold ${getTrustColor(selectedUser.trustScore)}`}>{selectedUser.trustScore}%</p>
                  </div>
                </div>

                <div className="w-full bg-gray-200 rounded-full h-3 mb-4">
                  <div
                    className={`h-3 rounded-full ${getTrustBg(selectedUser.trustScore)}`}
                    style={{ width: `${selectedUser.trustScore}%` }}
                  />
                </div>

                <div className="flex gap-3">
                  <input
                    type="number"
                    value={trustOverride}
                    onChange={e => setTrustOverride(e.target.value === "" ? "" : Number(e.target.value))}
                    className="flex-1 bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
                    placeholder="Override trust score (0-100)"
                    min="0"
                    max="100"
                  />
                  <button
                    onClick={() => handleTrustOverride(selectedUser.id)}
                    disabled={loading || trustOverride === ""}
                    className="px-4 py-2 bg-orange-600/20 hover:bg-orange-600/40 border border-orange-600/50 text-orange-600 rounded-lg text-sm transition disabled:opacity-50"
                  >
                    Override
                  </button>
                </div>
              </div>

              {/* Audit Log */}
              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-gray-200">
                  <h3 className="text-gray-900 font-semibold text-sm">📋 Audit Trail</h3>
                </div>
                {loadingAudit ? (
                  <div className="p-4 text-center text-gray-600 text-sm">Loading...</div>
                ) : (
                  <div className="divide-y divide-gray-200 max-h-64 overflow-y-auto">
                    {auditLogs.map(log => (
                      <div key={log.id} className="p-3">
                        <span className={`px-1.5 py-0.5 text-xs rounded font-mono ${
                          log.severity === "CRITICAL" ? "bg-red-500/20 text-red-600" :
                          log.severity === "WARNING" ? "bg-yellow-500/20 text-yellow-600" :
                          "bg-blue-500/20 text-blue-600"
                        }`}>
                          {log.action}
                        </span>
                        <p className="text-gray-600 text-xs mt-0.5">{log.details}</p>
                        <p className="text-gray-500 text-xs">{new Date(log.createdAt).toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
