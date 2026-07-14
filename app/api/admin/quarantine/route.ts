import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { triggerEmergencyQuarantine } from "@/lib/services/quarantine"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { userId, reason } = await req.json()
    if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 })

    const attackerIp = req.headers.get("x-forwarded-for") ?? "unknown"
    const result = await triggerEmergencyQuarantine(userId, attackerIp, reason ?? "Manual admin quarantine")

    return NextResponse.json(result)
  } catch (error) {
    console.error("Quarantine error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
