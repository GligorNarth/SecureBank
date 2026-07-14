"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

export default function RecoveryTokenLookup() {
  const router = useRouter()
  const [token, setToken] = useState("")
  const [loading, setLoading] = useState(false)
  const [caseData, setCaseData] = useState<{
    userId: string
    userName: string
    userEmail: string
    quarantinedAmount: number
    faceMatchScore: number
    aiVerified: boolean
    selfiePhoto: string
    idPhoto: string
    reason: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [restored, setRestored] = useState(false)

  const handleLookup = async () => {
    setLoading(true)
    setError(null)
    setCaseData(null)

    const res = await fetch("/api/kyc/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recoveryToken: token }),
    })

    const data = await res.json()
    if (res.ok) {
      setCaseData(data)
    } else {
      setError(data.error)
    }
    setLoading(false)
  }

  const handleManualRestore = async () => {
    if (!caseData) return
    setRestoring(true)
    const res = await fetch("/api/admin/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: caseData.userId }),
    })
    const data = await res.json()
    if (res.ok) {
      setRestored(true)
      router.refresh()
    } else {
      setError(data.error)
    }
    setRestoring(false)
  }

  return (
    <div className="bg-white border border-orange-800 rounded-2xl p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">🎫 Recovery Token Lookup</h2>
        <p className="text-gray-600 text-sm">Enter a user recovery token to review their quarantine case</p>
      </div>

      <div className="flex gap-3">
        <input
          type="text"
          value={token}
          onChange={(e) => setToken(e.target.value.toUpperCase())}
          className="flex-1 bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-2 font-mono focus:outline-none focus:border-orange-500"
          placeholder="REC-0000-XXX"
        />
        <button
          onClick={handleLookup}
          disabled={loading || !token}
          className="px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition"
        >
          {loading ? "Looking up..." : "Lookup"}
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/50 text-red-600 p-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {restored && (
        <div className="bg-green-500/10 border border-green-500/50 text-green-600 p-3 rounded-lg text-sm">
          ✅ Account restored successfully! Funds returned to user.
        </div>
      )}

      {caseData && !restored && (
        <div className="space-y-4">
          <div className="bg-gray-100 rounded-xl p-4 space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-600 text-sm">User</span>
              <span className="text-gray-900 text-sm font-medium">{caseData.userName} ({caseData.userEmail})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600 text-sm">Quarantined Amount</span>
              <span className="text-yellow-600 text-sm font-bold">${caseData.quarantinedAmount?.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600 text-sm">AI Match Score</span>
              <span className={`text-sm font-bold ${caseData.faceMatchScore >= 70 ? "text-green-600" : "text-red-600"}`}>
                {caseData.faceMatchScore?.toFixed(0)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600 text-sm">AI Verified</span>
              <span className={`text-sm ${caseData.aiVerified ? "text-green-600" : "text-red-600"}`}>
                {caseData.aiVerified ? "✅ Yes" : "❌ No"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600 text-sm">Reason</span>
              <span className="text-red-600 text-sm">{caseData.reason}</span>
            </div>
          </div>

          {/* Side by side photos */}
          <div className="grid grid-cols-2 gap-3">
            {caseData.selfiePhoto && (
              <div>
                <p className="text-gray-600 text-xs mb-1">User Selfie</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={caseData.selfiePhoto} alt="Selfie" className="w-full rounded-lg" />
              </div>
            )}
            {caseData.idPhoto && (
              <div>
                <p className="text-gray-600 text-xs mb-1">ID Document</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={caseData.idPhoto} alt="ID" className="w-full rounded-lg" />
              </div>
            )}
          </div>

          <div className="bg-yellow-500/10 border border-yellow-500/50 rounded-lg p-3 text-sm text-yellow-600">
            ⚠️ Please verify the user's identity by reviewing both photos and speaking with the user before approving.
          </div>

          <button
            onClick={handleManualRestore}
            disabled={restoring}
            className="w-full py-3 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold rounded-xl transition"
          >
            {restoring ? "Restoring..." : "✅ Approve & Restore Funds"}
          </button>
        </div>
      )}
    </div>
  )
}
