import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { decrypt } from "@/lib/services/encryption"
import { applyTrustScoreInfraction } from "@/lib/services/trustScore"
import speakeasy from "speakeasy"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { cardId, twoFactorToken } = await req.json()
    const ipAddress = req.headers.get("x-forwarded-for") ?? "unknown"

    if (!cardId || !twoFactorToken) {
      return NextResponse.json({ error: "cardId and twoFactorToken required" }, { status: 400 })
    }

    // Step 1 — Verify card ownership
    const card = await prisma.virtualCard.findUnique({ where: { id: cardId } })
    if (!card || card.userId !== session.user.id) {
      return NextResponse.json({ error: "Card not found" }, { status: 404 })
    }

    // Step 2 — Verify 2FA token
    const user = await prisma.user.findUnique({ where: { id: session.user.id } })

    if (!user?.twoFactorSecret) {
      return NextResponse.json({
        error: "2FA must be enabled to reveal card details",
      }, { status: 403 })
    }

    const verified = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: "base32",
      token: twoFactorToken,
      window: 1,
    })

    if (!verified) {
      // Security infraction — wrong 2FA on sensitive action
      await applyTrustScoreInfraction(
        session.user.id,
        "WRONG_2FA",
        ipAddress,
        "Failed 2FA verification on card reveal attempt"
      )

      await prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: "CARD_REVEAL_FAILED",
          details: `Failed 2FA attempt to reveal card ${cardId}`,
          ip: ipAddress,
          severity: "WARNING",
        },
      })

      return NextResponse.json({ error: "Invalid 2FA code" }, { status: 401 })
    }

    // Step 3 — Decrypt and return full card number
    const fullCardNumber = decrypt(card.cardNumber)

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "CARD_REVEALED",
        details: `Card ending in ${fullCardNumber.slice(-4)} was revealed`,
        ip: ipAddress,
        severity: "INFO",
      },
    })

    // Format: XXXX XXXX XXXX XXXX
    const formatted = fullCardNumber.replace(/(.{4})/g, "$1 ").trim()

    return NextResponse.json({
      success: true,
      cardNumber: formatted,
      expiresIn: 30, // Frontend should mask after 30 seconds
    })
  } catch (error) {
    console.error("Card reveal error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
