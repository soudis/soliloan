-- CreateEnum
CREATE TYPE "OfferingRegime" AS ENUM ('WITHOUT_INFORMATION_PACKAGE', 'WITH_INFORMATION_PACKAGE');

-- CreateEnum
CREATE TYPE "InformationPackageFileKind" AS ENUM ('INFORMATION_SHEET', 'ANNUAL_FINANCIAL_STATEMENT', 'BUSINESS_PLAN', 'CONTRACT_TERMS', 'AUDIT_CONFIRMATION', 'VKI_PROOF', 'OTHER');

-- CreateEnum
CREATE TYPE "DeliveryChannel" AS ENUM ('IN_PERSON', 'POST', 'EMAIL', 'PORTAL');

-- CreateEnum
CREATE TYPE "DeliveryEvidence" AS ENUM ('SEPARATE_RECEIPT', 'CONTRACT_BLOCK', 'NONE');

-- CreateEnum
CREATE TYPE "InvestorDeclarationGround" AS ENUM ('DOUBLE_NET_INCOME', 'TEN_PERCENT_FINANCIAL_ASSETS', 'UNKNOWN');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Entity" ADD VALUE 'offering';
ALTER TYPE "Entity" ADD VALUE 'information_package_version';
ALTER TYPE "Entity" ADD VALUE 'proof_of_delivery';

-- AlterTable
ALTER TABLE "Configuration" ADD COLUMN     "altfgCompliance" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "altfgComplianceFrom" TIMESTAMP(3),
ADD COLUMN     "altfgDefaultEvidence" "DeliveryEvidence";

-- AlterTable
ALTER TABLE "Lender" ADD COLUMN     "isConsumer" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Loan" ADD COLUMN     "investorDeclaration" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "investorDeclarationBatchId" TEXT,
ADD COLUMN     "investorDeclarationDate" TIMESTAMP(3),
ADD COLUMN     "investorDeclarationGround" "InvestorDeclarationGround",
ADD COLUMN     "offeringId" TEXT;

-- CreateTable
CREATE TABLE "Offering" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "offerStart" TIMESTAMP(3) NOT NULL,
    "offerEnd" TIMESTAMP(3),
    "minimumAmount" DOUBLE PRECISION,
    "maximumAmount" DOUBLE PRECISION NOT NULL,
    "regime" "OfferingRegime" NOT NULL,
    "isPreferred" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Offering_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InformationPackageVersion" (
    "id" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "changeSummary" TEXT,
    "auditorName" TEXT,
    "auditorFunction" TEXT,
    "auditorAddress" TEXT,
    "auditedAt" TIMESTAMP(3),
    "vkiSentAt" TIMESTAMP(3),
    "validFrom" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InformationPackageVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InformationPackageFile" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "kind" "InformationPackageFileKind" NOT NULL,
    "name" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT NOT NULL,

    CONSTRAINT "InformationPackageFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProofOfDelivery" (
    "id" TEXT NOT NULL,
    "loanId" TEXT NOT NULL,
    "versionId" TEXT,
    "deliveredAt" TIMESTAMP(3) NOT NULL,
    "channel" "DeliveryChannel" NOT NULL,
    "evidence" "DeliveryEvidence" NOT NULL,
    "fileId" TEXT,
    "batchId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT NOT NULL,

    CONSTRAINT "ProofOfDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BackfillBatch" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "signDateFrom" TIMESTAMP(3) NOT NULL,
    "signDateTo" TIMESTAMP(3) NOT NULL,
    "offeringId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT NOT NULL,

    CONSTRAINT "BackfillBatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Offering_projectId_number_key" ON "Offering"("projectId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "InformationPackageVersion_offeringId_number_key" ON "InformationPackageVersion"("offeringId", "number");

-- CreateIndex
CREATE INDEX "InformationPackageFile_versionId_idx" ON "InformationPackageFile"("versionId");

-- CreateIndex
CREATE INDEX "ProofOfDelivery_loanId_idx" ON "ProofOfDelivery"("loanId");

-- CreateIndex
CREATE INDEX "ProofOfDelivery_versionId_idx" ON "ProofOfDelivery"("versionId");

-- CreateIndex
CREATE INDEX "Loan_offeringId_idx" ON "Loan"("offeringId");

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "Offering"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_investorDeclarationBatchId_fkey" FOREIGN KEY ("investorDeclarationBatchId") REFERENCES "BackfillBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Offering" ADD CONSTRAINT "Offering_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InformationPackageVersion" ADD CONSTRAINT "InformationPackageVersion_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "Offering"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InformationPackageFile" ADD CONSTRAINT "InformationPackageFile_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "InformationPackageVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InformationPackageFile" ADD CONSTRAINT "InformationPackageFile_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofOfDelivery" ADD CONSTRAINT "ProofOfDelivery_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofOfDelivery" ADD CONSTRAINT "ProofOfDelivery_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "InformationPackageVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofOfDelivery" ADD CONSTRAINT "ProofOfDelivery_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofOfDelivery" ADD CONSTRAINT "ProofOfDelivery_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "BackfillBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProofOfDelivery" ADD CONSTRAINT "ProofOfDelivery_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BackfillBatch" ADD CONSTRAINT "BackfillBatch_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BackfillBatch" ADD CONSTRAINT "BackfillBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
