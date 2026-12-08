'use client';

import { OfferingRegime } from '@prisma/client';
import { useTranslations } from 'next-intl';
import { FormDatePicker } from '@/components/form/form-date-picker';
import { FormField } from '@/components/form/form-field';
import { FormNumberInput } from '@/components/form/form-number-input';
import { FormSelect } from '@/components/form/form-select';
import { FormSwitch } from '@/components/form/form-switch';
import { FormSection } from '@/components/ui/form-section';
import { OfferingHeadroomHint } from './offering-headroom-hint';
import { OutsideLoansNotice } from './outside-loans-notice';

export function OfferingFormFields({
  projectId,
  offeringId,
  loanSignDates = [],
}: {
  projectId: string;
  offeringId?: string;
  /** Vertragsdaten of the Emission's Kredite, to offer moving those outside a changed period */
  loanSignDates?: Date[];
}) {
  const t = useTranslations('dashboard.offerings.form');
  const commonT = useTranslations('common');

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <FormSection title={t('general')}>
        <FormField name="name" label={`${t('name')} *`} placeholder={t('namePlaceholder')} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormDatePicker
            name="offerStart"
            label={`${t('offerStart')} *`}
            placeholder={commonT('ui.form.enterPlaceholder')}
          />
          <FormDatePicker name="offerEnd" label={t('offerEnd')} placeholder={commonT('ui.form.enterPlaceholder')} />
        </div>
        <p className="text-sm text-muted-foreground">{t('offerEndHint')}</p>
        <OutsideLoansNotice loanSignDates={loanSignDates} />
        <FormSelect
          name="regime"
          label={`${t('regime')} *`}
          placeholder={commonT('ui.form.selectPlaceholder')}
          options={Object.values(OfferingRegime).map((regime) => ({
            value: regime,
            label: commonT(`enums.offering.regime.${regime}`),
          }))}
        />
        <FormSwitch name="isPreferred" label={t('isPreferred')} hint={t('isPreferredHint')} labelPlacement="inline" />
        <FormField name="loanPurpose" label={t('loanPurpose')} placeholder={t('loanPurposePlaceholder')} multiline />
        <p className="text-sm text-muted-foreground">{t('loanPurposeHint')}</p>
      </FormSection>
      <FormSection title={t('amounts')}>
        <FormNumberInput
          name="maximumAmount"
          label={`${t('maximumAmount')} *`}
          placeholder={commonT('ui.form.enterPlaceholder')}
          prefix="€"
          min={0.01}
          step={0.01}
        />
        <OfferingHeadroomHint projectId={projectId} offeringId={offeringId} />
        <p className="text-sm text-muted-foreground">{t('maximumAmountHint')}</p>
        <FormNumberInput
          name="minimumAmount"
          label={t('minimumAmount')}
          placeholder={commonT('ui.form.enterPlaceholder')}
          prefix="€"
          min={0}
          step={0.01}
        />
        <p className="text-sm text-muted-foreground">{t('minimumAmountHint')}</p>
      </FormSection>
    </div>
  );
}
