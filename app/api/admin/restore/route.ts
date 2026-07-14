import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { restoreFromQuarantine } from "@/lib/services/quarantine"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { userId } = await req.json()
    if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 })

    // Restaurare completă, atomică: fonduri din vault → cont, account+user ACTIVE, trustScore 100,
    // tichet RESOLVED, IP scos de pe lista neagră, failedLoginAttempts resetat, audit log.
    const result = await restoreFromQuarantine(userId, session.user.id, {
      trustScore: 100,
      clearBlacklist: true,
    })

    return NextResponse.json(result)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
