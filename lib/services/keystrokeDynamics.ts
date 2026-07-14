import { prisma } from "@/lib/prisma"
import { applyTrustScoreInfraction } from "./trustScore"

export interface KeystrokeProfile {
  deltas: number[]
  mean: number
  stdDev: number
}

// ============================================
// STATISTICAL ANALYSIS
// ============================================
function calculateMean(deltas: number[]): number {
  return deltas.reduce((a, b) => a + b, 0) / deltas.length
}

function calculateStdDev(deltas: number[], mean: number): number {
  const variance = deltas.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / deltas.length
  return Math.sqrt(variance)
}

function euclideanDistance(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length)
  let sum = 0
  for (let i = 0; i < len; i++) {
    sum += Math.pow(a[i] - b[i], 2)
  }
  return Math.sqrt(sum / len)
}

// ============================================
// BUILD BASELINE FROM TYPING HISTORY
// ============================================
export function buildProfile(deltas: number[]): KeystrokeProfile {
  const mean = calculateMean(deltas)
  const stdDev = calculateStdDev(deltas, mean)
  return { deltas, mean, stdDev }
}

// ============================================
// COMPARE INCOMING PATTERN TO BASELINE
// ============================================
export function compareKeystrokePatterns(
  baseline: KeystrokeProfile,
  incoming: number[]
): {
  distance: number
  deviation: number
  anomalyScore: number
  isAnomaly: boolean
} {
  const incomingMean = calculateMean(incoming)
  const meanDiff = Math.abs(baseline.mean - incomingMean)
  const distance = euclideanDistance(baseline.deltas, incoming)

  // Normalized deviation from baseline
  const deviation = baseline.stdDev > 0 ? meanDiff / baseline.stdDev : meanDiff

  // Anomaly score 0-100
  const anomalyScore = Math.min(100, Math.round((deviation / 3) * 100))
  const isAnomaly = deviation > 2.5 || distance > 200

  return { distance, deviation, anomalyScore, isAnomaly }
}

// ============================================
// PROCESS KEYSTROKE EVENT
// ============================================
export async function processKeystrokeEvent(
  userId: string,
  incomingDeltas: number[],
  ipAddress: string,
  action: string
): Promise<{
  isAnomaly: boolean
  anomalyScore: number
  requiresStepUp: boolean
  message: string
}> {
  if (!incomingDeltas || incomingDeltas.length < 3) {
    return { isAnomaly: false, anomalyScore: 0, requiresStepUp: false, message: "Insufficient data" }
  }

  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) return { isAnomaly: false, anomalyScore: 0, requiresStepUp: false, message: "User not found" }

  // No baseline yet — store this as the baseline
  if (!user.keystrokeBaseline) {
    const profile = buildProfile(incomingDeltas)
    await prisma.user.update({
      where: { id: userId },
      data: { keystrokeBaseline: JSON.stringify(profile) },
    })
    return {
      isAnomaly: false,
      anomalyScore: 0,
      requiresStepUp: false,
      message: "Baseline profile created",
    }
  }

  // Compare against baseline
  const baseline: KeystrokeProfile = JSON.parse(user.keystrokeBaseline)
  const result = compareKeystrokePatterns(baseline, incomingDeltas)

  if (result.isAnomaly) {
    // Decay trust score
    await applyTrustScoreInfraction(
      userId,
      "NEW_DEVICE_NEW_IP",
      ipAddress,
      `Keystroke anomaly detected. Score: ${result.anomalyScore}%, Distance: ${result.distance.toFixed(2)}`
    )

    await prisma.auditLog.create({
      data: {
        userId,
        action: "KEYSTROKE_ANOMALY",
        details: `Typing pattern mismatch on ${action}. Anomaly score: ${result.anomalyScore}%`,
        ip: ipAddress,
        severity: "WARNING",
      },
    })

    return {
      isAnomaly: true,
      anomalyScore: result.anomalyScore,
      requiresStepUp: true,
      message: `Typing pattern anomaly detected (score: ${result.anomalyScore}%). Step-up authentication required.`,
    }
  }

  // Update baseline with weighted average (gradual learning)
  const updatedDeltas = baseline.deltas.map((val, i) =>
    i < incomingDeltas.length ? val * 0.8 + incomingDeltas[i] * 0.2 : val
  )
  const updatedProfile = buildProfile(updatedDeltas)
  await prisma.user.update({
    where: { id: userId },
    data: { keystrokeBaseline: JSON.stringify(updatedProfile) },
  })

  return {
    isAnomaly: false,
    anomalyScore: result.anomalyScore,
    requiresStepUp: false,
    message: "Typing pattern normal",
  }
}
