import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { createVirtualCard } from "@/lib/services/virtualCard"
import { decrypt } from "@/lib/services/encryption"

export async function POST() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const existing = await prisma.virtualCard.findFirst({
      where: { userId: session.user.id, isActive: true },
    })

    if (existing) {
      return NextResponse.json({ error: "You already have an active virtual card" }, { status: 409 })
    }

    const card = await createVirtualCard(session.user.id)
    return NextResponse.json({ success: true, card })
  } catch (error) {
    console.error("Create card error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function GET() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const cards = await prisma.virtualCard.findMany({
      where: { userId: session.user.id, isActive: true },
    })

    const decrypted = cards.map(card => ({
      id: card.id,
      last4: (() => { try { return decrypt(card.cardNumber).slice(-4) } catch { return "****" } })(),
      expiryDate: card.expiryDate,
      createdAt: card.createdAt,
    }))

    return NextResponse.json({ cards: decrypted })
  } catch (error) {
    console.error("Get cards error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
