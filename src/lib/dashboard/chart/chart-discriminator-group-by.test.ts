import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ChartDiscriminatorConfig } from '@/types/dashboard-widgets/chart-discriminator';

import { nextChartDiscriminatorForGroupBy } from './chart-discriminator-group-by';

const durationConfig: ChartDiscriminatorConfig = {
  groupBy: { entity: 'loan', field: 'totalRuntime' },
  durationGrouping: 'years',
  numericBuckets: [1, 5, 10],
  topNCategories: 8,
  filters: [],
};

describe('nextChartDiscriminatorForGroupBy', () => {
  it('resets duration limits when the field becomes a number', () => {
    const next = nextChartDiscriminatorForGroupBy(durationConfig, 'loan', 'amount', 'number');
    assert.deepEqual(next.numericBuckets, [1000, 5000]);
    assert.equal(next.durationGrouping, undefined);
  });
});
