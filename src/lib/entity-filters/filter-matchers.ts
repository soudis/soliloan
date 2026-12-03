import { TerminationType } from '@prisma/client';
import { createTranslator } from 'next-intl';

import { isTotalRuntime, type TotalRuntime } from '@/lib/calculations/loan-duration-metrics';
import { type CalendarSpan, formatCalendarSpan, isCalendarSpan } from '@/lib/calendar-span';
import type { DataTableColumnFilterType } from '@/lib/entity-filters/filter-definitions';
import { resolveDateFilterBounds } from '@/lib/entity-filters/resolve-date-filter-range';
import { formatDurationDays } from '@/lib/format-duration';
import { formatCurrency, formatNumber, NumberParser } from '@/lib/utils';
import deCommonMessages from '@/messages/de/common.json';
import { parseBooleanFilterValue } from '@/types/boolean-filter-value';
import { parseDateFilterValue } from '@/types/date-filter-value';
import {
  type DurationFilterUnit,
  type DurationFilterValue,
  parseDurationFilterValue,
} from '@/types/duration-filter-value';
import { parseEnumFilterValue } from '@/types/enum-filter-value';
import { parseNumberFilterValue } from '@/types/number-filter-value';
import { parseTextFilterValue } from '@/types/text-filter-value';

const deNumberParser = new NumberParser('de-DE');

/** Half-cent tolerance for currency-style equality in global search. */
const GLOBAL_FILTER_NUMBER_EPSILON = 0.005;

function isNullishOrBlank(value: unknown): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  if (typeof value === 'string') {
    return value.trim() === '';
  }
  return false;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const asNumber = Number(value);
    if (Number.isFinite(asNumber)) {
      return asNumber;
    }
  }
  if (
    value &&
    typeof value === 'object' &&
    'toNumber' in value &&
    typeof (value as { toNumber: unknown }).toNumber === 'function'
  ) {
    const asNumber = (value as { toNumber: () => number }).toNumber();
    if (Number.isFinite(asNumber)) {
      return asNumber;
    }
  }
  return null;
}

function parseLocalizedSearchNumber(filter: string): number | null {
  const stripped = deNumberParser.strip(filter);
  if (!stripped) {
    return null;
  }
  const parsed = deNumberParser.parse(stripped);
  if (parsed == null || !Number.isFinite(parsed)) {
    return null;
  }
  return parsed;
}

function normalizeSearchText(value: string): string {
  return value.toLowerCase().replace(/\u00a0/g, ' ');
}

const durationSearchT = createTranslator({
  locale: 'de',
  messages: deCommonMessages,
  namespace: 'duration',
});

function durationSearchText(key: string, values?: Record<string, number>): string {
  return durationSearchT(key as 'byTermination', values);
}

function calendarSpanSearchText(span: CalendarSpan): string {
  return formatCalendarSpan(span, durationSearchText);
}

function totalRuntimeSearchText(value: TotalRuntime): string {
  if (value.terminationType === TerminationType.TERMINATION) {
    return durationSearchText('byTermination');
  }
  if (value.days == null || value.years == null || value.months == null || value.remainderDays == null) {
    return formatDurationDays(value.days, durationSearchText);
  }
  return calendarSpanSearchText({
    totalDays: value.days,
    years: value.years,
    months: value.months,
    remainderDays: value.remainderDays,
  });
}

/**
 * Global “search all” matcher: substring match, plus German/currency number parsing
 * so queries like `3000,00`, `3.000,00`, or `3000€` hit numeric cell values.
 */
export function matchesGlobalFilter(value: unknown, filterValue: unknown): boolean {
  const rawFilter = String(filterValue).trim();
  if (!rawFilter) {
    return true;
  }
  if (value == null || value === '') {
    return false;
  }

  const searchFilter = normalizeSearchText(rawFilter);

  if (isTotalRuntime(value)) {
    if (normalizeSearchText(totalRuntimeSearchText(value)).includes(searchFilter)) {
      return true;
    }
    if (value.terminationType === TerminationType.TERMINATION || value.days == null) {
      return false;
    }
    return matchesGlobalFilter(value.days, filterValue);
  }

  if (isCalendarSpan(value)) {
    if (normalizeSearchText(calendarSpanSearchText(value)).includes(searchFilter)) {
      return true;
    }
    return matchesGlobalFilter(value.totalDays, filterValue);
  }

  if (normalizeSearchText(String(value)).includes(searchFilter)) {
    return true;
  }

  // Number-aware matching only when the query contains a digit (avoids bare `€` matching all amounts).
  if (!/\d/.test(rawFilter)) {
    return false;
  }

  const numericValue = toFiniteNumber(value);
  if (numericValue == null) {
    return false;
  }

  const parsedFilter = parseLocalizedSearchNumber(rawFilter);
  if (parsedFilter != null && Math.abs(numericValue - parsedFilter) < GLOBAL_FILTER_NUMBER_EPSILON) {
    return true;
  }

  const displays = [formatCurrency(numericValue), formatNumber(numericValue), formatNumber(numericValue, 0, 0)];
  return displays.some((display) => normalizeSearchText(display).includes(searchFilter));
}

export function matchesTextFilter(value: unknown, filterValue: unknown): boolean {
  const parsed = parseTextFilterValue(filterValue);

  if (parsed.operator === 'empty') {
    return isNullishOrBlank(value);
  }
  if (parsed.operator === 'notEmpty') {
    return !isNullishOrBlank(value);
  }

  if (parsed.value.trim() === '') {
    return true;
  }

  if (value === null || value === undefined) {
    return false;
  }

  const searchValue = String(value).toLowerCase();
  const searchFilter = parsed.value.toLowerCase();

  switch (parsed.operator) {
    case 'contains':
      return searchValue.includes(searchFilter);
    case 'startsWith':
      return searchValue.startsWith(searchFilter);
    case 'endsWith':
      return searchValue.endsWith(searchFilter);
    case 'eq':
      return searchValue === searchFilter;
  }
}

export function matchesNumberRangeFilter(value: unknown, filterValue: unknown): boolean {
  const parsed = parseNumberFilterValue(filterValue);

  if (parsed.operator === 'empty') {
    return value === null || value === undefined;
  }
  if (parsed.operator === 'notEmpty') {
    return value !== null && value !== undefined;
  }

  if (
    (parsed.operator === 'eq' ||
      parsed.operator === 'gt' ||
      parsed.operator === 'lt' ||
      parsed.operator === 'gte' ||
      parsed.operator === 'lte') &&
    parsed.value == null
  ) {
    return true;
  }

  if (value === null || value === undefined) {
    return false;
  }

  const rowValue = Number(value);
  if (Number.isNaN(rowValue)) {
    return false;
  }

  switch (parsed.operator) {
    case 'between': {
      if (parsed.min == null && parsed.max == null) {
        return true;
      }
      if (parsed.min !== null && parsed.max !== null) {
        return rowValue >= parsed.min && rowValue <= parsed.max;
      }
      if (parsed.min !== null) {
        return rowValue >= parsed.min;
      }
      if (parsed.max !== null) {
        return rowValue <= parsed.max;
      }
      return true;
    }
    case 'eq':
      return rowValue === parsed.value;
    case 'gt':
      return rowValue > (parsed.value as number);
    case 'lt':
      return rowValue < (parsed.value as number);
    case 'gte':
      return rowValue >= (parsed.value as number);
    case 'lte':
      return rowValue <= (parsed.value as number);
  }
}

function completedUnits(
  totalDays: number,
  years: number | null,
  months: number | null,
  unit: DurationFilterUnit,
): number | null {
  if (unit === 'days') {
    return totalDays;
  }
  if (unit === 'years') {
    return years;
  }
  return months;
}

/** Jahre and Monate compare completed calendar units. Tage compare the day count. */
function compareDurationUnits(
  totalDays: number,
  years: number | null,
  months: number | null,
  parsed: DurationFilterValue,
): boolean {
  switch (parsed.operator) {
    case 'between': {
      if (parsed.min == null && parsed.max == null) {
        return true;
      }
      const row = completedUnits(totalDays, years, months, parsed.unit);
      if (row == null) {
        return false;
      }
      if (parsed.min !== null && parsed.max !== null) {
        return row >= parsed.min && row <= parsed.max;
      }
      if (parsed.min !== null) {
        return row >= parsed.min;
      }
      if (parsed.max !== null) {
        return row <= parsed.max;
      }
      return true;
    }
    case 'eq':
    case 'lt':
    case 'gte': {
      if (parsed.amount == null) {
        return true;
      }
      const row = completedUnits(totalDays, years, months, parsed.unit);
      if (row == null) {
        return false;
      }
      if (parsed.operator === 'eq') {
        return row === parsed.amount;
      }
      if (parsed.operator === 'lt') {
        return row < parsed.amount;
      }
      return row >= parsed.amount;
    }
    default:
      return false;
  }
}

export function matchesDurationFilter(value: unknown, filterValue: unknown): boolean {
  const parsed = parseDurationFilterValue(filterValue);

  if (isTotalRuntime(value)) {
    if (parsed.operator === 'termination') {
      return value.terminationType === TerminationType.TERMINATION;
    }
    if (parsed.operator === 'empty') {
      return value.terminationType !== TerminationType.TERMINATION && (value.days === null || value.days === undefined);
    }
    if (parsed.operator === 'notEmpty') {
      return value.terminationType === TerminationType.TERMINATION || value.days != null;
    }
    if (value.terminationType === TerminationType.TERMINATION || value.days == null) {
      if (
        (parsed.operator === 'eq' || parsed.operator === 'lt' || parsed.operator === 'gte') &&
        parsed.amount == null
      ) {
        return true;
      }
      if (parsed.operator === 'between' && parsed.min == null && parsed.max == null) {
        return true;
      }
      return false;
    }
    return compareDurationUnits(value.days, value.years ?? null, value.months ?? null, parsed);
  }

  if (parsed.operator === 'termination') {
    return false;
  }
  if (parsed.operator === 'empty') {
    return value === null || value === undefined;
  }
  if (parsed.operator === 'notEmpty') {
    return value !== null && value !== undefined;
  }

  if ((parsed.operator === 'eq' || parsed.operator === 'lt' || parsed.operator === 'gte') && parsed.amount == null) {
    return true;
  }

  if (value === null || value === undefined) {
    return false;
  }

  if (isCalendarSpan(value)) {
    return compareDurationUnits(value.totalDays, value.years, value.months, parsed);
  }

  const rowValue = Number(value);
  if (Number.isNaN(rowValue)) {
    return false;
  }

  return compareDurationUnits(rowValue, null, null, parsed);
}

export function matchesDateFilter(value: unknown, filterValue: unknown, referenceDate: Date = new Date()): boolean {
  const parsed = parseDateFilterValue(filterValue);

  if (parsed.operator === 'empty') {
    return value === null || value === undefined;
  }
  if (parsed.operator === 'notEmpty') {
    return value !== null && value !== undefined;
  }

  if (!value) {
    return false;
  }

  const dateValue = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(dateValue.getTime())) {
    return false;
  }

  const bounds = resolveDateFilterBounds(filterValue, referenceDate);
  if (!bounds) {
    return true;
  }

  const { start, end } = bounds;
  if (start && end) {
    return dateValue >= start && dateValue <= end;
  }
  if (start) {
    return dateValue >= start;
  }
  if (end) {
    return dateValue <= end;
  }
  return true;
}

export function matchesEnumFilter(value: unknown, filterValue: unknown, defaultOperator: 'eq' | 'in' = 'eq'): boolean {
  const parsed = parseEnumFilterValue(filterValue, defaultOperator);

  if (parsed.operator === 'empty') {
    return isNullishOrBlank(value);
  }
  if (parsed.operator === 'notEmpty') {
    return !isNullishOrBlank(value);
  }

  if (parsed.operator === 'eq') {
    if (parsed.value === '') {
      return true;
    }
    return String(value) === parsed.value;
  }

  if (parsed.values.length === 0) {
    return true;
  }
  return parsed.values.includes(String(value));
}

export function matchesSelectFilter(value: unknown, filterValue: unknown): boolean {
  return matchesEnumFilter(value, filterValue, 'eq');
}

export function matchesMultiSelectFilter(value: unknown, filterValue: unknown): boolean {
  return matchesEnumFilter(value, filterValue, 'in');
}

export function matchesBooleanFilter(value: unknown, filterValue: unknown): boolean {
  const parsed = parseBooleanFilterValue(filterValue);
  if (parsed === '') {
    return true;
  }
  const normalized = value === true || value === 'true' ? 'true' : 'false';
  return normalized === parsed;
}

export type FilterMatchOptions = {
  referenceDate?: Date;
};

export function matchesFilterByType(
  value: unknown,
  filterValue: unknown,
  type: DataTableColumnFilterType,
  options?: FilterMatchOptions,
): boolean {
  switch (type) {
    case 'number':
      return matchesNumberRangeFilter(value, filterValue);
    case 'duration':
      return matchesDurationFilter(value, filterValue);
    case 'date':
      return matchesDateFilter(value, filterValue, options?.referenceDate);
    case 'select':
      return matchesSelectFilter(value, filterValue);
    case 'multi-select':
      return matchesMultiSelectFilter(value, filterValue);
    case 'boolean':
      return matchesBooleanFilter(value, filterValue);
    default:
      return matchesTextFilter(value, filterValue);
  }
}
