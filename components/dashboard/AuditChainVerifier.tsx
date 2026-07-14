"use client"

import { useState } from "react"

interface VerifyResult {
  valid: boolean
  totalLogs: number
  verifiedLogs: number
  firstBreakAt: string | null
  brokenLogId: string | null
  message: string
}

export default function AuditChainVerifier() {
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [loading, setLoading] = useState(false)

  const handleVerify = async () => {
    setLoading(true)
    const res = await fetch("/api/admin/audit/verify-integrity")
    const data = await res.json()
    setResult(data)
    setLoading(false)
  }

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">⛓️ Cryptographic Audit Chain</h2>
        <p className="text-gray-600 text-sm mt-1">
          Verify that no audit logs have been tampered with or deleted using SHA-256 hash chaining
        </p>
      </div>

      <div className="bg-gray-100 rounded-xl p-4 text-xs text-gray-600 space-y-1">
        <p className="text-gray-700 font-medium mb-2">How it works:</p>
        <p>• Each log entry contains the SHA-256 hash of the previous entry</p>
        <p>• If any log is modified or deleted, the chain breaks</p>
        <p>• Verification re-computes all hashes and compares them</p>
        <p>• A broken chain instantly alerts of insider tampering</p>
      </div>

      <button
        onClick={handleVerify}
        disabled={loading}
        className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-xl transition"
      >
        {loading ? "Verifying chain..." : "🔍 Verify Audit Chain Integrity"}
      </button>

      {result && (
        <div className={`p-4 rounded-xl border ${
          result.valid
            ? "bg-green-500/10 border-green-500/50"
            : "bg-red-500/10 border-red-500/50"
        }`}>
          <p className={`font-semibold mb-3 ${result.valid ? "text-green-600" : "text-red-600"}`}>
            {result.valid ? "✅ Chain Intact" : "🚨 Chain Compromised!"}
          </p>
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div className="bg-gray-100 rounded-lg p-3 text-center">
              <p className="text-gray-600 text-xs">Total Logs</p>
              <p className="text-gray-900 font-bold text-xl">{result.totalLogs}</p>
            </div>
            <div className="bg-gray-100 rounded-lg p-3 text-center">
              <p className="text-gray-600 text-xs">Verified</p>
              <p className={`font-bold text-xl ${result.valid ? "text-green-600" : "text-red-600"}`}>
                {result.verifiedLogs}
              </p>
            </div>
          </div>
          <p className={`text-sm ${result.valid ? "text-green-300" : "text-red-300"}`}>
            {result.message}
          </p>
          {result.brokenLogId && (
            <div className="mt-3 bg-red-900/30 rounded-lg p-3">
              <p className="text-red-600 text-xs font-medium">Broken at:</p>
              <p className="text-red-300 text-xs font-mono">{result.brokenLogId}</p>
              <p className="text-red-600 text-xs">{result.firstBreakAt}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
