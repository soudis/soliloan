import type { ChartDiscriminatorConfig } from '@/types/dashboard-widgets/chart-discriminator';

const DEFAULT_NUMBER_BUCKETS = [1000, 5000];

/** Drop the previous field's buckets when the group-by field changes. */
export function nextChartDiscriminatorForGroupBy(
  value: ChartDiscriminatorConfig,
  entity: ChartDiscriminatorConfig['groupBy']['entity'],
  field: string,
  fieldType: string | undefined,
): ChartDiscriminatorConfig {
  const next: ChartDiscriminatorConfig = {
    ...value,
    groupBy: { entity, field },
    numericBuckets: undefined,
    dateGrouping: undefined,
    durationGrouping: undefined,
    textTransform: undefined,
  };
  if (fieldType === 'duration') {
    next.durationGrouping = 'years';
  } else if (fieldType === 'number') {
    next.numericBuckets = [...DEFAULT_NUMBER_BUCKETS];
  } else if (fieldType === 'date') {
    next.dateGrouping = 'year';
  }
  return next;
}
