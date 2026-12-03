import 'server-only';

import { endOfDay, startOfDay } from 'date-fns';
import { isOfferingOpen } from '@/lib/calculations/altfg-limits';
import { db } from '@/lib/db';

/** One Emission of the project with its Kredite and Infopaket-Versionen, or null. */
export async function getOfferingDetailUnsafe(projectId: string, offeringId: string) {
  const offering = await db.offering.findFirst({
    where: { id: offeringId, projectId },
    include: {
      loans: {
        orderBy: { signDate: 'asc' },
        select: {
          id: true,
          loanNumber: true,
          signDate: true,
          amount: true,
          contractStatus: true,
          lender: {
            select: {
              id: true,
              lenderNumber: true,
              type: true,
              firstName: true,
              lastName: true,
              organisationName: true,
            },
          },
        },
      },
      packageVersions: {
        orderBy: { number: 'desc' },
        include: {
          files: { select: { id: true, kind: true, name: true, mimeType: true, createdAt: true } },
          _count: { select: { proofsOfDelivery: true } },
        },
      },
    },
  });
  if (!offering) return null;

  // Any earlier version of the project can seed a new one (Q24: copy also across Emissionen).
  const copySources = await db.informationPackageVersion.findMany({
    where: { offering: { projectId } },
    orderBy: [{ offering: { number: 'desc' } }, { number: 'desc' }],
    select: { id: true, number: true, offering: { select: { id: true, number: true, name: true } } },
  });

  const today = new Date();
  const outsidePeriod = (signDate: Date) =>
    signDate < startOfDay(offering.offerStart) ||
    (offering.offerEnd !== null && signDate > endOfDay(offering.offerEnd));

  return {
    ...offering,
    isOpen: isOfferingOpen(offering, today),
    hasStarted: startOfDay(offering.offerStart) <= today,
    intake: offering.loans.reduce((sum, loan) => sum + loan.amount, 0),
    loans: offering.loans.map((loan) => ({ ...loan, outsidePeriod: outsidePeriod(loan.signDate) })),
    copySources,
  };
}

export type OfferingDetail = NonNullable<Awaited<ReturnType<typeof getOfferingDetailUnsafe>>>;
