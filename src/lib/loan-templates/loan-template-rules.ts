import type { Loan, LoanTemplate } from '@prisma/client';
import moment from 'moment';
import { validationError } from '@/lib/utils/validation';

/** The terms of a Kredit a Kreditvorlage can fix or limit (ADR 0016). */
const LOAN_TERMS_FIELDS = [
  'amount',
  'interestRate',
  'interestPaymentType',
  'altInterestMethod',
  'terminationType',
  'terminationPeriod',
  'terminationPeriodType',
  'duration',
  'durationType',
  'endDate',
  'isSavingsContract',
  'savingsRateType',
  'savingsDepositCount',
] as const satisfies readonly (keyof Loan)[];

export type LoanTermsField = (typeof LOAN_TERMS_FIELDS)[number];

export const isLoanTermsField = (field: string): field is LoanTermsField =>
  (LOAN_TERMS_FIELDS as readonly string[]).includes(field);

/** A Kredit's terms; a missing value is null. */
export type LoanTerms = { [K in LoanTermsField]: Loan[K] | null };

/** The values a Kreditvorlage fixes, typed as the Kredit stores them. */
export type LoanTermsPreset = Partial<Pick<Loan, LoanTermsField>>;

/** Terms the Kreditvorlage stores under the Kredit's own field name. */
type SameNameField = Exclude<LoanTermsField, 'amount' | 'interestRate' | 'isSavingsContract'>;

export type LoanTemplateRules = Pick<
  LoanTemplate,
  SameNameField | 'minAmount' | 'maxAmount' | 'minInterestRate' | 'maxInterestRate' | 'savingsContractRule'
>;

export type LoanTermsIssue = { field: LoanTermsField; message: string };

const EPSILON = 1e-9;

const isSet = <T>(value: T | null | undefined): value is T => value !== null && value !== undefined;

/**
 * The values a Kreditvorlage fixes: they are copied into the Kredit and locked in the form. The
 * Kündigung is always fixed, only with the fields of its kind. Kreditbetrag and interest rate are
 * fixed when the template's minimum equals its maximum. Ansparvertrag details are dropped when the
 * template rules out an Ansparvertrag.
 */
export function loanTemplatePreset(template: LoanTemplateRules): LoanTermsPreset {
  const preset: LoanTermsPreset = { terminationType: template.terminationType };

  if (template.terminationType === 'TERMINATION') {
    preset.terminationPeriod = template.terminationPeriod;
    preset.terminationPeriodType = template.terminationPeriodType;
  } else if (template.terminationType === 'DURATION') {
    preset.duration = template.duration;
    preset.durationType = template.durationType;
  } else {
    preset.endDate = template.endDate;
  }

  if (isSet(template.minAmount) && template.minAmount === template.maxAmount) {
    preset.amount = template.minAmount;
  }
  if (isSet(template.minInterestRate) && template.minInterestRate === template.maxInterestRate) {
    preset.interestRate = template.minInterestRate;
  }
  if (isSet(template.interestPaymentType)) {
    preset.interestPaymentType = template.interestPaymentType;
  }
  if (isSet(template.altInterestMethod)) {
    preset.altInterestMethod = template.altInterestMethod;
  }
  if (template.savingsContractRule !== 'FREE') {
    preset.isSavingsContract = template.savingsContractRule === 'REQUIRED';
  }
  if (template.savingsContractRule !== 'EXCLUDED') {
    if (isSet(template.savingsRateType)) {
      preset.savingsRateType = template.savingsRateType;
    }
    if (isSet(template.savingsDepositCount)) {
      preset.savingsDepositCount = template.savingsDepositCount;
    }
  }

  return preset;
}

/** The fields the loan form locks while the Kreditvorlage applies. */
export function lockedLoanFields(template: LoanTemplateRules): Set<LoanTermsField> {
  return new Set(Object.keys(loanTemplatePreset(template)) as LoanTermsField[]);
}

const sameValue = (field: LoanTermsField, actual: unknown, expected: unknown) => {
  if (field === 'endDate') {
    if (!(actual instanceof Date) || !(expected instanceof Date)) return actual === expected;
    return moment(actual).isSame(expected, 'day');
  }
  if (typeof actual === 'number' && typeof expected === 'number') {
    return Math.abs(actual - expected) < EPSILON;
  }
  return (actual ?? null) === (expected ?? null);
};

const SAVINGS_DETAILS: LoanTermsField[] = ['savingsRateType', 'savingsDepositCount'];

/**
 * Checks a Kredit's terms against a Kreditvorlage: fixed values must be kept, Kreditbetrag and
 * interest rate must lie within the ranges. Messages are translation keys; range messages carry
 * the limit as `limit`.
 */
export function checkLoanTerms(loan: LoanTerms, template: LoanTemplateRules): LoanTermsIssue[] {
  const issues: LoanTermsIssue[] = [];
  const preset = loanTemplatePreset(template);

  for (const [field, expected] of Object.entries(preset) as [LoanTermsField, unknown][]) {
    if (SAVINGS_DETAILS.includes(field) && !loan.isSavingsContract) continue;
    if (!sameValue(field, loan[field], expected)) {
      issues.push({ field, message: 'validation.loanTemplate.locked' });
    }
  }

  const checkRange = (field: 'amount' | 'interestRate', min: number | null, max: number | null) => {
    const value = loan[field];
    if (field in preset || value === null) return;
    if (isSet(min) && value < min - EPSILON) {
      issues.push({ field, message: validationError(`validation.loanTemplate.${field}Min`, { limit: min }) });
    } else if (isSet(max) && value > max + EPSILON) {
      issues.push({ field, message: validationError(`validation.loanTemplate.${field}Max`, { limit: max }) });
    }
  };
  checkRange('amount', template.minAmount, template.maxAmount);
  checkRange('interestRate', template.minInterestRate, template.maxInterestRate);

  return issues;
}

/** Picks the terms from parsed form or action data; missing values count as empty. */
export function toLoanTerms(data: { [K in LoanTermsField]?: LoanTerms[K] | undefined }): LoanTerms {
  return Object.fromEntries(LOAN_TERMS_FIELDS.map((field) => [field, data[field] ?? null])) as LoanTerms;
}
