"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

interface User {
  id: string
  name: string
  email: string
}

export default function InteractionControls({ users }: { users: User[] }) {
  const router = useRouter()
  const [selectedUserId, setSelectedUserId] = useState("")
  const [type, setType] = useState<"VOICE_CALL" | "OFFICIAL_EMAIL">("VOICE_CALL")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ text: string; success: boolean } | null>(null)
  const [activeInteractionId, setActiveInteractionId] = useState<string | null>(null)

  const handleStart = async () => {
    if (!selectedUserId) return
    setLoading(true)
    setMessage(null)

    const res = await fetch("/api/admin/interactions/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: selectedUserId, type }),
    })

    const data = await res.json()
    if (res.ok) {
      setActiveInteractionId(data.interaction.id)
      setMessage({
        text: `✅ ${type === "VOICE_CALL" ? "📞 Call" : "📧 Email"} interaction started. User can now verify this is official.`,
        success: true,
      })
      router.refresh()
    } else {
      setMessage({ text: `❌ ${data.error}`, success: false })
    }
    setLoading(false)
  }

  const handleEnd = async () => {
    if (!activeInteractionId) return
    setLoading(true)

    const res = await fetch("/api/admin/interactions/end", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ interactionId: activeInteractionId }),
    })

    const data = await res.json()
    if (res.ok) {
      setActiveInteractionId(null)
      setMessage({ text: "✅ Interaction ended.", success: true })
      router.refresh()
    } else {
      setMessage({ text: `❌ ${data.error}`, success: false })
    }
    setLoading(false)
  }

  return (
    <div className="bg-white border border-green-800 rounded-2xl p-6 space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">📞 Live Bank Interaction Manager</h2>
        <p className="text-gray-600 text-sm mt-1">
          Start an official interaction to show the user a verified banner in their dashboard
        </p>
      </div>

      <div className="bg-gray-100 rounded-xl p-4 text-xs text-gray-600 space-y-1">
        <p className="text-gray-700 font-medium mb-2">How this neutralizes Social Engineering:</p>
        <p>• When you call a user, start a VOICE_CALL interaction here</p>
        <p>• User sees a green "✅ Verified Official Call" banner in real-time</p>
        <p>• If NO banner appears → the caller is a <strong className="text-red-600">fraudster</strong></p>
        <p>• Completely eliminates Vishing and Phishing attacks</p>
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${
          message.success
            ? "bg-green-500/10 border border-green-500/50 text-green-600"
            : "bg-red-500/10 border-red-500/50 text-red-600"
        }`}>
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Select User</label>
          <select
            value={selectedUserId}
            onChange={e => setSelectedUserId(e.target.value)}
            className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
          >
            <option value="">Choose user...</option>
            {users.map(u => (
              <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Interaction Type</label>
          <select
            value={type}
            onChange={e => setType(e.target.value as "VOICE_CALL" | "OFFICIAL_EMAIL")}
            className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-500"
          >
            <option value="VOICE_CALL">📞 Voice Call (2hr window)</option>
            <option value="OFFICIAL_EMAIL">📧 Official Email (15min window)</option>
          </select>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={handleStart}
          disabled={loading || !selectedUserId || !!activeInteractionId}
          className="flex-1 py-3 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold rounded-xl transition"
        >
          {loading ? "Starting..." : "▶️ Start Official Interaction"}
        </button>

        {activeInteractionId && (
          <button
            onClick={handleEnd}
            disabled={loading}
            className="flex-1 py-3 bg-red-600/20 hover:bg-red-600/40 border border-red-600/50 text-red-600 font-semibold rounded-xl transition disabled:opacity-50"
          >
            ⏹️ End Interaction
          </button>
        )}
      </div>
    </div>
  )
}
