"use client"

import { useState, useEffect } from "react"

interface InteractionStatus {
  inActiveCall: boolean
  emailVerified: boolean
  activeCall: {
    id: string
    adminName: string
    startedAt: string
    expiresAt: string
  } | null
  activeEmail: {
    id: string
    adminName: string
    sentAt: string
    expiresAt: string
  } | null
  message: string | null
}

export default function LiveInteractionIndicator() {
  const [status, setStatus] = useState<InteractionStatus | null>(null)
  const [loading, setLoading] = useState(true)

  const checkStatus = async () => {
    try {
      const res = await fetch("/api/user/interactions")
      const data = await res.json()
      setStatus(data)
    } catch (error) {
      console.error("Failed to check interaction status:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    checkStatus()
    // Poll every 30 seconds
    const interval = setInterval(checkStatus, 30000)
    return () => clearInterval(interval)
  }, [])

  if (loading || !status) return null

  // No active interaction — show warning banner
  if (!status.inActiveCall && !status.emailVerified) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 bg-gray-500 rounded-full" />
          <div className="flex-1">
            <p className="text-gray-700 text-sm font-medium">
              No active bank interaction
            </p>
            <p className="text-gray-500 text-xs mt-0.5">
              🛡️ If anyone is calling or emailing claiming to be SecureBank —{" "}
              <strong className="text-red-600">it is a fraudster!</strong>{" "}
              Real bank agents only contact you through verified sessions shown here.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3 mb-6">
      {/* Active Call Banner */}
      {status.inActiveCall && status.activeCall && (
        <div className="bg-green-500/10 border border-green-500/50 rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <div className="relative mt-1">
              <div className="w-3 h-3 bg-green-400 rounded-full" />
              <div className="absolute inset-0 w-3 h-3 bg-green-400 rounded-full animate-ping opacity-75" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <p className="text-green-600 font-semibold text-sm">
                  ✅ Verified Official Call In Progress
                </p>
                <span className="text-green-300 text-xs bg-green-500/20 px-2 py-0.5 rounded-full">
                  LIVE
                </span>
              </div>
              <p className="text-gray-700 text-sm mt-1">
                You are currently in an official call with{" "}
                <strong className="text-gray-900">{status.activeCall.adminName}</strong>,
                a verified SecureBank agent.
              </p>
              <div className="mt-2 flex items-center gap-4 text-xs text-gray-600">
                <span>Started: {new Date(status.activeCall.startedAt).toLocaleTimeString()}</span>
                <span>Expires: {new Date(status.activeCall.expiresAt).toLocaleTimeString()}</span>
              </div>
              <div className="mt-3 bg-green-500/10 border border-green-500/30 rounded-lg p-3">
                <p className="text-green-300 text-xs font-medium mb-1">🔐 Security reminder:</p>
                <p className="text-gray-600 text-xs">
                  Even verified agents will <strong className="text-gray-900">never</strong> ask
                  for your password, 2FA code, or request you to transfer money.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Email Banner */}
      {status.emailVerified && status.activeEmail && (
        <div className="bg-blue-500/10 border border-blue-500/50 rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <div className="relative mt-1">
              <div className="w-3 h-3 bg-blue-400 rounded-full" />
              <div className="absolute inset-0 w-3 h-3 bg-blue-400 rounded-full animate-ping opacity-75" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <p className="text-blue-600 font-semibold text-sm">
                  ✅ Verified Official Email Sent
                </p>
                <span className="text-blue-300 text-xs bg-blue-500/20 px-2 py-0.5 rounded-full">
                  RECENT
                </span>
              </div>
              <p className="text-gray-700 text-sm mt-1">
                An official security email was sent to you by{" "}
                <strong className="text-gray-900">{status.activeEmail.adminName}</strong>{" "}
                at {new Date(status.activeEmail.sentAt).toLocaleTimeString()}.
              </p>
              <div className="mt-2 text-xs text-gray-600">
                <span>Valid until: {new Date(status.activeEmail.expiresAt).toLocaleTimeString()}</span>
              </div>
              <div className="mt-3 bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                <p className="text-blue-300 text-xs font-medium mb-1">🔐 Security reminder:</p>
                <p className="text-gray-600 text-xs">
                  Official emails will <strong className="text-gray-900">never</strong> contain
                  links asking you to enter your password or transfer funds.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
