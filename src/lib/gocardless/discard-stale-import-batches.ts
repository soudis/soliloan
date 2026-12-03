import 'server-only';

import { db } from '@/lib/db';

import { getStaleImportCutoff } from './bank-connection-rules';

/**
 * Discards Bankimport batches nobody loaded or edited for 30 days (ADR 0015). Their rows are
 * recorded as discarded, like "Restliche Zeilen verwerfen", so the next load does not fetch them
 * again. Runs from the cron route for all projects, so it checks no access.
 */
export async function discardStaleImportBatchesUnsafe(now = new Date()): Promise<{ batches: number; rows: number }> {
  const stale = await db.bankImportBatch.findMany({
    where: { updatedAt: { lt: getStaleImportCutoff(now) } },
    include: { rows: { select: { bankTransactionId: true } } },
  });

  let rows = 0;
  for (const batch of stale) {
    await db.$transaction([
      db.importedBankTransaction.createMany({
        data: batch.rows.map((row) => ({
          connectionId: batch.connectionId,
          bankTransactionId: row.bankTransactionId,
          transactionId: null,
        })),
        skipDuplicates: true,
      }),
      db.bankImportBatch.delete({ where: { id: batch.id } }),
    ]);
    rows += batch.rows.length;
  }

  return { batches: stale.length, rows };
}
