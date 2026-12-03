'use server';

import { randomUUID } from 'node:crypto';

import { Entity, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';

import { createAuditEntry, getBankConnectionContext } from '@/lib/audit-trail';
import { db } from '@/lib/db';
import { buildAgreementTerms } from '@/lib/gocardless/bank-connection-rules';
import { createAgreement, createRequisition, getInstitution } from '@/lib/gocardless/client';
import { createRequisitionSchema } from '@/lib/schemas/gocardless';
import { getAppBaseUrl } from '@/lib/templates/system-merge-links';
import { projectAction } from '@/lib/utils/safe-action';

export const createRequisitionAction = projectAction
  .inputSchema(createRequisitionSchema)
  .action(async ({ parsedInput: { projectId, institutionId } }) => {
    // For now we only allow a single bank connection per project.
    const existing = await db.bankConnection.count({ where: { projectId } });
    if (existing > 0) {
      throw new Error('error.gocardless.alreadyLinked');
    }

    const baseUrl = getAppBaseUrl();
    if (!baseUrl) {
      throw new Error('error.gocardless.notConfigured');
    }

    // In dev always use the GoCardless sandbox institution, regardless of the
    // bank selected in the dialog, so the flow can be tested without a real bank.
    const resolvedInstitutionId = process.env.ENVIRONMENT === 'dev' ? 'SANDBOXFINANCE_SFIN0000' : institutionId;

    const institution = await getInstitution(resolvedInstitutionId);
    const agreement = await createAgreement(buildAgreementTerms(institution));

    const reference = randomUUID();
    const requisition = await createRequisition({
      institutionId: resolvedInstitutionId,
      reference,
      redirect: `${baseUrl}/api/gocardless/callback`,
      agreementId: agreement.id,
    });

    const connection = await db.bankConnection.create({
      data: {
        projectId,
        requisitionId: requisition.id,
        reference,
        institutionId: resolvedInstitutionId,
        institutionName: institution.name,
        institutionLogo: institution.logo ?? null,
        status: requisition.status,
        agreementId: requisition.agreement ?? agreement.id,
        accountIds: requisition.accounts ?? [],
      },
    });

    await createAuditEntry(db, {
      entity: Entity.bank_connection,
      operation: Operation.CREATE,
      primaryKey: connection.id,
      before: {},
      after: { institutionId: connection.institutionId, status: connection.status },
      context: getBankConnectionContext(connection),
      projectId,
    });

    revalidatePath('/configuration');

    return { link: requisition.link };
  });
