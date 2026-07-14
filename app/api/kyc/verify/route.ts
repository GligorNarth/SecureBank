import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { encrypt } from "@/lib/services/encryption"
import { restoreFromQuarantine } from "@/lib/services/quarantine"
import { createSecurityTicket } from "@/lib/services/securityTicket"

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const { selfiePhoto, idPhoto, faceMatchScore } = await req.json()

    if (!selfiePhoto || !idPhoto || faceMatchScore === undefined) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    const user = await prisma.user.findUnique({ where: { id: session.user.id } })
    if (!user || user.status !== "QUARANTINED") {
      return NextResponse.json({ error: "Account is not quarantined" }, { status: 400 })
    }

    // Asigurăm existența vault-ului: un cont poate fi marcat QUARANTINED și fără un vault creat
    // (ex. carantină manuală din panoul admin), caz în care un .update() direct arunca P2025.
    let vault = await prisma.quarantineVault.findUnique({ where: { userId: session.user.id } })
    if (!vault) {
      vault = await prisma.quarantineVault.create({
        data: { userId: session.user.id, amount: 0, reason: "KYC identity verification" },
      })
    }

    const passed = faceMatchScore >= 70

    if (passed) {
      // AUTO RESTORE — AI verified successfully. Salvăm pozele/scorul, apoi restaurare COMPLETĂ atomică
      // (status ACTIVE, trustScore 100, tichet RESOLVED, fonduri din vault, IP scos din blacklist).
      await prisma.quarantineVault.update({
        where: { userId: session.user.id },
        data: { selfiePhoto, idPhoto, faceMatchScore, aiVerified: true },
      })
      await prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: "KYC_AI_AUTO_RESTORED",
          details: encrypt(`AI face match score: ${faceMatchScore}%. Account auto-restored.`),
          severity: "CRITICAL",
        },
      })

      const result = await restoreFromQuarantine(session.user.id, "AI_AUTO_RESTORE", {
        trustScore: 100,
        clearBlacklist: true,
      })

      return NextResponse.json({
        success: true,
        passed: true,
        autoRestored: true,
        faceMatchScore,
        restoredAmount: result.restoredAmount,
        redirect: "/dashboard",
        message: "Identity verified! Your account has been restored and funds returned.",
      })
    } else {
      // FAILED — generăm cod de recuperare ȘI escaladăm un tichet de securitate către admin.
      const tokenRaw = `REC-${Math.floor(1000 + Math.random() * 9000)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`

      vault = await prisma.quarantineVault.update({
        where: { userId: session.user.id },
        data: {
          selfiePhoto,
          idPhoto,
          faceMatchScore,
          aiVerified: false,
          recoveryToken: tokenRaw,
        },
      })

      await prisma.auditLog.create({
        data: {
          userId: session.user.id,
          action: "KYC_AI_FAILED",
          details: encrypt(`AI face match failed. Score: ${faceMatchScore}%. Recovery token issued.`),
          severity: "WARNING",
        },
      })

      // Creează/actualizează tichetul (upsert → OPEN + CRITICAL prin calculateUrgency) și îl întoarce către UI.
      await createSecurityTicket({
        userId: session.user.id,
        triggerReason: `Verificare facială KYC eșuată (scor ${faceMatchScore}%) — necesită analiză manuală`,
        faceMatchScore,
        vaultAmount: vault.amount,
        recoveryToken: tokenRaw,
        trustScore: 0,
        status: "QUARANTINED",
      })
      const ticket = await prisma.securityTicket.findUnique({
        where: { userId: session.user.id },
        select: { id: true, status: true, urgencyLevel: true, triggerReason: true, createdAt: true },
      })

      return NextResponse.json({
        success: true,
        passed: false,
        autoRestored: false,
        faceMatchScore,
        recoveryToken: tokenRaw,
        ticket,
        message: "Verificarea automată a eșuat. Cererea a fost rutată către un administrator pentru analiză manuală.",
      })
    }
  } catch (error) {
    console.error("KYC verify error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
