import type { BankConnection } from '@prisma/client';

import { db } from '@/lib/db';
import { syncBankConnectionStatusUnsafe } from '@/lib/gocardless/sync-connection-status';

/** Returns the bank connections linked to a project (most recent first), with an up-to-date status. */
export async function getBankConnections(projectId: string): Promise<BankConnection[]> {
  const connections = await db.bankConnection.findMany({
    where: { projectId },
    orderBy: { createdAt: 'desc' },
  });
  return Promise.all(connections.map(syncBankConnectionStatusUnsafe));
}
