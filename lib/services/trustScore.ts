import { prisma } from "@/lib/prisma"
import { triggerEmergencyQuarantine } from "./quarantine"

// ============================================
// TRUST SCORE DECAY ENGINE
// ============================================
export type InfractionType =
  | "WRONG_PASSWORD"
  | "WRONG_2FA"
  | "UNKNOWN_DEVICE"
  | "NEW_DEVICE_NEW_IP"
  | "FAILED_STEPUP_2FA"
  | "GEOFENCING_IMPOSSIBLE"
  | "STEPUP_2FA_SUCCESS"
  | "NORMAL_LOGIN_SUCCESS"
  | "KNOWN_DEVICE_NEW_IP"

const INFRACTION_WEIGHTS: Record<InfractionType, number> = {
  // Deductions
  WRONG_PASSWORD: -15,
  WRONG_2FA: -15,
  UNKNOWN_DEVICE: -30,
  NEW_DEVICE_NEW_IP: -30,
  FAILED_STEPUP_2FA: -30,
  GEOFENCING_IMPOSSIBLE: -100,
  // Recovery
  STEPUP_2FA_SUCCESS: +20,
  NORMAL_LOGIN_SUCCESS: +5,
  KNOWN_DEVICE_NEW_IP: 0,
}

export async function applyTrustScoreInfraction(
  userId: string,
  infraction: InfractionType,
  ipAddress: string,
  details: string
): Promise<{ newScore: number; quarantined: boolean }> {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) return { newScore: 0, quarantined: false }

  const weight = INFRACTION_WEIGHTS[infraction]
  const currentScore = user.trustScore ?? 100

  let newScore: number
  if (infraction === "GEOFENCING_IMPOSSIBLE") {
    await prisma.user.update({ where: { id: userId }, data: { trustScore: 0 } })
    newScore = 0
  } else {
    // Increment atomic la nivel de BD: doua penalizari concurente nu se mai pot pierde
    // (citire-modificare-scriere ar suprascrie una pe alta). Saturarea [0,100] se aplica dupa.
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { trustScore: { increment: weight } },
    })
    newScore = updated.trustScore
    if (newScore < 0 || newScore > 100) {
      newScore = Math.max(0, Math.min(100, newScore))
      await prisma.user.update({ where: { id: userId }, data: { trustScore: newScore } })
    }
  }

  const severity = weight <= -100 ? "CRITICAL" : weight <= -30 ? "WARNING" : "INFO"

  await prisma.auditLog.create({
    data: {
      userId,
      action: `TRUST_DECAY_${infraction}`,
      details: `${details} | Score: ${currentScore}% → ${newScore}%`,
      ip: ipAddress,
      severity,
    },
  })

  // Auto quarantine if score hits 0
  if (newScore <= 0 && user.status === "ACTIVE") {
    await triggerEmergencyQuarantine(
      userId,
      ipAddress,
      `Automatic quarantine: Trust score reached 0% due to ${infraction}`
    )
    return { newScore: 0, quarantined: true }
  }

  return { newScore, quarantined: false }
}

export async function calculateTrustScore(userId: string): Promise<number> {
  let score = 100

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      accounts: {
        include: {
          transactions: {
            orderBy: { createdAt: "desc" },
            take: 50,
          },
        },
      },
      loginHistory: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        take: 50,
      },
    },
  })

  if (!user) return 0

  if (user.status === "QUARANTINED") score -= 50
  if (user.status === "SUSPENDED") score -= 40
  if (!user.twoFactorEnabled) score -= 10

  const failedLogins = user.loginHistory.filter(l => !l.success).length
  score -= Math.min(failedLogins * 5, 20)

  const account = user.accounts[0]
  if (account) {
    const flaggedTx = account.transactions.filter(t => t.isFlagged).length
    score -= Math.min(flaggedTx * 5, 25)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
    const recentTx = account.transactions.filter(t => new Date(t.createdAt) > oneHourAgo).length
    if (recentTx >= 5) score -= 15
  }

  const criticalEvents = user.auditLogs.filter(l => l.severity === "CRITICAL").length
  score -= Math.min(criticalEvents * 5, 20)

  const uniqueIPs = new Set(user.loginHistory.map(l => l.ipAddress).filter(Boolean)).size
  if (uniqueIPs > 3) score -= 10

  return Math.max(0, Math.min(100, Math.round(score)))
}

export async function updateTrustScore(userId: string): Promise<number> {
  const score = await calculateTrustScore(userId)
  await prisma.user.update({ where: { id: userId }, data: { trustScore: score } })
  return score
}
