import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { verifyAuditChainIntegrity } from "@/lib/services/auditChain"

export async function GET() {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const result = await verifyAuditChainIntegrity()
    return NextResponse.json(result)
  } catch (error) {
    console.error("Audit verify error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
