'use server';

import { Entity, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAuditEntry, getChangedFields, getLenderContext, getLoanContext } from '@/lib/audit-trail';
import { peakEinlagenstand, toCents } from '@/lib/calculations/transaction-ledger';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import { checkLoanTemplateUnsafe } from '@/lib/loan-templates/check-loan-template';
import { normalizeLoanInterestRate } from '@/lib/schemas/investment-type';
import { loanFormSchema } from '@/lib/schemas/loan';
import { loanAction } from '@/lib/utils/safe-action';

export const updateLoanAction = loanAction
  .inputSchema(
    z.object({
      loanId: z.string(),
      data: loanFormSchema,
    }),
  )
  .action(async ({ parsedInput: { loanId, data } }) => {
    // Fetch the loan

    const loan = await db.loan.findUnique({
      where: {
        id: loanId,
      },
      include: {
        transactions: true,
        lender: {
          include: {
            project: {
              include: {
                configuration: true,
              },
            },
          },
        },
      },
    });

    if (!loan) {
      throw new Error('Loan not found');
    }

    // A lowered Kreditbetrag cannot drop below what was once paid in. Only checked when it is lowered,
    // so a legacy Kredit that is already over its Kreditbetrag stays saveable.
    const lowered = toCents(data.amount) < toCents(loan.amount);
    if (lowered && toCents(data.amount) < toCents(peakEinlagenstand(loan.transactions))) {
      throw new Error('error.loan.amountBelowDeposits');
    }

    // Switching to another Kreditvorlage applies it, so the Kredit must fit it. Keeping the
    // Kreditvorlage is not checked again: it may have changed since (ADR 0016).
    const loanTemplateId = data.loanTemplateId ?? null;
    if (loanTemplateId !== loan.loanTemplateId) {
      const templateErrors = await checkLoanTemplateUnsafe(loan.lender.project.configurationId, loanTemplateId, data);
      if (templateErrors) return { fieldErrors: templateErrors };
    }

    // DEInvestmentActCompliance: German lenders must use an existing matching InvestmentType.
    let investmentTypeId: string | null = null;
    if (loan.lender.project.configuration.deInvestmentActCompliance && loan.lender.country === 'DE') {
      const normalizedRate = normalizeLoanInterestRate(data.interestRate);
      const matchingType = await db.investmentType.findUnique({
        where: {
          projectId_interestRate: {
            projectId: loan.lender.projectId,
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

    const updatedLoan = await db.loan.update({
      where: {
        id: loanId,
      },
      data: {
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
        investmentTypeId,
        loanTemplateId,
      },
      include: {
        lender: true,
      },
    });

    // Create audit trail entry
    const { before, after } = getChangedFields(loan, updatedLoan);
    if (Object.keys(before).length > 0) {
      await createAuditEntry(db, {
        entity: Entity.loan,
        operation: Operation.UPDATE,
        primaryKey: loanId,
        before,
        after,
        context: {
          ...getLenderContext(loan.lender),
          ...getLoanContext(updatedLoan),
        },
        projectId: loan.lender.projectId,
      });
    }

    // Revalidate the lender page and loans page
    revalidatePath(`/lenders/${loan.lenderId}`);
    revalidatePath('/loans/list');
    invalidateDashboardWidgetResultsCache(loan.lender.projectId);

    return { loan: updatedLoan };
  });
