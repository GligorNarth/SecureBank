import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const beneficiaries = await prisma.beneficiary.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ beneficiaries })
  } catch (error) {
    console.error("List beneficiaries error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
