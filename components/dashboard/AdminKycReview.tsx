"use client"

// Vizualizarea „KYC Verify" din panoul admin: preia tichetul de securitate al utilizatorului și pozele de
// verificare trimise de acesta (selfie live + act de identitate) și le afișează alăturat (side-by-side),
// cu scorul de potrivire și acțiunea „Approve & Restore".
import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"

interface TicketInfo {
  id: string
  status: string
  urgencyLevel: string
  triggerReason: string
  faceMatchScore: number | null
  recoveryToken: string | null
  createdAt: string
}

interface KycData {
  ticket: TicketInfo | null
  selfiePhoto: string | null
  idPhoto: string | null
  faceMatchScore: number | null
  vaultAmount: number | null
  aiVerified: boolean
}

function toImgSrc(b64: string): string {
  return b64.startsWith("data:") ? b64 : `data:image/jpeg;base64,${b64}`
}

interface Props {
  userId: string
  userName: string
  onRestored?: () => void
}

export default function AdminKycReview({ userId, userName, onRestored }: Props) {
  const router = useRouter()
  const [data, setData] = useState<KycData | null>(null)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/admin/kyc?userId=${userId}`)
    const d = await res.json()
    if (res.ok) setData(d)
    else setMessage(`❌ ${d.error}`)
    setLoading(false)
  }, [userId])

  useEffect(() => { load() }, [load])

  const handleRestore = async () => {
    setActing(true)
    setMessage(null)
    const res = await fetch("/api/admin/restore", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    })
    const d = await res.json()
    if (res.ok) {
      setMessage(`✅ Cont restaurat. $${d.restoredAmount?.toFixed?.(2) ?? d.restoredAmount} returnați.`)
      onRestored?.()
      router.refresh()
    } else {
      setMessage(`❌ ${d.error}`)
    }
    setActing(false)
  }

  const score = data?.faceMatchScore ?? data?.ticket?.faceMatchScore ?? null

  return (
    <div className="bg-white border border-blue-800 rounded-2xl p-5 space-y-4 text-left">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">🪪 Verificare KYC — {userName}</h3>
        <p className="text-gray-600 text-xs">Analizează pozele trimise de utilizator și aprobă restaurarea.</p>
      </div>

      {loading ? (
        <div className="flex items-center gap-3 text-blue-600">
          <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm">Se încarcă datele KYC...</span>
        </div>
      ) : !data ? (
        <p className="text-gray-600 text-sm">{message ?? "Nu există date KYC pentru acest utilizator."}</p>
      ) : (
        <>
          {/* Detaliile tichetului */}
          {data.ticket ? (
            <div className="bg-gray-100 rounded-lg p-3 text-sm">
              <div className="flex items-center justify-between mb-1">
                <span className="font-medium text-gray-900">🎫 Tichet #{data.ticket.id.slice(-8)}</span>
                <span className="px-2 py-0.5 rounded-full text-xs bg-red-500/20 text-red-600 border border-red-500/50">
                  {data.ticket.urgencyLevel} · {data.ticket.status}
                </span>
              </div>
              <p className="text-gray-600 text-xs">{data.ticket.triggerReason}</p>
              {data.ticket.recoveryToken && (
                <p className="text-orange-600 text-xs font-mono mt-1">Cod recuperare: {data.ticket.recoveryToken}</p>
              )}
              <p className="text-gray-500 text-xs mt-1">Deschis: {new Date(data.ticket.createdAt).toLocaleString()}</p>
            </div>
          ) : (
            <p className="text-gray-500 text-xs">Niciun tichet de securitate asociat.</p>
          )}

          {/* Scor potrivire facială */}
          {score !== null && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">Scor potrivire facială</span>
              <span className={`font-bold ${score >= 70 ? "text-green-600" : "text-red-600"}`}>{score.toFixed(0)}%</span>
            </div>
          )}

          {/* Poze side-by-side */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-gray-500 text-xs mb-1">📷 Selfie live</p>
              {data.selfiePhoto ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={toImgSrc(data.selfiePhoto)} alt="Selfie live" className="w-full h-44 object-cover rounded-lg border border-gray-200" />
              ) : (
                <div className="w-full h-44 rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-gray-400 text-xs">Fără selfie</div>
              )}
            </div>
            <div>
              <p className="text-gray-500 text-xs mb-1">🪪 Act de identitate</p>
              {data.idPhoto ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={toImgSrc(data.idPhoto)} alt="Act identitate" className="w-full h-44 object-cover rounded-lg border border-gray-200" />
              ) : (
                <div className="w-full h-44 rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-gray-400 text-xs">Fără act</div>
              )}
            </div>
          </div>

          {message && <p className="text-sm text-gray-700">{message}</p>}

          <button
            onClick={handleRestore}
            disabled={acting}
            className="w-full py-2 bg-green-600/20 hover:bg-green-600/40 border border-green-600/50 text-green-600 rounded-lg text-sm transition disabled:opacity-50"
          >
            {acting ? "Se restaurează..." : "✅ Approve & Restore"}
          </button>
        </>
      )}
    </div>
  )
}
