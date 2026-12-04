import type { GoCardlessInstitution } from './types';

/** Staged Bankimport rows nobody touched for this many days are discarded (ADR 0015). */
export const BANK_IMPORT_RETENTION_DAYS = 30;

/** GoCardless's default terms, used when a bank publishes no limits of its own. */
const DEFAULT_HISTORY_DAYS = 90;
const DEFAULT_ACCESS_DAYS = 90;

/** We read account details (IBAN, owner for the account picker) and transactions; never balances. */
const ACCESS_SCOPE = ['details', 'transactions'] as const;

export type AgreementTerms = {
  institution_id: string;
  max_historical_days: number;
  access_valid_for_days: number;
  access_scope: string[];
};

function positiveInt(value: string | undefined): number | null {
  if (!value) {
    return null;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * End-user agreement for a new Bankanbindung: 90 days of history (less if the bank offers less),
 * access as long as the bank allows, and only the scopes the Bankimport needs.
 */
export function buildAgreementTerms(
  institution: Pick<GoCardlessInstitution, 'id' | 'transaction_total_days' | 'max_access_valid_for_days'>,
): AgreementTerms {
  const bankHistory = positiveInt(institution.transaction_total_days);
  return {
    institution_id: institution.id,
    max_historical_days: bankHistory ? Math.min(DEFAULT_HISTORY_DAYS, bankHistory) : DEFAULT_HISTORY_DAYS,
    access_valid_for_days: positiveInt(institution.max_access_valid_for_days) ?? DEFAULT_ACCESS_DAYS,
    access_scope: [...ACCESS_SCOPE],
  };
}

/** Status to store for a Bankanbindung: expired once its access end has passed, else what GoCardless reports. */
export function resolveConnectionStatus({
  remoteStatus,
  accessExpiresAt,
  now,
}: {
  remoteStatus: string;
  accessExpiresAt: Date | null;
  now: Date;
}): string {
  if (accessExpiresAt && accessExpiresAt.getTime() <= now.getTime()) {
    return 'EX';
  }
  return remoteStatus;
}

const MAX_SUMMARY_LENGTH = 120;

/**
 * Reduces a GoCardless error response to its generic `summary`. The `detail` and any other body
 * can name account holders, IBANs or transactions, which must not reach the logs.
 */
export function summarizeErrorBody(body: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return '<unparsed body>';
  }
  if (parsed && typeof parsed === 'object' && 'summary' in parsed && typeof parsed.summary === 'string') {
    return parsed.summary.slice(0, MAX_SUMMARY_LENGTH);
  }
  return '<no summary>';
}

/** Staged Bankimport batches last touched before this moment are discarded. */
export function getStaleImportCutoff(now: Date): Date {
  return new Date(now.getTime() - BANK_IMPORT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}
