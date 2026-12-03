'use server';

import { Entity, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAuditEntry, getOfferingContext, removeNullFields } from '@/lib/audit-trail';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import { getOfferingInProjectUnsafe } from '@/lib/offerings/offering-access';
import { projectAction } from '@/lib/utils/safe-action';

/** Only an empty Emission can be deleted; one whose Infopaket was handed out can only be ended. */
export const deleteOfferingAction = projectAction
  .inputSchema(z.object({ projectId: z.string(), offeringId: z.string() }))
  .action(async ({ ctx, parsedInput }) => {
    const offering = await getOfferingInProjectUnsafe(ctx.projectId, parsedInput.offeringId);
    const [loanCount, handedOutCount] = await Promise.all([
      db.loan.count({ where: { offeringId: offering.id } }),
      db.informationPackageVersion.count({ where: { offeringId: offering.id, validFrom: { not: null } } }),
    ]);
    if (loanCount > 0) throw new Error('error.offering.cannotDeleteWithLoans');
    if (handedOutCount > 0) throw new Error('error.offering.cannotDeleteHandedOut');

    await db.offering.delete({ where: { id: offering.id } });

    await createAuditEntry(db, {
      entity: Entity.offering,
      operation: Operation.DELETE,
      primaryKey: offering.id,
      before: removeNullFields(offering),
      after: {},
      context: getOfferingContext(offering),
      projectId: ctx.projectId,
    });

    revalidatePath('/offerings/list');
    invalidateDashboardWidgetResultsCache(ctx.projectId);
    return { success: true };
  });
