import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function POST() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    await prisma.user.update({
      where: { id: session.user.id },
      data: { twoFactorEnabled: false, twoFactorSecret: null },
    })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "2FA_DISABLED",
        details: "User disabled 2FA",
      },
    })

    return NextResponse.json({ message: "2FA disabled successfully" })
  } catch (error) {
    console.error("2FA disable error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
