-- AlterEnum
ALTER TYPE "Entity" ADD VALUE 'bank_connection';

-- Staged rows no longer keep the full GoCardless transaction JSON (#177, #209).
ALTER TABLE "BankImportRow" DROP COLUMN "raw";

-- A batch whose Bankanbindung is already gone holds bank data nobody can import: remove it
-- before the foreign key below makes unlinking delete staged rows.
DELETE FROM "BankImportBatch"
WHERE "connectionId" NOT IN (SELECT "id" FROM "BankConnection");

-- CreateIndex
CREATE INDEX "BankImportBatch_connectionId_idx" ON "BankImportBatch"("connectionId");

-- AddForeignKey
ALTER TABLE "BankImportBatch" ADD CONSTRAINT "BankImportBatch_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "BankConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
