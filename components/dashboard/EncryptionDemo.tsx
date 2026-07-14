"use client"

import { useState } from "react"

export default function EncryptionDemo() {
  const [plaintext, setPlaintext] = useState("")
  const [result, setResult] = useState<{
    original: string
    encrypted: string
    decrypted: string
    hashed: string
    algorithm: string
    keyLength: string
    verified: boolean
  } | null>(null)
  const [loading, setLoading] = useState(false)

  const handleEncrypt = async () => {
    if (!plaintext) return
    setLoading(true)
    const res = await fetch("/api/security/encrypt-test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plaintext }),
    })
    const data = await res.json()
    setResult(data)
    setLoading(false)
  }

  return (
    <div className="bg-white border border-blue-800 rounded-2xl p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-1">
        🔐 AES-256-GCM Encryption Demo
      </h2>
      <p className="text-gray-600 text-sm mb-4">
        Test how sensitive data is encrypted before storage
      </p>

      <div className="flex gap-3 mb-4">
        <input
          type="text"
          value={plaintext}
          onChange={(e) => setPlaintext(e.target.value)}
          className="flex-1 bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-2 focus:outline-none focus:border-blue-500"
          placeholder="e.g. ACC1234567890 or sensitive data..."
        />
        <button
          onClick={handleEncrypt}
          disabled={loading || !plaintext}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition"
        >
          {loading ? "Encrypting..." : "Encrypt"}
        </button>
      </div>

      {result && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2 py-1 rounded text-xs font-medium ${result.verified ? "bg-green-500/20 text-green-600" : "bg-red-500/20 text-red-600"}`}>
              {result.verified ? "✓ Verified" : "✗ Failed"}
            </span>
            <span className="text-gray-600 text-xs">{result.algorithm} · {result.keyLength}</span>
          </div>

          <div className="bg-gray-100 rounded-lg p-3">
            <p className="text-gray-600 text-xs mb-1">Original</p>
            <p className="text-gray-900 font-mono text-sm">{result.original}</p>
          </div>

          <div className="bg-gray-100 rounded-lg p-3">
            <p className="text-gray-600 text-xs mb-1">Encrypted (stored in DB)</p>
            <p className="text-green-600 font-mono text-xs break-all">{result.encrypted}</p>
          </div>

          <div className="bg-gray-100 rounded-lg p-3">
            <p className="text-gray-600 text-xs mb-1">Decrypted (what app sees)</p>
            <p className="text-blue-600 font-mono text-sm">{result.decrypted}</p>
          </div>

          <div className="bg-gray-100 rounded-lg p-3">
            <p className="text-gray-600 text-xs mb-1">SHA-256 Hash (for search)</p>
            <p className="text-yellow-600 font-mono text-xs break-all">{result.hashed}</p>
          </div>
        </div>
      )}
    </div>
  )
}
