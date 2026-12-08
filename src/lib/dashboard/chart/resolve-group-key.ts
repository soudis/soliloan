import { TerminationType } from '@prisma/client';
import moment from 'moment';

import { isTotalRuntime } from '@/lib/calculations/loan-duration-metrics';
import { isCalendarSpan } from '@/lib/calendar-span';
import type { DataTableColumnFilterDefinition } from '@/lib/entity-filters/filter-definitions';
import { formatCurrency, formatNumber } from '@/lib/utils';
import type {
  ChartDateGrouping,
  ChartDiscriminatorConfig,
  ChartDurationGrouping,
  ChartTextTransform,
} from '@/types/dashboard-widgets/chart-discriminator';

export const CHART_EMPTY_GROUP_KEY = '__empty__';
export const CHART_TERMINATION_GROUP_KEY = 'termination:TERMINATION';

/**
 * Sequence encoded in the group key. Labels are not used.
 * Null means the label is the order, as for free text.
 */
export function groupSortRank(key: string): number | null {
  const durationBucket = /^duration:[^:]+:bucket:(\d+)$/.exec(key);
  if (durationBucket?.[1]) {
    return Number(durationBucket[1]);
  }
  const durationValue = /^duration:[^:]+:(\d+)$/.exec(key);
  if (durationValue?.[1]) {
    return Number(durationValue[1]);
  }
  const numericBucket = /^bucket:(\d+)$/.exec(key);
  if (numericBucket?.[1]) {
    return Number(numericBucket[1]);
  }
  if (key.startsWith('num:')) {
    const value = Number(key.slice(4));
    return Number.isFinite(value) ? value : null;
  }
  const year = /^year:(\d+)$/.exec(key);
  if (year?.[1]) {
    return Number(year[1]);
  }
  const month = /^month:(\d{4})-(\d{2})$/.exec(key);
  if (month?.[1] && month[2]) {
    return Number(month[1]) * 100 + Number(month[2]);
  }
  const monthOfYear = /^monthOfYear:(\d+)$/.exec(key);
  if (monthOfYear?.[1]) {
    return Number(monthOfYear[1]);
  }
  const week = /^week:(\d+)-W(\d+)$/.exec(key);
  if (week?.[1] && week[2]) {
    return Number(week[1]) * 100 + Number(week[2]);
  }
  const dayOfWeek = /^dow:(\d+)$/.exec(key);
  if (dayOfWeek?.[1]) {
    // moment day() is Sunday = 0. Monday is the first day of the week.
    return (Number(dayOfWeek[1]) + 6) % 7;
  }
  const date = /^date:(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (date?.[1] && date[2] && date[3]) {
    return Number(date[1]) * 10000 + Number(date[2]) * 100 + Number(date[3]);
  }
  return null;
}

const CHART_OTHER_GROUP_KEY = '__other__';

function chartGroupBand(key: string): number {
  if (key === CHART_TERMINATION_GROUP_KEY) {
    return 0;
  }
  if (key === CHART_EMPTY_GROUP_KEY) {
    return 2;
  }
  if (key === CHART_OTHER_GROUP_KEY) {
    return 3;
  }
  return 1;
}

/** Notice period first, then groupSortRank, then empty, then Sonstige. Unranked keys keep their order. */
export function orderChartGroupsByRank<T extends { key: string }>(groups: readonly T[]): T[] {
  return [...groups].sort((a, b) => {
    const band = chartGroupBand(a.key) - chartGroupBand(b.key);
    if (band !== 0) {
      return band;
    }
    const aRank = groupSortRank(a.key);
    const bRank = groupSortRank(b.key);
    if (aRank !== null && bRank !== null && aRank !== bRank) {
      return aRank - bRank;
    }
    if (aRank !== null && bRank === null) {
      return -1;
    }
    if (aRank === null && bRank !== null) {
      return 1;
    }
    return 0;
  });
}

/** @deprecated Use CHART_EMPTY_GROUP_KEY */
export const PIE_EMPTY_GROUP_KEY = CHART_EMPTY_GROUP_KEY;

export type GroupKeyResult = {
  key: string;
  label: string;
};

const CURRENCY_GROUP_FIELDS = new Set([
  'amount',
  'balance',
  'deposits',
  'withdrawals',
  'notReclaimed',
  'interest',
  'interestPaid',
  'interestError',
]);

function formatNumericValue(value: number, field: string): string {
  if (CURRENCY_GROUP_FIELDS.has(field)) {
    return formatCurrency(value);
  }
  return formatNumber(value, 0, 2);
}

function formatThresholdBucketLabel(
  thresholds: number[],
  bucketIndex: number,
  t: (key: string, values?: Record<string, string | number>) => string,
  formatBound: (value: number) => string,
  formatRangeMin: (previous: number) => string,
  firstExclusive = false,
): string {
  if (bucketIndex === 0) {
    const key = firstExclusive ? 'numericBucketUnder' : 'numericBucketUpTo';
    return t(key, { max: formatBound(thresholds[0] ?? 0) });
  }
  if (bucketIndex < thresholds.length) {
    const previous = thresholds[bucketIndex - 1] ?? 0;
    const max = thresholds[bucketIndex] ?? previous;
    // The first duration limit is not in "Unter", so the next range starts on that limit.
    const min = firstExclusive && bucketIndex === 1 ? formatBound(previous) : formatRangeMin(previous);
    return t('numericBucketRange', {
      min,
      max: formatBound(max),
    });
  }
  const last = thresholds[thresholds.length - 1] ?? 0;
  if (firstExclusive && thresholds.length === 1) {
    // "Unter" excludes its limit, so the only open group starts on that limit.
    return t('numericBucketFrom', { min: formatBound(last) });
  }
  return t('numericBucketAbove', { min: formatBound(last) });
}

export function formatNumericBucketLabel(
  thresholds: number[],
  bucketIndex: number,
  field: string,
  t: (key: string, values?: Record<string, string | number>) => string,
): string {
  const step = CURRENCY_GROUP_FIELDS.has(field) ? 0.01 : 1;
  return formatThresholdBucketLabel(
    thresholds,
    bucketIndex,
    t,
    (value) => formatNumericValue(value, field),
    (previous) => formatNumericValue(previous + step, field),
  );
}

function durationGroupCount(
  value: { totalDays: number; years: number | null; months: number | null },
  grouping: ChartDurationGrouping,
): number | null {
  if (grouping === 'years') {
    return value.years;
  }
  if (grouping === 'months') {
    return value.months;
  }
  return value.totalDays;
}

function formatDurationGroupLabel(
  commonT: (key: string, values?: Record<string, string>) => string,
  grouping: ChartDurationGrouping,
  count: number,
): string {
  const translate = commonT as (key: string, values?: Record<string, number>) => string;
  return translate(`duration.${grouping}`, { count });
}

function formatDurationBucketLabel(
  thresholds: number[],
  bucketIndex: number,
  grouping: ChartDurationGrouping,
  commonT: (key: string, values?: Record<string, string>) => string,
  t: (key: string, values?: Record<string, string | number>) => string,
): string {
  const unit = (count: number) => formatDurationGroupLabel(commonT, grouping, count);
  return formatThresholdBucketLabel(thresholds, bucketIndex, t, unit, (previous) => unit(previous + 1), true);
}

/**
 * The first duration limit is exclusive, same as the filter "bis": every completed unit below N.
 * Later limits stay inclusive, so a range is the same band as "zwischen".
 */
function getNumericBucketIndex(value: number, thresholds: number[], firstExclusive = false): number {
  for (let i = 0; i < thresholds.length; i++) {
    const threshold = thresholds[i] ?? 0;
    if (firstExclusive && i === 0 ? value < threshold : value <= threshold) {
      return i;
    }
  }
  return thresholds.length;
}

function applyTextTransform(text: string, transform: ChartTextTransform): string {
  switch (transform.kind) {
    case 'firstChars':
      return text.slice(0, transform.count);
    case 'lastChars':
      return text.slice(-transform.count);
    case 'firstWord':
      return text.trim().split(/\s+/)[0] ?? '';
    case 'charCount':
      return String(text.length);
    default:
      return text;
  }
}

function resolveDateGroupKey(date: Date, grouping: ChartDateGrouping, locale: string): GroupKeyResult {
  const m = moment(date).locale(locale);
  switch (grouping) {
    case 'year':
      return { key: `year:${m.year()}`, label: String(m.year()) };
    case 'month':
      return { key: `month:${m.format('YYYY-MM')}`, label: m.format('MMM YYYY') };
    case 'monthOfYear':
      return { key: `monthOfYear:${m.month()}`, label: m.format('MMMM') };
    case 'weekOfYear':
      return { key: `week:${m.isoWeekYear()}-W${m.isoWeek()}`, label: `KW ${m.isoWeek()}` };
    case 'dayOfWeek':
      return { key: `dow:${m.day()}`, label: m.format('dddd') };
    default:
      return { key: `date:${m.format('YYYY-MM-DD')}`, label: m.format('L') };
  }
}

function resolveSelectLabel(
  rawValue: unknown,
  definition: DataTableColumnFilterDefinition | undefined,
  commonT: (key: string, values?: Record<string, string>) => string,
  field: string,
): string {
  const str = rawValue === null || rawValue === undefined ? '' : String(rawValue);
  if (definition?.options) {
    const match = definition.options.find((o) => o.value === str);
    if (match) {
      return match.label;
    }
  }
  if (field === 'status') {
    return commonT(`enums.loan.status.${str}`);
  }
  if (field === 'type' && str) {
    return commonT(`enums.lender.type.${str}`);
  }
  if (field === 'altInterestMethod' && str) {
    return commonT(`enums.interestMethod.${str}`);
  }
  if (field === 'contractStatus' && str) {
    return commonT(`enums.loan.contractStatus.${str}`);
  }
  if (field === 'terminationType' && str) {
    return commonT(`enums.loan.terminationType.${str}`);
  }
  if (field === 'salutation' && str) {
    return commonT(`enums.lender.salutation.${str}`);
  }
  if (field === 'notificationType' && str) {
    return commonT(`enums.lender.notificationType.${str}`);
  }
  if (field === 'country' && str) {
    return commonT(`countries.${str.toLowerCase()}`);
  }
  return str;
}

export function resolveGroupKey(
  rawValue: unknown,
  config: ChartDiscriminatorConfig,
  fieldDefinition: DataTableColumnFilterDefinition | undefined,
  formatters: {
    emptyLabel: string;
    locale: string;
    commonT: (key: string, values?: Record<string, string>) => string;
    t: (key: string, values?: Record<string, string | number>) => string;
  },
): GroupKeyResult {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return { key: CHART_EMPTY_GROUP_KEY, label: formatters.emptyLabel };
  }

  const field = config.groupBy.field;

  if (fieldDefinition?.type === 'duration') {
    let units: { totalDays: number; years: number | null; months: number | null } | null = null;
    if (isTotalRuntime(rawValue)) {
      if (rawValue.terminationType === TerminationType.TERMINATION) {
        return {
          key: CHART_TERMINATION_GROUP_KEY,
          label: formatters.commonT('duration.byTermination'),
        };
      }
      if (rawValue.days == null || !Number.isFinite(rawValue.days) || rawValue.days < 0) {
        return { key: CHART_EMPTY_GROUP_KEY, label: formatters.emptyLabel };
      }
      units = {
        totalDays: rawValue.days,
        years: rawValue.years ?? null,
        months: rawValue.months ?? null,
      };
    } else if (isCalendarSpan(rawValue)) {
      units = rawValue;
    } else {
      const num = Number(rawValue);
      if (!Number.isFinite(num) || num < 0) {
        return { key: CHART_EMPTY_GROUP_KEY, label: formatters.emptyLabel };
      }
      units = { totalDays: num, years: null, months: null };
    }
    // Saved charts stored day limits and no grouping. New widgets write years themselves.
    const grouping = config.durationGrouping ?? 'days';
    const count = durationGroupCount(units, grouping);
    if (count == null) {
      return { key: CHART_EMPTY_GROUP_KEY, label: formatters.emptyLabel };
    }
    if (config.numericBuckets?.length) {
      const index = getNumericBucketIndex(count, config.numericBuckets, true);
      return {
        key: `duration:${grouping}:bucket:${index}`,
        label: formatDurationBucketLabel(config.numericBuckets, index, grouping, formatters.commonT, formatters.t),
      };
    }
    if (count === 0) {
      return {
        key: `duration:${grouping}:0`,
        label: formatters.t('numericBucketUnder', {
          max: formatDurationGroupLabel(formatters.commonT, grouping, 1),
        }),
      };
    }
    return {
      key: `duration:${grouping}:${count}`,
      label: formatDurationGroupLabel(formatters.commonT, grouping, count),
    };
  }

  if (fieldDefinition?.type === 'number' && config.numericBuckets?.length) {
    const num = Number(rawValue);
    if (!Number.isFinite(num)) {
      return { key: CHART_EMPTY_GROUP_KEY, label: formatters.emptyLabel };
    }
    const index = getNumericBucketIndex(num, config.numericBuckets);
    const key = `bucket:${index}`;
    const label = formatNumericBucketLabel(config.numericBuckets, index, field, formatters.t);
    return { key, label };
  }

  if (fieldDefinition?.type === 'date') {
    const date = rawValue instanceof Date ? rawValue : new Date(String(rawValue));
    if (Number.isNaN(date.getTime())) {
      return { key: CHART_EMPTY_GROUP_KEY, label: formatters.emptyLabel };
    }
    const grouping = config.dateGrouping ?? 'year';
    return resolveDateGroupKey(date, grouping, formatters.locale);
  }

  if (fieldDefinition?.type === 'text' && config.textTransform) {
    const text = String(rawValue);
    const transformed = applyTextTransform(text, config.textTransform);
    const display =
      config.textTransform.kind === 'charCount'
        ? formatters.t('charCountLabel', { count: transformed })
        : transformed || formatters.emptyLabel;
    return { key: `text:${transformed}`, label: display };
  }

  if (fieldDefinition?.type === 'number') {
    const num = Number(rawValue);
    if (!Number.isFinite(num)) {
      return { key: CHART_EMPTY_GROUP_KEY, label: formatters.emptyLabel };
    }
    const label = formatNumericValue(num, field);
    return { key: `num:${num}`, label };
  }

  if (fieldDefinition?.type === 'select' || fieldDefinition?.type === 'multi-select') {
    const label = resolveSelectLabel(rawValue, fieldDefinition, formatters.commonT, field);
    const key = `sel:${String(rawValue)}`;
    return { key, label: label || formatters.emptyLabel };
  }

  const str = String(rawValue);
  return { key: `raw:${str}`, label: str || formatters.emptyLabel };
}
