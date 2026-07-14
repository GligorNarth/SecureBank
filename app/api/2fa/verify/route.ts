import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import speakeasy from "speakeasy"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { token } = await req.json()

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    })

    if (!user?.twoFactorSecret) {
      return NextResponse.json({ error: "2FA not set up" }, { status: 400 })
    }

    const verified = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: "base32",
      token,
      window: 1,
    })

    if (!verified) {
      return NextResponse.json({ error: "Invalid code" }, { status: 400 })
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: { twoFactorEnabled: true },
    })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "2FA_ENABLED",
        details: "User successfully enabled 2FA",
      },
    })

    return NextResponse.json({ message: "2FA enabled successfully" })
  } catch (error) {
    console.error("2FA verify error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
