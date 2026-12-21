-- CreateEnum
CREATE TYPE "DonationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- CreateTable
CREATE TABLE "TextDonation" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "title" TEXT,
    "kind" TEXT NOT NULL,
    "script" TEXT NOT NULL DEFAULT 'LATIN',
    "region" TEXT,
    "yearWritten" INTEGER,
    "email" TEXT,
    "consentVersion" TEXT NOT NULL,
    "status" "DonationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TextDonation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TextDonation_status_createdAt_idx" ON "TextDonation"("status", "createdAt");
