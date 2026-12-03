import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatCurrency, formatNumber } from '@/lib/utils';

import { formatImportLoanNumber, formatImportMoney, formatImportPercent, formatIssueParams } from './display';

const text = (v: string) => ({ t: 's' as const, v });

describe('formatImportMoney', () => {
  it('shows parsed amounts as currency, including Excel numbers and German text', () => {
    assert.equal(formatImportMoney({ t: 'n', v: 10850.5 }, ','), formatCurrency(10850.5));
    assert.equal(formatImportMoney(text('13.100,75'), ','), formatCurrency(13100.75));
    assert.equal(formatImportMoney(text('3.450,00€'), ','), formatCurrency(3450));
    assert.equal(formatImportMoney(text('5000'), ','), formatCurrency(5000));
    assert.equal(formatImportMoney(text('0'), ','), formatCurrency(0));
  });

  it('keeps text that is not a number in the chosen notation', () => {
    assert.equal(formatImportMoney(text('10850.5'), ','), '10850.5');
    assert.equal(formatImportMoney(text('kein Betrag'), ','), 'kein Betrag');
    assert.equal(formatImportMoney(undefined, ','), '');
  });
});

describe('formatImportLoanNumber', () => {
  it('prefixes a positive integer and leaves anything else as written', () => {
    assert.equal(formatImportLoanNumber({ t: 'n', v: 9101 }, ','), '#9101');
    assert.equal(formatImportLoanNumber(text('9106'), ','), '#9106');
    assert.equal(formatImportLoanNumber(text('#9106'), ','), '#9106');
    assert.equal(formatImportLoanNumber(text('9101.5'), ','), '9101.5');
    assert.equal(formatImportLoanNumber({ t: 'n', v: 0 }, ','), '0');
  });
});

describe('formatImportPercent', () => {
  it('shows percent as written, including percent-formatted Excel cells', () => {
    assert.equal(formatImportPercent({ t: 'n', v: 0.015, percent: true }, ','), formatNumber(1.5, 0, 3));
    assert.equal(formatImportPercent(text('1,5 %'), ','), formatNumber(1.5, 0, 3));
    assert.equal(formatImportPercent(text('1.5'), ','), '1.5');
  });
});

describe('formatIssueParams', () => {
  it('formats numbers and leaves file text untouched', () => {
    assert.deepEqual(formatIssueParams({ value: 1.5 }), { value: formatNumber(1.5, 0, 3) });
    assert.deepEqual(formatIssueParams({ amount: 10850.5, row: 4 }), {
      amount: formatCurrency(10850.5),
      row: 4,
    });
    assert.deepEqual(formatIssueParams({ value: '10850.5' }), { value: '10850.5' });
    assert.equal(formatIssueParams(undefined), undefined);
  });
});
