import 'server-only';

import { Entity, type Offering, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import {
  createAuditEntry,
  getChangedFields,
  getOfferingContext,
  pickWrittenFields,
  removeNullFields,
} from '@/lib/audit-trail';
import { isOfferingOpen, offeringChangeNeedsLimitCheck } from '@/lib/calculations/altfg-limits';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import type { OfferingFormData } from '@/lib/schemas/offering';
import { assignLoansWithoutOfferingUnsafe } from './assign-loans-to-offerings';
import { checkOfferingLimitsUnsafe } from './check-offering-limits';
import { getOfferingInProjectUnsafe, requireAltfgComplianceUnsafe } from './offering-access';

type SaveOfferingInput = {
  projectId: string;
  offeringId?: string | null;
  data: OfferingFormData;
  overrideReason?: string | null;
};

/**
 * Creates or updates an Emission. A new Emission, or a change that can make it take in more, is
 * blocked when it would break the €2M or €5M limit (or €250k without Infopaket), unless an
 * override reason is given (logged in the audit log). With `reassignLoansOutside`, the Emission's
 * Kredite signed outside its new Angebotszeitraum lose it first. Afterwards, Kredite without an
 * Emission whose signing date falls into an offer period are assigned; other assigned Kredite
 * never move.
 */
export async function saveOfferingUnsafe({ projectId, offeringId, data, overrideReason }: SaveOfferingInput) {
  await requireAltfgComplianceUnsafe(projectId);
  const existing = offeringId ? await getOfferingInProjectUnsafe(projectId, offeringId) : null;

  if (!data.offerStart) throw new Error('error.offering.invalid');
  const values = {
    name: data.name,
    offerStart: data.offerStart,
    offerEnd: data.offerEnd ?? null,
    minimumAmount: data.minimumAmount ?? null,
    maximumAmount: data.maximumAmount,
    regime: data.regime,
    isPreferred: data.isPreferred,
    loanPurpose: data.loanPurpose || null,
  };

  const check = offeringChangeNeedsLimitCheck(existing, values)
    ? await checkOfferingLimitsUnsafe(projectId, { id: existing?.id ?? 'new', ...values })
    : { breached: false as const };
  const reason = overrideReason?.trim() || null;
  if (check.breached && !reason) {
    return { limitBreach: { asOf: check.asOf, limits: check.limits, openOfferings: check.openOfferings } };
  }

  const offering = await db.$transaction(async (tx) => {
    if (values.isPreferred) {
      await tx.offering.updateMany({
        where: { projectId, isPreferred: true, ...(existing && { id: { not: existing.id } }) },
        data: { isPreferred: false },
      });
    }
    if (existing) {
      return tx.offering.update({ where: { id: existing.id }, data: values });
    }
    const max = await tx.offering.aggregate({ where: { projectId }, _max: { number: true } });
    return tx.offering.create({
      data: { ...values, number: (max._max.number ?? 0) + 1, project: { connect: { id: projectId } } },
    });
  });

  const releasedLoanIds = existing && data.reassignLoansOutside ? await releaseLoansOutsideUnsafe(offering) : [];
  const assignedLoanCount = await assignLoansWithoutOfferingUnsafe(projectId);
  const reassigned = releasedLoanIds.length
    ? await db.loan.count({ where: { id: { in: releasedLoanIds }, offeringId: { not: null } } })
    : 0;

  const { before, after } = existing
    ? getChangedFields<Offering>(pickWrittenFields<Offering>(existing, values), values)
    : { before: {}, after: removeNullFields(offering) };
  const overridden = !!reason && check.breached;
  if (!existing || Object.keys(after).length > 0 || overridden || assignedLoanCount > 0 || releasedLoanIds.length > 0) {
    await createAuditEntry(db, {
      entity: Entity.offering,
      operation: existing ? Operation.UPDATE : Operation.CREATE,
      primaryKey: offering.id,
      before,
      after,
      context: {
        ...getOfferingContext(offering),
        ...(overridden && { overrideReason: reason }),
        ...(assignedLoanCount > 0 && { assignedLoanCount }),
        ...(releasedLoanIds.length > 0 && { releasedLoanCount: releasedLoanIds.length }),
      },
      projectId,
    });
  }

  revalidatePath('/offerings');
  revalidatePath('/loans/list');
  invalidateDashboardWidgetResultsCache(projectId);

  return {
    offering,
    assignedLoanCount: assignedLoanCount - reassigned,
    moved: { count: releasedLoanIds.length, reassigned },
  };
}

/** Takes the Emission off its Kredite signed outside its Angebotszeitraum; returns their ids. */
async function releaseLoansOutsideUnsafe(offering: Pick<Offering, 'id' | 'offerStart' | 'offerEnd'>) {
  const loans = await db.loan.findMany({ where: { offeringId: offering.id }, select: { id: true, signDate: true } });
  const outside = loans.filter((loan) => !isOfferingOpen(offering, loan.signDate)).map((loan) => loan.id);
  if (outside.length > 0) {
    await db.loan.updateMany({ where: { id: { in: outside }, offeringId: offering.id }, data: { offeringId: null } });
  }
  return outside;
}
