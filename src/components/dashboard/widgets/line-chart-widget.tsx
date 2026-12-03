'use client';

import {
  CategoryScale,
  type ChartData,
  Chart as ChartJS,
  type ChartOptions,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import { WidgetResultUnavailable } from '@/components/dashboard/widgets/widget-result-unavailable';
import { useAnimatedChartData } from '@/hooks/use-animated-chart-data';
import { useChartThemeKey } from '@/hooks/use-chart-theme-key';
import { useComputedWidgetResult } from '@/hooks/use-computed-widget-result';
import { chartColorAtIndex } from '@/lib/dashboard/chart/chart-dataset-colors';
import { resolveLineChartDatasetStyle } from '@/lib/dashboard/chart/line-chart-dataset-style';
import { zeroLinePlugin } from '@/lib/dashboard/chart/zero-line-plugin';
import { DASHBOARD_CHART_ANIMATION } from '@/lib/dashboard/chart-animation';
import { formatDashboardMetricValue } from '@/lib/dashboard/format-metric-value';
import { cn } from '@/lib/utils';
import type { DashboardWidget } from '@/types/dashboard-layout';
import { parseLineChartConfig } from '@/types/dashboard-widgets/line-chart';
import { getPieChartHeightClassName } from '@/types/dashboard-widgets/pie-chart';

ChartJS.register(CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend, Filler, zeroLinePlugin);

export function LineChartWidget({ widget }: { widget: DashboardWidget }) {
  const chartThemeKey = useChartThemeKey();
  const t = useTranslations('dashboard.widgets.lineChart');
  const config = useMemo(() => parseLineChartConfig(widget.config), [widget.config]);
  const computed = useComputedWidgetResult(widget);
  const result = computed?.type === 'line_chart' ? computed.result : null;

  const chartData = useMemo<ChartData<'line'> | null>(() => {
    if (!result) {
      return null;
    }
    return {
      labels: result.labels,
      datasets: result.datasets.map((ds, i) => {
        const series = config.series[i];
        const color = chartColorAtIndex(i);
        const style = series ? resolveLineChartDatasetStyle(series, color) : { borderColor: color };
        return {
          label: ds.label,
          data: ds.values.map((v) => v),
          ...style,
        };
      }),
    };
  }, [result, config.series]);

  const animatedChartData = useAnimatedChartData(chartData);

  const options: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: DASHBOARD_CHART_ANIMATION,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const raw = ctx.raw;
              const series = config.series[ctx.datasetIndex];
              if (!series || raw === null || raw === undefined) {
                return '';
              }
              const formatted = formatDashboardMetricValue(series.metric, Number(raw), series.aggregation === 'delta');
              return `${ctx.dataset.label}: ${formatted}`;
            },
          },
        },
      },
      scales: {
        x: {},
        y: {
          beginAtZero: config.beginAtZero,
        },
      },
    }),
    [config.beginAtZero, config.series],
  );

  if (!computed) {
    return <WidgetResultUnavailable />;
  }

  if (config.series.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('emptySeries')}</p>;
  }

  if (!chartData?.labels?.length) {
    return <p className="text-sm text-muted-foreground">{t('emptyChart')}</p>;
  }

  return (
    <div className={cn('w-full', getPieChartHeightClassName(config.chartSize))}>
      {animatedChartData ? <Line key={chartThemeKey} data={animatedChartData} options={options} /> : null}
    </div>
  );
}
