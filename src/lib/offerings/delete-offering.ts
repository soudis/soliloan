import 'server-only';

import { Entity, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { createAuditEntry, getOfferingContext, removeNullFields } from '@/lib/audit-trail';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import { assignLoansWithoutOfferingUnsafe } from './assign-loans-to-offerings';
import { getOfferingInProjectUnsafe } from './offering-access';

/**
 * Deletes an Emission. Its Kredite lose it first and then go, like after a save, to the Emission
 * whose Angebotszeitraum holds their signing date, or stay without one. An Emission whose Infopaket
 * was handed out can only be ended: its Zustellnachweise point at its Infopaket-Versionen.
 */
export async function deleteOfferingUnsafe(projectId: string, offeringId: string) {
  const offering = await getOfferingInProjectUnsafe(projectId, offeringId);
  const handedOutCount = await db.informationPackageVersion.count({
    where: { offeringId: offering.id, validFrom: { not: null } },
  });
  if (handedOutCount > 0) throw new Error('error.offering.cannotDeleteHandedOut');

  const releasedLoanIds = await db.$transaction(async (tx) => {
    const loans = await tx.loan.findMany({ where: { offeringId: offering.id }, select: { id: true } });
    await tx.loan.updateMany({ where: { offeringId: offering.id }, data: { offeringId: null } });
    await tx.offering.delete({ where: { id: offering.id } });
    return loans.map((loan) => loan.id);
  });
  await assignLoansWithoutOfferingUnsafe(projectId);
  const reassigned = releasedLoanIds.length
    ? await db.loan.count({ where: { id: { in: releasedLoanIds }, offeringId: { not: null } } })
    : 0;

  await createAuditEntry(db, {
    entity: Entity.offering,
    operation: Operation.DELETE,
    primaryKey: offering.id,
    before: removeNullFields(offering),
    after: {},
    context: {
      ...getOfferingContext(offering),
      ...(releasedLoanIds.length > 0 && { releasedLoanCount: releasedLoanIds.length }),
    },
    projectId,
  });

  revalidatePath('/offerings');
  revalidatePath('/loans/list');
  invalidateDashboardWidgetResultsCache(projectId);
  return { moved: { count: releasedLoanIds.length, reassigned } };
}
