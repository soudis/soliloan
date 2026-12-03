'use client';

import { ArcElement, Chart as ChartJS, type ChartOptions, Legend, Tooltip } from 'chart.js';
import { useTranslations } from 'next-intl';
import { Pie } from 'react-chartjs-2';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useChartThemeKey } from '@/hooks/use-chart-theme-key';
import { chartColorAtIndex } from '@/lib/dashboard/chart/chart-dataset-colors';

ChartJS.register(ArcElement, Tooltip, Legend);

interface LoanStatusBreakdown {
  active: number;
  repaid: number;
  terminated: number;
  notDeposited: number;
}

interface LoanStatusChartProps {
  data: LoanStatusBreakdown;
}

export function LoanStatusChart({ data }: LoanStatusChartProps) {
  const chartThemeKey = useChartThemeKey();
  const t = useTranslations('dashboard');

  // Prepare data for loan status pie chart
  const chartData = {
    labels: [t('stats.activeLoans'), t('stats.repaidLoans'), t('stats.terminatedLoans'), t('stats.notDepositedLoans')],
    datasets: [
      {
        data: [data.active, data.repaid, data.terminated, data.notDeposited],
        backgroundColor: [0, 1, 2, 3].map((index) => chartColorAtIndex(index)),
        borderColor: [0, 1, 2, 3].map((index) => chartColorAtIndex(index)),
        borderWidth: 1,
      },
    ],
  };

  // Chart options
  const options: ChartOptions<'pie'> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const label = context.label || '';
            const value = Number(context.raw) || 0;
            const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
            const percentage = Math.round((value / total) * 100);
            return `${label}: ${value} (${percentage}%)`;
          },
        },
      },
    },
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('charts.loanStatus')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-80">
          <Pie key={chartThemeKey} data={chartData} options={options} />
        </div>
      </CardContent>
    </Card>
  );
}
