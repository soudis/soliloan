import { db } from '@/lib/db';
import { loadAltfgNotificationFactsUnsafe } from '@/lib/offerings/altfg-notification-facts';

import type { NotificationExtras } from './notification-extras';

export async function loadNotificationExtras(projectId: string): Promise<NotificationExtras> {
  const [batch, investmentTypes, altfg] = await Promise.all([
    db.bankImportBatch.findUnique({
      where: { projectId },
      select: { _count: { select: { rows: true } } },
    }),
    db.investmentType.findMany({
      where: { projectId },
      select: { id: true, limitationType: true, name: true },
      orderBy: { interestRate: 'asc' },
    }),
    loadAltfgNotificationFactsUnsafe(projectId),
  ]);

  return {
    importBatchRowCount: batch?._count.rows ?? 0,
    investmentTypes,
    altfg,
  };
}
