import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { decrypt } from "@/lib/services/encryption"

export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userId = req.nextUrl.searchParams.get("userId")
    if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 })

    const [auditLogs, loginHistory, transactions] = await Promise.all([
      prisma.auditLog.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.loginHistory.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.account.findFirst({
        where: { userId },
        include: {
          transactions: {
            orderBy: { createdAt: "desc" },
            take: 10,
          },
        },
      }),
    ])

    const decryptedLogs = auditLogs.map(log => ({
      ...log,
      details: (() => { try { return decrypt(log.details ?? "") } catch { return log.details } })(),
    }))

    return NextResponse.json({
      auditLogs: decryptedLogs,
      loginHistory,
      transactions: transactions?.transactions ?? [],
    })
  } catch (error) {
    console.error("User audit error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
