import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BLANK_LINE,
  blankScope,
  contractFormKindOf,
  isContractFormVariant,
  loanTemplateFormValues,
  readContractForm,
  withContractForm,
} from './contract-form';

/** Intl puts a no-break space before the currency sign. */
const spaces = (text: string | undefined) => text?.replace(/\u00a0/g, ' ');

const nocompound = { interestMethod: 'ACT_365_NOCOMPOUND' as const, altInterestMethods: [] };
const compound = { interestMethod: 'ACT_365_COMPOUND' as const, altInterestMethods: [] };

const terms = {
  terminationType: 'TERMINATION' as const,
  terminationPeriod: 6,
  terminationPeriodType: 'MONTHS' as const,
  duration: null,
  durationType: null,
  endDate: null,
  minInterestRate: 0,
  maxInterestRate: 2,
  minAmount: 500,
  maxAmount: 50_000,
  interestPaymentType: 'YEARLY' as const,
  altInterestMethod: null,
};

describe('loanTemplateFormValues', () => {
  it('prints the fixed terms of a Kreditvorlage and leaves its ranges to fill in, with the range as hint', () => {
    const values = loanTemplateFormValues(terms, nocompound, 'de');

    assert.equal(values.display.terminationPeriodText, 'sechs Monate');
    assert.equal(values.display.interestPaymentType, 'Jährlich');
    assert.equal(values.raw.terminationType, 'TERMINATION');
    assert.equal(values.raw.compoundInterest, false);
    assert.deepEqual(values.unknownFields.sort(), ['loan.amount', 'loan.interestRate']);
    assert.equal(spaces(values.hints['loan.amount']), '500,00 € bis 50.000,00 €');
    assert.equal(values.hints['loan.interestRate'], '0,00 % bis 2,00 %');
  });

  it('prints a range whose minimum and maximum are the same as a fixed value', () => {
    const values = loanTemplateFormValues({ ...terms, minInterestRate: 1.5, maxInterestRate: 1.5 }, nocompound, 'de');

    assert.equal(values.display.interestRate, '1,50 %');
    assert.equal(values.raw.interestRate, 1.5);
    assert.ok(!values.unknownFields.includes('loan.interestRate'));
  });

  it('hints an open range from one side only', () => {
    const values = loanTemplateFormValues({ ...terms, minAmount: 500, maxAmount: null }, nocompound, 'de');

    assert.equal(spaces(values.hints['loan.amount']), 'ab 500,00 €');
  });

  it('prints the end date of an ENDDATE Kreditvorlage and leaves out the Kündigungsfrist', () => {
    const values = loanTemplateFormValues(
      {
        ...terms,
        terminationType: 'ENDDATE',
        terminationPeriod: null,
        terminationPeriodType: null,
        endDate: new Date('2030-12-31T12:00:00'),
      },
      nocompound,
      'de',
    );

    assert.equal(values.display.endDateLong, '31. Dezember 2030');
    assert.equal(values.display.repayDateLong, '31. Dezember 2030');
    assert.equal(values.display.terminationPeriodText, '');
  });

  it('without a Kreditvorlage, everything about the terms is left to fill in', () => {
    const values = loanTemplateFormValues(null, compound, 'de');

    assert.ok(values.unknownFields.includes('loan.terminationType'));
    assert.ok(values.unknownFields.includes('loan.interestPaymentType'));
    assert.ok(values.unknownFields.includes('loan.terminationPeriodText'));
    assert.ok(values.unknownFields.includes('loan.durationText'));
    assert.equal(values.raw.compoundInterest, true);
  });

  it('prints the Laufzeit of a DURATION Kreditvorlage', () => {
    const values = loanTemplateFormValues(
      { ...terms, terminationType: 'DURATION', duration: 5, durationType: 'YEARS' },
      nocompound,
      'de',
    );

    assert.equal(values.display.durationText, 'fünf Jahre');
    assert.equal(values.display.terminationPeriodText, '');
    assert.ok(!values.unknownFields.includes('loan.durationText'));
  });

  it('leaves a Kündigungsfrist the Kreditvorlage does not give to fill in', () => {
    const values = loanTemplateFormValues({ ...terms, terminationPeriod: null }, nocompound, 'de');

    assert.equal(values.display.terminationPeriodText, BLANK_LINE);
    assert.ok(values.unknownFields.includes('loan.terminationPeriodText'));
  });

  it('leaves compounding open when the Kredit may still pick a Zinsmethode that compounds differently', () => {
    const methods = {
      interestMethod: 'ACT_365_NOCOMPOUND' as const,
      altInterestMethods: ['ACT_365_COMPOUND' as const],
    };

    const open = loanTemplateFormValues(null, methods, 'de');
    assert.ok(open.unknownFields.includes('loan.compoundInterest'));
    assert.equal('compoundInterest' in open.raw, false);

    const fixed = loanTemplateFormValues({ ...terms, altInterestMethod: 'ACT_365_COMPOUND' }, methods, 'de');
    assert.equal(fixed.raw.compoundInterest, true);
    assert.ok(!fixed.unknownFields.includes('loan.compoundInterest'));
  });
});

describe('blankScope', () => {
  it('gives every merge tag of a scope a blank line to write on', () => {
    const scope = blankScope('loan');

    assert.equal(scope.amount, BLANK_LINE);
    assert.equal((scope.offering as Record<string, unknown>).name, BLANK_LINE);
  });
});

describe('contract form context', () => {
  it('travels with the merge data and marks Bedingungen on unknown fields as variants to tick', () => {
    const data = withContractForm({ loan: {} }, { unknownFields: ['loan.terminationType'], hints: {} });
    const form = readContractForm(data);

    assert.ok(form);
    const raw = { loan: { compoundInterest: false } };
    const endDateRule = {
      id: 'a',
      field: 'loan.terminationType',
      type: 'select',
      value: { operator: 'eq', value: 'ENDDATE' },
    };
    const compoundRule = (value: string) => ({ id: 'b', field: 'loan.compoundInterest', type: 'boolean', value });

    assert.equal(isContractFormVariant([endDateRule], form, raw), true);
    assert.equal(isContractFormVariant([compoundRule('true')], form, raw), false);
    // A Regel on a known value still decides: failing, it hides the variant; matching, it keeps it.
    assert.equal(isContractFormVariant([endDateRule, compoundRule('true')], form, raw), false);
    assert.equal(isContractFormVariant([endDateRule, compoundRule('false')], form, raw), true);
    assert.equal(readContractForm({ loan: {} }), null);
  });
});

describe('contractFormKindOf', () => {
  it('prints the separate Empfangsbestätigung and Anlegererklärung as their own documents', () => {
    assert.equal(contractFormKindOf('information-package-receipt'), 'receipt');
    assert.equal(contractFormKindOf('investor-declaration-altfg'), 'declaration');
  });

  it('treats every other Vorlage as a Kreditvertrag', () => {
    assert.equal(contractFormKindOf('loan-contract-altfg'), 'contract');
    assert.equal(contractFormKindOf(null), 'contract');
    assert.equal(contractFormKindOf(undefined), 'contract');
  });
});
