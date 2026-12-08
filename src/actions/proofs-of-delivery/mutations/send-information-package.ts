'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db';
import { sendInformationPackageUnsafe } from '@/lib/offerings/send-information-package';
import { loanAction } from '@/lib/utils/safe-action';

export const sendInformationPackageAction = loanAction
  .inputSchema(z.object({ loanId: z.string() }))
  .action(async ({ ctx, parsedInput }) => {
    const userId = ctx.session.user.id;
    if (!userId) throw new Error('error.unauthorized');
    const loan = await db.loan.findUniqueOrThrow({
      where: { id: parsedInput.loanId },
      select: { lenderId: true, lender: { select: { projectId: true } } },
    });
    const result = await sendInformationPackageUnsafe({
      projectId: loan.lender.projectId,
      loanId: parsedInput.loanId,
      userId,
    });
    revalidatePath(`/lenders/${loan.lenderId}`);
    return result;
  });
