'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { DeliveryChannel, DeliveryEvidence, InvestorDeclarationGround } from '@prisma/client';
import { History } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { previewBackfillAction, runBackfillAction } from '@/actions/offerings';
import { FormDatePicker } from '@/components/form/form-date-picker';
import { FormField } from '@/components/form/form-field';
import { FormSelect } from '@/components/form/form-select';
import { FormSwitch } from '@/components/form/form-switch';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { useRouter } from '@/i18n/navigation';
import type { OfferingOverviewRow } from '@/lib/offerings/get-offerings';
import { type BackfillFormData, backfillFormSchema } from '@/lib/schemas/backfill';
import { cn } from '@/lib/utils';

type Preview = { proofCount: number; unknownVersionCount: number; declarationCount: number };

/**
 * Bulk entry ("nachtragen") of Zustellnachweise and Anlegererklärungen for Kredite whose signed
 * contracts already show them. Run it once per contract version, by signing date range.
 */
export function BackfillDialog({ projectId, offerings }: { projectId: string; offerings: OfferingOverviewRow[] }) {
  const t = useTranslations('dashboard.offerings.backfill');
  const commonT = useTranslations('common');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const { executeAsync: runPreview, isExecuting: isPreviewing } = useAction(previewBackfillAction);
  const { executeAsync: runBackfill, isExecuting: isRunning } = useAction(runBackfillAction);

  const form = useForm({
    resolver: zodResolver(backfillFormSchema),
    defaultValues: {
      description: '',
      signDateFrom: '',
      signDateTo: '',
      offeringId: null,
      withProof: true,
      proofChannel: null,
      proofEvidence: null,
      withDeclaration: false,
      declarationGround: null,
    },
  });
  // Any change to the inputs invalidates the preview, so "Run" only applies what was previewed.
  useEffect(() => {
    const subscription = form.watch(() => setPreview(null));
    return () => subscription.unsubscribe();
  }, [form]);
  const withProof = form.watch('withProof') === true;
  const withDeclaration = form.watch('withDeclaration') === true;

  const reset = () => {
    form.reset();
    setPreview(null);
  };

  const handlePreview = form.handleSubmit(async (data: BackfillFormData) => {
    const result = await runPreview({ projectId, data });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    if (result?.data) setPreview(result.data);
  });

  const handleRun = form.handleSubmit(async (data: BackfillFormData) => {
    const result = await runBackfill({ projectId, data });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(
      t('done', { proofs: result?.data?.proofCount ?? 0, declarations: result?.data?.declarationCount ?? 0 }),
    );
    setOpen(false);
    reset();
    router.refresh();
  });

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <History className="mr-2 h-4 w-4" />
        {t('open')}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) reset();
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={handlePreview} className="space-y-4">
              <FormField
                name="description"
                label={`${t('batchDescription')} *`}
                placeholder={t('batchDescriptionPlaceholder')}
              />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormDatePicker
                  name="signDateFrom"
                  label={`${t('signDateFrom')} *`}
                  placeholder={commonT('ui.form.enterPlaceholder')}
                />
                <FormDatePicker
                  name="signDateTo"
                  label={`${t('signDateTo')} *`}
                  placeholder={commonT('ui.form.enterPlaceholder')}
                />
              </div>
              <FormSelect
                name="offeringId"
                label={t('offering')}
                placeholder={t('allOfferings')}
                clearable
                options={offerings.map((offering) => ({
                  value: offering.id,
                  label: `${offering.number} – ${offering.name}`,
                }))}
              />
              <div className="space-y-3 rounded-lg border p-4">
                <FormSwitch name="withProof" label={t('withProof')} hint={t('withProofHint')} labelPlacement="inline" />
                {withProof && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <FormSelect
                      name="proofChannel"
                      label={`${t('channel')} *`}
                      placeholder={commonT('ui.form.selectPlaceholder')}
                      options={Object.values(DeliveryChannel).map((channel) => ({
                        value: channel,
                        label: commonT(`enums.proofOfDelivery.channel.${channel}`),
                      }))}
                    />
                    <FormSelect
                      name="proofEvidence"
                      label={`${t('evidence')} *`}
                      placeholder={commonT('ui.form.selectPlaceholder')}
                      options={Object.values(DeliveryEvidence).map((evidence) => ({
                        value: evidence,
                        label: commonT(`enums.proofOfDelivery.evidence.${evidence}`),
                      }))}
                    />
                  </div>
                )}
              </div>
              <div className="space-y-3 rounded-lg border p-4">
                <FormSwitch
                  name="withDeclaration"
                  label={t('withDeclaration')}
                  hint={t('withDeclarationHint')}
                  labelPlacement="inline"
                />
                {withDeclaration && (
                  <FormSelect
                    name="declarationGround"
                    label={`${t('ground')} *`}
                    placeholder={commonT('ui.form.selectPlaceholder')}
                    options={Object.values(InvestorDeclarationGround).map((ground) => ({
                      value: ground,
                      label: commonT(`enums.investorDeclarationGround.${ground}`),
                    }))}
                  />
                )}
              </div>

              {/* The box keeps its space before the preview, so the buttons do not move (ui.md). */}
              <div
                aria-hidden={!preview}
                className={cn('space-y-1 rounded-lg border border-amber-500/50 p-4 text-sm', !preview && 'invisible')}
              >
                <p className="font-medium">{t('previewTitle')}</p>
                <p>
                  {t('previewProofs', {
                    count: preview?.proofCount ?? 0,
                    unknown: preview?.unknownVersionCount ?? 0,
                  })}
                </p>
                <p>{t('previewDeclarations', { count: preview?.declarationCount ?? 0 })}</p>
                <p className="text-muted-foreground">{t('previewHint')}</p>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isRunning}>
                  {t('cancel')}
                </Button>
                {preview ? (
                  <Button
                    type="button"
                    onClick={handleRun}
                    disabled={isRunning || (preview.proofCount === 0 && preview.declarationCount === 0)}
                  >
                    {t('run')}
                  </Button>
                ) : (
                  <Button type="submit" disabled={isPreviewing}>
                    {t('preview')}
                  </Button>
                )}
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
