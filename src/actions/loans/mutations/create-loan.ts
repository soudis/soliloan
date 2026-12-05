'use server';

import { Entity, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';

import { createAuditEntry, getLenderContext, getLoanContext, removeNullFields } from '@/lib/audit-trail';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import { checkLoanTemplateUnsafe } from '@/lib/loan-templates/check-loan-template';
import { createProofOfDeliveryUnsafe, resolveLoanAltfgUnsafe } from '@/lib/offerings/loan-altfg';
import { normalizeLoanInterestRate } from '@/lib/schemas/investment-type';
import { loanFormSchema } from '@/lib/schemas/loan';
import { lenderAction } from '@/lib/utils/safe-action';

async function getNextLoanNumber(projectId: string): Promise<number> {
  const result = await db.loan.aggregate({
    where: { lender: { projectId } },
    _max: { loanNumber: true },
  });
  return (result._max.loanNumber ?? 0) + 1;
}

export const createLoanAction = lenderAction.inputSchema(loanFormSchema).action(async ({ parsedInput: data, ctx }) => {
  const lender = await db.lender.findUniqueOrThrow({
    where: { id: data.lenderId },
    select: {
      country: true,
      projectId: true,
      project: {
        select: {
          configurationId: true,
          configuration: {
            select: { deInvestmentActCompliance: true, altfgCompliance: true },
          },
        },
      },
    },
  });

  const loanNumber = data.loanNumber ?? (await getNextLoanNumber(lender.projectId));

  if (data.loanNumber) {
    const existing = await db.loan.findFirst({
      where: { loanNumber: data.loanNumber, lender: { projectId: lender.projectId } },
      select: { id: true },
    });
    if (existing) return { fieldErrors: { loanNumber: 'error.loan.numberAlreadyExists' } };
  }

  // A Kredit created from a Kreditvorlage must fit it (ADR 0016).
  const templateErrors = await checkLoanTemplateUnsafe(lender.project.configurationId, data.loanTemplateId, data);
  if (templateErrors) return { fieldErrors: templateErrors };

  // DEInvestmentActCompliance: German lenders must use an existing matching InvestmentType.
  let investmentTypeId: string | undefined;

  if (lender.project.configuration.deInvestmentActCompliance && lender.country === 'DE') {
    const normalizedRate = normalizeLoanInterestRate(data.interestRate);
    const matchingType = await db.investmentType.findUnique({
      where: {
        projectId_interestRate: {
          projectId: lender.projectId,
          interestRate: normalizedRate,
        },
      },
      select: { id: true },
    });

    if (!matchingType) {
      return { formErrors: { investmentType: 'error.loan.investmentTypeRequired' } };
    }

    investmentTypeId = matchingType.id;
  }

  // AltFG: Emission, Ansparvertrag limit, Anlegererklärung and a first Zustellnachweis.
  const altfg = lender.project.configuration.altfgCompliance
    ? await resolveLoanAltfgUnsafe({ projectId: lender.projectId, data })
    : null;
  if (altfg && 'fieldErrors' in altfg) return { fieldErrors: altfg.fieldErrors };

  const loan = await db.loan.create({
    data: {
      lender: {
        connect: {
          id: data.lenderId,
        },
      },
      loanNumber,
      signDate: data.signDate ?? new Date(),
      amount: data.amount,
      interestRate: data.interestRate,
      interestPaymentType: data.interestPaymentType,
      terminationType: data.terminationType,
      endDate: data.endDate,
      terminationPeriod: data.terminationPeriod,
      terminationPeriodType: data.terminationPeriodType,
      duration: data.duration,
      durationType: data.durationType,
      isSavingsContract: data.isSavingsContract,
      savingsRateType: data.isSavingsContract ? data.savingsRateType : null,
      savingsMonthlyAmount:
        data.isSavingsContract && data.savingsRateType === 'FIXED' ? data.savingsMonthlyAmount : null,
      savingsDepositCount: data.isSavingsContract ? data.savingsDepositCount : null,
      savingsFirstDepositDate: data.isSavingsContract ? data.savingsFirstDepositDate : null,
      savingsLastDepositDate: data.isSavingsContract ? data.savingsLastDepositDate : null,
      altInterestMethod: data.altInterestMethod,
      contractStatus: data.contractStatus,
      additionalFields: data.additionalFields ?? {},
      ...(investmentTypeId && { investmentType: { connect: { id: investmentTypeId } } }),
      ...(data.loanTemplateId && { loanTemplate: { connect: { id: data.loanTemplateId } } }),
      ...(altfg && {
        ...(altfg.values.offeringId && { offering: { connect: { id: altfg.values.offeringId } } }),
        investorDeclaration: altfg.values.investorDeclaration,
        investorDeclarationGround: altfg.values.investorDeclarationGround,
        investorDeclarationForm: altfg.values.investorDeclarationForm,
        investorDeclarationDate: altfg.values.investorDeclarationDate,
      }),
    },
    include: {
      lender: true,
    },
  });

  // Create audit trail entry
  // Note: loan includes lender but we need lender.projectId for audit.
  // lenderAction ensures we have access, but we need projectId for audit record.
  // We can fetch it or trust lender include.
  // Actually `loan.lender` in `include: { lender: true }` gives us `projectId`.
  await createAuditEntry(db, {
    entity: Entity.loan,
    operation: Operation.CREATE,
    primaryKey: loan.id,
    before: {},
    after: removeNullFields(loan),
    context: {
      ...getLenderContext(loan.lender),
      ...getLoanContext(loan),
    },
    projectId: loan.lender.projectId,
  });

  if (altfg?.proof && ctx.session.user.id) {
    await createProofOfDeliveryUnsafe({ loan, proof: altfg.proof, userId: ctx.session.user.id });
  }

  // Revalidate the lender page and loans page
  revalidatePath(`/lenders/${data.lenderId}`);
  revalidatePath('/loans/list');
  invalidateDashboardWidgetResultsCache(loan.lender.projectId);

  return { loan };
});
