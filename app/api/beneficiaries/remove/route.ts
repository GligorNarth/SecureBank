import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function DELETE(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { id } = await req.json()
    if (!id) return NextResponse.json({ error: "Beneficiary ID required" }, { status: 400 })

    const beneficiary = await prisma.beneficiary.findUnique({ where: { id } })

    if (!beneficiary || beneficiary.userId !== session.user.id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }

    await prisma.beneficiary.delete({ where: { id } })

    await prisma.auditLog.create({
      data: {
        userId: session.user.id,
        action: "BENEFICIARY_REMOVED",
        details: `Removed ${beneficiary.name} (${beneficiary.accountNumber}) from trusted circle`,
        severity: "INFO",
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Remove beneficiary error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
