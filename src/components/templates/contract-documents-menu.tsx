'use client';

import { DeliveryEvidence, InvestorDeclarationForm } from '@prisma/client';
import { FileSignature } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { useProject } from '@/components/providers/project-provider';
import { ActionButton, type ActionButtonDensity } from '@/components/ui/action-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ContractFormKind } from '@/lib/templates/contract-form';
import { ContractFormDialog } from './contract-form-dialog';

/**
 * "Dokumente" (AltFG): the Kreditvertrag to fill in, and the Empfangsbestätigung and Anlegererklärung when
 * the project's AltFG settings hand them out as documents of their own. Blank from an Emission, with the
 * Kreditgeber*in's data from their page.
 */
export function ContractDocumentsMenu({
  projectId,
  lenderId,
  offeringId,
  density = 'header',
}: {
  projectId: string;
  lenderId?: string;
  offeringId?: string;
  density?: ActionButtonDensity;
}) {
  const t = useTranslations('dashboard.contractForm');
  const { project } = useProject();
  const [kind, setKind] = useState<ContractFormKind | null>(null);
  const close = useCallback(() => setKind(null), []);
  const kinds: ContractFormKind[] = [
    'contract',
    ...(project.configuration.altfgDefaultEvidence === DeliveryEvidence.SEPARATE_RECEIPT ? (['receipt'] as const) : []),
    ...(project.configuration.altfgDefaultDeclarationForm === InvestorDeclarationForm.SEPARATE_FORM
      ? (['declaration'] as const)
      : []),
  ];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ActionButton
            intent="neutral"
            density={density}
            icon={<FileSignature className="h-4 w-4" />}
            label={t('menu')}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {kinds.map((item) => (
            <DropdownMenuItem key={item} onSelect={() => setKind(item)}>
              {t(`menuItem.${item}`, { lender: lenderId ? 'yes' : 'no' })}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <ContractFormDialog
        projectId={projectId}
        lenderId={lenderId}
        offeringId={offeringId}
        kind={kind}
        onClose={close}
      />
    </>
  );
}
