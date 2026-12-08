'use client';

import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useState } from 'react';
import { toast } from 'sonner';
import { deleteOfferingAction } from '@/actions/offerings';
import { ContractDocumentsMenu } from '@/components/templates/contract-documents-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DonutIndicator } from '@/components/ui/donut-indicator';
import { FormSection } from '@/components/ui/form-section';
import { InfoItem } from '@/components/ui/info-item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Link, useRouter } from '@/i18n/navigation';
import type { OfferingDetail } from '@/lib/offerings/get-offering-detail';
import { formatCurrency, formatDateShort, getLenderName } from '@/lib/utils';
import { InformationPackageVersionsSection } from './information-package-versions-section';
import { offeringPhase } from './offering-status';

export function OfferingDetailContent({ projectId, offering }: { projectId: string; offering: OfferingDetail }) {
  const t = useTranslations('dashboard.offerings');
  const commonT = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { executeAsync: deleteOffering, isExecuting: isDeleting } = useAction(deleteOfferingAction);

  const canDelete = !offering.packageVersions.some((version) => version.validFrom);

  const handleDelete = async () => {
    const result = await deleteOffering({ projectId, offeringId: offering.id });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    const moved = result?.data?.moved;
    toast.success(
      [
        t('detail.deleted'),
        moved && moved.count > 0
          ? t('detail.deletedLoans', {
              count: moved.count,
              reassigned: moved.reassigned,
              unassigned: moved.count - moved.reassigned,
            })
          : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
    router.push(`/offerings?projectId=${projectId}`);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{t('detail.number', { number: offering.number })}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{offering.name}</h1>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{t(`phase.${offeringPhase(offering)}`)}</Badge>
            <Badge variant="outline">{commonT(`enums.offering.regime.${offering.regime}`)}</Badge>
            {offering.isPreferred && <Badge variant="outline">{t('detail.preferred')}</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ContractDocumentsMenu projectId={projectId} offeringId={offering.id} />
          <Button variant="outline" asChild>
            <Link href={`/offerings/${offering.id}/edit?projectId=${projectId}`}>
              <Pencil className="mr-2 h-4 w-4" />
              {t('detail.edit')}
            </Link>
          </Button>
          {canDelete && (
            <Button variant="outline" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="mr-2 h-4 w-4" />
              {t('detail.delete')}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <FormSection title={t('detail.facts')}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <InfoItem label={t('form.offerStart')} value={formatDateShort(offering.offerStart, locale)} />
            <InfoItem
              label={t('form.offerEnd')}
              value={offering.offerEnd ? formatDateShort(offering.offerEnd, locale) : t('openEnded')}
            />
            <InfoItem label={t('form.maximumAmount')} value={formatCurrency(offering.maximumAmount)} />
            <InfoItem
              label={t('form.minimumAmount')}
              value={offering.minimumAmount != null ? formatCurrency(offering.minimumAmount) : '–'}
            />
            <InfoItem
              className="sm:col-span-2"
              label={t('form.loanPurpose')}
              value={<span className="whitespace-pre-line">{offering.loanPurpose || '–'}</span>}
            />
          </div>
        </FormSection>
        <FormSection title={t('detail.intake')}>
          <div className="flex items-center gap-4">
            <DonutIndicator value={offering.intake} limit={offering.maximumAmount} className="h-20 w-20 shrink-0">
              <span className="text-sm font-semibold">€</span>
            </DonutIndicator>
            <div className="text-sm">
              <p className="font-semibold tabular-nums">
                {formatCurrency(offering.intake)} / {formatCurrency(offering.maximumAmount)}
              </p>
              <p className="text-muted-foreground">{t('detail.intakeHint', { count: offering.loans.length })}</p>
              <p className="tabular-nums">
                {t('detail.outstanding', { outstanding: formatCurrency(offering.outstanding) })}
              </p>
            </div>
          </div>
        </FormSection>
      </div>

      <InformationPackageVersionsSection projectId={projectId} offering={offering} />

      <FormSection title={t('detail.loans')}>
        {offering.loans.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('detail.noLoans')}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('detail.loanNumber')}</TableHead>
                <TableHead>{t('detail.lender')}</TableHead>
                <TableHead>{t('detail.signDate')}</TableHead>
                <TableHead className="text-right">{t('detail.amount')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offering.loans.map((loan) => (
                <TableRow key={loan.id}>
                  <TableCell>
                    <Link
                      href={`/lenders/${loan.lender.id}?projectId=${projectId}&loanId=${loan.id}`}
                      className="hover:underline"
                    >
                      #{loan.loanNumber}
                    </Link>
                  </TableCell>
                  <TableCell>{getLenderName(loan.lender)}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      {formatDateShort(loan.signDate, locale)}
                      {loan.outsidePeriod && (
                        <span title={t('detail.outsidePeriod')} className="inline-flex">
                          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                          <span className="sr-only">{t('detail.outsidePeriod')}</span>
                        </span>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(loan.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </FormSection>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('detail.deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('detail.deleteDescription', { name: offering.name, count: offering.loans.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{t('detail.cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={isDeleting} onClick={handleDelete}>
              {t('detail.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
