'use client';

import { AlertTriangle, Info, XCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { Violation } from '@/lib/calculations/transaction-ledger';
import type { TransactionPreview, TransactionWarning } from '@/lib/loans/transaction-validation';
import { cn, formatCurrency, formatDateShort } from '@/lib/utils';

const WARNING_CLASS =
  'border-warning/70 bg-[color-mix(in_oklch,var(--warning)_18%,var(--card))] text-warning-foreground [&_[data-slot=alert-description]]:text-warning-foreground';
const INFO_CLASS =
  'border-info/70 bg-[color-mix(in_oklch,var(--info)_18%,var(--card))] text-info-foreground [&_[data-slot=alert-description]]:text-info-foreground';

const MODAL = 'dashboard.loans.transactions.modal';

/** Localised sentence for a violated rule: which Zahlung, on which day, and by how much. */
export function useViolationMessage() {
  const t = useTranslations(MODAL);
  const commonT = useTranslations('common');
  const locale = useLocale();
  return (violation: Violation) =>
    t(`errors.${violation.rule}`, {
      type: commonT(`enums.transaction.type.${violation.type}`),
      date: formatDateShort(violation.date, locale),
      value: formatCurrency(violation.value),
      limit: formatCurrency(violation.limit),
    });
}

/** Short reason why a type is not possible on the chosen day (for the type list). */
export function useUnavailableReason(candidateId: string) {
  const t = useTranslations(MODAL);
  return (reason: Violation | undefined) => {
    if (!reason) {
      return undefined;
    }
    if (reason.rule === 'AFTER_CLOSING' || reason.rule === 'CLOSING_CHANGED') {
      return t('unavailable.CLOSED');
    }
    return reason.transactionId === candidateId ? t(`unavailable.${reason.rule}`) : t('unavailable.later');
  };
}

export function TransactionStateSummary({ preview, date }: { preview: TransactionPreview; date: Date }) {
  const t = useTranslations(MODAL);
  const locale = useLocale();
  const { summary } = preview;
  return (
    <div className="rounded-md border border-border bg-card p-3 text-card-foreground">
      <div className="mb-2 text-xs font-medium text-muted-foreground">
        {t('summaryTitle', { date: formatDateShort(date, locale) })}
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <SummaryValue label={t('balance')} value={formatCurrency(summary.balance)} />
        <SummaryValue label={t('einlagenstand')} value={formatCurrency(summary.einlagenstand)} />
      </dl>
    </div>
  );
}

function SummaryValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}

/** An amount that changes: the old one struck through, the new one bold; an unchanged one plain. */
function ValueChange({ before, after }: { before: number; after: number }) {
  if (Math.round(before * 100) === Math.round(after * 100)) {
    return <span>{formatCurrency(after)}</span>;
  }
  return (
    <span className="inline-flex flex-wrap justify-end gap-x-1">
      <del className="opacity-70">{formatCurrency(before)}</del>
      <span aria-hidden="true">→</span>
      <ins className="font-semibold no-underline">{formatCurrency(after)}</ins>
    </span>
  );
}

function Notice({
  icon,
  className,
  title,
  children,
  action,
  destructive,
}: {
  icon: ReactNode;
  className?: string;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  destructive?: boolean;
}) {
  return (
    <Alert variant={destructive ? 'destructive' : 'default'} className={cn(className)}>
      {icon}
      {title ? <AlertTitle className="line-clamp-none">{title}</AlertTitle> : null}
      {children || action ? (
        <AlertDescription>
          {children}
          {action}
        </AlertDescription>
      ) : null}
    </Alert>
  );
}

/**
 * Errors block saving, warnings do not. `onRecalculate` is only offered for the Rückzahlung / Erlassung
 * being edited, whose amount can be set to the Kontostand of its day.
 */
export function TransactionAlerts({
  preview,
  unavailableMessage,
  onRecalculate,
}: {
  preview: TransactionPreview;
  /** Set when the selected type is not possible on the chosen day. */
  unavailableMessage?: string;
  onRecalculate?: () => void;
}) {
  const t = useTranslations(MODAL);
  const locale = useLocale();
  const violationMessage = useViolationMessage();

  const renderWarning = (warning: TransactionWarning, index: number) => {
    switch (warning.kind) {
      case 'FUTURE_DATE':
        return (
          <Notice
            key={`${warning.kind}-${index}`}
            icon={<AlertTriangle />}
            className={WARNING_CLASS}
            title={t('warnings.futureTitle')}
          >
            {t('warnings.futureDescription')}
          </Notice>
        );
      case 'CLOSING_DIFFERENCE': {
        const { difference } = warning;
        const values = {
          date: formatDateShort(difference.date, locale),
          balance: formatCurrency(difference.balance),
          amount: formatCurrency(difference.amount),
          difference: formatCurrency(Math.abs(difference.difference)),
          direction: difference.difference > 0 ? 'higher' : 'lower',
        };
        return (
          <Notice
            key={`${warning.kind}-${index}`}
            icon={<AlertTriangle />}
            className={WARNING_CLASS}
            title={t('warnings.closingOwnTitle')}
            action={
              onRecalculate ? (
                <Button type="button" size="sm" variant="outline" className="mt-1 bg-card" onClick={onRecalculate}>
                  {t('recalculate')}
                </Button>
              ) : null
            }
          >
            {t('warnings.closingOwnDescription', values)}
          </Notice>
        );
      }
      case 'PAST_YEARS':
        return (
          <Notice
            key={`${warning.kind}-${index}`}
            icon={<AlertTriangle />}
            className={WARNING_CLASS}
            title={t('warnings.pastYearsTitle')}
          >
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="text-xs opacity-80">
                  <th scope="col" className="pr-3 pb-1 text-left font-medium">
                    {t('warnings.pastYearsYear')}
                  </th>
                  <th scope="col" className="pr-3 pb-1 text-right font-medium">
                    {t('warnings.pastYearsInterest')}
                  </th>
                  <th scope="col" className="pb-1 text-right font-medium">
                    {t('warnings.pastYearsBalance')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {warning.years.map((year) => (
                  <tr key={year.year} className="border-t border-warning/40 align-top">
                    <th scope="row" className="py-1 pr-3 text-left font-medium">
                      {year.year}
                    </th>
                    <td className="py-1 pr-3 text-right">
                      <ValueChange before={year.interestBefore} after={year.interestAfter} />
                    </td>
                    <td className="py-1 text-right">
                      <ValueChange before={year.balanceBefore} after={year.balanceAfter} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Notice>
        );
      case 'NOTIFIED':
        return (
          <Notice
            key={`${warning.kind}-${index}`}
            icon={<Info />}
            className={INFO_CLASS}
            title={t('warnings.notifiedTitle')}
          >
            {t('warnings.notifiedDescription', { date: formatDateShort(warning.notifiedAt, locale) })}
          </Notice>
        );
      case 'EXISTING_VIOLATIONS':
        return (
          <Notice
            key={`${warning.kind}-${index}`}
            icon={<Info />}
            className={INFO_CLASS}
            title={t('warnings.existingTitle')}
          >
            {t('warnings.existingDescription', { count: warning.count })}
          </Notice>
        );
    }
  };

  return (
    <div className="space-y-2">
      {unavailableMessage ? (
        <Notice destructive icon={<XCircle />}>
          {unavailableMessage}
        </Notice>
      ) : null}
      {preview.errors.map((error) => (
        <Notice destructive key={`${error.rule}-${error.transactionId}`} icon={<XCircle />}>
          {violationMessage(error)}
        </Notice>
      ))}
      {preview.warnings.map(renderWarning)}
    </div>
  );
}
