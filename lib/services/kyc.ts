import { prisma } from "@/lib/prisma"

// ============================================
// AI FACE MATCHING (Pseudo-code / Mock)
// In production: replace with AWS Rekognition
// or Azure Face API call
// ============================================
export async function performFaceMatch(
  liveFrameBase64: string,
  idPhotoBase64: string
): Promise<{ confidence: number; passed: boolean }> {
  // PRODUCTION INTEGRATION:
  // const rekognition = new AWS.Rekognition()
  // const result = await rekognition.compareFaces({
  //   SourceImage: { Bytes: Buffer.from(liveFrameBase64, "base64") },
  //   TargetImage: { Bytes: Buffer.from(idPhotoBase64, "base64") },
  //   SimilarityThreshold: 90,
  // }).promise()
  // return {
  //   confidence: result.FaceMatches[0]?.Similarity ?? 0,
  //   passed: (result.FaceMatches[0]?.Similarity ?? 0) >= 95,
  // }

  // MOCK for thesis demo — simulates a real API response
  const mockConfidence = 95 + Math.random() * 4 // 95-99%
  return {
    confidence: parseFloat(mockConfidence.toFixed(2)),
    passed: mockConfidence >= 95,
  }
}

// ============================================
// INITIATE KYC FOR A USER
// ============================================
export async function initiateKYC(userId: string) {
  const existing = await prisma.kYCRecord.findUnique({ where: { userId } })
  if (existing && existing.status === "PASSED") {
    throw new Error("KYC already completed for this user")
  }

  return await prisma.kYCRecord.upsert({
    where: { userId },
    create: { userId, status: "IN_PROGRESS" },
    update: { status: "IN_PROGRESS" },
  })
}

// ============================================
// COMPLETE KYC WITH FACE MATCH RESULT
// ============================================
export async function completeKYCVerification(
  userId: string,
  adminId: string,
  liveFrameBase64: string,
  idPhotoBase64: string
) {
  const { confidence, passed } = await performFaceMatch(liveFrameBase64, idPhotoBase64)

  const status = passed ? "PASSED" : "FAILED"

  await prisma.kYCRecord.update({
    where: { userId },
    data: {
      status,
      faceMatchScore: confidence,
      verifiedBy: adminId,
      verifiedAt: new Date(),
    },
  })

  await prisma.auditLog.create({
    data: {
      userId,
      action: "KYC_VERIFICATION",
      details: `KYC ${status} by admin ${adminId}. Face match confidence: ${confidence}%`,
      severity: passed ? "INFO" : "WARNING",
    },
  })

  return { status, confidence, passed }
}
