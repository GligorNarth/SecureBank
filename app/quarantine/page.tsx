"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import dynamic from "next/dynamic"
import type { KycResult, KycTicketInfo } from "@/components/dashboard/SelfServiceKYC"

const SelfServiceKYC = dynamic(() => import("@/components/dashboard/SelfServiceKYC"), { ssr: false })

export default function QuarantinePage() {
  const router = useRouter()
  const [vaultAmount, setVaultAmount] = useState<number>(0)
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null)
  const [ticket, setTicket] = useState<KycTicketInfo | null>(null)
  const [showKYC, setShowKYC] = useState(false)
  const [restored, setRestored] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/kyc/status")
      .then(r => r.json())
      .then(data => {
        if (!data.isQuarantined) {
          router.push("/dashboard")
          return
        }
        setVaultAmount(data.quarantinedAmount)
        if (data.recoveryToken) setRecoveryToken(data.recoveryToken)
        if (data.ticket) setTicket(data.ticket)
        setLoading(false)
      })
  }, [router])

  const handleVerified = (result: KycResult) => {
    if (result.autoRestored) {
      setRestored(true)
      setTimeout(() => router.push(result.redirect ?? "/dashboard"), 2000)
    } else {
      setRecoveryToken(result.recoveryToken)
      if (result.ticket) setTicket(result.ticket)
      setShowKYC(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (restored) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="text-6xl">✅</div>
          <h1 className="text-3xl font-bold text-green-600">Identity Verified!</h1>
          <p className="text-gray-700">Your account has been restored and your funds have been returned.</p>
          <p className="text-gray-600 text-sm">Redirecting to dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full space-y-6">

        <div className="bg-yellow-500/10 border border-yellow-500/50 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <span className="text-4xl">🔒</span>
            <div>
              <h1 className="text-xl font-bold text-yellow-600 mb-2">Account Security Hold</h1>
              <p className="text-gray-700 text-sm leading-relaxed">
                Activity dynamic anomalies detected. For your safety, your funds have been
                automatically secured in an isolated emergency vault. You will receive
                <strong className="text-gray-900"> 100% of your funds</strong> back immediately
                upon identity verification. Please follow the steps below to restore your access.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Secured in vault</p>
              <p className="text-4xl font-bold text-gray-900 mt-1">${vaultAmount.toFixed(2)}</p>
            </div>
            <div className="w-16 h-16 bg-yellow-500/20 rounded-full flex items-center justify-center text-3xl">🏦</div>
          </div>
        </div>

        {recoveryToken && !showKYC && (
          <div className="bg-white border border-orange-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-orange-600">📋 Manual Recovery Required</h2>
            <p className="text-gray-700 text-sm">
              Automatic verification was unsuccessful. Please contact our support team with your recovery token:
            </p>
            <div className="bg-gray-100 rounded-xl p-4 text-center">
              <p className="text-gray-600 text-xs mb-1">Your Recovery Token</p>
              <p className="text-3xl font-mono font-bold text-orange-600 tracking-widest">{recoveryToken}</p>
            </div>
            {ticket && (
              <div className="bg-red-500/10 border border-red-500/40 rounded-lg p-4 text-sm">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium text-gray-900">🎫 Tichet de securitate creat</p>
                  <span className="px-2 py-0.5 rounded-full text-xs bg-red-500/20 text-red-600 border border-red-500/50">
                    {ticket.urgencyLevel} · {ticket.status}
                  </span>
                </div>
                <p className="text-gray-600 text-xs">ID tichet: <span className="font-mono">#{ticket.id.slice(-8)}</span></p>
                <p className="text-gray-600 text-xs">Deschis: {new Date(ticket.createdAt).toLocaleString()}</p>
                <p className="text-gray-700 text-xs mt-2">
                  Cererea ta a fost rutată automat către un administrator, care îți va analiza manual identitatea.
                </p>
              </div>
            )}
            <div className="bg-gray-100 rounded-lg p-4 text-sm text-gray-600 space-y-1">
              <p className="font-medium text-gray-900">Next steps:</p>
              <p>1. Contact SecureBank support via phone or chat</p>
              <p>2. Provide your token: <strong className="text-orange-600">{recoveryToken}</strong></p>
              <p>3. A bank representative will verify your identity</p>
              <p>4. Your funds will be restored within 24 hours</p>
            </div>
            <button
              onClick={() => { setRecoveryToken(null); setShowKYC(true) }}
              className="w-full px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded-lg text-sm transition"
            >
              Try Verification Again
            </button>
          </div>
        )}

        {!recoveryToken && !showKYC && (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">🔐 Verify Your Identity</h2>
            <p className="text-gray-600 text-sm">
              Our AI will compare your live selfie with your ID document to verify your identity instantly.
            </p>
            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex items-center gap-2"><span className="text-green-600">✓</span><span>Takes less than 2 minutes</span></div>
              <div className="flex items-center gap-2"><span className="text-green-600">✓</span><span>100% of funds returned instantly on success</span></div>
              <div className="flex items-center gap-2"><span className="text-green-600">✓</span><span>Runs locally — no data sent to external servers</span></div>
            </div>
            <button
              onClick={() => setShowKYC(true)}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition"
            >
              Start Identity Verification
            </button>
          </div>
        )}

        {showKYC && <SelfServiceKYC onComplete={handleVerified} />}
      </div>
    </div>
  )
}
