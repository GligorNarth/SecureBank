"use client"

import { useState, useEffect } from "react"

interface Beneficiary {
  id: string
  name: string
  accountNumber: string
  createdAt: string
}

export default function TrustedCirclesPage() {
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState("")
  const [accountNumber, setAccountNumber] = useState("")
  const [twoFactorToken, setTwoFactorToken] = useState("")
  const [requiresStepUp, setRequiresStepUp] = useState(false)
  const [adding, setAdding] = useState(false)
  const [message, setMessage] = useState<{ text: string; success: boolean } | null>(null)

  useEffect(() => {
    loadBeneficiaries()
  }, [])

  const loadBeneficiaries = async () => {
    const res = await fetch("/api/beneficiaries/list")
    const data = await res.json()
    setBeneficiaries(data.beneficiaries ?? [])
    setLoading(false)
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setAdding(true)
    setMessage(null)

    const res = await fetch("/api/beneficiaries/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountNumber,
        name,
        twoFactorToken: twoFactorToken || undefined,
      }),
    })

    const data = await res.json()

    if (res.status === 202 && data.requiresStepUp) {
      setRequiresStepUp(true)
      setAdding(false)
      return
    }

    if (res.ok) {
      setMessage({ text: `✅ ${name} added to your trusted circle!`, success: true })
      setName("")
      setAccountNumber("")
      setTwoFactorToken("")
      setRequiresStepUp(false)
      loadBeneficiaries()
    } else {
      setMessage({ text: `❌ ${data.error}`, success: false })
    }

    setAdding(false)
  }

  const handleRemove = async (id: string, benefName: string) => {
    if (!confirm(`Remove ${benefName} from your trusted circle?`)) return

    const res = await fetch("/api/beneficiaries/remove", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    })

    if (res.ok) {
      setMessage({ text: `✅ ${benefName} removed from trusted circle`, success: true })
      loadBeneficiaries()
    }
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">🤝 Trusted Circles</h1>
        <p className="text-gray-600 mt-1">
          Save trusted accounts to skip step-up 2FA on future transfers
        </p>
      </div>

      {/* Info Banner */}
      <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-4 mb-6">
        <div className="flex items-start gap-3">
          <span className="text-2xl">🛡️</span>
          <div>
            <p className="text-blue-300 font-medium text-sm">How Trusted Circles work</p>
            <p className="text-gray-600 text-xs mt-1">
              Transfers to trusted accounts skip the "New beneficiary" 2FA check.
              High-value transfers (over $1000) still require 2FA regardless.
              Adding a new trusted account requires your 2FA code for security.
            </p>
          </div>
        </div>
      </div>

      {message && (
        <div className={`mb-6 p-4 rounded-lg border text-sm ${
          message.success
            ? "bg-green-500/10 border-green-500/50 text-green-600"
            : "bg-red-500/10 border-red-500/50 text-red-600"
        }`}>
          {message.text}
        </div>
      )}

      {/* Add Form */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Add Trusted Account</h2>
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Nickname
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500 transition"
                placeholder="e.g. Mom, Landlord..."
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Account Number
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={e => setAccountNumber(e.target.value)}
                className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500 transition"
                placeholder="ACC1234567890"
                required
              />
            </div>
          </div>

          {requiresStepUp && (
            <div className="border border-yellow-500/50 rounded-lg p-4 space-y-3">
              <p className="text-yellow-600 text-sm font-medium">
                🔐 2FA Required to add trusted account
              </p>
              <input
                type="text"
                value={twoFactorToken}
                onChange={e => setTwoFactorToken(e.target.value)}
                className="w-full bg-gray-100 border border-yellow-600 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-yellow-400 transition text-center text-2xl tracking-widest"
                placeholder="000000"
                maxLength={6}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={adding || (requiresStepUp && twoFactorToken.length !== 6)}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition"
          >
            {adding ? "Adding..." : requiresStepUp ? "Verify & Add" : "Add to Trusted Circle"}
          </button>
        </form>
      </div>

      {/* Beneficiaries List */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Your Trusted Circle</h2>
          <span className="text-gray-600 text-sm">{beneficiaries.length} accounts</span>
        </div>

        {loading ? (
          <div className="p-6 text-center text-gray-600 text-sm">Loading...</div>
        ) : beneficiaries.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-4xl mb-3">🤝</p>
            <p className="text-gray-600 text-sm">No trusted accounts yet</p>
            <p className="text-gray-500 text-xs mt-1">Add accounts you frequently transfer to</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {beneficiaries.map(b => (
              <div key={b.id} className="p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center text-lg">
                    🤝
                  </div>
                  <div>
                    <p className="text-gray-900 font-medium">{b.name}</p>
                    <p className="text-gray-600 text-sm font-mono">{b.accountNumber}</p>
                    <p className="text-gray-500 text-xs mt-0.5">
                      Added {new Date(b.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2 py-1 bg-green-500/20 text-green-600 text-xs rounded-full">
                    ✓ Trusted
                  </span>
                  <button
                    onClick={() => handleRemove(b.id, b.name)}
                    className="px-3 py-1 bg-red-600/20 hover:bg-red-600/40 border border-red-600/50 text-red-600 text-xs rounded-lg transition"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
