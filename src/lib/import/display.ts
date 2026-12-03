import { formatCurrency, formatNumber } from '@/lib/utils';

import type { DecimalSeparator, ImportCell } from './types';
import { cellText, parseNumber, parsePercent, round } from './values';

/**
 * Kontostand in the app's currency notation. Text that does not parse in the chosen notation stays as written,
 * so a row with an invalid amount still shows the file value next to the error.
 */
export function formatImportMoney(
  cell: ImportCell | undefined,
  decimalSeparator: DecimalSeparator,
  locale?: string,
): string {
  const value = parseNumber(cell, decimalSeparator);
  if (value === null) return cellText(cell);
  return formatCurrency(round(value), locale);
}

/** Kreditnummer with the same # prefix as the rest of the app, or the cell text when it is not a positive integer. */
export function formatImportLoanNumber(cell: ImportCell | undefined, decimalSeparator: DecimalSeparator): string {
  const value = parseNumber(cell, decimalSeparator);
  if (value === null || !Number.isInteger(value) || value < 1) return cellText(cell);
  return `#${value}`;
}

/** A percentage as written ("1,5"), not the Excel fraction and not a dot-decimal dump of a numeric cell. */
export function formatImportPercent(
  cell: ImportCell | undefined,
  decimalSeparator: DecimalSeparator,
  locale?: string,
): string {
  const value = parsePercent(cell, decimalSeparator);
  if (value === null) return cellText(cell);
  return formatNumber(value, 0, 3, locale);
}

/**
 * Numbers interpolated into validation messages, in the locale's notation. Strings are file text and stay as written
 * ("„10850.5“ ist keine Zahl" must show the cell, not a reformatted guess).
 */
export function formatIssueParams(
  params: Record<string, string | number> | undefined,
  locale?: string,
): Record<string, string | number> | undefined {
  if (!params) return params;
  const next = { ...params };
  if (typeof next.value === 'number') next.value = formatNumber(next.value, 0, 3, locale);
  if (typeof next.amount === 'number') next.amount = formatCurrency(next.amount, locale);
  return next;
}
