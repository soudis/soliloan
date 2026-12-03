'use client';

import { InterestPaymentType, SavingsRateType } from '@prisma/client';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';

import { FormControl, FormField as FormFieldWrapper, FormItem, FormLabel } from '@/components/ui/form';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { FormField } from '../form/form-field';
import { FormNumberInput } from '../form/form-number-input';
import { FormSelect } from '../form/form-select';
import { TerminationFormFields } from '../loans/termination-form-fields';
import { useProject } from '../providers/project-provider';
import { FormSection } from '../ui/form-section';

type SavingsRule = 'free' | 'required' | 'excluded';

const toSavingsRule = (value: boolean | null | undefined): SavingsRule =>
  value === true ? 'required' : value === false ? 'excluded' : 'free';

const fromSavingsRule = (rule: SavingsRule) => (rule === 'required' ? true : rule === 'excluded' ? false : null);

function SavingsRuleToggle() {
  const t = useTranslations('dashboard.configuration.form.loanTemplates');
  const { control } = useFormContext();

  return (
    <FormFieldWrapper
      control={control}
      name="isSavingsContract"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('savingsInfo')}</FormLabel>
          <FormControl>
            <ToggleGroup
              type="single"
              value={toSavingsRule(field.value)}
              onValueChange={(value) => {
                // ToggleGroup (single) emits '' when the active item is clicked again: keep the selection.
                if (value) field.onChange(fromSavingsRule(value as SavingsRule));
              }}
              className="w-full"
            >
              <ToggleGroupItem value="free">{t('savingsRuleFree')}</ToggleGroupItem>
              <ToggleGroupItem value="required">{t('savingsRuleRequired')}</ToggleGroupItem>
              <ToggleGroupItem value="excluded">{t('savingsRuleExcluded')}</ToggleGroupItem>
            </ToggleGroup>
          </FormControl>
        </FormItem>
      )}
    />
  );
}

export function LoanTemplateFormFields() {
  const t = useTranslations('dashboard.configuration.form.loanTemplates');
  const loanT = useTranslations('dashboard.loans.new.form');
  const commonT = useTranslations('common');
  const { project } = useProject();
  const { watch } = useFormContext();
  const isSavingsContract = watch('isSavingsContract');
  const altInterestMethods = project.configuration.altInterestMethods ?? [];

  return (
    <>
      <FormSection title={t('templateInfo')}>
        <FormField name="name" label={t('name')} placeholder={commonT('ui.form.enterPlaceholder')} />
      </FormSection>
      <FormSection title={t('terminationInfo')}>
        <TerminationFormFields hideTerminationDate />
      </FormSection>
      <FormSection title={t('amountInfo')}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormNumberInput
            name="minAmount"
            label={t('minAmount')}
            placeholder={t('open')}
            prefix="€"
            min={0.01}
            step={0.01}
          />
          <FormNumberInput
            name="maxAmount"
            label={t('maxAmount')}
            placeholder={t('open')}
            prefix="€"
            min={0.01}
            step={0.01}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormNumberInput
            name="minInterestRate"
            label={t('minInterestRate')}
            placeholder={t('open')}
            prefix="%"
            minimumFractionDigits={0}
            maximumFractionDigits={3}
            min={0}
            step={0.01}
          />
          <FormNumberInput
            name="maxInterestRate"
            label={t('maxInterestRate')}
            placeholder={t('open')}
            prefix="%"
            minimumFractionDigits={0}
            maximumFractionDigits={3}
            min={0}
            step={0.01}
          />
        </div>
        <p className="text-sm text-muted-foreground">{t('rangeHint')}</p>
      </FormSection>
      <FormSection title={t('interestInfo')}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormSelect
            name="interestPaymentType"
            label={loanT('interestPaymentType')}
            placeholder={t('free')}
            clearable
            options={Object.keys(InterestPaymentType).map((key) => ({
              value: key,
              label: commonT(`enums.loan.interestPaymentType.${key}`),
            }))}
          />
          {altInterestMethods.length > 0 && (
            <FormSelect
              name="altInterestMethod"
              label={loanT('altInterestMethod')}
              placeholder={t('free')}
              clearable
              options={altInterestMethods.map((key) => ({
                value: key,
                label: commonT(`enums.interestMethod.${key}`),
              }))}
            />
          )}
        </div>
      </FormSection>
      <FormSection title={t('savingsInfo')}>
        <SavingsRuleToggle />
        {isSavingsContract !== false && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormSelect
                name="savingsRateType"
                label={loanT('savingsRateType')}
                placeholder={t('free')}
                clearable
                options={[
                  { value: SavingsRateType.FIXED, label: loanT('savingsRateTypeFixed') },
                  { value: SavingsRateType.VARYING, label: loanT('savingsRateTypeVarying') },
                ]}
              />
              <FormField
                name="savingsDepositCount"
                label={t('savingsDepositCount')}
                placeholder={t('free')}
                type="number"
              />
            </div>
            {isSavingsContract == null && <p className="text-sm text-muted-foreground">{t('savingsDetailsHint')}</p>}
          </>
        )}
      </FormSection>
    </>
  );
}
