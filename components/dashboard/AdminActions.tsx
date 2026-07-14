"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import dynamic from "next/dynamic"

const AdminKycReview = dynamic(() => import("./AdminKycReview"), { ssr: false })

interface Props {
  userId: string
  userName: string
  status: string
  kycStatus: string | null
  trustScore?: number
}

export default function AdminActions({ userId, userName, status, kycStatus, trustScore }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [showKYC, setShowKYC] = useState(false)
  const [showTrust, setShowTrust] = useState(false)
  const [trustValue, setTrustValue] = useState<number | "">(trustScore ?? "")

  const handleQuarantine = async () => {
    if (!confirm(`Quarantine ${userName}? This will freeze their funds.`)) return
    setLoading(true)
    const res = await fetch("/api/admin/quarantine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, reason: "Manual admin quarantine" }),
    })
    const data = await res.json()
    setMessage(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`)
    setLoading(false)
    router.refresh()
  }

  const handleRestore = async () => {
    if (!confirm(`Restore ${userName} from quarantine?`)) return
    setLoading(true)
    const res = await fetch("/api/admin/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    })
    const data = await res.json()
    if (res.ok) {
      setMessage(`✅ Restored $${data.restoredAmount}.`)
    } else {
      setMessage(`❌ ${data.error}`)
    }
    setLoading(false)
    router.refresh()
  }

  const handleTrustOverride = async () => {
    if (trustValue === "") return
    setLoading(true)
    setMessage(null)
    const res = await fetch("/api/admin/trust-score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, manualScore: Number(trustValue) }),
    })
    const data = await res.json()
    setMessage(res.ok ? `✅ Trust score setat la ${data.trustScore}%` : `❌ ${data.error}`)
    setLoading(false)
    if (res.ok) { setShowTrust(false); router.refresh() }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2 flex-wrap justify-end">
        {status !== "QUARANTINED" && (
          <button
            onClick={handleQuarantine}
            disabled={loading}
            className="px-3 py-1 bg-red-600/20 hover:bg-red-600/40 border border-red-600/50 text-red-600 text-xs rounded-lg transition disabled:opacity-50"
          >
            🔒 Quarantine
          </button>
        )}
        {status === "QUARANTINED" && kycStatus !== "PASSED" && (
          <button
            onClick={() => setShowKYC(!showKYC)}
            disabled={loading}
            className="px-3 py-1 bg-blue-600/20 hover:bg-blue-600/40 border border-blue-600/50 text-blue-600 text-xs rounded-lg transition disabled:opacity-50"
          >
            🪪 KYC Verify
          </button>
        )}
        {status === "QUARANTINED" && kycStatus === "PASSED" && (
          <button
            onClick={handleRestore}
            disabled={loading}
            className="px-3 py-1 bg-green-600/20 hover:bg-green-600/40 border border-green-600/50 text-green-600 text-xs rounded-lg transition disabled:opacity-50"
          >
            ✅ Restore Account
          </button>
        )}
        <button
          onClick={() => setShowTrust(!showTrust)}
          disabled={loading}
          className="px-3 py-1 bg-orange-600/20 hover:bg-orange-600/40 border border-orange-600/50 text-orange-600 text-xs rounded-lg transition disabled:opacity-50"
        >
          🎚️ Trust Score
        </button>
      </div>

      {showTrust && (
        <div className="flex items-center gap-2 mt-1">
          <input
            type="number"
            min={0}
            max={100}
            value={trustValue}
            onChange={e => setTrustValue(e.target.value === "" ? "" : Number(e.target.value))}
            placeholder="0–100"
            className="w-20 bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-orange-500"
          />
          <button
            onClick={handleTrustOverride}
            disabled={loading || trustValue === ""}
            className="px-3 py-1 bg-orange-600/20 hover:bg-orange-600/40 border border-orange-600/50 text-orange-600 text-xs rounded-lg transition disabled:opacity-50"
          >
            Set
          </button>
        </div>
      )}

      {message && (
        <p className="text-xs text-gray-700 max-w-xs text-right">{message}</p>
      )}

      {showKYC && (
        <div className="w-full mt-2">
          <AdminKycReview
            userId={userId}
            userName={userName}
            onRestored={() => { setShowKYC(false); router.refresh() }}
          />
        </div>
      )}
    </div>
  )
}
