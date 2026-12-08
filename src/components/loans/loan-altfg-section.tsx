'use client';

import { DeliveryChannel, DeliveryEvidence, InvestorDeclarationForm, InvestorDeclarationGround } from '@prisma/client';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { isValid } from 'date-fns';
import { Landmark, Paperclip, Send, Trash2, TriangleAlert, Upload } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { toast } from 'sonner';
import { getLoanAltfgContextAction } from '@/actions/offerings';
import {
  attachProofScanAction,
  deleteProofOfDeliveryAction,
  sendInformationPackageAction,
} from '@/actions/proofs-of-delivery';
import { FormDatePicker } from '@/components/form/form-date-picker';
import { FormSelect } from '@/components/form/form-select';
import { FormSwitch } from '@/components/form/form-switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormSection } from '@/components/ui/form-section';
import { Switch } from '@/components/ui/switch';
import { ALTFG_INVESTOR_LIMIT, investorAmountInOffering } from '@/lib/calculations/altfg-limits';
import { checkLoanAltfg, type LoanAltfgIssue } from '@/lib/offerings/loan-altfg-checks';
import { type LoanFormClientData, UNKNOWN_VERSION } from '@/lib/schemas/loan';
import { cn, formatCurrency, formatDateShort, NumberParser } from '@/lib/utils';
import { useProject } from '../providers/project-provider';

const ISSUE_WARNINGS: LoanAltfgIssue[] = [
  'withoutOffering',
  'outsidePeriod',
  'missingProof',
  'lateProof',
  'outdatedProof',
  'missingDeclaration',
];
const parser = new NumberParser('de-DE');

/**
 * The AltFG card of the Kredit form: Emission, Zustellnachweis and Anlegererklärung, with every
 * AltFG warning inside the card (ADR 0018). It appears once its first data has loaded.
 */
export function LoanAltfgSection({ currentLoanId }: { currentLoanId?: string }) {
  const t = useTranslations('dashboard.loans.altfg');
  const commonT = useTranslations('common');
  const locale = useLocale();
  const { project } = useProject();
  const queryClient = useQueryClient();
  const form = useFormContext<LoanFormClientData>();
  const [recordProof, setRecordProof] = useState(!currentLoanId);
  const { executeAsync: deleteProof } = useAction(deleteProofOfDeliveryAction);
  const { executeAsync: sendPackage, isExecuting: isSending } = useAction(sendInformationPackageAction);
  const { executeAsync: attachScan, isExecuting: isAttaching } = useAction(attachProofScanAction);
  const scanInput = useRef<HTMLInputElement>(null);
  const [scanProofId, setScanProofId] = useState<string | null>(null);

  const lenderId = form.watch('lenderId');
  const signDateValue = form.watch('signDate');
  const amountValue = form.watch('amount');
  const offeringValue = form.watch('offeringId');
  const offeringId = offeringValue && offeringValue !== 'clear' ? offeringValue : null;
  const investorDeclaration = form.watch('investorDeclaration') === true;
  const proofVersionId = form.watch('proofVersionId');
  const proofDeliveredAt = form.watch('proofDeliveredAt');

  const signDate = signDateValue ? new Date(signDateValue) : null;
  const amount = parser.parse(amountValue) ?? 0;
  const ready = !!lenderId && !!signDate && isValid(signDate);

  const queryKey = [
    'loanAltfgContext',
    project.id,
    lenderId,
    currentLoanId,
    signDate?.toISOString(),
    amount,
    offeringId,
  ];
  const { data, isFetching } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!signDate) return null;
      const result = await getLoanAltfgContextAction({
        projectId: project.id,
        lenderId,
        loanId: currentLoanId ?? null,
        signDate,
        amount,
        offeringId,
      });
      if (result?.serverError) throw new Error(result.serverError);
      return result?.data ?? null;
    },
    enabled: ready,
    placeholderData: keepPreviousData,
  });

  const withPackage = data?.offering?.regime === 'WITH_INFORMATION_PACKAGE';

  // Prefill a new Zustellnachweis with the version valid on the signing date and the project's usual evidence.
  useEffect(() => {
    if (!data || !withPackage || !recordProof) return;
    if (!form.getValues('proofVersionId')) {
      form.setValue('proofVersionId', data.validVersion?.id ?? UNKNOWN_VERSION);
    }
    if (!form.getValues('proofEvidence') && data.defaultEvidence) {
      form.setValue('proofEvidence', data.defaultEvidence);
    }
    if (!form.getValues('proofDeliveredAt') && signDate) {
      form.setValue('proofDeliveredAt', signDate);
    }
  }, [data, withPackage, recordProof, form, signDate]);

  // An Emission without Infopaket takes no Zustellnachweis; another Emission's version is not offered.
  useEffect(() => {
    if (!data || isFetching) return;
    const versionId = form.getValues('proofVersionId');
    if (!withPackage) {
      if (
        versionId ||
        form.getValues('proofDeliveredAt') ||
        form.getValues('proofChannel') ||
        form.getValues('proofEvidence')
      ) {
        form.setValue('proofVersionId', null);
        form.setValue('proofDeliveredAt', '');
        form.setValue('proofChannel', null);
        form.setValue('proofEvidence', null);
      }
      return;
    }
    const offered = data.offering?.versions.some((version) => version.id === versionId && version.validFrom);
    if (versionId && versionId !== UNKNOWN_VERSION && !offered) {
      form.setValue('proofVersionId', data.validVersion?.id ?? UNKNOWN_VERSION);
    }
  }, [data, isFetching, withPackage, form]);

  const clearProof = () => {
    form.setValue('proofVersionId', null);
    form.setValue('proofDeliveredAt', '');
    form.setValue('proofChannel', null);
    form.setValue('proofEvidence', null);
  };

  const issues = useMemo(() => {
    if (!data || !signDate) return [];
    const newProof =
      recordProof && proofDeliveredAt
        ? [
            {
              versionId: proofVersionId === UNKNOWN_VERSION ? null : proofVersionId,
              deliveredAt: new Date(proofDeliveredAt),
            },
          ]
        : [];
    return checkLoanAltfg({
      loan: { id: currentLoanId ?? 'new', lenderId, signDate, amount, investorDeclaration },
      offering: data.offering
        ? { ...data.offering, versions: data.offering.versions.map((version) => ({ ...version })) }
        : null,
      proofs: [...data.proofs, ...newProof],
      lenderIsConsumer: data.lenderIsConsumer,
      lenderLoans: data.lenderLoans,
      complianceFrom: data.complianceFrom,
    });
  }, [
    data,
    signDate,
    recordProof,
    proofDeliveredAt,
    proofVersionId,
    currentLoanId,
    lenderId,
    amount,
    investorDeclaration,
  ]);

  const investorTotal =
    data?.offering && signDate
      ? investorAmountInOffering({
          loans: [
            ...data.lenderLoans.filter((loan) => loan.id !== currentLoanId),
            { lenderId, offeringId: data.offering.id, signDate, amount },
          ],
          lenderId,
          offeringId: data.offering.id,
          asOf: signDate,
        })
      : 0;

  const alerts = useMemo(() => {
    if (!data) return [];
    const list: { id: string; message: string }[] = ISSUE_WARNINGS.filter((issue) => issues.includes(issue)).map(
      (issue) => ({ id: issue, message: t(`warnings.${issue}`) }),
    );
    const offering = data.offering;
    if (offering && offering.intakeWithLoan > offering.maximumAmount) {
      list.push({
        id: 'offeringMaximum',
        message: t('warnings.offeringMaximum', {
          intake: formatCurrency(offering.intakeWithLoan),
          maximum: formatCurrency(offering.maximumAmount),
        }),
      });
    }
    const openOfferings =
      data.openOfferings.length > 0
        ? ` ${t('warnings.openOfferings', {
            list: data.openOfferings
              .map((open) =>
                t('warnings.openOffering', { name: open.name, maximum: formatCurrency(open.maximumAmount) }),
              )
              .join(', '),
          })}`
        : '';
    for (const key of ['twelveMonths', 'outstanding'] as const) {
      const limit = data.limits[key];
      if (limit.status === 'exceeded') {
        list.push({
          id: key,
          message:
            t(`warnings.${key}`, { value: formatCurrency(limit.value), limit: formatCurrency(limit.limit) }) +
            openOfferings,
        });
      }
    }
    const informationPackage = data.limits.informationPackage;
    if (offering?.regime === 'WITHOUT_INFORMATION_PACKAGE' && informationPackage.status === 'exceeded') {
      list.push({
        id: 'informationPackage',
        message: t('warnings.informationPackage', { value: formatCurrency(informationPackage.value) }),
      });
    }
    return list;
  }, [data, issues, t]);

  // Switching the Anlegererklärung on preselects how the project usually takes it; it is never switched on by itself.
  useEffect(() => {
    if (investorDeclaration && !form.getValues('investorDeclarationForm') && data?.defaultDeclarationForm) {
      form.setValue('investorDeclarationForm', data.defaultDeclarationForm);
    }
  }, [investorDeclaration, data?.defaultDeclarationForm, form]);

  if (!ready || !data) {
    return null;
  }

  const handleDeleteProof = async (proofId: string) => {
    if (!currentLoanId) return;
    const result = await deleteProof({ loanId: currentLoanId, proofId });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['loanAltfgContext', project.id] });
  };

  const handleAttachScan = async (proofId: string, file: File) => {
    if (!currentLoanId) return;
    const base64Data = Buffer.from(await file.arrayBuffer()).toString('base64');
    const result = await attachScan({ loanId: currentLoanId, proofId, name: file.name, base64Data });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(t('scanAttached'));
    await queryClient.invalidateQueries({ queryKey: ['loanAltfgContext', project.id] });
  };

  const handleSendPackage = async () => {
    if (!currentLoanId) return;
    const result = await sendPackage({ loanId: currentLoanId });
    if (result?.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(t('packageSent', { number: result?.data?.versionNumber ?? '', to: result?.data?.to ?? '' }));
    await queryClient.invalidateQueries({ queryKey: ['loanAltfgContext', project.id] });
  };

  const versionOptions = [
    ...(data.offering?.versions ?? [])
      .filter((version) => version.validFrom)
      .map((version) => ({
        value: version.id,
        label: t('versionOption', {
          number: version.number,
          date: formatDateShort(version.validFrom, locale),
        }),
      })),
    { value: UNKNOWN_VERSION, label: t('versionUnknown') },
  ];

  return (
    <FormSection
      title={t('title')}
      icon={<Landmark className="h-4 w-4 text-muted-foreground" />}
      className={cn('transition-opacity', isFetching && 'opacity-60')}
    >
      <div className="space-y-4" aria-busy={isFetching}>
        {alerts.length > 0 && (
          <div className="space-y-2">
            {alerts.map((alert) => (
              <Alert key={alert.id}>
                <TriangleAlert className="text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <AlertDescription>{alert.message}</AlertDescription>
              </Alert>
            ))}
          </div>
        )}

        <FormSelect
          name="offeringId"
          label={t('offering')}
          placeholder={
            data.offering && !offeringId ? t('offeringAuto', { name: data.offering.name }) : t('offeringAutoOption')
          }
          clearable
          options={data.offerings.map((offering) => ({
            value: offering.id,
            label: t('offeringOption', { number: offering.number, name: offering.name }),
          }))}
        />
        {data.offering && (
          <p className="text-sm text-muted-foreground">
            {t('offeringIntake', {
              intake: formatCurrency(data.offering.intakeWithLoan),
              maximum: formatCurrency(data.offering.maximumAmount),
            })}
          </p>
        )}

        {withPackage && (
          <div className="space-y-3 border-t pt-4">
            <p className="text-sm font-medium">{t('proofTitle')}</p>
            {data.validVersion ? (
              <p className="text-sm text-muted-foreground">{t('validVersion', { number: data.validVersion.number })}</p>
            ) : (
              <p className="text-sm text-muted-foreground">{t('noValidVersion')}</p>
            )}
            {data.proofs.length > 0 && (
              <ul className="space-y-1 text-sm">
                {data.proofs.map((proof) => (
                  <li key={proof.id} className="flex flex-wrap items-center gap-2">
                    <span>
                      {t('proofSummary', {
                        version: proof.version ? String(proof.version.number) : t('versionUnknown'),
                        date: formatDateShort(proof.deliveredAt, locale),
                        channel: commonT(`enums.proofOfDelivery.channel.${proof.channel}`),
                        evidence: commonT(`enums.proofOfDelivery.evidence.${proof.evidence}`),
                      })}
                    </span>
                    {proof.batchId && <Badge variant="outline">{t('backfilled')}</Badge>}
                    {proof.file ? (
                      <a
                        href={`/api/files/${proof.file.id}`}
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                        aria-label={t('openScan', { name: proof.file.name })}
                      >
                        <Paperclip className="h-3 w-3" />
                        {proof.file.name}
                      </a>
                    ) : (
                      currentLoanId && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2"
                          disabled={isAttaching}
                          onClick={() => {
                            setScanProofId(proof.id);
                            scanInput.current?.click();
                          }}
                        >
                          <Upload className="mr-1 h-3 w-3" />
                          {t('attachScan')}
                        </Button>
                      )
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2"
                      onClick={() => handleDeleteProof(proof.id)}
                      aria-label={t('deleteProof')}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <input
              ref={scanInput}
              type="file"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file && scanProofId) void handleAttachScan(scanProofId, file);
              }}
            />
            {currentLoanId && (
              <Button type="button" variant="outline" size="sm" onClick={handleSendPackage} disabled={isSending}>
                <Send className="mr-2 h-4 w-4" />
                {t('sendPackage')}
              </Button>
            )}
            <div className="flex items-center gap-2">
              <Switch
                id="record-proof"
                checked={recordProof}
                onCheckedChange={(checked) => {
                  setRecordProof(checked);
                  if (!checked) clearProof();
                }}
              />
              <label htmlFor="record-proof" className="cursor-pointer text-sm">
                {data.proofs.length > 0 ? t('recordAnotherProof') : t('recordProof')}
              </label>
            </div>
            {recordProof && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormSelect
                  name="proofVersionId"
                  label={t('proofVersion')}
                  placeholder={commonT('ui.form.selectPlaceholder')}
                  options={versionOptions}
                />
                <FormDatePicker
                  name="proofDeliveredAt"
                  label={t('proofDeliveredAt')}
                  placeholder={commonT('ui.form.enterPlaceholder')}
                />
                <FormSelect
                  name="proofChannel"
                  label={t('proofChannel')}
                  placeholder={commonT('ui.form.selectPlaceholder')}
                  options={Object.values(DeliveryChannel).map((channel) => ({
                    value: channel,
                    label: commonT(`enums.proofOfDelivery.channel.${channel}`),
                  }))}
                />
                <FormSelect
                  name="proofEvidence"
                  label={t('proofEvidence')}
                  placeholder={commonT('ui.form.selectPlaceholder')}
                  options={Object.values(DeliveryEvidence).map((evidence) => ({
                    value: evidence,
                    label: commonT(`enums.proofOfDelivery.evidence.${evidence}`),
                  }))}
                />
              </div>
            )}
          </div>
        )}

        {data.offering && data.lenderIsConsumer && (
          <div className="space-y-3 border-t pt-4">
            <p className="text-sm font-medium">{t('declarationTitle')}</p>
            <p className="text-sm text-muted-foreground">
              {t('declarationTotal', {
                total: formatCurrency(investorTotal),
                limit: formatCurrency(ALTFG_INVESTOR_LIMIT),
              })}
            </p>
            <FormSwitch name="investorDeclaration" label={t('declarationGiven')} labelPlacement="inline" />
            {investorDeclaration && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormSelect
                  name="investorDeclarationGround"
                  label={t('declarationGround')}
                  placeholder={commonT('ui.form.selectPlaceholder')}
                  options={Object.values(InvestorDeclarationGround).map((ground) => ({
                    value: ground,
                    label: commonT(`enums.investorDeclarationGround.${ground}`),
                  }))}
                />
                <FormSelect
                  name="investorDeclarationForm"
                  label={t('declarationForm')}
                  placeholder={commonT('ui.form.selectPlaceholder')}
                  options={Object.values(InvestorDeclarationForm).map((declarationForm) => ({
                    value: declarationForm,
                    label: commonT(`enums.investorDeclarationForm.${declarationForm}`),
                  }))}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </FormSection>
  );
}
