import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const now = new Date()

    // Find active interactions for this user
    const interactions = await prisma.liveBankInteraction.findMany({
      where: {
        userId: session.user.id,
        status: "ACTIVE",
        expiresAt: { gt: now },
      },
      include: {
        admin: { select: { name: true } },
      },
      orderBy: { initiatedAt: "desc" },
    })

    // Auto-expire old interactions
    await prisma.liveBankInteraction.updateMany({
      where: {
        userId: session.user.id,
        status: "ACTIVE",
        expiresAt: { lte: now },
      },
      data: { status: "EXPIRED" },
    })

    const activeCall = interactions.find(i => i.interactionType === "VOICE_CALL")
    const activeEmail = interactions.find(i => i.interactionType === "OFFICIAL_EMAIL")

    return NextResponse.json({
      inActiveCall: !!activeCall,
      emailVerified: !!activeEmail,
      activeCall: activeCall ? {
        id: activeCall.id,
        adminName: activeCall.admin.name,
        startedAt: activeCall.initiatedAt,
        expiresAt: activeCall.expiresAt,
      } : null,
      activeEmail: activeEmail ? {
        id: activeEmail.id,
        adminName: activeEmail.admin.name,
        sentAt: activeEmail.initiatedAt,
        expiresAt: activeEmail.expiresAt,
      } : null,
      message: activeCall
        ? `✅ Verified: You are currently talking to ${activeCall.admin.name}, an official SecureBank agent.`
        : activeEmail
        ? `✅ Verified: An official security email was sent to you by ${activeEmail.admin.name} in the last 15 minutes.`
        : null,
    })
  } catch (error) {
    console.error("Interaction status error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
