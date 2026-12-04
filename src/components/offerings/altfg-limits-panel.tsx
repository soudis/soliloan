'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { DonutIndicator } from '@/components/ui/donut-indicator';
import type { AltfgLimitResult, AltfgLimits } from '@/lib/calculations/altfg-limits';
import { cn, formatCurrency } from '@/lib/utils';

const LIMIT_KEYS = ['informationPackage', 'twelveMonths', 'outstanding'] as const;

/** The project's AltFG totals against €250k, €2M and €5M (ADR 0018). */
export function AltfgLimitsPanel({ limits, className }: { limits: AltfgLimits; className?: string }) {
  const t = useTranslations('dashboard.offerings.limits');

  return (
    <div className={cn('grid grid-cols-1 gap-4 md:grid-cols-3', className)}>
      {LIMIT_KEYS.map((key) => (
        <LimitCard key={key} title={t(`${key}.title`)} hint={t(`${key}.hint`)} result={limits[key]} />
      ))}
    </div>
  );
}

function LimitCard({ title, hint, result }: { title: string; hint: string; result: AltfgLimitResult }) {
  const t = useTranslations('dashboard.offerings.limits');
  const headroom = Math.max(0, result.limit - result.value);

  return (
    <div className="flex items-center gap-4 rounded-lg border p-4">
      <DonutIndicator value={result.value} limit={result.limit} className="h-16 w-16 shrink-0">
        <span className="text-xs font-semibold">€</span>
      </DonutIndicator>
      <div className="min-w-0 space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{title}</p>
          <LimitStatusBadge status={result.status} />
        </div>
        <p className="tabular-nums">
          {formatCurrency(result.value)} / {formatCurrency(result.limit)}
        </p>
        <p className="text-muted-foreground">{t('headroom', { amount: formatCurrency(headroom) })}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
    </div>
  );
}

export function LimitStatusBadge({ status }: { status: AltfgLimitResult['status'] }) {
  const t = useTranslations('dashboard.offerings.limits.status');
  return (
    <Badge
      variant="outline"
      className={cn(
        status === 'exceeded' && 'border-destructive/60 text-destructive',
        status === 'approaching' && 'border-amber-500/60 text-amber-700 dark:text-amber-300',
      )}
    >
      {t(status)}
    </Badge>
  );
}
