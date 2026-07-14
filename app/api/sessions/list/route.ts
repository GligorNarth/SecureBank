import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const sessions = await prisma.userSession.findMany({
      where: { userId: session.user.id, isActive: true },
      orderBy: { lastUsedAt: "desc" },
    })

    return NextResponse.json({ sessions })
  } catch (error) {
    console.error("List sessions error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
