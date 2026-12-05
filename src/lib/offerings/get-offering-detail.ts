import 'server-only';

import { startOfDay } from 'date-fns';
import { altfgPaidIn, isOfferingOpen, offeringIntake } from '@/lib/calculations/altfg-limits';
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
          transactions: { select: { type: true, date: true, amount: true } },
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

  return {
    ...offering,
    isOpen: isOfferingOpen(offering, today),
    hasStarted: startOfDay(offering.offerStart) <= today,
    intake: offeringIntake(
      offering.id,
      offering.loans.map((loan) => ({ offeringId: offering.id, amount: loan.amount })),
    ),
    outstanding: offering.loans.reduce((sum, loan) => sum + altfgPaidIn(loan.transactions, today), 0),
    loans: offering.loans.map(({ transactions: _transactions, ...loan }) => ({
      ...loan,
      outsidePeriod: !isOfferingOpen(offering, loan.signDate),
    })),
    copySources,
  };
}

export type OfferingDetail = NonNullable<Awaited<ReturnType<typeof getOfferingDetailUnsafe>>>;
