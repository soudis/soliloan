'use server';

import { Entity, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';

import { createAuditEntry, getBankConnectionContext } from '@/lib/audit-trail';
import { db } from '@/lib/db';
import { deleteRequisition } from '@/lib/gocardless/client';
import { deleteBankConnectionSchema } from '@/lib/schemas/gocardless';
import { projectAction } from '@/lib/utils/safe-action';

export const deleteBankConnectionAction = projectAction
  .inputSchema(deleteBankConnectionSchema)
  .action(async ({ parsedInput: { projectId, connectionId } }) => {
    const connection = await db.bankConnection.findUnique({
      where: { id: connectionId },
      select: { id: true, projectId: true, requisitionId: true, institutionId: true, institutionName: true },
    });

    if (!connection || connection.projectId !== projectId) {
      throw new Error('error.gocardless.connectionNotFound');
    }

    // Revoke access at GoCardless first (this also deletes the end-user agreement). If GoCardless
    // refuses, keep the Bankanbindung so the manager can retry instead of leaving access open.
    // An already deleted requisition counts as success.
    await deleteRequisition(connection.requisitionId);

    // Cascades to the staged Bankimport rows and the imported-transaction markers.
    await db.bankConnection.delete({ where: { id: connection.id } });

    await createAuditEntry(db, {
      entity: Entity.bank_connection,
      operation: Operation.DELETE,
      primaryKey: connection.id,
      before: { institutionId: connection.institutionId },
      after: {},
      context: getBankConnectionContext(connection),
      projectId,
    });

    revalidatePath('/configuration');

    return { success: true };
  });
