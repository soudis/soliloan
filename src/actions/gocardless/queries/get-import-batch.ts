import { db } from '@/lib/db';
import { syncBankConnectionStatusUnsafe } from '@/lib/gocardless/sync-connection-status';

/** Returns the single linked bank connection for a project, if any; none once its access has expired. */
export async function getLinkedBankConnection(projectId: string) {
  const connection = await db.bankConnection.findFirst({
    where: { projectId, status: 'LN' },
    orderBy: { createdAt: 'desc' },
  });
  if (!connection) {
    return null;
  }
  const synced = await syncBankConnectionStatusUnsafe(connection);
  return synced.status === 'LN' ? synced : null;
}

export async function getImportBatch(projectId: string) {
  return db.bankImportBatch.findUnique({
    where: { projectId },
    include: {
      rows: {
        orderBy: { bookingDate: 'desc' },
      },
    },
  });
}
