import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { sessionId, revokeAll } = await req.json()

    if (revokeAll) {
      await prisma.userSession.updateMany({
        where: { userId: session.user.id },
        data: { isActive: false },
      })

      await prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: "ALL_SESSIONS_REVOKED",
          details: "User revoked all active sessions",
          severity: "WARNING",
        },
      })

      return NextResponse.json({ success: true, message: "All sessions revoked" })
    }

    if (sessionId) {
      const userSession = await prisma.userSession.findUnique({
        where: { id: sessionId },
      })

      if (!userSession || userSession.userId !== session.user.id) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 })
      }

      await prisma.userSession.update({
        where: { id: sessionId },
        data: { isActive: false },
      })

      await prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: "SESSION_REVOKED",
          details: `Session revoked: ${userSession.ipAddress ?? "unknown IP"} — ${userSession.userAgent?.slice(0, 30) ?? "unknown device"}`,
          severity: "INFO",
        },
      })

      return NextResponse.json({ success: true, message: "Session revoked" })
    }

    return NextResponse.json({ error: "sessionId or revokeAll required" }, { status: 400 })
  } catch (error) {
    console.error("Revoke session error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
