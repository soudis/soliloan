'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { DurationType, type LoanTemplate, SavingsRateType } from '@prisma/client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { getLendersByProjectAction } from '@/actions/lenders';
import { FormSanityChecksProvider } from '@/components/form/form-sanity-checks-provider';
import { Form } from '@/components/ui/form';
import { FormActionsWithSanityWarnings } from '@/components/ui/form-actions';
import { FormLayout } from '@/components/ui/form-layout';
import { checkLoanTerms, isLoanTermsField, toLoanTerms } from '@/lib/loan-templates/loan-template-rules';
import type { AdditionalFieldValues } from '@/lib/schemas/common';
import type { LoanFormData } from '@/lib/schemas/loan';
import { loanFormSchema } from '@/lib/schemas/loan';
import { emptyStringToNull, formatNumber } from '@/lib/utils';
import { additionalFieldDefaults, validateAdditionalFields } from '@/lib/utils/additional-fields';
import type { LoanWithRelations } from '@/types/loans';
import type { ProjectWithConfiguration } from '@/types/projects';
import { LoanFormFields } from './loan-form-fields';
import {
  formatInterestRate,
  initialLoanTemplateSelection,
  LoanTemplateProvider,
  loanTemplateFormValues,
} from './loan-template-context';

export interface LoanFormSubmitResult {
  fieldErrors?: Partial<Record<keyof LoanFormData, string>>;
  rootErrors?: {
    investmentType?: string;
  };
}

interface LoanFormProps {
  title: string;
  submitButtonText: string;
  submittingButtonText: string;
  cancelButtonText: string;
  onSubmit: (data: LoanFormData) => Promise<LoanFormSubmitResult | undefined>;
  initialData?: Partial<LoanWithRelations>;
  isLoading?: boolean;
  error?: string | null;
  project: ProjectWithConfiguration;
}

export function LoanForm({
  project,
  title,
  submitButtonText,
  submittingButtonText,
  cancelButtonText,
  onSubmit,
  initialData,
  isLoading,
  error,
}: LoanFormProps) {
  const t = useTranslations('dashboard.loans');
  const { data: lenders = [], isLoading: isLoadingLenders } = useQuery({
    queryKey: ['lenders', project.id],
    queryFn: async () => {
      const { data: fetchedLenders, serverError } = await getLendersByProjectAction({ projectId: project.id });
      if (serverError) throw new Error(serverError);
      return fetchedLenders?.lenders || [];
    },
  });

  const templates = project.configuration.loanTemplates;
  const initialTemplate = initialLoanTemplateSelection(templates, initialData);
  const activeTemplateRef = useRef<LoanTemplate | null>(
    initialTemplate.active ? (templates.find((template) => template.id === initialTemplate.templateId) ?? null) : null,
  );

  const schema = loanFormSchema
    .superRefine(validateAdditionalFields('additionalFields', project.configuration.loanAdditionalFields))
    .superRefine((data, ctx) => {
      const template = activeTemplateRef.current;
      if (!template) return;
      for (const issue of checkLoanTerms(toLoanTerms(data), template)) {
        ctx.addIssue({ code: 'custom', path: [issue.field], message: issue.message });
      }
    });

  const isEditMode = !!initialData?.id;
  const presetTemplate = isEditMode ? null : templates.find((template) => template.id === initialTemplate.templateId);

  const defaultValues = {
    loanNumber: initialData?.loanNumber ?? '',
    lenderId: initialData?.lenderId || '',
    signDate: initialData?.signDate || '',
    amount: formatNumber(initialData?.amount) || ('' as const),
    interestRate: formatInterestRate(initialData?.interestRate) || ('' as const),
    interestPaymentType: initialData?.interestPaymentType || 'YEARLY',
    altInterestMethod: initialData?.altInterestMethod || null,
    contractStatus: initialData?.contractStatus || 'PENDING',
    terminationType: initialData?.terminationType || 'TERMINATION',
    endDate: initialData?.endDate || '',
    terminationPeriod: initialData?.terminationPeriod || '',
    terminationPeriodType: initialData?.terminationPeriodType || DurationType.MONTHS,
    duration: initialData?.duration || '',
    durationType: initialData?.durationType || DurationType.YEARS,
    isSavingsContract: initialData?.isSavingsContract ?? false,
    savingsRateType: initialData?.savingsRateType ?? SavingsRateType.FIXED,
    savingsMonthlyAmount: formatNumber(initialData?.savingsMonthlyAmount) || ('' as const),
    savingsDepositCount: initialData?.savingsDepositCount ?? '',
    savingsFirstDepositDate: initialData?.savingsFirstDepositDate || '',
    savingsLastDepositDate: initialData?.savingsLastDepositDate || '',
    additionalFields: additionalFieldDefaults(
      project.configuration.loanAdditionalFields || [],
      (initialData?.additionalFields as AdditionalFieldValues | undefined) || {},
    ),
    loanTemplateId: initialTemplate.templateId,
    offeringId: initialData?.offeringId ?? null,
    investorDeclaration: initialData?.investorDeclaration ?? false,
    investorDeclarationGround: initialData?.investorDeclarationGround ?? null,
    investorDeclarationForm: initialData?.investorDeclarationForm ?? null,
    proofVersionId: null,
    proofDeliveredAt: '',
    proofChannel: null,
    proofEvidence: null,
    ...(presetTemplate && loanTemplateFormValues(presetTemplate)),
  };

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: defaultValues,
  });

  if (isLoadingLenders) {
    return null;
  }

  const handleSubmit = form.handleSubmit(async (formData: LoanFormData) => {
    const processedData = Object.fromEntries(
      Object.entries(formData).map(([key, value]) => [key, emptyStringToNull(value)]),
    ) as LoanFormData;

    form.clearErrors('root.investmentType');

    const submitResult = await onSubmit(processedData);
    if (submitResult) {
      if (submitResult.rootErrors?.investmentType) {
        form.setError('root.investmentType', {
          type: 'server',
          message: submitResult.rootErrors.investmentType,
        });
      }

      const fieldErrors = Object.entries(submitResult.fieldErrors ?? {});
      for (const [field, message] of fieldErrors) {
        form.setError(field as keyof LoanFormData, { type: 'server', message });
      }
      // The form checked the Kreditvorlage it loaded; the server's copy differs, so it changed meanwhile.
      // Some of these fields show no message of their own.
      if (fieldErrors.some(([field]) => field === 'loanTemplateId' || isLoanTermsField(field))) {
        toast.error(t('new.form.loanTemplateChanged'));
      }

      return;
    }
  });

  return (
    <FormLayout title={title} error={error}>
      <FormSanityChecksProvider>
        <Form {...form}>
          <form onSubmit={handleSubmit}>
            <LoanTemplateProvider templates={templates} initial={initialTemplate} activeTemplateRef={activeTemplateRef}>
              <LoanFormFields lenders={lenders} isEditMode={isEditMode} currentLoanId={initialData?.id} />
            </LoanTemplateProvider>

            <FormActionsWithSanityWarnings
              submitButtonText={submitButtonText}
              submittingButtonText={submittingButtonText}
              cancelButtonText={cancelButtonText}
              isLoading={isLoading}
            />
          </form>
        </Form>
      </FormSanityChecksProvider>
    </FormLayout>
  );
}
