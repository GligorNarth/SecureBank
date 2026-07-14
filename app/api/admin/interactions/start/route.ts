import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { userId, type } = await req.json()
    if (!userId || !type) {
      return NextResponse.json({ error: "userId and type required" }, { status: 400 })
    }

    // End any existing active interactions for this user
    await prisma.liveBankInteraction.updateMany({
      where: { userId, status: "ACTIVE" },
      data: { status: "ENDED", endedAt: new Date() },
    })

    // Set expiry based on type
    const expiresAt = new Date()
    if (type === "VOICE_CALL") {
      expiresAt.setHours(expiresAt.getHours() + 2) // 2 hour call window
    } else {
      expiresAt.setMinutes(expiresAt.getMinutes() + 15) // 15 min email window
    }

    const interaction = await prisma.liveBankInteraction.create({
      data: {
        userId,
        adminId: session.user.id,
        interactionType: type,
        status: "ACTIVE",
        expiresAt,
      },
    })

    await prisma.auditLog.create({
      data: {
        userId,
        action: "BANK_INTERACTION_STARTED",
        details: `Official ${type} interaction started by admin ${session.user.id}`,
        severity: "INFO",
      },
    })

    return NextResponse.json({ success: true, interaction })
  } catch (error) {
    console.error("Start interaction error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
