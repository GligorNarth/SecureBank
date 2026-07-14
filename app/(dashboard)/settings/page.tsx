"use client"

import { useState } from "react"
import { useSession } from "next-auth/react"
import Image from "next/image"
import ActiveSessions from "@/components/dashboard/ActiveSessions"

export default function SettingsPage() {
  const { data: session, update } = useSession()
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [token, setToken] = useState("")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ text: string; success: boolean } | null>(null)

  const handleSetup2FA = async () => {
    setLoading(true)
    setMessage(null)
    const res = await fetch("/api/2fa/setup", { method: "POST" })
    const data = await res.json()
    if (res.ok) {
      setQrCode(data.qrCode)
      setSecret(data.secret)
    } else {
      setMessage({ text: data.error, success: false })
    }
    setLoading(false)
  }

  const handleVerify2FA = async () => {
    setLoading(true)
    setMessage(null)
    const res = await fetch("/api/2fa/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
    const data = await res.json()
    if (res.ok) {
      setMessage({ text: "2FA enabled successfully!", success: true })
      setQrCode(null)
      setSecret(null)
      setToken("")
      await update({ twoFactorEnabled: true })
    } else {
      setMessage({ text: data.error, success: false })
    }
    setLoading(false)
  }

  const handleDisable2FA = async () => {
    setLoading(true)
    setMessage(null)
    const res = await fetch("/api/2fa/disable", { method: "POST" })
    const data = await res.json()
    if (res.ok) {
      setMessage({ text: "2FA disabled.", success: true })
      await update({ twoFactorEnabled: false })
    } else {
      setMessage({ text: data.error, success: false })
    }
    setLoading(false)
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Security Settings</h1>
        <p className="text-gray-600 mt-1">Manage your account security</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Two-Factor Authentication
            </h2>
            <p className="text-gray-600 text-sm mt-1">
              Add an extra layer of security to your account
            </p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
            session?.user?.twoFactorEnabled
              ? "bg-green-500/20 text-green-600"
              : "bg-yellow-500/20 text-yellow-600"
          }`}>
            {session?.user?.twoFactorEnabled ? "Enabled" : "Disabled"}
          </span>
        </div>

        {message && (
          <div className={`mb-6 p-4 rounded-lg border ${
            message.success
              ? "bg-green-500/10 border-green-500/50 text-green-600"
              : "bg-red-500/10 border-red-500/50 text-red-600"
          }`}>
            {message.text}
          </div>
        )}

        {!qrCode && !session?.user?.twoFactorEnabled && (
          <button
            onClick={handleSetup2FA}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition"
          >
            {loading ? "Setting up..." : "Enable 2FA"}
          </button>
        )}

        {qrCode && (
          <div className="space-y-6">
            <div>
              <p className="text-gray-700 text-sm mb-4">
                1. Download Google Authenticator or Authy on your phone
              </p>
              <p className="text-gray-700 text-sm mb-4">
                2. Scan this QR code with the app
              </p>
              <div className="flex justify-center bg-white p-4 rounded-xl w-fit mx-auto">
                <Image src={qrCode} alt="QR Code" width={200} height={200} />
              </div>
            </div>

            {secret && (
              <div className="bg-gray-100 rounded-lg p-4">
                <p className="text-gray-600 text-xs mb-1">Manual entry code:</p>
                <p className="text-gray-900 font-mono text-sm break-all">{secret}</p>
              </div>
            )}

            <div>
              <p className="text-gray-700 text-sm mb-3">
                3. Enter the 6-digit code from the app
              </p>
              <input
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500 transition text-center text-2xl tracking-widest"
                placeholder="000000"
                maxLength={6}
              />
            </div>

            <button
              onClick={handleVerify2FA}
              disabled={loading || token.length !== 6}
              className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition"
            >
              {loading ? "Verifying..." : "Verify & Enable"}
            </button>
          </div>
        )}

        {session?.user?.twoFactorEnabled && !qrCode && (
          <button
            onClick={handleDisable2FA}
            disabled={loading}
            className="w-full bg-red-600/20 hover:bg-red-600/30 border border-red-600/50 disabled:opacity-50 text-red-600 font-semibold py-3 rounded-lg transition"
          >
            {loading ? "Disabling..." : "Disable 2FA"}
          </button>
        )}
      </div>
      <ActiveSessions />
    </div>
  )
}
