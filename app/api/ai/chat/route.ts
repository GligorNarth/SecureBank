import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { detectIntent, generateFallbackResponse } from "@/lib/services/ai/intentEngine"
import { decrypt } from "@/lib/services/encryption"

async function handleIntent(intent: string, userId: string): Promise<string> {
  switch (intent) {
    case "GET_ACCOUNT_NUMBER": {
      const account = await prisma.account.findFirst({ where: { userId } })
      if (!account) return "I could not find your account."
      const accNumber = (() => { try { return decrypt(account.accountNumber) } catch { return account.accountNumber } })()
      return `Your account number is: **${accNumber}**`
    }

    case "GET_IBAN": {
      const account = await prisma.account.findFirst({ where: { userId } })
      if (!account) return "I could not find your account."
      const accNumber = (() => { try { return decrypt(account.accountNumber) } catch { return account.accountNumber } })()
      return `Your IBAN is: **RO49SECU0000${accNumber}**\n\nNote: This is your SecureBank identifier for international transfers.`
    }

    case "GET_BALANCE": {
      const account = await prisma.account.findFirst({ where: { userId } })
      if (!account) return "I could not find your account."
      return `Your current balance is: **$${account.balance.toFixed(2)}**`
    }

    case "GET_LAST_TRANSACTION": {
      const account = await prisma.account.findFirst({
        where: { userId },
        include: { transactions: { orderBy: { createdAt: "desc" }, take: 1 } },
      })
      const tx = account?.transactions[0]
      if (!tx) return "You have no transactions yet."
      const desc = (() => { try { return decrypt(tx.description) } catch { return tx.description } })()
      return `Your last transaction:\n• **Amount:** $${tx.amount.toFixed(2)}\n• **Description:** ${desc}\n• **Date:** ${new Date(tx.createdAt).toLocaleDateString()}\n• **Status:** ${tx.isFlagged ? "⚠ Flagged" : "✓ Clear"}`
    }

    case "GET_TRANSACTION_HISTORY": {
      const account = await prisma.account.findFirst({
        where: { userId },
        include: { transactions: { orderBy: { createdAt: "desc" }, take: 5 } },
      })
      const txs = account?.transactions ?? []
      if (txs.length === 0) return "You have no transactions yet."
      const list = txs.map((tx, i) => {
        const desc = (() => { try { return decrypt(tx.description) } catch { return tx.description } })()
        return `${i + 1}. **$${tx.amount.toFixed(2)}** — ${desc} (${new Date(tx.createdAt).toLocaleDateString()})`
      }).join("\n")
      return `Your last ${txs.length} transactions:\n${list}`
    }

    case "GET_SECURITY_STATUS": {
      const user = await prisma.user.findUnique({ where: { id: userId } })
      if (!user) return "Could not fetch security status."
      const twoFA = user.twoFactorEnabled ? "✅ Enabled" : "⚠️ Not enabled"
      const status = user.status === "ACTIVE" ? "✅ Active" : "🔴 " + user.status
      return `Your security status:\n• **Account Status:** ${status}\n• **2FA:** ${twoFA}\n• **Encryption:** ✅ AES-256-GCM\n• **Role:** ${user.role}`
    }

    case "HELP": {
      return `I can help you with:\n• "What is my account number?"\n• "What is my IBAN?"\n• "What is my balance?"\n• "Show my last transaction"\n• "Show transaction history"\n• "What is my security status?"`
    }

    default:
      return generateFallbackResponse("")
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { message } = await req.json()
    if (!message) return NextResponse.json({ error: "Message required" }, { status: 400 })

    const parsed = detectIntent(message)

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "AI_CHAT",
        details: `Intent: ${parsed.intent} | Query: ${message.slice(0, 50)}`,
        severity: "INFO",
      },
    })

    const response = await handleIntent(parsed.intent, session.user.id)

    return NextResponse.json({
      response,
      intent: parsed.intent,
      confidence: parsed.confidence,
    })
  } catch (error) {
    console.error("Chat error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
