'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type Offering, OfferingRegime } from '@prisma/client';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { saveOfferingAction } from '@/actions/offerings';
import { Form } from '@/components/ui/form';
import { FormActions } from '@/components/ui/form-actions';
import { FormLayout } from '@/components/ui/form-layout';
import { useRouter } from '@/i18n/navigation';
import type { AltfgLimits } from '@/lib/calculations/altfg-limits';
import { type OfferingFormData, offeringFormSchema } from '@/lib/schemas/offering';
import { formatCurrency, formatNumber } from '@/lib/utils';
import type { ProjectWithConfiguration } from '@/types/projects';
import { AltfgLimitsPanel } from './altfg-limits-panel';
import { OfferingFormFields } from './offering-form-fields';
import { OverrideReasonDialog } from './override-reason-dialog';

interface OfferingFormProps {
  project: ProjectWithConfiguration;
  initialData?: Offering;
  /** Vertragsdaten of the Emission's Kredite */
  loanSignDates?: Date[];
}

export function OfferingForm({ project, initialData, loanSignDates }: OfferingFormProps) {
  const t = useTranslations('dashboard.offerings');
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{
    data: OfferingFormData;
    limits: AltfgLimits;
    openOfferings: { name: string; maximumAmount: number }[];
  } | null>(null);
  const { executeAsync: save, isExecuting } = useAction(saveOfferingAction);

  const form = useForm({
    resolver: zodResolver(offeringFormSchema),
    defaultValues: {
      name: initialData?.name ?? '',
      offerStart: initialData?.offerStart ?? '',
      offerEnd: initialData?.offerEnd ?? '',
      minimumAmount: formatNumber(initialData?.minimumAmount) || ('' as const),
      maximumAmount: formatNumber(initialData?.maximumAmount) || ('' as const),
      regime: initialData?.regime ?? OfferingRegime.WITH_INFORMATION_PACKAGE,
      isPreferred: initialData?.isPreferred ?? false,
      loanPurpose: initialData?.loanPurpose ?? '',
      reassignLoansOutside: true,
    },
  });

  const submit = async (data: OfferingFormData, overrideReason?: string) => {
    setError(null);
    const result = await save({
      projectId: project.id,
      offeringId: initialData?.id ?? null,
      data,
      overrideReason: overrideReason ?? null,
    });
    if (result?.serverError) {
      setError(result.serverError);
      return;
    }
    const payload = result?.data;
    if (payload && 'limitBreach' in payload && payload.limitBreach) {
      setPending({ data, limits: payload.limitBreach.limits, openOfferings: payload.limitBreach.openOfferings });
      return;
    }
    if (payload && 'offering' in payload) {
      setPending(null);
      toast.success(
        [
          payload.assignedLoanCount > 0
            ? t('form.savedWithAssignments', { count: payload.assignedLoanCount })
            : t('form.saved'),
          payload.moved.count > 0
            ? t('form.movedLoans', {
                count: payload.moved.count,
                reassigned: payload.moved.reassigned,
                unassigned: payload.moved.count - payload.moved.reassigned,
              })
            : '',
        ]
          .filter(Boolean)
          .join(' '),
      );
      router.push(`/offerings/${payload.offering.id}?projectId=${project.id}`);
    }
  };

  const handleSubmit = form.handleSubmit((data: OfferingFormData) => submit(data));

  return (
    <FormLayout title={initialData ? t('form.editTitle') : t('form.createTitle')} error={error}>
      <Form {...form}>
        <form onSubmit={handleSubmit}>
          <OfferingFormFields projectId={project.id} offeringId={initialData?.id} loanSignDates={loanSignDates} />
          <FormActions
            submitButtonText={t('form.submit')}
            submittingButtonText={t('form.submitting')}
            cancelButtonText={t('form.cancel')}
            isLoading={isExecuting}
          />
        </form>
      </Form>
      <OverrideReasonDialog
        open={pending !== null}
        title={t('override.limitTitle')}
        isSaving={isExecuting}
        description={
          pending && (
            <>
              <p>
                {t('override.limitDescription', {
                  twelveMonths: formatCurrency(pending.limits.twelveMonths.value),
                  outstanding: formatCurrency(pending.limits.outstanding.value),
                })}
              </p>
              {pending.openOfferings.length > 0 && (
                <p>
                  {t('override.openOfferings', {
                    list: pending.openOfferings
                      .map((open) =>
                        t('override.openOffering', { name: open.name, maximum: formatCurrency(open.maximumAmount) }),
                      )
                      .join(', '),
                  })}
                </p>
              )}
              <AltfgLimitsPanel limits={pending.limits} className="md:grid-cols-1" />
              <p>{t('override.limitHint')}</p>
            </>
          )
        }
        onCancel={() => setPending(null)}
        onConfirm={(reason) => (pending ? submit(pending.data, reason) : undefined)}
      />
    </FormLayout>
  );
}
