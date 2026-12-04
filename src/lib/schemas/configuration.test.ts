import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loanTemplateFormSchema } from './configuration';

const template = (overrides: Record<string, unknown> = {}) => ({
  name: 'Kreditvorlage',
  terminationType: 'TERMINATION',
  terminationPeriod: 3,
  terminationPeriodType: 'MONTHS',
  configurationId: 'config',
  ...overrides,
});

describe('loanTemplateFormSchema', () => {
  it('keeps empty Kreditbetrag and interest rate bounds open', () => {
    const parsed = loanTemplateFormSchema.parse(
      template({ minAmount: '', maxAmount: null, minInterestRate: '', maxInterestRate: null }),
    );
    assert.equal(parsed.minAmount, null);
    assert.equal(parsed.maxAmount, null);
    assert.equal(parsed.minInterestRate, null);
    assert.equal(parsed.maxInterestRate, null);
  });

  it('accepts a minimum without a maximum', () => {
    const result = loanTemplateFormSchema.safeParse(template({ minAmount: '500', maxAmount: '' }));
    assert.equal(result.success, true);
    assert.equal(result.data?.minAmount, 500);
  });

  it('keeps a bound of 0 %', () => {
    const parsed = loanTemplateFormSchema.parse(template({ minInterestRate: '0', maxInterestRate: '0' }));
    assert.equal(parsed.minInterestRate, 0);
    assert.equal(parsed.maxInterestRate, 0);
  });

  it('rounds bounds to the precision of the loan form', () => {
    const parsed = loanTemplateFormSchema.parse(template({ minAmount: '1000,005', maxInterestRate: '1,2345' }));
    assert.equal(parsed.minAmount, 1000.01);
    assert.equal(parsed.maxInterestRate, 1.235);
  });

  it('drops Ansparvertrag details when an Ansparvertrag is not allowed', () => {
    const parsed = loanTemplateFormSchema.parse(
      template({ savingsContractRule: 'EXCLUDED', savingsRateType: 'FIXED', savingsDepositCount: 12 }),
    );
    assert.equal(parsed.savingsRateType, null);
    assert.equal(parsed.savingsDepositCount, null);
  });
});
