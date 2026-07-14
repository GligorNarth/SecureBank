import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { runRBAChecks } from "@/lib/services/rba"
import { encrypt, decrypt } from "@/lib/services/encryption"
import { applyTrustScoreInfraction } from "@/lib/services/trustScore"
import { getLocaleFromRequest } from "@/lib/i18n/server"
import { translate } from "@/lib/i18n/dictionaries"
import speakeasy from "speakeasy"

export async function POST(req: NextRequest) {
  // Localizare mesaje API după cookie-ul `lang` (fallback Accept-Language).
  const locale = getLocaleFromRequest(req)
  const tt = (key: string, vars?: Record<string, string | number>) => translate(locale, key, vars)
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { toAccountNumber, amount, description, twoFactorToken } = await req.json()
    if (!toAccountNumber || !amount || amount <= 0) {
      return NextResponse.json({ error: tt("api.invalidInput") }, { status: 400 })
    }

    const ipAddress = req.headers.get("x-forwarded-for") ?? "unknown"
    const userAgent = req.headers.get("user-agent") ?? "unknown"

    // Decrypt account numbers from DB for comparison
    const allAccounts = await prisma.account.findMany()
    const toAccount = allAccounts.find(acc => {
      try { return decrypt(acc.accountNumber) === toAccountNumber } catch { return acc.accountNumber === toAccountNumber }
    })

    const rba = await runRBAChecks({
      userId: session.user.id,
      toAccountNumber,
      amount,
      ipAddress,
    })

    if (rba.blocked) {
      // Geofencing triggered — critical infraction
      await applyTrustScoreInfraction(
        session.user.id,
        "GEOFENCING_IMPOSSIBLE",
        ipAddress,
        rba.blockReason ?? "Geofencing block"
      )
      await prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: "TRANSACTION_BLOCKED",
          details: encrypt(rba.blockReason ?? "RBA block"),
          ip: encrypt(ipAddress),
          severity: "CRITICAL",
        },
      })
      return NextResponse.json({ error: rba.blockReason, blocked: true }, { status: 403 })
    }

    if (rba.requiresStepUp) {
      if (!twoFactorToken) {
        return NextResponse.json({
          requiresStepUp: true,
          stepUpReason: rba.stepUpReason,
          riskScore: rba.riskScore,
        }, { status: 202 })
      }

      const user = await prisma.user.findUnique({ where: { id: session.user.id } })
      if (!user?.twoFactorSecret) {
        await applyTrustScoreInfraction(
          session.user.id,
          "FAILED_STEPUP_2FA",
          ipAddress,
          "Step-up 2FA required but not set up"
        )
        return NextResponse.json({ error: tt("api.twoFANotSetup") }, { status: 403 })
      }

      const verified = speakeasy.totp.verify({
        secret: user.twoFactorSecret,
        encoding: "base32",
        token: twoFactorToken,
        window: 1,
      })

      if (!verified) {
        // Wrong 2FA — decay trust
        const result = await applyTrustScoreInfraction(
          session.user.id,
          "WRONG_2FA",
          ipAddress,
          "Failed step-up 2FA for transaction"
        )
        if (result.quarantined) {
          return NextResponse.json({
            error: tt("api.accountQuarantinedFailures"),
            quarantined: true,
          }, { status: 403 })
        }
        return NextResponse.json({
          error: tt("api.invalidTwoFA", { score: result.newScore }),
          trustScore: result.newScore,
        }, { status: 401 })
      }

      // 2FA success — recover trust
      await applyTrustScoreInfraction(
        session.user.id,
        "STEPUP_2FA_SUCCESS",
        ipAddress,
        "Step-up 2FA completed successfully"
      )
    }

    const fromAccount = await prisma.account.findFirst({
      where: { userId: session.user.id },
      include: { transactions: { orderBy: { createdAt: "desc" }, take: 20 } },
    })

    if (!fromAccount) return NextResponse.json({ error: tt("api.accountNotFound") }, { status: 404 })
    if (fromAccount.status === "QUARANTINED") return NextResponse.json({ error: tt("api.accountQuarantined") }, { status: 403 })
    if (fromAccount.balance < amount) return NextResponse.json({ error: tt("api.insufficientFunds") }, { status: 400 })
    if (!toAccount) return NextResponse.json({ error: tt("api.recipientNotFound") }, { status: 404 })
    if (toAccount.id === fromAccount.id) return NextResponse.json({ error: tt("api.sameAccount") }, { status: 400 })

    const encryptedDescription = encrypt(description || "Transfer")
    const encryptedIP = encrypt(ipAddress)

    // Instantaneu de sold (stil Bank of America): soldul expeditorului înainte și după acest transfer.
    const balanceBefore = fromAccount.balance
    const balanceAfter = balanceBefore - amount

    await prisma.$transaction([
      prisma.account.update({ where: { id: fromAccount.id }, data: { balance: { decrement: amount } } }),
      prisma.account.update({ where: { id: toAccount.id }, data: { balance: { increment: amount } } }),
      prisma.transaction.create({
        data: {
          amount,
          description: encryptedDescription,
          fromAccountId: fromAccount.id,
          toAccountId: toAccount.id,
          isFlagged: rba.flagged,
          flagReason: rba.flagReason,
          ipAddress: encryptedIP,
          status: "COMPLETED",
          balanceBefore,
          balanceAfter,
        },
      }),
      prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: "TRANSFER",
          details: encrypt(`$${amount} to ${toAccountNumber}${rba.flagged ? " [FLAGGED: " + rba.flagReason + "]" : ""}`),
          ip: encryptedIP,
          severity: rba.flagged ? "WARNING" : "INFO",
        },
      }),
    ])

    return NextResponse.json({
      message: rba.flagged ? tt("api.transferFlagged") : tt("api.transferSuccess"),
      isFlagged: rba.flagged,
      flagReason: rba.flagReason,
      riskScore: rba.riskScore,
      balanceBefore,
      balanceAfter,
    })
  } catch (error) {
    console.error("Transfer error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
