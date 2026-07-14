import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { getAdminDashboardData } from "@/lib/services/securityTicket"
import SecurityInboxClient from "@/components/dashboard/SecurityInboxClient"

export default async function SecurityInboxPage() {
  const session = await auth()
  if (!session) redirect("/login")
  if (session.user.role !== "ADMIN") redirect("/dashboard")

  const { activeTickets, generalUsers } = await getAdminDashboardData()

  return <SecurityInboxClient activeTickets={activeTickets} generalUsers={generalUsers} />
}
