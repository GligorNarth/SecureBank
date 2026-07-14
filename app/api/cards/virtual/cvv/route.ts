import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getCardCVV } from "@/lib/services/virtualCard"

export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const cardId = req.nextUrl.searchParams.get("cardId")
    if (!cardId) return NextResponse.json({ error: "cardId required" }, { status: 400 })

    const result = await getCardCVV(cardId, session.user.id)
    return NextResponse.json(result)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
