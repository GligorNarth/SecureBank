import { prisma } from "../prisma"
import { isRealIp } from "@/lib/utils/ip"

export type RBAResult = {
  allowed: boolean
  requiresStepUp: boolean
  stepUpReason: string | null
  blocked: boolean
  blockReason: string | null
  riskScore: number
  flagged: boolean
  flagReason: string | null
}

function getDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos((lat1*Math.PI)/180) * Math.cos((lat2*Math.PI)/180) * Math.sin(dLon/2) * Math.sin(dLon/2)
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
}

async function getLocationFromIP(ip: string): Promise<{ lat: number; lon: number; city: string } | null> {
  try {
    if (ip === "unknown" || ip === "127.0.0.1" || ip.startsWith("192.168")) return null
    const res = await fetch("http://ip-api.com/json/" + ip)
    const data = await res.json()
    if (data.status === "success") return { lat: data.lat, lon: data.lon, city: data.city + ", " + data.country }
    return null
  } catch { return null }
}

export async function runRBAChecks(params: { userId: string; toAccountNumber: string; amount: number; ipAddress: string }): Promise<RBAResult> {
  const { userId, toAccountNumber, amount, ipAddress } = params
  let riskScore = 0
  const reasons: string[] = []
  let blocked = false
  let blockReason: string | null = null
  let requiresStepUp = false
  let stepUpReason: string | null = null

  // Verificăm lista neagră DOAR pentru IP-uri reale; "unknown"/localhost/IP privat nu sunt blocabile,
  // ca să nu blocăm toți utilizatorii de pe localhost în dezvoltare.
  if (isRealIp(ipAddress)) {
    const blacklisted = await prisma.blacklistedIP.findUnique({ where: { ip: ipAddress } })
    if (blacklisted) {
      return { allowed: false, requiresStepUp: false, stepUpReason: null, blocked: true, blockReason: "IP blacklisted: " + blacklisted.reason, riskScore: 100, flagged: true, flagReason: "Blacklisted IP" }
    }
  }

  if (amount > 1000) {
    requiresStepUp = true
    stepUpReason = "High-value transaction: $" + amount + " exceeds $1000 limit"
    riskScore += 30
    reasons.push("High amount")
  }

  const isKnownBeneficiary = await prisma.beneficiary.findUnique({ where: { userId_accountNumber: { userId, accountNumber: toAccountNumber } } })
  if (!isKnownBeneficiary) {
    requiresStepUp = true
    stepUpReason = stepUpReason ? stepUpReason + " + New beneficiary" : "Transfer to unknown beneficiary requires verification"
    riskScore += 25
    reasons.push("New beneficiary")
  }

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
  const recentAccount = await prisma.account.findFirst({ where: { userId }, include: { transactions: { where: { createdAt: { gte: oneHourAgo } }, orderBy: { createdAt: "desc" } } } })
  if (recentAccount && recentAccount.transactions.length >= 5) { riskScore += 20; reasons.push("High velocity") }
  const recentTotal = recentAccount?.transactions.reduce((s, t) => s + t.amount, 0) ?? 0
  if (recentTotal + amount > 10000) { riskScore += 25; reasons.push("Hourly limit exceeded") }

  const lastLogin = await prisma.loginHistory.findFirst({ where: { userId, success: true }, orderBy: { createdAt: "desc" } })
  if (lastLogin?.ipAddress && lastLogin.ipAddress !== ipAddress) {
    const [prevLoc, currLoc] = await Promise.all([getLocationFromIP(lastLogin.ipAddress), getLocationFromIP(ipAddress)])
    if (prevLoc && currLoc) {
      const distanceKm = getDistanceKm(prevLoc.lat, prevLoc.lon, currLoc.lat, currLoc.lon)
      const timeDiffHours = (Date.now() - new Date(lastLogin.createdAt).getTime()) / (1000 * 60 * 60)
      const maxPossibleDistance = 900 * timeDiffHours
      if (distanceKm > maxPossibleDistance && distanceKm > 100) {
        blocked = true
        blockReason = "Geographical impossibility: " + prevLoc.city + " to " + currLoc.city + " (" + Math.round(distanceKm) + "km)"
        riskScore = 100
      } else if (distanceKm > 500) { riskScore += 20; reasons.push("Unusual location") }
    }
  }

  return { allowed: !blocked, requiresStepUp, stepUpReason, blocked, blockReason, riskScore, flagged: riskScore >= 40 || reasons.length >= 2, flagReason: reasons.length > 0 ? reasons.join(", ") : null }
}
