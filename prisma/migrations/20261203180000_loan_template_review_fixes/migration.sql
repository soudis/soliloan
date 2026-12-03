-- Kreditvorlage: the Ansparvertrag rule becomes an enum instead of a nullable boolean.
CREATE TYPE "SavingsContractRule" AS ENUM ('FREE', 'REQUIRED', 'EXCLUDED');

ALTER TABLE "LoanTemplate" ADD COLUMN "savingsContractRule" "SavingsContractRule" NOT NULL DEFAULT 'FREE';

UPDATE "LoanTemplate"
SET "savingsContractRule" = CASE "isSavingsContract"
  WHEN true THEN 'REQUIRED'::"SavingsContractRule"
  WHEN false THEN 'EXCLUDED'::"SavingsContractRule"
  ELSE 'FREE'::"SavingsContractRule"
END;

ALTER TABLE "LoanTemplate" DROP COLUMN "isSavingsContract";

-- Empty Kreditbetrag and interest rate bounds used to be saved as 0. A bound of 0 now fixes or
-- limits the value, so stored zeros become "no bound". A deliberate 0 % has to be entered again.
UPDATE "LoanTemplate" SET "minAmount" = NULL WHERE "minAmount" = 0;
UPDATE "LoanTemplate" SET "maxAmount" = NULL WHERE "maxAmount" = 0;
UPDATE "LoanTemplate" SET "minInterestRate" = NULL WHERE "minInterestRate" = 0;
UPDATE "LoanTemplate" SET "maxInterestRate" = NULL WHERE "maxInterestRate" = 0;
