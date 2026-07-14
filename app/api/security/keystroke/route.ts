import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { processKeystrokeEvent } from "@/lib/services/keystrokeDynamics"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { deltas, action } = await req.json()
    if (!deltas || !Array.isArray(deltas)) {
      return NextResponse.json({ error: "deltas array required" }, { status: 400 })
    }

    const ipAddress = req.headers.get("x-forwarded-for") ?? "unknown"
    const result = await processKeystrokeEvent(
      session.user.id,
      deltas,
      ipAddress,
      action ?? "unknown"
    )

    return NextResponse.json(result)
  } catch (error) {
    console.error("Keystroke error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
