'use client';

import { isValid } from 'date-fns';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';
import { FormSwitch } from '@/components/form/form-switch';
import { isOfferingOpen } from '@/lib/calculations/altfg-limits';
import type { OfferingFormClientData } from '@/lib/schemas/offering';

/**
 * When the Angebotszeitraum no longer contains some of the Emission's Kredite: how many, and the
 * choice to move them to the Emission whose period contains their Vertragsdatum on save.
 */
export function OutsideLoansNotice({ loanSignDates }: { loanSignDates: Date[] }) {
  const t = useTranslations('dashboard.offerings.form');
  const form = useFormContext<OfferingFormClientData>();
  const offerStartValue = form.watch('offerStart');
  const offerEndValue = form.watch('offerEnd');
  const offerStart = offerStartValue ? new Date(offerStartValue) : null;
  const offerEnd = offerEndValue ? new Date(offerEndValue) : null;
  if (!offerStart || !isValid(offerStart) || (offerEnd && !isValid(offerEnd))) return null;

  const outside = loanSignDates.filter((signDate) => !isOfferingOpen({ offerStart, offerEnd }, signDate)).length;
  if (outside === 0) return null;

  return (
    <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/40">
      <p>{t('outsideLoans', { count: outside })}</p>
      <FormSwitch name="reassignLoansOutside" label={t('reassignLoansOutside')} labelPlacement="inline" />
    </div>
  );
}
