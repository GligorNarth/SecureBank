import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import speakeasy from "speakeasy"
import { decrypt } from "@/lib/services/encryption"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { accountNumber, name, twoFactorToken } = await req.json()

    if (!accountNumber || !name) {
      return NextResponse.json({ error: "Account number and name are required" }, { status: 400 })
    }

    // Require 2FA to add a beneficiary
    const user = await prisma.user.findUnique({ where: { id: session.user.id } })

    if (user?.twoFactorEnabled) {
      if (!twoFactorToken) {
        return NextResponse.json({
          requiresStepUp: true,
          message: "2FA required to add a trusted beneficiary",
        }, { status: 202 })
      }

      const verified = speakeasy.totp.verify({
        secret: user.twoFactorSecret!,
        encoding: "base32",
        token: twoFactorToken,
        window: 1,
      })

      if (!verified) {
        return NextResponse.json({ error: "Invalid 2FA code" }, { status: 401 })
      }
    }

    // Verify account exists
    const allAccounts = await prisma.account.findMany()
    const targetAccount = allAccounts.find(acc => {
      try { return decrypt(acc.accountNumber) === accountNumber } catch { return acc.accountNumber === accountNumber }
    })

    if (!targetAccount) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 })
    }

    if (targetAccount.userId === session.user.id) {
      return NextResponse.json({ error: "Cannot add your own account" }, { status: 400 })
    }

    // Check if already exists
    const existing = await prisma.beneficiary.findUnique({
      where: {
        userId_accountNumber: {
          userId: session.user.id,
          accountNumber,
        },
      },
    })

    if (existing) {
      return NextResponse.json({ error: "Already in your trusted circle" }, { status: 409 })
    }

    const beneficiary = await prisma.beneficiary.create({
      data: {
        userId: session.user.id,
        accountNumber,
        name,
      },
    })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "BENEFICIARY_ADDED",
        details: `Added ${name} (${accountNumber}) to trusted circle`,
        severity: "INFO",
      },
    })

    return NextResponse.json({ success: true, beneficiary })
  } catch (error) {
    console.error("Add beneficiary error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
