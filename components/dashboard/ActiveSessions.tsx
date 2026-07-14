"use client"

import { useState, useEffect } from "react"

interface Session {
  id: string
  ipAddress: string | null
  userAgent: string | null
  location: string | null
  createdAt: string
  lastUsedAt: string
}

function parseDevice(userAgent: string | null): { browser: string; os: string; icon: string } {
  if (!userAgent) return { browser: "Unknown", os: "Unknown", icon: "💻" }

  let browser = "Unknown"
  let os = "Unknown"
  let icon = "💻"

  if (userAgent.includes("Chrome")) browser = "Chrome"
  else if (userAgent.includes("Firefox")) browser = "Firefox"
  else if (userAgent.includes("Safari")) browser = "Safari"
  else if (userAgent.includes("Edge")) browser = "Edge"

  if (userAgent.includes("Windows")) { os = "Windows"; icon = "🖥️" }
  else if (userAgent.includes("Mac")) { os = "macOS"; icon = "🍎" }
  else if (userAgent.includes("Linux")) { os = "Linux"; icon = "🐧" }
  else if (userAgent.includes("Android")) { os = "Android"; icon = "📱" }
  else if (userAgent.includes("iPhone") || userAgent.includes("iPad")) { os = "iOS"; icon = "📱" }

  return { browser, os, icon }
}

function timeAgo(date: string): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000)
  if (seconds < 60) return "Just now"
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

export default function ActiveSessions() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)
  const [revoking, setRevoking] = useState<string | null>(null)
  const [message, setMessage] = useState<{ text: string; success: boolean } | null>(null)

  useEffect(() => {
    loadSessions()
  }, [])

  const loadSessions = async () => {
    setLoading(true)
    const res = await fetch("/api/sessions/list")
    const data = await res.json()
    setSessions(data.sessions ?? [])
    setLoading(false)
  }

  const handleRevoke = async (sessionId: string) => {
    setRevoking(sessionId)
    const res = await fetch("/api/sessions/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    })
    const data = await res.json()
    if (res.ok) {
      setMessage({ text: "✅ Session revoked", success: true })
      loadSessions()
    } else {
      setMessage({ text: `❌ ${data.error}`, success: false })
    }
    setRevoking(null)
  }

  const handleRevokeAll = async () => {
    if (!confirm("Revoke ALL active sessions? You will need to log in again on all devices.")) return
    setRevoking("all")
    const res = await fetch("/api/sessions/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revokeAll: true }),
    })
    const data = await res.json()
    if (res.ok) {
      setMessage({ text: "✅ All sessions revoked", success: true })
      loadSessions()
    } else {
      setMessage({ text: `❌ ${data.error}`, success: false })
    }
    setRevoking(null)
  }

  return (
    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
      <div className="p-6 border-b border-gray-200 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Active Sessions</h2>
          <p className="text-gray-600 text-sm mt-0.5">Devices currently logged into your account</p>
        </div>
        {sessions.length > 1 && (
          <button
            onClick={handleRevokeAll}
            disabled={revoking === "all"}
            className="px-4 py-2 bg-red-600/20 hover:bg-red-600/40 border border-red-600/50 text-red-600 text-sm rounded-lg transition disabled:opacity-50"
          >
            {revoking === "all" ? "Revoking..." : "🚪 Logout All Devices"}
          </button>
        )}
      </div>

      {message && (
        <div className={`mx-6 mt-4 p-3 rounded-lg text-sm ${
          message.success
            ? "bg-green-500/10 border border-green-500/50 text-green-600"
            : "bg-red-500/10 border border-red-500/50 text-red-600"
        }`}>
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="p-6 text-center text-gray-600 text-sm">Loading sessions...</div>
      ) : sessions.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-4xl mb-2">🔒</p>
          <p className="text-gray-600 text-sm">No active sessions found</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-200">
          {sessions.map((s, index) => {
            const device = parseDevice(s.userAgent)
            return (
              <div key={s.id} className="p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center text-2xl">
                    {device.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-gray-900 font-medium text-sm">
                        {device.browser} on {device.os}
                      </p>
                      {index === 0 && (
                        <span className="px-2 py-0.5 bg-green-500/20 text-green-600 text-xs rounded-full">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-gray-600 text-xs mt-0.5">
                      IP: {s.ipAddress ?? "unknown"}
                    </p>
                    <p className="text-gray-500 text-xs">
                      Last active: {timeAgo(s.lastUsedAt)} · 
                      First seen: {new Date(s.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                {index !== 0 && (
                  <button
                    onClick={() => handleRevoke(s.id)}
                    disabled={revoking === s.id}
                    className="px-3 py-1.5 bg-red-600/20 hover:bg-red-600/40 border border-red-600/50 text-red-600 text-xs rounded-lg transition disabled:opacity-50"
                  >
                    {revoking === s.id ? "Revoking..." : "Revoke"}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
