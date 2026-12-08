'use client';

import { ContractStatus, InterestPaymentType, type Lender } from '@prisma/client';
import { FileX, PiggyBank } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';
import { FormDatePicker } from '@/components/form/form-date-picker';
import { FormField } from '@/components/form/form-field';
import { FormNumberInput } from '@/components/form/form-number-input';
import { FormSelect } from '@/components/form/form-select';
import { InterestRateInput } from '@/components/loans/interest-rate-input';
import { LenderCombobox } from '@/components/loans/lender-combobox';
import { CardTitle } from '@/components/ui/card';
import { FormSection } from '@/components/ui/form-section';
import type { LoanFormClientData } from '@/lib/schemas/loan';
import { formatNumber } from '@/lib/utils';
import { FormAdditionalFields } from '../form/form-additional-fields';
import { FormSwitch } from '../form/form-switch';
import { useProject } from '../providers/project-provider';
import { LoanAltfgSection } from './loan-altfg-section';
import { LoanEndDateSanityCheck } from './loan-end-date-sanity-check';
import { LoanInvestmentTypeSection } from './loan-investment-type-section';
import { formatInterestRate, LockedLabel, useLoanTemplate } from './loan-template-context';
import { LoanTemplateSelect } from './loan-template-select';
import { SavingsFormFields } from './savings-form-fields';
import { TerminationFormFields } from './termination-form-fields';

interface LoanFormFieldsProps {
  lenders: Lender[];
  isEditMode?: boolean;
  currentLoanId?: string;
}

export function LoanFormFields({ lenders, isEditMode = false, currentLoanId }: LoanFormFieldsProps) {
  const t = useTranslations('dashboard.loans');
  const commonT = useTranslations('common');
  const searchParams = useSearchParams();
  const form = useFormContext<LoanFormClientData>();

  const preselectedLenderId = searchParams.get('lenderId');
  const { project } = useProject();
  const lenderId = form.watch('lenderId');
  const signDate = form.watch('signDate');
  const interestRate = form.watch('interestRate');
  const isSavingsContract = form.watch('isSavingsContract');
  const selectedLender = lenders.find((lender) => lender.id === lenderId);
  const deInvestmentActComplianceEnabled = project.configuration.deInvestmentActCompliance === true;
  const isInvestmentTypeSectionActive = selectedLender?.country === 'DE';
  const showInvestmentTypeSection =
    deInvestmentActComplianceEnabled && !!selectedLender && !!signDate && interestRate !== '';
  const { active: templateActive, template, isLocked } = useLoanTemplate();

  const formatEuro = (value: number) => `${formatNumber(value)} €`;
  const formatPercent = (value: number) => `${formatInterestRate(value)} %`;
  const rangeText = (
    min: number | null | undefined,
    max: number | null | undefined,
    format: (value: number) => string,
  ) => {
    if (min != null && max != null)
      return t('new.form.loanTemplateRangeBetween', { min: format(min), max: format(max) });
    if (min != null) return t('new.form.loanTemplateRangeFrom', { min: format(min) });
    if (max != null) return t('new.form.loanTemplateRangeTo', { max: format(max) });
    return null;
  };
  /** "Laut Kreditvorlage: …" under a field the applied Kreditvorlage limits but does not fix. */
  const rangeHint = (
    field: 'amount' | 'interestRate',
    min: number | null | undefined,
    max: number | null | undefined,
    format: (value: number) => string,
  ) => {
    const range = rangeText(min, max, format);
    if (!templateActive || isLocked(field) || !range) return null;
    return <p className="text-sm text-muted-foreground">{t('new.form.loanTemplateRange', { range })}</p>;
  };
  const altInterestMethod = form.watch('altInterestMethod');
  const altInterestMethodOptions = [
    ...new Set([
      ...(project.configuration.altInterestMethods ?? []),
      ...(isLocked('altInterestMethod') && altInterestMethod ? [altInterestMethod] : []),
    ]),
  ];

  return (
    <>
      <LoanEndDateSanityCheck />
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-col gap-8 lg:w-1/2">
            {/* General Information Section */}
            <FormSection className="min-w-0" title={t('new.form.generalInfo')}>
              <LoanTemplateSelect />

              <FormField
                name="loanNumber"
                label={t('new.form.loanNumber')}
                placeholder={t('new.form.loanNumberPlaceholder')}
                type="number"
                disabled={isEditMode}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <LenderCombobox
                  name="lenderId"
                  label={`${t('new.form.lender')} *`}
                  placeholder={commonT('ui.form.selectPlaceholder')}
                  disabled={!!preselectedLenderId}
                  lenders={lenders}
                />

                <FormDatePicker
                  name="signDate"
                  label={`${t('new.form.signDate')} *`}
                  placeholder={commonT('ui.form.enterPlaceholder')}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <FormNumberInput
                    name="amount"
                    label={<LockedLabel locked={isLocked('amount')}>{`${t('new.form.amount')} *`}</LockedLabel>}
                    placeholder={commonT('ui.form.enterPlaceholder')}
                    prefix="€"
                    min={0.01}
                    step={0.01}
                    disabled={isLocked('amount')}
                  />
                  {rangeHint('amount', template?.minAmount, template?.maxAmount, formatEuro)}
                </div>

                <div className="space-y-2">
                  <InterestRateInput
                    label={
                      <LockedLabel locked={isLocked('interestRate')}>{`${t('new.form.interestRate')} *`}</LockedLabel>
                    }
                    placeholder={commonT('ui.form.enterPlaceholder')}
                    minimumFractionDigits={0}
                    maximumFractionDigits={3}
                    min={0}
                    step={0.01}
                    enableInvestmentTypeDropdown={deInvestmentActComplianceEnabled}
                    disabled={isLocked('interestRate')}
                  />
                  {rangeHint('interestRate', template?.minInterestRate, template?.maxInterestRate, formatPercent)}
                </div>
              </div>

              {showInvestmentTypeSection && (
                <div className="animate-in fade-in-0 duration-200 motion-reduce:animate-none">
                  <LoanInvestmentTypeSection isActive={isInvestmentTypeSectionActive} currentLoanId={currentLoanId} />
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormSelect
                  name="interestPaymentType"
                  label={
                    <LockedLabel locked={isLocked('interestPaymentType')}>
                      {`${t('new.form.interestPaymentType')} *`}
                    </LockedLabel>
                  }
                  disabled={isLocked('interestPaymentType')}
                  placeholder={commonT('ui.form.selectPlaceholder')}
                  options={Object.keys(InterestPaymentType).map((key) => ({
                    value: key,
                    label: commonT(`enums.loan.interestPaymentType.${key}`),
                  }))}
                />

                <FormSelect
                  name="contractStatus"
                  label={`${t('new.form.contractStatus')} *`}
                  placeholder={commonT('ui.form.selectPlaceholder')}
                  options={Object.keys(ContractStatus).map((key) => ({
                    value: key,
                    label: commonT(`enums.loan.contractStatus.${key}`),
                  }))}
                />
              </div>
            </FormSection>

            {/* AltFG Section */}
            {project.configuration.altfgCompliance && (
              <div className="animate-in fade-in-0 duration-200 motion-reduce:animate-none">
                <LoanAltfgSection currentLoanId={currentLoanId} />
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-8 lg:w-1/2">
            {/* Savings Contract Section */}
            <FormSection
              contentClassName={!isSavingsContract ? 'hidden' : undefined}
              icon={<PiggyBank className="w-4 h-4 text-muted-foreground" />}
              title={
                <div className="flex items-center gap-6">
                  <CardTitle className="text-sm font-medium">
                    <LockedLabel locked={isLocked('isSavingsContract')}>{t('new.form.savingsInfo')}</LockedLabel>
                  </CardTitle>
                  <fieldset disabled={isLocked('isSavingsContract')} className="contents">
                    <FormSwitch name="isSavingsContract" className="shrink-0 space-y-0" />
                  </fieldset>
                </div>
              }
            >
              {isSavingsContract ? (
                <SavingsFormFields
                  templateLocked={{
                    savingsRateType: isLocked('savingsRateType'),
                    savingsDepositCount: isLocked('savingsDepositCount'),
                  }}
                />
              ) : null}
            </FormSection>

            {/* Termination Information Section */}
            <FormSection
              icon={<FileX className="w-4 h-4 text-muted-foreground" />}
              title={<LockedLabel locked={isLocked('terminationType')}>{t('new.form.terminationInfo')}</LockedLabel>}
            >
              <fieldset disabled={isLocked('terminationType')} className="min-w-0">
                <TerminationFormFields hideTerminationDate />
              </fieldset>
            </FormSection>
          </div>
        </div>

        {/* Additional Information Section */}
        {((project.configuration.loanAdditionalFields.length ?? 0) > 0 ||
          (project.configuration.altInterestMethods.length ?? 0) > 0) && (
          <FormSection title={t('new.form.additionalInfo')}>
            {(project.configuration.altInterestMethods.length ?? 0) > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormSelect
                  name="altInterestMethod"
                  label={
                    <LockedLabel locked={isLocked('altInterestMethod')}>{t('new.form.altInterestMethod')}</LockedLabel>
                  }
                  disabled={isLocked('altInterestMethod')}
                  placeholder={`${commonT(`enums.interestMethod.${project.configuration.interestMethod}`)} (${commonT('default')})`}
                  options={altInterestMethodOptions.map((key) => ({
                    value: key,
                    label: commonT(`enums.interestMethod.${key}`),
                  }))}
                />
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormAdditionalFields config={project.configuration.loanAdditionalFields} name="additionalFields" />
            </div>
          </FormSection>
        )}
      </div>
    </>
  );
}
