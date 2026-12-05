'use server';

import { Entity, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAuditEntry, getChangedFields } from '@/lib/audit-trail';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import { assignLoansWithoutOfferingUnsafe } from '@/lib/offerings/assign-loans-to-offerings';
import { altfgComplianceSettingsSchema } from '@/lib/schemas/offering';
import { projectAction } from '@/lib/utils/safe-action';

/** AltFG-Compliance: switch, the day per-Kredit warnings start, and how Zustellnachweis and Anlegererklärung are usually given. */
export const updateAltfgComplianceAction = projectAction
  .inputSchema(z.object({ projectId: z.string(), data: altfgComplianceSettingsSchema }))
  .action(async ({ ctx, parsedInput: { data } }) => {
    const project = await db.project.findUniqueOrThrow({
      where: { id: ctx.projectId },
      select: {
        configuration: {
          select: {
            id: true,
            altfgCompliance: true,
            altfgComplianceFrom: true,
            altfgDefaultEvidence: true,
            altfgDefaultDeclarationForm: true,
          },
        },
      },
    });
    const current = project.configuration;

    const configuration = await db.configuration.update({
      where: { id: current.id },
      data: {
        altfgCompliance: data.altfgCompliance,
        altfgComplianceFrom: data.altfgComplianceFrom ?? null,
        altfgDefaultEvidence: data.altfgDefaultEvidence ?? null,
        altfgDefaultDeclarationForm: data.altfgDefaultDeclarationForm ?? null,
      },
    });

    const { before, after } = getChangedFields(
      {
        altfgCompliance: current.altfgCompliance,
        altfgComplianceFrom: current.altfgComplianceFrom,
        altfgDefaultEvidence: current.altfgDefaultEvidence,
        altfgDefaultDeclarationForm: current.altfgDefaultDeclarationForm,
      },
      {
        altfgCompliance: configuration.altfgCompliance,
        altfgComplianceFrom: configuration.altfgComplianceFrom,
        altfgDefaultEvidence: configuration.altfgDefaultEvidence,
        altfgDefaultDeclarationForm: configuration.altfgDefaultDeclarationForm,
      },
    );
    if (Object.keys(before).length > 0) {
      await createAuditEntry(db, {
        entity: Entity.project,
        operation: Operation.UPDATE,
        primaryKey: configuration.id,
        before,
        after,
        context: {},
        projectId: ctx.projectId,
      });
    }

    const assignedLoanCount = configuration.altfgCompliance ? await assignLoansWithoutOfferingUnsafe(ctx.projectId) : 0;

    revalidatePath('/configuration');
    revalidatePath('/offerings');
    revalidatePath('/loans/list');
    invalidateDashboardWidgetResultsCache(ctx.projectId);

    return { altfgCompliance: configuration.altfgCompliance, assignedLoanCount };
  });
