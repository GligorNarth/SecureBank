import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import speakeasy from "speakeasy"
import qrcode from "qrcode"

export async function POST() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const secret = speakeasy.generateSecret({
      name: `SecureBank (${session.user.email})`,
      length: 20,
    })

    await prisma.user.update({
      where: { id: session.user.id },
      data: { twoFactorSecret: secret.base32 },
    })

    const qrCodeUrl = await qrcode.toDataURL(secret.otpauth_url!)

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "2FA_SETUP_INITIATED",
        details: "User initiated 2FA setup",
      },
    })

    return NextResponse.json({ qrCode: qrCodeUrl, secret: secret.base32 })
  } catch (error) {
    console.error("2FA setup error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
