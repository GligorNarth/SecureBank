import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { updateTrustScore } from "@/lib/services/trustScore"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { userId, manualScore } = await req.json()
    if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 })

    const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } })
    if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 })

    let finalScore: number

    if (manualScore !== undefined && manualScore !== null && manualScore !== "") {
      // Admin manual override — normalizează și validează intrarea (acceptă și string numeric).
      const num = Number(manualScore)
      if (!Number.isFinite(num)) {
        return NextResponse.json({ error: "manualScore must be a number (0–100)" }, { status: 400 })
      }
      finalScore = Math.max(0, Math.min(100, Math.round(num)))
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { trustScore: finalScore },
        select: { trustScore: true },
      })
      finalScore = updated.trustScore // valoarea persistată, confirmată din DB
      await prisma.auditLog.create({
        data: {
          userId,
          action: "TRUST_SCORE_OVERRIDE",
          details: `Trust score manually set to ${finalScore}% by admin ${session.user.id}`,
          severity: "WARNING",
        },
      })
    } else {
      // Auto calculate
      finalScore = await updateTrustScore(userId)
    }

    return NextResponse.json({ success: true, trustScore: finalScore })
  } catch (error) {
    console.error("Trust score error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
