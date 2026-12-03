import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseValidationError } from '@/lib/utils/validation';
import { fixtureLoanTemplate } from '@/test/loan-template-fixture';
import { checkLoanTerms, type LoanTerms, loanTemplatePreset, lockedLoanFields } from './loan-template-rules';

function terms(overrides: Partial<LoanTerms> = {}): LoanTerms {
  return {
    amount: 1000,
    interestRate: 1.5,
    interestPaymentType: 'YEARLY',
    altInterestMethod: null,
    terminationType: 'TERMINATION',
    terminationPeriod: 3,
    terminationPeriodType: 'MONTHS',
    duration: null,
    durationType: null,
    endDate: null,
    isSavingsContract: false,
    savingsRateType: null,
    savingsDepositCount: null,
    ...overrides,
  };
}

const issues = (loan: LoanTerms, template = fixtureLoanTemplate()) =>
  checkLoanTerms(loan, template).map(({ field, message }) => ({
    field,
    message: parseValidationError(message)?.message ?? message,
  }));

describe('loanTemplatePreset', () => {
  it('always fixes the Kündigung, and only the fields of its kind', () => {
    assert.deepEqual(loanTemplatePreset(fixtureLoanTemplate()), {
      terminationType: 'TERMINATION',
      terminationPeriod: 3,
      terminationPeriodType: 'MONTHS',
    });

    const endDate = new Date('2030-12-31T00:00:00.000Z');
    assert.deepEqual(
      loanTemplatePreset(fixtureLoanTemplate({ terminationType: 'ENDDATE', endDate, terminationPeriod: null })),
      { terminationType: 'ENDDATE', endDate },
    );
  });

  it('fixes the Kreditbetrag and the interest rate only when the minimum equals the maximum', () => {
    const preset = loanTemplatePreset(
      fixtureLoanTemplate({ minAmount: 5000, maxAmount: 5000, minInterestRate: 1, maxInterestRate: 2 }),
    );

    assert.equal(preset.amount, 5000);
    assert.equal('interestRate' in preset, false);
  });

  it('fixes the set interest and Ansparvertrag fields and leaves empty ones free', () => {
    const preset = loanTemplatePreset(
      fixtureLoanTemplate({ interestPaymentType: 'END', savingsContractRule: 'REQUIRED', savingsDepositCount: 120 }),
    );

    assert.equal(preset.interestPaymentType, 'END');
    assert.equal(preset.isSavingsContract, true);
    assert.equal(preset.savingsDepositCount, 120);
    assert.equal('altInterestMethod' in preset, false);
    assert.equal('savingsRateType' in preset, false);
  });

  it('drops Ansparvertrag details when the Kreditvorlage rules out an Ansparvertrag', () => {
    const preset = loanTemplatePreset(
      fixtureLoanTemplate({ savingsContractRule: 'EXCLUDED', savingsRateType: 'FIXED', savingsDepositCount: 12 }),
    );

    assert.equal(preset.isSavingsContract, false);
    assert.equal('savingsRateType' in preset, false);
    assert.equal('savingsDepositCount' in preset, false);
  });
});

describe('lockedLoanFields', () => {
  it('locks exactly the fields the Kreditvorlage fixes', () => {
    const locked = lockedLoanFields(fixtureLoanTemplate({ altInterestMethod: 'ACT_365_NOCOMPOUND' }));

    assert.deepEqual(
      [...locked].sort(),
      ['altInterestMethod', 'terminationPeriod', 'terminationPeriodType', 'terminationType'].sort(),
    );
  });
});

describe('checkLoanTerms', () => {
  it('accepts a Kredit that keeps the fixed values and stays within the ranges', () => {
    const template = fixtureLoanTemplate({ minAmount: 500, maxAmount: 5000, minInterestRate: 0, maxInterestRate: 2 });

    assert.deepEqual(issues(terms({ amount: 5000, interestRate: 2 }), template), []);
  });

  it('rejects a Kreditbetrag outside the range', () => {
    const template = fixtureLoanTemplate({ minAmount: 500, maxAmount: 5000 });

    assert.deepEqual(issues(terms({ amount: 499.99 }), template), [
      { field: 'amount', message: 'validation.loanTemplate.amountMin' },
    ]);
    assert.deepEqual(issues(terms({ amount: 5000.01 }), template), [
      { field: 'amount', message: 'validation.loanTemplate.amountMax' },
    ]);
  });

  it('rejects an interest rate outside the range', () => {
    const template = fixtureLoanTemplate({ minInterestRate: 0.5, maxInterestRate: 1.5 });

    assert.deepEqual(issues(terms({ interestRate: 1.75 }), template), [
      { field: 'interestRate', message: 'validation.loanTemplate.interestRateMax' },
    ]);
    assert.deepEqual(issues(terms({ interestRate: 0.25 }), template), [
      { field: 'interestRate', message: 'validation.loanTemplate.interestRateMin' },
    ]);
  });

  it('passes the limit to the message', () => {
    const [issue] = checkLoanTerms(terms({ amount: 100 }), fixtureLoanTemplate({ minAmount: 500 }));

    assert.deepEqual(parseValidationError(issue.message)?.params, { limit: 500 });
  });

  it('rejects a changed fixed value', () => {
    assert.deepEqual(issues(terms({ terminationPeriod: 6 })), [
      { field: 'terminationPeriod', message: 'validation.loanTemplate.locked' },
    ]);
    assert.deepEqual(issues(terms({ amount: 4000 }), fixtureLoanTemplate({ minAmount: 5000, maxAmount: 5000 })), [
      { field: 'amount', message: 'validation.loanTemplate.locked' },
    ]);
  });

  it('accepts the fixed Enddatum', () => {
    const template = fixtureLoanTemplate({
      terminationType: 'ENDDATE',
      terminationPeriod: null,
      terminationPeriodType: null,
      endDate: new Date('2030-12-30T23:00:00.000Z'),
    });
    const loan = terms({
      terminationType: 'ENDDATE',
      terminationPeriod: null,
      terminationPeriodType: null,
      endDate: new Date('2030-12-30T23:00:00.000Z'),
    });

    assert.deepEqual(issues(loan, template), []);
  });

  it('requires an Ansparvertrag when the Kreditvorlage does', () => {
    const template = fixtureLoanTemplate({ savingsContractRule: 'REQUIRED', savingsRateType: 'FIXED' });

    assert.deepEqual(issues(terms(), template), [
      { field: 'isSavingsContract', message: 'validation.loanTemplate.locked' },
    ]);
  });

  it('applies Ansparvertrag details only when the Kredit is an Ansparvertrag', () => {
    const template = fixtureLoanTemplate({ savingsRateType: 'FIXED', savingsDepositCount: 120 });

    assert.deepEqual(issues(terms({ isSavingsContract: false }), template), []);
    assert.deepEqual(
      issues(terms({ isSavingsContract: true, savingsRateType: 'FIXED', savingsDepositCount: 60 }), template),
      [{ field: 'savingsDepositCount', message: 'validation.loanTemplate.locked' }],
    );
  });

  it('leaves fields the Kreditvorlage does not set free', () => {
    const loan = terms({ interestPaymentType: 'END', altInterestMethod: 'ACT_365_NOCOMPOUND', amount: 1_000_000 });

    assert.deepEqual(issues(loan), []);
  });
});
