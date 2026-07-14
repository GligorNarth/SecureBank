-- CreateEnum
CREATE TYPE "InteractionType" AS ENUM ('VOICE_CALL', 'OFFICIAL_EMAIL');

-- CreateEnum
CREATE TYPE "InteractionStatus" AS ENUM ('ACTIVE', 'ENDED', 'EXPIRED');

-- CreateTable
CREATE TABLE "LiveBankInteraction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "interactionType" "InteractionType" NOT NULL,
    "status" "InteractionStatus" NOT NULL DEFAULT 'ACTIVE',
    "initiatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "LiveBankInteraction_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "LiveBankInteraction" ADD CONSTRAINT "LiveBankInteraction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveBankInteraction" ADD CONSTRAINT "LiveBankInteraction_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
