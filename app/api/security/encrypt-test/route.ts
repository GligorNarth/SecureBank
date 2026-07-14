import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { encrypt, decrypt, hashForSearch } from "@/lib/services/encryption"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { plaintext } = await req.json()
    if (!plaintext) return NextResponse.json({ error: "plaintext required" }, { status: 400 })

    const encrypted = encrypt(plaintext)
    const decrypted = decrypt(encrypted)
    const hashed = hashForSearch(plaintext)

    return NextResponse.json({
      original: plaintext,
      encrypted,
      decrypted,
      hashed,
      algorithm: "AES-256-GCM",
      keyLength: "256 bits",
      verified: plaintext === decrypted,
    })
  } catch (error) {
    console.error("Encryption test error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
