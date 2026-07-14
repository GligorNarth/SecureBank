import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { getAdminDashboardData } from "@/lib/services/securityTicket"

export async function GET() {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const data = await getAdminDashboardData()
    return NextResponse.json(data)
  } catch (error) {
    console.error("Dashboard error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
