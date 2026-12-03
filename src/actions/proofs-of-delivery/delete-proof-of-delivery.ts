'use server';

import { Entity, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAuditEntry, getLenderContext } from '@/lib/audit-trail';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import { loanAction } from '@/lib/utils/safe-action';

/** Removes a Zustellnachweis recorded by mistake; the removal is logged. */
export const deleteProofOfDeliveryAction = loanAction
  .inputSchema(z.object({ loanId: z.string(), proofId: z.string() }))
  .action(async ({ parsedInput }) => {
    const proof = await db.proofOfDelivery.findFirst({
      where: { id: parsedInput.proofId, loanId: parsedInput.loanId },
      include: { loan: { include: { lender: true } } },
    });
    if (!proof) throw new Error('error.informationPackage.notFound');

    await db.proofOfDelivery.delete({ where: { id: proof.id } });
    await createAuditEntry(db, {
      entity: Entity.proof_of_delivery,
      operation: Operation.DELETE,
      primaryKey: proof.id,
      before: {
        versionId: proof.versionId,
        deliveredAt: proof.deliveredAt,
        channel: proof.channel,
        evidence: proof.evidence,
      },
      after: {},
      context: {
        ...getLenderContext(proof.loan.lender),
        loan: { id: proof.loan.id, loanNumber: proof.loan.loanNumber },
      },
      projectId: proof.loan.lender.projectId,
    });
    revalidatePath(`/lenders/${proof.loan.lenderId}`);
    invalidateDashboardWidgetResultsCache(proof.loan.lender.projectId);
    return { success: true };
  });
