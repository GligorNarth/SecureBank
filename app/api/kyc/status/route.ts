import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { accounts: true },
    })

    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })

    const vault = user.status === "QUARANTINED"
      ? await prisma.quarantineVault.findUnique({ where: { userId: session.user.id } })
      : null

    // Tichetul de securitate activ (dacă există) — afișat lângă codul de recuperare, inclusiv la reîncărcare.
    const ticket = user.status === "QUARANTINED"
      ? await prisma.securityTicket.findUnique({
          where: { userId: session.user.id },
          select: { id: true, status: true, urgencyLevel: true, triggerReason: true, createdAt: true },
        })
      : null

    return NextResponse.json({
      status: user.status,
      isQuarantined: user.status === "QUARANTINED",
      quarantinedAmount: vault?.amount ?? 0,
      quarantineReason: vault?.reason ?? null,
      recoveryToken: vault?.recoveryToken ?? null,
      aiVerified: vault?.aiVerified ?? false,
      ticket: ticket && ["OPEN", "UNDER_REVIEW"].includes(ticket.status) ? ticket : null,
    })
  } catch (error) {
    console.error("KYC status error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
