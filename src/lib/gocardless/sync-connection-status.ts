import 'server-only';

import type { BankConnection } from '@prisma/client';

import { db } from '@/lib/db';

import { resolveConnectionStatus } from './bank-connection-rules';
import { getRequisition } from './client';

/**
 * Brings the stored status of a linked Bankanbindung up to date: expired once its access end has
 * passed, or expired/suspended when GoCardless says so. The status otherwise changes only in the
 * callback, so without this an expired Bankanbindung would keep showing as linked.
 * Trusts the caller to have checked access to the connection's project.
 */
export async function syncBankConnectionStatusUnsafe(connection: BankConnection): Promise<BankConnection> {
  if (connection.status !== 'LN') {
    return connection;
  }

  let remoteStatus: string = connection.status;
  try {
    remoteStatus = (await getRequisition(connection.requisitionId)).status;
  } catch {
    // GoCardless unreachable: keep its last known status, but still apply the local access end.
  }

  const status = resolveConnectionStatus({
    remoteStatus,
    accessExpiresAt: connection.accessExpiresAt,
    now: new Date(),
  });

  if (status === connection.status) {
    return connection;
  }

  return db.bankConnection.update({ where: { id: connection.id }, data: { status } });
}
