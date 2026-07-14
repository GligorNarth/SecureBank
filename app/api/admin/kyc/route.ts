import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { completeKYCVerification, initiateKYC } from "@/lib/services/kyc"

// GET ?userId= — pentru butonul "KYC Verify" din panoul admin: întoarce tichetul de securitate al
// utilizatorului + pozele de verificare trimise (selfie live + act de identitate), pentru analiză side-by-side.
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    const userId = req.nextUrl.searchParams.get("userId")
    if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 })

    const [user, ticket, vault] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, status: true, trustScore: true } }),
      prisma.securityTicket.findUnique({
        where: { userId },
        select: { id: true, status: true, urgencyLevel: true, triggerReason: true, faceMatchScore: true, recoveryToken: true, createdAt: true },
      }),
      prisma.quarantineVault.findUnique({
        where: { userId },
        select: { selfiePhoto: true, idPhoto: true, faceMatchScore: true, amount: true, aiVerified: true },
      }),
    ])

    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })

    return NextResponse.json({
      user,
      ticket,
      selfiePhoto: vault?.selfiePhoto ?? null,
      idPhoto: vault?.idPhoto ?? null,
      faceMatchScore: vault?.faceMatchScore ?? ticket?.faceMatchScore ?? null,
      vaultAmount: vault?.amount ?? null,
      aiVerified: vault?.aiVerified ?? false,
    })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session || session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { userId, action, liveFrameBase64, idPhotoBase64 } = await req.json()

    if (action === "initiate") {
      const record = await initiateKYC(userId)
      return NextResponse.json({ success: true, record })
    }

    if (action === "verify") {
      const result = await completeKYCVerification(
        userId,
        session.user.id,
        liveFrameBase64 ?? "mock",
        idPhotoBase64 ?? "mock"
      )
      return NextResponse.json({ success: true, ...result })
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
