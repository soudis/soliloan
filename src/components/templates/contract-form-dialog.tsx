'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getContractFormOptionsAction } from '@/actions/templates/queries/get-contract-form-options';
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
import type { ContractFormKind } from '@/lib/templates/contract-form';

const NONE = 'none';

type ContractFormDialogProps = {
  projectId: string;
  /** Prints the Kreditgeber*in's data; without, the document is blank (Blankovertrag). */
  lenderId?: string;
  /** Preselects this Emission; otherwise the preferred open one. */
  offeringId?: string;
  /** The document to print; null keeps the dialog closed. */
  kind: ContractFormKind | null;
  onClose: () => void;
};

/**
 * Prints a document with Formularfelder before the Kredit exists: pick the template, the Emission and,
 * for a Kreditvertrag, optionally a Kreditvorlage. Opens once its choices have loaded (docs/agents/ui.md).
 */
export function ContractFormDialog({ projectId, lenderId, offeringId, kind, onClose }: ContractFormDialogProps) {
  const t = useTranslations('dashboard.contractForm');
  const requested = kind !== null;
  // The user's choices; until they pick, the defaults from the loaded data apply. Reset on close.
  const [chosenTemplate, setChosenTemplate] = useState<string>();
  const [chosenOffering, setChosenOffering] = useState<string>();
  const [chosenLoanTemplate, setChosenLoanTemplate] = useState<string>();

  const { data, error } = useQuery({
    queryKey: ['contractFormOptions', projectId, kind],
    queryFn: async () => {
      const result = await getContractFormOptionsAction({ projectId, kind: kind ?? 'contract' });
      if (result?.serverError) throw new Error(result.serverError);
      if (!result?.data) throw new Error('error.unknown');
      return result.data;
    },
    enabled: requested,
  });

  const templateId = chosenTemplate ?? data?.templates[0]?.id ?? '';
  const selectedOffering =
    chosenOffering ??
    offeringId ??
    (
      data?.offerings.find((offering) => offering.isOpen && offering.isPreferred) ??
      data?.offerings.find((offering) => offering.isOpen) ??
      data?.offerings[0]
    )?.id ??
    '';
  const withLoanTemplate = kind === 'contract';
  const loanTemplateId = withLoanTemplate
    ? (chosenLoanTemplate ?? data?.loanTemplates.find((template) => template.isDefault)?.id ?? NONE)
    : NONE;

  const close = () => {
    onClose();
    setChosenTemplate(undefined);
    setChosenOffering(undefined);
    setChosenLoanTemplate(undefined);
  };

  useEffect(() => {
    if (requested && error) {
      toast.error(t('loadError'));
      onClose();
    }
  }, [requested, error, t, onClose]);

  const open = requested && !!data;
  const download = () => {
    const params = new URLSearchParams({ projectId, offeringId: selectedOffering });
    if (lenderId) params.set('lenderId', lenderId);
    if (loanTemplateId !== NONE) params.set('loanTemplateId', loanTemplateId);
    window.open(`/api/templates/${templateId}/contract-form?${params.toString()}`, '_blank', 'noopener,noreferrer');
    close();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{kind ? t(`title.${kind}`, { lender: lenderId ? 'yes' : 'no' }) : null}</DialogTitle>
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
                <Select value={templateId} onValueChange={setChosenTemplate}>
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
                <Select value={selectedOffering} onValueChange={setChosenOffering}>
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
              {withLoanTemplate && (
                <div className="space-y-2">
                  <Label htmlFor="contract-form-loan-template">{t('loanTemplate')}</Label>
                  <Select value={loanTemplateId} onValueChange={setChosenLoanTemplate}>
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
              )}
            </div>
          )
        )}
        <DialogFooter>
          <Button variant="outline" onClick={close}>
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
  );
}
