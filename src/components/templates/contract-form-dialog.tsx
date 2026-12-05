'use client';

import { useQuery } from '@tanstack/react-query';
import { FileSignature } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getContractFormOptionsAction } from '@/actions/templates/queries/get-contract-form-options';
import { ActionButton, type ActionButtonDensity } from '@/components/ui/action-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const NONE = 'none';

type ContractFormDialogProps = {
  projectId: string;
  /** Prints the Kreditgeber*in's data; without, the contract is blank (Blankovertrag). */
  lenderId?: string;
  /** Preselects this Emission; otherwise the preferred open one. */
  offeringId?: string;
  label: string;
  density?: ActionButtonDensity;
};

/**
 * Prints a contract template with Formularfelder before the Kredit exists: pick the template, the Emission
 * and optionally a Kreditvorlage. Opens once its choices have loaded (docs/agents/ui.md).
 */
export function ContractFormDialog({
  projectId,
  lenderId,
  offeringId,
  label,
  density = 'header',
}: ContractFormDialogProps) {
  const t = useTranslations('dashboard.contractForm');
  const [requested, setRequested] = useState(false);
  const [templateId, setTemplateId] = useState('');
  const [selectedOffering, setSelectedOffering] = useState('');
  const [loanTemplateId, setLoanTemplateId] = useState(NONE);

  const { data, isFetching, error } = useQuery({
    queryKey: ['contractFormOptions', projectId],
    queryFn: async () => {
      const result = await getContractFormOptionsAction({ projectId });
      if (result?.serverError) throw new Error(result.serverError);
      if (!result?.data) throw new Error('error.unknown');
      return result.data;
    },
    enabled: requested,
  });

  useEffect(() => {
    if (!requested || !data) return;
    setTemplateId((current) => current || data.templates[0]?.id || '');
    setSelectedOffering(
      (current) =>
        current ||
        offeringId ||
        (
          data.offerings.find((offering) => offering.isOpen && offering.isPreferred) ??
          data.offerings.find((offering) => offering.isOpen) ??
          data.offerings[0]
        )?.id ||
        '',
    );
    setLoanTemplateId((current) =>
      current !== NONE ? current : (data.loanTemplates.find((template) => template.isDefault)?.id ?? NONE),
    );
  }, [requested, data, offeringId]);

  useEffect(() => {
    if (requested && error) {
      toast.error(t('loadError'));
      setRequested(false);
    }
  }, [requested, error, t]);

  const open = requested && !!data;
  const download = () => {
    const params = new URLSearchParams({ projectId, offeringId: selectedOffering });
    if (lenderId) params.set('lenderId', lenderId);
    if (loanTemplateId !== NONE) params.set('loanTemplateId', loanTemplateId);
    window.open(`/api/templates/${templateId}/contract-form?${params.toString()}`, '_blank', 'noopener,noreferrer');
    setRequested(false);
  };

  return (
    <>
      <ActionButton
        intent="neutral"
        density={density}
        icon={<FileSignature className="h-4 w-4" />}
        label={label}
        disabled={requested && isFetching && !data}
        onClick={() => setRequested(true)}
      />
      <Dialog open={open} onOpenChange={(next) => !next && setRequested(false)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{lenderId ? t('titleLender') : t('titleBlank')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>
          {data && data.templates.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noTemplates')}</p>
          ) : data && data.offerings.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('noOfferings')}</p>
          ) : (
            data && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="contract-form-template">{t('template')}</Label>
                  <Select value={templateId} onValueChange={setTemplateId}>
                    <SelectTrigger id="contract-form-template" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {data.templates.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contract-form-offering">{t('offering')}</Label>
                  <Select value={selectedOffering} onValueChange={setSelectedOffering}>
                    <SelectTrigger id="contract-form-offering" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {data.offerings.map((offering) => (
                        <SelectItem key={offering.id} value={offering.id}>
                          {t('offeringOption', { number: offering.number, name: offering.name })}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contract-form-loan-template">{t('loanTemplate')}</Label>
                  <Select value={loanTemplateId} onValueChange={setLoanTemplateId}>
                    <SelectTrigger id="contract-form-loan-template" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>{t('noLoanTemplate')}</SelectItem>
                      {data.loanTemplates.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{t('loanTemplateHint')}</p>
                </div>
              </div>
            )
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRequested(false)}>
              {t('cancel')}
            </Button>
            <Button
              onClick={download}
              disabled={!data || data.templates.length === 0 || !templateId || !selectedOffering}
            >
              {t('download')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
