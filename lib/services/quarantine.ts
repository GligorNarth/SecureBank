import { prisma } from "@/lib/prisma"
import { createSecurityTicket } from "./securityTicket"
import { isRealIp } from "@/lib/utils/ip"

export async function triggerEmergencyQuarantine(userId: string, attackerIp: string, reason: string) {
  const account = await prisma.account.findFirst({ where: { userId } })
  if (!account) throw new Error("Account not found")

  const balanceToQuarantine = account.balance
  const user = await prisma.user.findUnique({ where: { id: userId } })

  // Lista neagră se aplică DOAR pe IP-uri reale (publice). Nu blocăm niciodată "unknown"/localhost/IP privat,
  // altfel un singur incident pe localhost ar bloca toți utilizatorii.
  const blacklistIp = isRealIp(attackerIp)

  // Tranzactie interactiva: toate scrierile — inclusiv crearea tichetului de securitate —
  // reusesc sau esueaza impreuna; nu poate ramane un cont carantinat fara tichet.
  await prisma.$transaction(async (tx) => {
    await tx.account.update({
      where: { id: account.id },
      data: { balance: 0, status: "QUARANTINED" },
    })
    await tx.quarantineVault.upsert({
      where: { userId },
      create: { userId, amount: balanceToQuarantine, reason },
      update: { amount: balanceToQuarantine, reason, restoredAt: null },
    })
    await tx.user.update({
      where: { id: userId },
      data: { status: "QUARANTINED", trustScore: 0 },
    })
    await tx.userSession.updateMany({
      where: { userId },
      data: { isActive: false },
    })
    if (blacklistIp) {
      await tx.blacklistedIP.upsert({
        where: { ip: attackerIp },
        create: { ip: attackerIp, reason, userId },
        update: { reason },
      })
    }
    await tx.auditLog.create({
      data: {
        userId,
        action: "EMERGENCY_QUARANTINE",
        details: `Balance of $${balanceToQuarantine} quarantined.${blacklistIp ? ` IP ${attackerIp} blacklisted.` : ""} Reason: ${reason}`,
        ip: attackerIp,
        severity: "CRITICAL",
      },
    })
    await createSecurityTicket({
      userId,
      triggerReason: reason,
      anomalousIP: attackerIp,
      vaultAmount: balanceToQuarantine,
      trustScore: 0,
      status: "QUARANTINED",
    }, tx)
  })

  return {
    success: true,
    quarantinedAmount: balanceToQuarantine,
    message: `Account quarantined. $${balanceToQuarantine} secured in vault.`,
  }
}

export async function restoreFromQuarantine(
  userId: string,
  adminId: string,
  options?: { trustScore?: number; clearBlacklist?: boolean },
) {
  const vault = await prisma.quarantineVault.findUnique({ where: { userId } })
  if (!vault) throw new Error("No quarantine vault found")

  // Implicit: 50 (recuperare self-service KYC). Aprobarea de către admin trimite 100 + curățarea listei negre.
  const trustScore = options?.trustScore ?? 50
  const clearBlacklist = options?.clearBlacklist ?? false

  const ops = [
    prisma.account.updateMany({
      where: { userId },
      data: { balance: vault.amount, status: "ACTIVE" },
    }),
    prisma.quarantineVault.update({
      where: { userId },
      data: { restoredAt: new Date(), adminApproved: true },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { status: "ACTIVE", trustScore, failedLoginAttempts: 0 },
    }),
    // Tichetul devine RESOLVED ca parte din aceeași tranzacție atomică.
    prisma.securityTicket.updateMany({
      where: { userId, status: { in: ["OPEN", "UNDER_REVIEW"] } },
      data: { status: "RESOLVED", reviewedBy: adminId },
    }),
    prisma.auditLog.create({
      data: {
        userId,
        action: "QUARANTINE_RESTORED",
        details: `Account restored by admin ${adminId}. $${vault.amount} returned. Trust score reset to ${trustScore}.`,
        severity: "CRITICAL",
      },
    }),
    // La aprobarea adminului, scoatem IP-ul utilizatorului de pe lista neagră ca să poată reintra.
    ...(clearBlacklist ? [prisma.blacklistedIP.deleteMany({ where: { userId } })] : []),
  ]

  await prisma.$transaction(ops)

  return {
    success: true,
    restoredAmount: vault.amount,
    message: "Account restored successfully.",
  }
}
