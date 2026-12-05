-- CreateEnum
CREATE TYPE "InvestorDeclarationForm" AS ENUM ('CONTRACT_BLOCK', 'SEPARATE_FORM');

-- AlterTable
ALTER TABLE "Configuration" ADD COLUMN     "altfgDefaultDeclarationForm" "InvestorDeclarationForm";

-- AlterTable
ALTER TABLE "Loan" ADD COLUMN     "investorDeclarationForm" "InvestorDeclarationForm";
