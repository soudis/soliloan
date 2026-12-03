'use server';

import { db } from '@/lib/db';
import { updateImportRowSchema } from '@/lib/schemas/gocardless';
import { projectAction } from '@/lib/utils/safe-action';

export const updateImportRowAction = projectAction
  .inputSchema(updateImportRowSchema)
  .action(async ({ parsedInput: { projectId, rowId, selectedLenderId, selectedLoanId, selectedType } }) => {
    const row = await db.bankImportRow.findUnique({
      where: { id: rowId },
      include: { batch: true },
    });

    if (!row || row.batch.projectId !== projectId) {
      throw new Error('error.gocardless.importRowNotFound');
    }

    // Lender and Kredit ids come from the client: only accept ones of this project.
    if (selectedLenderId) {
      const lender = await db.lender.findFirst({ where: { id: selectedLenderId, projectId }, select: { id: true } });
      if (!lender) {
        throw new Error('error.gocardless.lenderNotFound');
      }
    }
    if (selectedLoanId) {
      const loan = await db.loan.findFirst({
        where: { id: selectedLoanId, lender: { projectId } },
        select: { lenderId: true },
      });
      const lenderId = selectedLenderId !== undefined ? selectedLenderId : row.selectedLenderId;
      if (!loan || loan.lenderId !== lenderId) {
        throw new Error('error.gocardless.loanNotFound');
      }
    }

    const data: {
      selectedLenderId?: string | null;
      selectedLoanId?: string | null;
      selectedType?: typeof selectedType;
    } = {};

    if (selectedLenderId !== undefined) {
      data.selectedLenderId = selectedLenderId;
      if (selectedLenderId === null) {
        data.selectedLoanId = null;
      } else if (row.selectedLoanId) {
        const loan = await db.loan.findUnique({
          where: { id: row.selectedLoanId },
          select: { lenderId: true },
        });
        if (!loan || loan.lenderId !== selectedLenderId) {
          data.selectedLoanId = null;
        }
      }
    }

    if (selectedLoanId !== undefined) {
      data.selectedLoanId = selectedLoanId;
    }

    if (selectedType !== undefined) {
      data.selectedType = selectedType;
    }

    const updated = await db.bankImportRow.update({
      where: { id: rowId },
      data,
    });

    // Editing counts as activity: the 30-day discard of staged rows starts again (ADR 0015).
    await db.bankImportBatch.update({ where: { id: row.batchId }, data: { updatedAt: new Date() } });

    return { row: updated };
  });
