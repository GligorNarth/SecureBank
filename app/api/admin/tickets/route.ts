import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function PATCH(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { ticketId, status, reviewNotes } = await req.json()
    if (!ticketId || !status) {
      return NextResponse.json({ error: "ticketId and status required" }, { status: 400 })
    }

    const ticket = await prisma.securityTicket.update({
      where: { id: ticketId },
      data: {
        status,
        reviewNotes,
        reviewedBy: session.user.id,
        updatedAt: new Date(),
      },
    })

    await prisma.auditLog.create({
      data: {
        userId: ticket.userId,
        action: `TICKET_${status}`,
        details: `Ticket ${ticketId} marked as ${status} by admin. Notes: ${reviewNotes ?? "none"}`,
        severity: "WARNING",
      },
    })

    return NextResponse.json({ success: true, ticket })
  } catch (error) {
    console.error("Ticket update error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
