import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TerminationType } from '@prisma/client';

import type { CalendarSpan } from '@/lib/calendar-span';
import { formatCurrency } from '@/lib/utils';

import {
  CHART_EMPTY_GROUP_KEY,
  CHART_TERMINATION_GROUP_KEY,
  orderChartGroupsByRank,
  resolveGroupKey,
} from './resolve-group-key';

const span = (years: number, months = years * 12): CalendarSpan => ({
  totalDays: years * 365,
  years,
  months,
  remainderDays: 0,
});

const durationT = (key: string, values?: Record<string, string>) => {
  const count = Number(values?.count ?? 0);
  if (key === 'duration.byTermination') return 'Durch Kündigung';
  if (key === 'duration.years') return count === 1 ? `${count} Jahr` : `${count} Jahre`;
  if (key === 'duration.months') return count === 1 ? `${count} Monat` : `${count} Monate`;
  if (key === 'duration.days') return count === 1 ? `${count} Tag` : `${count} Tage`;
  return key;
};

const formatters = {
  emptyLabel: 'Ohne Wert',
  locale: 'de',
  commonT: durationT,
  t: (key: string, values?: Record<string, string | number>) => {
    if (key === 'numericBucketUpTo') return `bis ${values?.max}`;
    if (key === 'numericBucketUnder') return `Unter ${values?.max}`;
    if (key === 'numericBucketRange') return `${values?.min} – ${values?.max}`;
    if (key === 'numericBucketAbove') return `Über ${values?.min}`;
    if (key === 'numericBucketFrom') return `ab ${values?.min}`;
    return key;
  },
};

const durationField = { type: 'duration' as const, label: 'Kreditlaufzeit' };

describe('resolveGroupKey duration grouping', () => {
  it('groups a five-year span into years', () => {
    const result = resolveGroupKey(
      span(5),
      {
        groupBy: { entity: 'loan', field: 'totalRuntime' },
        durationGrouping: 'years',
        topNCategories: 8,
        filters: [],
      },
      durationField,
      formatters,
    );
    assert.equal(result.label, '5 Jahre');
    assert.equal(result.key, 'duration:years:5');
  });

  it('groups the same span into months', () => {
    const result = resolveGroupKey(
      span(1, 18),
      {
        groupBy: { entity: 'loan', field: 'totalRuntime' },
        durationGrouping: 'months',
        topNCategories: 8,
        filters: [],
      },
      durationField,
      formatters,
    );
    assert.equal(result.label, '18 Monate');
  });

  it('applies year limits as ranges', () => {
    const config = {
      groupBy: { entity: 'loan' as const, field: 'totalRuntime' },
      durationGrouping: 'years' as const,
      numericBuckets: [5, 10],
      topNCategories: 8,
      filters: [],
    };

    assert.equal(resolveGroupKey(span(4), config, durationField, formatters).label, 'Unter 5 Jahre');
    assert.equal(resolveGroupKey(span(5), config, durationField, formatters).label, '5 Jahre – 10 Jahre');
    assert.equal(resolveGroupKey(span(5, 65), config, durationField, formatters).label, '5 Jahre – 10 Jahre');
    assert.equal(resolveGroupKey(span(10), config, durationField, formatters).label, '5 Jahre – 10 Jahre');
    assert.equal(resolveGroupKey(span(11), config, durationField, formatters).label, 'Über 10 Jahre');
  });

  it('keeps a later range inclusive of its own limit', () => {
    const config = {
      groupBy: { entity: 'loan' as const, field: 'totalRuntime' },
      durationGrouping: 'years' as const,
      numericBuckets: [5, 10, 20],
      topNCategories: 8,
      filters: [],
    };

    assert.equal(resolveGroupKey(span(10), config, durationField, formatters).label, '5 Jahre – 10 Jahre');
    assert.equal(resolveGroupKey(span(11), config, durationField, formatters).label, '11 Jahre – 20 Jahre');
    assert.equal(resolveGroupKey(span(20), config, durationField, formatters).label, '11 Jahre – 20 Jahre');
    assert.equal(resolveGroupKey(span(21), config, durationField, formatters).label, 'Über 20 Jahre');
  });

  it('labels the open amount group as über the last limit', () => {
    const config = {
      groupBy: { entity: 'loan' as const, field: 'amount' },
      numericBuckets: [1000, 5000],
      topNCategories: 8,
      filters: [],
    };
    const amountField = { type: 'number' as const, label: 'Betrag' };
    const atLimit = formatCurrency(5000);

    assert.equal(
      resolveGroupKey(5000, config, amountField, formatters).label,
      `${formatCurrency(1000.01)} – ${atLimit}`,
    );
    assert.equal(resolveGroupKey(5000.01, config, amountField, formatters).label, `Über ${atLimit}`);
  });

  it('labels the only open group as ab, including the limit', () => {
    const config = {
      groupBy: { entity: 'loan' as const, field: 'totalRuntime' },
      durationGrouping: 'years' as const,
      numericBuckets: [5],
      topNCategories: 8,
      filters: [],
    };

    assert.equal(resolveGroupKey(span(4), config, durationField, formatters).label, 'Unter 5 Jahre');
    assert.equal(resolveGroupKey(span(5), config, durationField, formatters).label, 'ab 5 Jahre');
  });

  it('keeps a measured loan without days in the empty group', () => {
    const result = resolveGroupKey(
      { terminationType: TerminationType.ENDDATE, days: null },
      {
        groupBy: { entity: 'loan', field: 'totalRuntime' },
        durationGrouping: 'years',
        topNCategories: 8,
        filters: [],
      },
      durationField,
      formatters,
    );
    assert.equal(result.label, 'Ohne Wert');
  });

  it('groups notice-period loans as Durch Kündigung', () => {
    const result = resolveGroupKey(
      { terminationType: TerminationType.TERMINATION, days: null },
      {
        groupBy: { entity: 'loan', field: 'totalRuntime' },
        durationGrouping: 'years',
        topNCategories: 8,
        filters: [],
      },
      durationField,
      formatters,
    );
    assert.equal(result.key, CHART_TERMINATION_GROUP_KEY);
    assert.equal(result.label, 'Durch Kündigung');
  });

  it('reads saved day limits when no grouping is stored', () => {
    const config = {
      groupBy: { entity: 'loan' as const, field: 'loanTermDays' },
      numericBuckets: [365, 1825],
      topNCategories: 8,
      filters: [],
    };

    assert.equal(resolveGroupKey(span(1), config, durationField, formatters).key, 'duration:days:bucket:1');
    assert.equal(resolveGroupKey(span(1), config, durationField, formatters).label, '365 Tage – 1825 Tage');
    assert.equal(resolveGroupKey(364, config, durationField, formatters).label, 'Unter 365 Tage');
  });

  it('groups a TotalRuntime day count into years', () => {
    const result = resolveGroupKey(
      { terminationType: TerminationType.ENDDATE, days: 1827, years: 5, months: 60, remainderDays: 0 },
      {
        groupBy: { entity: 'loan', field: 'totalRuntime' },
        durationGrouping: 'years',
        topNCategories: 8,
        filters: [],
      },
      durationField,
      formatters,
    );
    assert.equal(result.label, '5 Jahre');
    assert.equal(result.key, 'duration:years:5');
  });

  it('labels a span below one year as Unter 1 Jahr when there are no limits', () => {
    const result = resolveGroupKey(
      { totalDays: 180, years: 0, months: 6, remainderDays: 0 },
      {
        groupBy: { entity: 'loan', field: 'totalRuntime' },
        durationGrouping: 'years',
        topNCategories: 8,
        filters: [],
      },
      durationField,
      formatters,
    );
    assert.equal(result.label, 'Unter 1 Jahr');
    assert.equal(result.key, 'duration:years:0');
  });
});

describe('orderChartGroupsByRank', () => {
  it('puts Durch Kündigung first and Sonstige last, and orders ranges by their limit', () => {
    const ordered = orderChartGroupsByRank([
      { key: 'duration:years:bucket:2' },
      { key: '__other__' },
      { key: 'duration:years:bucket:0' },
      { key: CHART_TERMINATION_GROUP_KEY },
      { key: 'duration:years:bucket:1' },
      { key: CHART_EMPTY_GROUP_KEY },
    ]);
    assert.deepEqual(
      ordered.map((group) => group.key),
      [
        CHART_TERMINATION_GROUP_KEY,
        'duration:years:bucket:0',
        'duration:years:bucket:1',
        'duration:years:bucket:2',
        CHART_EMPTY_GROUP_KEY,
        '__other__',
      ],
    );
  });

  it('orders years and keeps free text in value order', () => {
    assert.deepEqual(
      orderChartGroupsByRank([{ key: 'year:2024' }, { key: 'year:2019' }]).map((group) => group.key),
      ['year:2019', 'year:2024'],
    );
    assert.deepEqual(
      orderChartGroupsByRank([{ key: 'text:b' }, { key: 'text:a' }]).map((group) => group.key),
      ['text:b', 'text:a'],
    );
  });
});
