/*
  Warnings:

  - A unique constraint covering the columns `[recoveryToken]` on the table `QuarantineVault` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "QuarantineVault" ADD COLUMN     "adminApproved" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "aiVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "faceMatchScore" DOUBLE PRECISION,
ADD COLUMN     "idPhoto" TEXT,
ADD COLUMN     "recoveryToken" TEXT,
ADD COLUMN     "selfiePhoto" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "QuarantineVault_recoveryToken_key" ON "QuarantineVault"("recoveryToken");
