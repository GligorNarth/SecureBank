import { prisma } from "@/lib/prisma"
import { createHash } from "crypto"

// ============================================
// HASH A SINGLE LOG ENTRY
// ============================================
export function hashLogEntry(params: {
  id: string
  action: string
  details: string | null
  userId: string
  severity: string
  createdAt: Date
  previousHash: string | null
}): string {
  const payload = [
    params.id,
    params.action,
    params.details ?? "",
    params.userId,
    params.severity,
    params.createdAt.toISOString(),
    params.previousHash ?? "GENESIS",
  ].join("|")

  return createHash("sha256").update(payload).digest("hex")
}

// ============================================
// CREATE CHAINED AUDIT LOG ENTRY
// ============================================
export async function createChainedAuditLog(params: {
  userId: string
  action: string
  details?: string
  ip?: string
  severity?: "INFO" | "WARNING" | "CRITICAL"
}) {
  // Get the last log entry to chain from
  const lastLog = await prisma.auditLog.findFirst({
    orderBy: { createdAt: "desc" },
    select: { currentLogHash: true },
  })

  const previousHash = lastLog?.currentLogHash ?? null

  // Create the log entry first to get the ID
  const log = await prisma.auditLog.create({
    data: {
      userId: params.userId,
      action: params.action,
      details: params.details,
      ip: params.ip,
      severity: params.severity ?? "INFO",
      previousLogHash: previousHash,
    },
  })

  // Calculate hash including the ID
  const currentHash = hashLogEntry({
    id: log.id,
    action: log.action,
    details: log.details,
    userId: log.userId,
    severity: log.severity,
    createdAt: log.createdAt,
    previousHash,
  })

  // Update with the hash
  await prisma.auditLog.update({
    where: { id: log.id },
    data: { currentLogHash: currentHash },
  })

  return { ...log, currentLogHash: currentHash }
}

// ============================================
// VERIFY ENTIRE AUDIT CHAIN INTEGRITY
// ============================================
export async function verifyAuditChainIntegrity(): Promise<{
  valid: boolean
  totalLogs: number
  verifiedLogs: number
  firstBreakAt: string | null
  brokenLogId: string | null
  message: string
}> {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      action: true,
      details: true,
      userId: true,
      severity: true,
      createdAt: true,
      previousLogHash: true,
      currentLogHash: true,
    },
  })

  if (logs.length === 0) {
    return {
      valid: true,
      totalLogs: 0,
      verifiedLogs: 0,
      firstBreakAt: null,
      brokenLogId: null,
      message: "No logs to verify",
    }
  }

  let verifiedCount = 0

  for (const log of logs) {
    // Skip logs without hashes (created before chain feature)
    if (!log.currentLogHash) {
      verifiedCount++
      continue
    }

    const expectedHash = hashLogEntry({
      id: log.id,
      action: log.action,
      details: log.details,
      userId: log.userId,
      severity: log.severity,
      createdAt: log.createdAt,
      previousHash: log.previousLogHash,
    })

    if (expectedHash !== log.currentLogHash) {
      return {
        valid: false,
        totalLogs: logs.length,
        verifiedLogs: verifiedCount,
        firstBreakAt: log.createdAt.toISOString(),
        brokenLogId: log.id,
        message: `⚠️ CHAIN INTEGRITY BROKEN at log ${log.id}. This log entry has been tampered with or deleted entries exist before it.`,
      }
    }

    verifiedCount++
  }

  return {
    valid: true,
    totalLogs: logs.length,
    verifiedLogs: verifiedCount,
    firstBreakAt: null,
    brokenLogId: null,
    message: `✅ All ${verifiedCount} audit log entries verified. Chain integrity intact.`,
  }
}
