import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BANK_IMPORT_RETENTION_DAYS,
  buildAgreementTerms,
  getStaleImportCutoff,
  resolveConnectionStatus,
  summarizeErrorBody,
} from './bank-connection-rules';

describe('buildAgreementTerms', () => {
  it('asks only for account details and transactions, never balances', () => {
    const terms = buildAgreementTerms({
      id: 'BANK_X',
      transaction_total_days: '730',
      max_access_valid_for_days: '180',
    });
    assert.deepEqual(terms.access_scope, ['details', 'transactions']);
  });

  it('reads 90 days of history and keeps access as long as the bank allows', () => {
    const terms = buildAgreementTerms({
      id: 'BANK_X',
      transaction_total_days: '730',
      max_access_valid_for_days: '180',
    });
    assert.equal(terms.institution_id, 'BANK_X');
    assert.equal(terms.max_historical_days, 90);
    assert.equal(terms.access_valid_for_days, 180);
  });

  it('reads less history when the bank offers fewer than 90 days', () => {
    const terms = buildAgreementTerms({ id: 'BANK_X', transaction_total_days: '30', max_access_valid_for_days: '90' });
    assert.equal(terms.max_historical_days, 30);
  });

  it('falls back to the GoCardless defaults when the bank publishes no limits', () => {
    const terms = buildAgreementTerms({ id: 'BANK_X' });
    assert.equal(terms.max_historical_days, 90);
    assert.equal(terms.access_valid_for_days, 90);
  });

  it('ignores limits that are not positive numbers', () => {
    const terms = buildAgreementTerms({ id: 'BANK_X', transaction_total_days: 'n/a', max_access_valid_for_days: '0' });
    assert.equal(terms.max_historical_days, 90);
    assert.equal(terms.access_valid_for_days, 90);
  });
});

describe('resolveConnectionStatus', () => {
  const now = new Date('2026-12-03T12:00:00Z');

  it('keeps a linked Bankanbindung linked while access lasts', () => {
    const status = resolveConnectionStatus({
      remoteStatus: 'LN',
      accessExpiresAt: new Date('2027-01-01T00:00:00Z'),
      now,
    });
    assert.equal(status, 'LN');
  });

  it('marks the Bankanbindung expired once its access end has passed, whatever GoCardless says', () => {
    const status = resolveConnectionStatus({
      remoteStatus: 'LN',
      accessExpiresAt: new Date('2026-12-01T00:00:00Z'),
      now,
    });
    assert.equal(status, 'EX');
  });

  it('takes over an expired or suspended status from GoCardless', () => {
    assert.equal(resolveConnectionStatus({ remoteStatus: 'EX', accessExpiresAt: null, now }), 'EX');
    assert.equal(resolveConnectionStatus({ remoteStatus: 'SU', accessExpiresAt: null, now }), 'SU');
  });
});

describe('summarizeErrorBody', () => {
  it('keeps only the GoCardless error summary, not the detail', () => {
    const body = JSON.stringify({
      summary: 'Invalid account id',
      detail: 'Account DE89370400440532013000 of Max Mustermann not found',
      status_code: 404,
    });
    assert.equal(summarizeErrorBody(body), 'Invalid account id');
  });

  it('logs nothing of a body that is not GoCardless error JSON', () => {
    assert.equal(summarizeErrorBody('<html>Max Mustermann DE89370400440532013000</html>'), '<unparsed body>');
    assert.equal(summarizeErrorBody(JSON.stringify({ booked: [{ debtorName: 'Max' }] })), '<no summary>');
  });

  it('shortens a long summary', () => {
    const summary = summarizeErrorBody(JSON.stringify({ summary: 'x'.repeat(500) }));
    assert.equal(summary.length, 120);
  });
});

describe('getStaleImportCutoff', () => {
  it('lies 30 days before now', () => {
    assert.equal(BANK_IMPORT_RETENTION_DAYS, 30);
    const cutoff = getStaleImportCutoff(new Date('2026-12-31T10:00:00Z'));
    assert.equal(cutoff.toISOString(), '2026-12-01T10:00:00.000Z');
  });
});
