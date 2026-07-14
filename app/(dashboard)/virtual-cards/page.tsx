"use client"

import { useState, useEffect, useCallback, useRef } from "react"

interface Card {
  id: string
  last4: string
  expiryDate: string
  createdAt: string
}

interface CVVData {
  cvv: string
  validFor: number
  last4: string
}

export default function VirtualCardsPage() {
  const [cards, setCards] = useState<Card[]>([])
  const [cvvData, setCvvData] = useState<CVVData | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [message, setMessage] = useState<{ text: string; success: boolean } | null>(null)
  const [countdown, setCountdown] = useState(0)

  // Reveal state
  const [showReveal, setShowReveal] = useState(false)
  const [revealToken, setRevealToken] = useState("")
  const [revealing, setRevealing] = useState(false)
  const [fullCardNumber, setFullCardNumber] = useState<string | null>(null)
  const [revealCountdown, setRevealCountdown] = useState(0)
  const revealTimerRef = useRef<NodeJS.Timeout | null>(null)

  const loadCards = useCallback(async () => {
    const res = await fetch("/api/cards/virtual")
    const data = await res.json()
    setCards(data.cards ?? [])
    setLoading(false)
  }, [])

  const loadCVV = useCallback(async (cardId: string) => {
    const res = await fetch(`/api/cards/virtual/cvv?cardId=${cardId}`)
    const data = await res.json()
    if (res.ok) {
      setCvvData(data)
      setCountdown(data.validFor)
    }
  }, [])

  useEffect(() => {
    loadCards()
  }, [loadCards])

  useEffect(() => {
    if (cards.length > 0) loadCVV(cards[0].id)
  }, [cards, loadCVV])

  // CVV countdown
  useEffect(() => {
    if (countdown <= 0) {
      if (cards.length > 0) loadCVV(cards[0].id)
      return
    }
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [countdown, cards, loadCVV])

  // Auto-mask card number after 30 seconds
  useEffect(() => {
    if (revealCountdown <= 0) {
      if (fullCardNumber) {
        setFullCardNumber(null)
        setShowReveal(false)
        setRevealToken("")
      }
      return
    }
    const timer = setTimeout(() => setRevealCountdown(c => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [revealCountdown, fullCardNumber])

  // Mask on page leave
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setFullCardNumber(null)
        setRevealCountdown(0)
        if (revealTimerRef.current) clearTimeout(revealTimerRef.current)
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange)
  }, [])

  const handleCreate = async () => {
    setCreating(true)
    setMessage(null)
    const res = await fetch("/api/cards/virtual", { method: "POST" })
    const data = await res.json()
    if (res.ok) {
      setMessage({ text: "✅ Virtual card created!", success: true })
      loadCards()
    } else {
      setMessage({ text: `❌ ${data.error}`, success: false })
    }
    setCreating(false)
  }

  const handleReveal = async () => {
    if (!cards[0] || !revealToken) return
    setRevealing(true)
    setMessage(null)

    const res = await fetch("/api/cards/virtual/reveal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId: cards[0].id, twoFactorToken: revealToken }),
    })

    const data = await res.json()

    if (res.ok) {
      setFullCardNumber(data.cardNumber)
      setRevealCountdown(30)
      setShowReveal(false)
      setRevealToken("")
    } else {
      setMessage({ text: `❌ ${data.error}`, success: false })
    }

    setRevealing(false)
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">💳 Virtual Cards</h1>
        <p className="text-gray-600 mt-1">
          Secure virtual cards with dynamic CVV — changes every 2 minutes
        </p>
      </div>

      <div className="bg-blue-500/10 border border-blue-500/30 rounded-2xl p-4 mb-6">
        <div className="flex items-start gap-3">
          <span className="text-2xl">🔐</span>
          <div>
            <p className="text-blue-300 font-medium text-sm">Dynamic CVV Protection</p>
            <p className="text-gray-600 text-xs mt-1">
              Unlike traditional static CVV codes, your virtual card uses a TOTP algorithm.
              The 3-digit CVV rotates every 2 minutes. Full card number requires 2FA to reveal
              and auto-masks after 30 seconds.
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

      {loading ? (
        <div className="text-center text-gray-600 py-12">Loading...</div>
      ) : cards.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
          <p className="text-4xl mb-3">💳</p>
          <p className="text-gray-900 font-medium mb-1">No virtual cards yet</p>
          <p className="text-gray-600 text-sm mb-6">Generate your first secure virtual card</p>
          <button
            onClick={handleCreate}
            disabled={creating}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold rounded-xl transition"
          >
            {creating ? "Creating..." : "Generate Virtual Card"}
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {cards.map(card => (
            <div key={card.id} className="space-y-4">
              {/* Card Visual */}
              <div className="relative bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 rounded-2xl p-6 text-white overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -translate-y-32 translate-x-32" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full translate-y-24 -translate-x-24" />

                <div className="relative">
                  <div className="flex items-center justify-between mb-8">
                    <span className="text-lg font-bold tracking-wider">SecureBank</span>
                    <span className="text-blue-200 text-sm">VIRTUAL</span>
                  </div>

                  {/* Card Number with Reveal */}
                  <div className="flex items-center justify-between mb-6">
                    <p className="text-2xl font-mono tracking-widest">
                      {fullCardNumber ?? `**** **** **** ${card.last4}`}
                    </p>
                    <button
                      onClick={() => {
                        if (fullCardNumber) {
                          setFullCardNumber(null)
                          setRevealCountdown(0)
                        } else {
                          setShowReveal(!showReveal)
                        }
                      }}
                      className="ml-3 p-2 bg-white/10 hover:bg-white/20 rounded-lg transition text-sm"
                      title={fullCardNumber ? "Hide card number" : "Reveal card number"}
                    >
                      {fullCardNumber ? "🙈" : "👁️"}
                    </button>
                  </div>

                  {/* Auto-mask countdown */}
                  {fullCardNumber && revealCountdown > 0 && (
                    <div className="mb-4 bg-white/10 rounded-lg px-3 py-1.5 flex items-center justify-between">
                      <span className="text-blue-200 text-xs">Auto-masking in</span>
                      <span className={`text-xs font-bold ${revealCountdown <= 10 ? "text-red-300" : "text-white"}`}>
                        {revealCountdown}s
                      </span>
                    </div>
                  )}

                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-blue-200 text-xs mb-1">EXPIRES</p>
                      <p className="font-mono font-bold">{card.expiryDate}</p>
                    </div>

                    {/* Dynamic CVV */}
                    <div className="text-right">
                      <p className="text-blue-200 text-xs mb-1">DYNAMIC CVV</p>
                      <div className="flex items-center gap-2">
                        <p className="font-mono font-bold text-2xl tracking-widest">
                          {cvvData?.cvv ?? "..."}
                        </p>
                        <div className="w-8 h-8 relative">
                          <svg className="w-8 h-8 -rotate-90" viewBox="0 0 32 32">
                            <circle cx="16" cy="16" r="14" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
                            <circle
                              cx="16" cy="16" r="14"
                              fill="none" stroke="white" strokeWidth="3"
                              strokeDasharray={`${2 * Math.PI * 14}`}
                              strokeDashoffset={`${2 * Math.PI * 14 * (1 - countdown / 120)}`}
                              className="transition-all duration-1000"
                            />
                          </svg>
                          <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">
                            {countdown}
                          </span>
                        </div>
                      </div>
                      <p className="text-blue-200 text-xs">changes in {countdown}s</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2FA Reveal Form */}
              {showReveal && !fullCardNumber && (
                <div className="bg-white border border-yellow-600/50 rounded-xl p-4 space-y-3">
                  <p className="text-yellow-600 text-sm font-medium">
                    🔐 Enter your 2FA code to reveal full card number
                  </p>
                  <p className="text-gray-600 text-xs">
                    For security, the full card number will be visible for 30 seconds only
                    and will auto-mask if you switch tabs.
                  </p>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={revealToken}
                      onChange={e => setRevealToken(e.target.value)}
                      className="flex-1 bg-gray-100 border border-yellow-600 text-gray-900 rounded-lg px-4 py-2 text-center text-xl font-mono tracking-widest focus:outline-none focus:border-yellow-400"
                      placeholder="000000"
                      maxLength={6}
                    />
                    <button
                      onClick={handleReveal}
                      disabled={revealing || revealToken.length !== 6}
                      className="px-4 py-2 bg-yellow-600/20 hover:bg-yellow-600/40 border border-yellow-600/50 text-yellow-600 rounded-lg text-sm transition disabled:opacity-50"
                    >
                      {revealing ? "Verifying..." : "Reveal"}
                    </button>
                  </div>
                </div>
              )}

              {/* Security Info */}
              <div className="bg-white border border-gray-200 rounded-xl p-4 grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-gray-600 text-xs">CVV Algorithm</p>
                  <p className="text-gray-900 text-sm font-medium">TOTP-SHA256</p>
                </div>
                <div>
                  <p className="text-gray-600 text-xs">Rotation Period</p>
                  <p className="text-gray-900 text-sm font-medium">2 minutes</p>
                </div>
                <div>
                  <p className="text-gray-600 text-xs">PAN Encryption</p>
                  <p className="text-gray-900 text-sm font-medium">AES-256-GCM</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
