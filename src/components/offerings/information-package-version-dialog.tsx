'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { updateInformationPackageVersionAction } from '@/actions/information-packages';
import { FormDatePicker } from '@/components/form/form-date-picker';
import { FormField } from '@/components/form/form-field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { useRouter } from '@/i18n/navigation';
import type { OfferingDetail } from '@/lib/offerings/get-offering-detail';
import {
  type InformationPackageVersionFormData,
  informationPackageVersionFormSchema,
} from '@/lib/schemas/information-package';

type Version = OfferingDetail['packageVersions'][number];

interface Props {
  projectId: string;
  version: Version;
  frozen: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Edits the texts, the Prüfvermerk and the VKI date; once valid, only the VKI date. */
export function InformationPackageVersionDialog({ projectId, version, frozen, open, onOpenChange }: Props) {
  const t = useTranslations('dashboard.offerings.versions');
  const commonT = useTranslations('common');
  const router = useRouter();
  const { executeAsync: update, isExecuting } = useAction(updateInformationPackageVersionAction);

  const form = useForm({
    resolver: zodResolver(informationPackageVersionFormSchema),
    defaultValues: {
      changeSummary: version.changeSummary ?? '',
      auditorName: version.auditorName ?? '',
      auditorFunction: version.auditorFunction ?? '',
      auditorAddress: version.auditorAddress ?? '',
      auditedAt: version.auditedAt ?? '',
      vkiSentAt: version.vkiSentAt ?? '',
    },
  });

  const handleSubmit = form.handleSubmit(async (data: InformationPackageVersionFormData) => {
    const result = await update({ projectId, versionId: version.id, data });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(t('saved'));
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('editTitle', { number: version.number })}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={handleSubmit} className="space-y-4">
            {frozen ? (
              <p className="text-sm text-muted-foreground">{t('frozenHint')}</p>
            ) : (
              <>
                <FormField
                  name="changeSummary"
                  label={t('changeSummary')}
                  placeholder={t('changeSummaryPlaceholder')}
                  multiline
                />
                <p className="text-sm font-medium">{t('audit')}</p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormField name="auditorName" label={t('auditorName')} />
                  <FormField name="auditorFunction" label={t('auditorFunction')} />
                </div>
                <FormField name="auditorAddress" label={t('auditorAddress')} />
                <FormDatePicker
                  name="auditedAt"
                  label={t('auditedAt')}
                  placeholder={commonT('ui.form.enterPlaceholder')}
                />
              </>
            )}
            <FormDatePicker name="vkiSentAt" label={t('vkiSentAt')} placeholder={commonT('ui.form.enterPlaceholder')} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isExecuting}>
                {t('cancel')}
              </Button>
              <Button type="submit" disabled={isExecuting}>
                {t('save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
