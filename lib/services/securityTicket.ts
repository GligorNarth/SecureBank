import { prisma } from "@/lib/prisma"
import type { Prisma, PrismaClient } from "@prisma/client"

// Client Prisma sau client de tranzactie — permite crearea tichetului in interiorul
// aceleiasi tranzactii atomice cu carantina (vezi triggerEmergencyQuarantine).
type Db = PrismaClient | Prisma.TransactionClient

export type UrgencyLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"

export function calculateUrgency(trustScore: number, status: string): UrgencyLevel {
  if (trustScore === 0 || status === "QUARANTINED") return "CRITICAL"
  if (trustScore <= 30) return "HIGH"
  if (trustScore <= 60) return "MEDIUM"
  return "LOW"
}

export async function createSecurityTicket(params: {
  userId: string
  triggerReason: string
  anomalousIP?: string
  faceMatchScore?: number
  vaultAmount?: number
  recoveryToken?: string
  trustScore: number
  status: string
}, db: Db = prisma) {
  const urgencyLevel = calculateUrgency(params.trustScore, params.status)

  return await db.securityTicket.upsert({
    where: { userId: params.userId },
    create: {
      userId: params.userId,
      status: "OPEN",
      urgencyLevel,
      triggerReason: params.triggerReason,
      anomalousIP: params.anomalousIP,
      faceMatchScore: params.faceMatchScore,
      vaultAmount: params.vaultAmount,
      recoveryToken: params.recoveryToken,
    },
    update: {
      status: "OPEN",
      urgencyLevel,
      triggerReason: params.triggerReason,
      anomalousIP: params.anomalousIP,
      faceMatchScore: params.faceMatchScore ?? undefined,
      vaultAmount: params.vaultAmount ?? undefined,
      recoveryToken: params.recoveryToken ?? undefined,
      updatedAt: new Date(),
    },
  })
}

export async function getAdminDashboardData() {
  // Active security tickets — high priority
  const activeTickets = await prisma.securityTicket.findMany({
    where: {
      status: { in: ["OPEN", "UNDER_REVIEW"] },
    },
    include: {
      user: {
        include: {
          accounts: true,
          kycRecord: true,
        },
      },
    },
    orderBy: [
      { urgencyLevel: "desc" },
      { createdAt: "asc" },
    ],
  })

  const ticketUserIds = activeTickets.map(t => t.userId)

  // Imaginile de verificare KYC (selfie live + buletin) sunt în QuarantineVault (base64). Nu există relație
  // directă User↔Vault, deci le preluăm separat și le atașăm fiecărui tichet pentru afișare side-by-side.
  const vaults = await prisma.quarantineVault.findMany({
    where: { userId: { in: ticketUserIds } },
    select: { userId: true, selfiePhoto: true, idPhoto: true, faceMatchScore: true, amount: true },
  })
  const vaultByUser = new Map(vaults.map(v => [v.userId, v]))
  const ticketsWithKyc = activeTickets.map(t => {
    const v = vaultByUser.get(t.userId)
    return {
      ...t,
      kycSelfiePhoto: v?.selfiePhoto ?? null,
      kycIdPhoto: v?.idPhoto ?? null,
      kycFaceMatchScore: v?.faceMatchScore ?? null,
      vaultBalance: v?.amount ?? null,
    }
  })

  // General users without active tickets
  const generalUsers = await prisma.user.findMany({
    where: {
      id: { notIn: ticketUserIds },
      role: { not: "ADMIN" },
    },
    include: { accounts: true },
    orderBy: { trustScore: "asc" },
    take: 20,
  })

  return { activeTickets: ticketsWithKyc, generalUsers }
}
