import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatDashboardMetricValue } from './format-metric-value';

const durationT = (key: string, values?: Record<string, number>) => {
  const count = values?.count ?? 0;
  if (key === 'years') return count === 1 ? `${count} Jahr` : `${count} Jahre`;
  if (key === 'months') return count === 1 ? `${count} Monat` : `${count} Monate`;
  if (key === 'days') return count === 1 ? `${count} Tag` : `${count} Tage`;
  return key;
};

describe('formatDashboardMetricValue', () => {
  it('shows a Kreditlaufzeit average as years and months', () => {
    assert.equal(formatDashboardMetricValue('loanTerm', 400, false, durationT), '1 Jahr 1 Monat');
  });
});
