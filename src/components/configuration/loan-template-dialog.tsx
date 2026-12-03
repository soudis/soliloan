'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { DurationType, type LoanTemplate, SavingsContractRule, TerminationType } from '@prisma/client';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { upsertLoanTemplateAction } from '@/actions/projects/mutations/upsert-loan-template';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { loanTemplateFormSchema } from '@/lib/schemas/configuration';
import { convertEmptyToNull } from '@/lib/utils/form';
import { LoanTemplateFormFields } from './loan-template-form-fields';

type Props = {
  configurationId: string;
  initialValues?: LoanTemplate;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const positiveOrEmpty = (value: number | null | undefined) => ((value ?? 0) > 0 ? value : '');

/** Form values of the Kreditvorlage dialog; a new Kreditvorlage starts with `defaultName`. */
function loanTemplateFormDefaults(configurationId: string, defaultName: string, initialValues?: LoanTemplate) {
  return {
    id: initialValues?.id,
    name: initialValues?.name ?? defaultName,
    isDefault: initialValues?.isDefault ?? false,
    terminationType: initialValues?.terminationType ?? TerminationType.TERMINATION,
    terminationPeriod: initialValues?.terminationPeriod ?? '',
    terminationPeriodType: initialValues?.terminationPeriodType ?? DurationType.MONTHS,
    duration: initialValues?.duration ?? '',
    durationType: initialValues?.durationType ?? DurationType.YEARS,
    endDate: initialValues?.endDate ?? '',
    minInterestRate: initialValues?.minInterestRate ?? '',
    maxInterestRate: initialValues?.maxInterestRate ?? '',
    minAmount: positiveOrEmpty(initialValues?.minAmount),
    maxAmount: positiveOrEmpty(initialValues?.maxAmount),
    interestPaymentType: initialValues?.interestPaymentType ?? null,
    altInterestMethod: initialValues?.altInterestMethod ?? null,
    savingsContractRule: initialValues?.savingsContractRule ?? SavingsContractRule.FREE,
    savingsRateType: initialValues?.savingsRateType ?? null,
    savingsDepositCount: initialValues?.savingsDepositCount ?? '',
    configurationId,
  };
}

export function LoanTemplateDialog({ configurationId, initialValues, open, onOpenChange }: Props) {
  const t = useTranslations('dashboard.configuration.form.loanTemplates');
  const commonT = useTranslations('common');
  const queryClient = useQueryClient();

  const {
    executeAsync: upsertLoanTemplate,
    isExecuting,
    reset: resetAction,
  } = useAction(upsertLoanTemplateAction, {
    onSuccess: () => {
      if (initialValues) {
        toast.success(t('editSuccess'));
      } else {
        toast.success(t('createSuccess'));
      }
      onOpenChange(false);
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: ({ error }) => {
      toast.error(error.serverError ?? commonT('ui.actions.error'));
    },
  });

  const form = useForm({
    resolver: zodResolver(loanTemplateFormSchema),
    defaultValues: loanTemplateFormDefaults(configurationId, t('defaultName'), initialValues),
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: needed
  useEffect(() => {
    resetAction();
    form.reset(loanTemplateFormDefaults(configurationId, t('defaultName'), initialValues));
  }, [open]);

  const submitLock = useRef(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initialValues ? t('editTitle') : t('createTitle')}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={(event) => {
              event.stopPropagation();
              form.handleSubmit(async (values) => {
                if (submitLock.current) return;
                submitLock.current = true;
                try {
                  await upsertLoanTemplate({
                    ...convertEmptyToNull(values),
                    configurationId,
                    name: values.name,
                    terminationType: values.terminationType,
                    endDate: values.endDate,
                  });
                } finally {
                  submitLock.current = false;
                }
              })(event);
            }}
            className="space-y-4"
          >
            <LoanTemplateFormFields />

            <div className="flex justify-end space-x-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                }}
                disabled={isExecuting}
              >
                {commonT('ui.actions.cancel')}
              </Button>
              <Button type="submit" disabled={isExecuting}>
                {isExecuting
                  ? initialValues
                    ? commonT('ui.actions.saving')
                    : commonT('ui.actions.creating')
                  : initialValues
                    ? commonT('ui.actions.save')
                    : commonT('ui.actions.create')}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
