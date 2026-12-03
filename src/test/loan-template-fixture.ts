import type { LoanTemplate } from '@prisma/client';

/** Builds a Kreditvorlage that fixes a three-month Kündigungsfrist and leaves everything else free. */
export function fixtureLoanTemplate(overrides: Partial<LoanTemplate> = {}): LoanTemplate {
  return {
    id: 'template',
    configurationId: 'config',
    name: 'Kreditvorlage',
    isDefault: false,
    terminationType: 'TERMINATION',
    terminationPeriod: 3,
    terminationPeriodType: 'MONTHS',
    duration: null,
    durationType: null,
    endDate: null,
    minInterestRate: null,
    maxInterestRate: null,
    minAmount: null,
    maxAmount: null,
    interestPaymentType: null,
    altInterestMethod: null,
    savingsContractRule: 'FREE',
    savingsRateType: null,
    savingsDepositCount: null,
    ...overrides,
  };
}
