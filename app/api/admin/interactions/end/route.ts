import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { interactionId } = await req.json()
    if (!interactionId) {
      return NextResponse.json({ error: "interactionId required" }, { status: 400 })
    }

    const interaction = await prisma.liveBankInteraction.update({
      where: { id: interactionId },
      data: { status: "ENDED", endedAt: new Date() },
    })

    await prisma.auditLog.create({
      data: {
        userId: interaction.userId,
        action: "BANK_INTERACTION_ENDED",
        details: `Official ${interaction.interactionType} interaction ended by admin`,
        severity: "INFO",
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("End interaction error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
