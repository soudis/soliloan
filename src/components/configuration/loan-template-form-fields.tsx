'use client';

import { InterestPaymentType, SavingsContractRule, SavingsRateType } from '@prisma/client';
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

function SavingsRuleToggle() {
  const t = useTranslations('dashboard.configuration.form.loanTemplates');
  const loanT = useTranslations('dashboard.loans.new.form');
  const { control } = useFormContext();

  return (
    <FormFieldWrapper
      control={control}
      name="savingsContractRule"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{loanT('savingsInfo')}</FormLabel>
          <FormControl>
            <ToggleGroup
              type="single"
              value={field.value}
              onValueChange={(value) => {
                // ToggleGroup (single) emits '' when the active item is clicked again: keep the selection.
                if (value) field.onChange(value);
              }}
              className="w-full"
            >
              <ToggleGroupItem value={SavingsContractRule.FREE}>{t('savingsRuleFree')}</ToggleGroupItem>
              <ToggleGroupItem value={SavingsContractRule.REQUIRED}>{t('savingsRuleRequired')}</ToggleGroupItem>
              <ToggleGroupItem value={SavingsContractRule.EXCLUDED}>{t('savingsRuleExcluded')}</ToggleGroupItem>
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
  const savingsContractRule = watch('savingsContractRule');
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
      <FormSection title={loanT('savingsInfo')}>
        <SavingsRuleToggle />
        {savingsContractRule !== SavingsContractRule.EXCLUDED && (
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
                label={loanT('savingsDepositCountFixed')}
                placeholder={t('free')}
                type="number"
              />
            </div>
            {savingsContractRule === SavingsContractRule.FREE && (
              <p className="text-sm text-muted-foreground">{t('savingsDetailsHint')}</p>
            )}
          </>
        )}
      </FormSection>
    </>
  );
}
