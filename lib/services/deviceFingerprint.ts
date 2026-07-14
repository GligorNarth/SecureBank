import { prisma } from "@/lib/prisma"
import { applyTrustScoreInfraction } from "./trustScore"

export interface DeviceInfo {
  userAgent: string
  ipAddress: string
  fingerprint: string
}

export function generateFingerprint(userAgent: string, acceptLanguage?: string): string {
  const { createHash } = require("crypto")
  const raw = `${userAgent}|${acceptLanguage ?? "unknown"}`
  return createHash("sha256").update(raw).digest("hex").slice(0, 16)
}

export async function checkDeviceFingerprint(
  userId: string,
  device: DeviceInfo
): Promise<{
  isKnownDevice: boolean
  isKnownIP: boolean
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
  action: string
}> {
  const recentSessions = await prisma.userSession.findMany({
    where: { userId, isActive: true },
    orderBy: { lastUsedAt: "desc" },
    take: 10,
  })

  const loginHistory = await prisma.loginHistory.findMany({
    where: { userId, success: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  })

  const knownFingerprints = new Set(recentSessions.map(s => s.userAgent))
  const knownIPs = new Set(loginHistory.map(l => l.ipAddress).filter(Boolean))

  const isKnownDevice = knownFingerprints.has(device.userAgent)
  const isKnownIP = knownIPs.has(device.ipAddress)

  let riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" = "LOW"
  let action = "ALLOW"

  if (isKnownDevice && isKnownIP) {
    riskLevel = "LOW"
    action = "ALLOW"
  } else if (isKnownDevice && !isKnownIP) {
    // Known device, new IP — acceptable (mobile switching networks)
    riskLevel = "LOW"
    action = "ALLOW_LOG"
    await applyTrustScoreInfraction(
      userId,
      "KNOWN_DEVICE_NEW_IP",
      device.ipAddress,
      `Known device on new IP: ${device.ipAddress}`
    )
  } else if (!isKnownDevice && isKnownIP) {
    // New device, known IP — medium risk
    riskLevel = "MEDIUM"
    action = "REQUIRE_2FA"
    await applyTrustScoreInfraction(
      userId,
      "UNKNOWN_DEVICE",
      device.ipAddress,
      `Unknown device fingerprint: ${device.fingerprint}`
    )
  } else {
    // New device AND new IP — high risk
    riskLevel = "HIGH"
    action = "REQUIRE_2FA"
    await applyTrustScoreInfraction(
      userId,
      "NEW_DEVICE_NEW_IP",
      device.ipAddress,
      `Unknown device and IP. Fingerprint: ${device.fingerprint}`
    )
  }

  return { isKnownDevice, isKnownIP, riskLevel, action }
}

export async function registerDevice(
  userId: string,
  device: DeviceInfo
): Promise<void> {
  // Store session with device info
  await prisma.userSession.create({
    data: {
      userId,
      token: require("crypto").randomBytes(32).toString("hex"),
      ipAddress: device.ipAddress,
      userAgent: device.userAgent,
      isActive: true,
    },
  })

  // Store login history
  await prisma.loginHistory.create({
    data: {
      userId,
      ipAddress: device.ipAddress,
      userAgent: device.userAgent,
      success: true,
    },
  })
}
