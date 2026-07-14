"use client"

import { useState, useEffect } from "react"
import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import Link from "next/link"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [fingerprint, setFingerprint] = useState("")
  const [failedAttempts, setFailedAttempts] = useState(0)

  useEffect(() => {
    const raw = `${navigator.userAgent}|${navigator.language}|${screen.width}x${screen.height}`
    const encoder = new TextEncoder()
    const data = encoder.encode(raw)
    crypto.subtle.digest("SHA-256", data).then(hash => {
      const hashArray = Array.from(new Uint8Array(hash))
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 16)
      setFingerprint(hashHex)
    })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    const result = await signIn("credentials", {
      email,
      password,
     fingerprint: navigator.userAgent,
     ipAddress: "client",
      redirect: false,
       })

    if (result?.error) {
      const newAttempts = failedAttempts + 1
      setFailedAttempts(newAttempts)
      if (newAttempts >= 2) {
        setError(`Invalid email or password. Warning: ${3 - newAttempts > 0 ? `${3 - newAttempts} attempt(s) remaining before security lockdown.` : "Trust score penalty applied!"}`)
      } else {
        setError("Invalid email or password.")
      }
      setLoading(false)
      return
    }

    router.push("/dashboard")
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-2xl">
          <div className="mb-8 text-center">
            <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mx-auto mb-4">
              <span className="text-white text-xl font-bold">B</span>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Welcome back</h1>
            <p className="text-gray-600 mt-1">Sign in to your account</p>
          </div>

          {error && (
            <div className={`border px-4 py-3 rounded-lg mb-6 text-sm ${
              failedAttempts >= 2
                ? "bg-red-500/20 border-red-500 text-red-300"
                : "bg-red-500/10 border-red-500/50 text-red-600"
            }`}>
              {error}
            </div>
          )}

          {failedAttempts >= 2 && (
            <div className="bg-yellow-500/10 border border-yellow-500/50 text-yellow-600 px-4 py-3 rounded-lg mb-6 text-xs">
              ⚠️ Multiple failed attempts detected. Your trust score will be affected after 3 failures.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500 transition"
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-gray-100 border border-gray-200 text-gray-900 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500 transition"
                placeholder="••••••••"
                required
              />
            </div>

            <div className="bg-gray-100 rounded-lg px-4 py-2 text-xs text-gray-500 flex items-center gap-2">
              <span>🔒</span>
              <span>Device fingerprint: {fingerprint || "generating..."}</span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3 rounded-lg transition mt-2"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="text-center text-gray-600 text-sm mt-6">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-blue-600 hover:text-blue-300">Register</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
