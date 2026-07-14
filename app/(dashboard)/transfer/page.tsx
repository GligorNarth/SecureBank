"use client"

import { useState } from "react"
import { useT } from "@/components/LanguageProvider"

export default function TransferPage() {
  const t = useT()
  const [toAccount, setToAccount] = useState("")
  const [amount, setAmount] = useState("")
  const [description, setDescription] = useState("")
  const [twoFactorToken, setTwoFactorToken] = useState("")
  const [loading, setLoading] = useState(false)
  const [stepUp, setStepUp] = useState<{ reason: string; riskScore: number } | null>(null)
  const [result, setResult] = useState<{
    success: boolean
    message: string
    isFlagged?: boolean
    flagReason?: string
    riskScore?: number
    blocked?: boolean
  } | null>(null)

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setResult(null)

    const res = await fetch("/api/transactions/transfer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toAccountNumber: toAccount,
        amount: parseFloat(amount),
        description,
        twoFactorToken: twoFactorToken || undefined,
      }),
    })

    const data = await res.json()

    // Step-up required
    if (res.status === 202 && data.requiresStepUp) {
      setStepUp({ reason: data.stepUpReason, riskScore: data.riskScore })
      setLoading(false)
      return
    }

    setStepUp(null)
    setResult({
      success: res.ok,
      message: data.message || data.error,
      isFlagged: data.isFlagged,
      flagReason: data.flagReason,
      riskScore: data.riskScore,
      blocked: data.blocked,
    })

    if (res.ok) {
      setToAccount("")
      setAmount("")
      setDescription("")
      setTwoFactorToken("")
    }

    setLoading(false)
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">{t("transfer.title")}</h1>
        <p className="text-gray-600 mt-1">{t("transfer.subtitle")}</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-6">

        {result && (
          <div className={`mb-6 p-4 rounded-lg border ${
            result.blocked
              ? "bg-red-500/10 border-red-500/50 text-red-600"
              : result.success
              ? result.isFlagged
                ? "bg-yellow-500/10 border-yellow-500/50 text-yellow-600"
                : "bg-green-500/10 border-green-500/50 text-green-600"
              : "bg-red-500/10 border-red-500/50 text-red-600"
          }`}>
            <p className="font-medium">{result.blocked ? "🚫 " : ""}{result.message}</p>
            {result.isFlagged && result.flagReason && (
              <p className="text-sm mt-1 opacity-80">⚠ Risk factors: {result.flagReason}</p>
            )}
            {result.riskScore !== undefined && (
              <p className="text-sm mt-1 opacity-80">Risk score: {result.riskScore}/100</p>
            )}
          </div>
        )}

        {stepUp && (
          <div className="mb-6 p-4 rounded-lg border bg-yellow-500/10 border-yellow-500/50">
            <p className="text-yellow-600 font-semibold mb-1">🔐 Step-Up Authentication Required</p>
            <p className="text-yellow-300 text-sm mb-1">{stepUp.reason}</p>
            <p className="text-yellow-300 text-xs">Risk Score: {stepUp.riskScore}/100</p>
          </div>
        )}

        <form onSubmit={handleTransfer} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Recipient Account Number
            </label>
            <input
              type="text"
              value={toAccount}
              onChange={(e) => setToAccount(e.target.value)}
              className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500 transition"
              placeholder="ACC1234567890"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Amount ($)
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500 transition"
              placeholder="0.00"
              min="0.01"
              step="0.01"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500 transition"
              placeholder="Payment for..."
            />
          </div>

          {stepUp && (
            <div className="border border-yellow-500/50 rounded-lg p-4 space-y-3">
              <p className="text-yellow-600 text-sm font-medium">
                Enter your Google Authenticator code to proceed
              </p>
              <input
                type="text"
                value={twoFactorToken}
                onChange={(e) => setTwoFactorToken(e.target.value)}
                className="w-full bg-gray-100 border border-yellow-600 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-yellow-400 transition text-center text-2xl tracking-widest"
                placeholder="000000"
                maxLength={6}
                required
              />
            </div>
          )}

          <div className="bg-gray-100 rounded-lg p-4 text-sm text-gray-600">
            <p className="font-medium text-gray-700 mb-2">🛡️ RBA Protection Active</p>
            <div className="space-y-1 text-xs">
              <p>• Transactions over $1000 require 2FA verification</p>
              <p>• New recipients require 2FA verification</p>
              <p>• Geographical impossibility detection enabled</p>
              <p>• High velocity transactions are flagged</p>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || (!!stepUp && twoFactorToken.length !== 6)}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition"
          >
            {loading ? "Processing..." : stepUp ? "Verify & Send" : "Send Money"}
          </button>
        </form>
      </div>
    </div>
  )
}
