import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { recoveryToken } = await req.json()
    if (!recoveryToken) return NextResponse.json({ error: "Token required" }, { status: 400 })

    const vault = await prisma.quarantineVault.findUnique({
      where: { recoveryToken },
    })

    if (!vault) return NextResponse.json({ error: "Invalid recovery token" }, { status: 404 })

    const user = await prisma.user.findUnique({ where: { id: vault.userId } })

    return NextResponse.json({
      found: true,
      userId: vault.userId,
      userName: user?.name,
      userEmail: user?.email,
      quarantinedAmount: vault.amount,
      faceMatchScore: vault.faceMatchScore,
      aiVerified: vault.aiVerified,
      selfiePhoto: vault.selfiePhoto,
      idPhoto: vault.idPhoto,
      reason: vault.reason,
      createdAt: vault.createdAt,
    })
  } catch (error) {
    console.error("Token lookup error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
