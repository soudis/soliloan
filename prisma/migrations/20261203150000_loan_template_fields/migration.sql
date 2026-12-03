-- Kreditvorlage: new preset fields (ADR 0016)
ALTER TABLE "LoanTemplate" ADD COLUMN     "altInterestMethod" "InterestMethod",
ADD COLUMN     "interestPaymentType" "InterestPaymentType",
ADD COLUMN     "isSavingsContract" BOOLEAN,
ADD COLUMN     "savingsDepositCount" INTEGER,
ADD COLUMN     "savingsRateType" "SavingsRateType";

-- Keep a legacy default before dropping the unused column: only where no template is marked default yet.
UPDATE "LoanTemplate" AS t
SET "isDefault" = true
FROM "Configuration" AS c
WHERE c."defaultLoanTemplateId" = t."id"
  AND t."configurationId" = c."id"
  AND NOT EXISTS (
    SELECT 1 FROM "LoanTemplate" AS d WHERE d."configurationId" = c."id" AND d."isDefault"
  );

ALTER TABLE "Configuration" DROP COLUMN "defaultLoanTemplateId";

-- Kredit: the Kreditvorlage it was created from
ALTER TABLE "Loan" ADD COLUMN     "loanTemplateId" TEXT;

CREATE INDEX "Loan_loanTemplateId_idx" ON "Loan"("loanTemplateId");

ALTER TABLE "Loan" ADD CONSTRAINT "Loan_loanTemplateId_fkey" FOREIGN KEY ("loanTemplateId") REFERENCES "LoanTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
