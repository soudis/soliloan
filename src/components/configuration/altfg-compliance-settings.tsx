'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { DeliveryEvidence, InvestorDeclarationForm } from '@prisma/client';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { updateAltfgComplianceAction } from '@/actions/projects';
import { FormDatePicker } from '@/components/form/form-date-picker';
import { FormSelect } from '@/components/form/form-select';
import { FormSwitch } from '@/components/form/form-switch';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { InfoText } from '@/components/ui/info-text';
import { useRouter } from '@/i18n/navigation';
import { type AltfgComplianceSettingsData, altfgComplianceSettingsSchema } from '@/lib/schemas/offering';
import type { ProjectWithConfiguration } from '@/types/projects';

/** AltFG-Compliance for Austrian projects: Emissionen, limits, Infopakete and Zustellnachweise. */
export function AltfgComplianceSettings({ project }: { project: ProjectWithConfiguration }) {
  const t = useTranslations('dashboard.configuration.form.altfgCompliance');
  const commonT = useTranslations('common');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { executeAsync: save, isExecuting } = useAction(updateAltfgComplianceAction);

  const form = useForm({
    resolver: zodResolver(altfgComplianceSettingsSchema),
    defaultValues: {
      altfgCompliance: project.configuration.altfgCompliance,
      altfgComplianceFrom: project.configuration.altfgComplianceFrom ?? '',
      altfgDefaultEvidence: project.configuration.altfgDefaultEvidence ?? null,
      altfgDefaultDeclarationForm: project.configuration.altfgDefaultDeclarationForm ?? null,
    },
  });
  const enabled = form.watch('altfgCompliance') === true;

  const handleSubmit = form.handleSubmit(async (data: AltfgComplianceSettingsData) => {
    const result = await save({ projectId: project.id, data });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(
      result?.data?.assignedLoanCount
        ? t('savedWithAssignments', { count: result.data.assignedLoanCount })
        : t('saved'),
    );
    form.reset(data);
    await queryClient.invalidateQueries({ queryKey: ['projects'] });
    router.refresh();
  });

  return (
    <Form {...form}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormSwitch name="altfgCompliance" label={t('label')} labelPlacement="inline" />
        <p className="text-sm text-muted-foreground/80">
          <InfoText t={t} messageKey="hint" externalLinks={altfgLinks} />
        </p>
        {enabled && (
          <>
            <FormDatePicker
              name="altfgComplianceFrom"
              label={t('from')}
              placeholder={commonT('ui.form.enterPlaceholder')}
            />
            <p className="text-sm text-muted-foreground">{t('fromHint')}</p>
            <FormSelect
              name="altfgDefaultEvidence"
              label={t('defaultEvidence')}
              placeholder={commonT('ui.form.selectPlaceholder')}
              options={[DeliveryEvidence.SEPARATE_RECEIPT, DeliveryEvidence.CONTRACT_BLOCK].map((evidence) => ({
                value: evidence,
                label: commonT(`enums.proofOfDelivery.evidence.${evidence}`),
              }))}
            />
            <FormSelect
              name="altfgDefaultDeclarationForm"
              label={t('defaultDeclarationForm')}
              placeholder={commonT('ui.form.selectPlaceholder')}
              options={Object.values(InvestorDeclarationForm).map((declarationForm) => ({
                value: declarationForm,
                label: commonT(`enums.investorDeclarationForm.${declarationForm}`),
              }))}
            />
          </>
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={isExecuting || !form.formState.isDirty}>
            {t('save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}

const altfgLinks = ['https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009241'];
