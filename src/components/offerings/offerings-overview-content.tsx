'use client';

import { AlertTriangle, Plus, Star } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Link } from '@/i18n/navigation';
import type { OfferingsOverview } from '@/lib/offerings/get-offerings';
import { formatCurrency, formatDateShort } from '@/lib/utils';
import { AltfgLimitsPanel } from './altfg-limits-panel';
import { BackfillDialog } from './backfill-dialog';
import { offeringPhase } from './offering-status';

export function OfferingsOverviewContent({ projectId, overview }: { projectId: string; overview: OfferingsOverview }) {
  const t = useTranslations('dashboard.offerings');
  const commonT = useTranslations('common');
  const locale = useLocale();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('description')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {overview.offerings.length > 0 && <BackfillDialog projectId={projectId} offerings={overview.offerings} />}
          <Button asChild>
            <Link href={`/offerings/new?projectId=${projectId}`}>
              <Plus className="mr-2 h-4 w-4" />
              {t('create')}
            </Link>
          </Button>
        </div>
      </div>

      <AltfgLimitsPanel limits={overview.limits} />

      {overview.loansWithoutOffering > 0 && (
        <Alert className="border-amber-500/50">
          <AlertTriangle className="text-amber-600 dark:text-amber-400" />
          <AlertDescription>{t('loansWithoutOffering', { count: overview.loansWithoutOffering })}</AlertDescription>
        </Alert>
      )}

      {overview.offerings.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('empty')}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('columns.number')}</TableHead>
              <TableHead>{t('columns.name')}</TableHead>
              <TableHead>{t('columns.period')}</TableHead>
              <TableHead>{t('columns.phase')}</TableHead>
              <TableHead>{t('columns.regime')}</TableHead>
              <TableHead className="text-right">{t('columns.loans')}</TableHead>
              <TableHead className="text-right">{t('columns.intake')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.offerings.map((offering) => (
              <TableRow key={offering.id}>
                <TableCell>{offering.number}</TableCell>
                <TableCell>
                  <Link
                    href={`/offerings/${offering.id}?projectId=${projectId}`}
                    className="inline-flex items-center gap-1 font-medium hover:underline"
                  >
                    {offering.name}
                    {offering.isPreferred && <Star className="h-3 w-3 text-muted-foreground" />}
                  </Link>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDateShort(offering.offerStart, locale)} –{' '}
                  {offering.offerEnd ? formatDateShort(offering.offerEnd, locale) : t('openEnded')}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{t(`phase.${offeringPhase(offering)}`)}</Badge>
                </TableCell>
                <TableCell>{commonT(`enums.offering.regime.${offering.regime}`)}</TableCell>
                <TableCell className="text-right tabular-nums">{offering.loanCount}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">
                  {formatCurrency(offering.intake)} / {formatCurrency(offering.maximumAmount)}
                  <span className="block text-xs text-muted-foreground">
                    {t('columns.outstanding', { outstanding: formatCurrency(offering.outstanding) })}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
