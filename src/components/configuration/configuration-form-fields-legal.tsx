'use client';

import { Landmark, Scale } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { FormSection } from '@/components/ui/form-section';
import type { ProjectWithConfiguration } from '@/types/projects';
import { AltfgComplianceSettings } from './altfg-compliance-settings';
import { DeInvestmentActComplianceSwitch } from './de-investment-act-compliance-switch';

interface ConfigurationFormFieldsLegalProps {
  projectId: string;
  germanLoansCount: number;
  project?: ProjectWithConfiguration;
}

export function ConfigurationFormFieldsLegal({
  projectId,
  germanLoansCount,
  project,
}: ConfigurationFormFieldsLegalProps) {
  const t = useTranslations('dashboard.configuration');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <FormSection
        title={t('form.deInvestmentActCompliance.title')}
        icon={<Scale className="h-4 w-4 text-muted-foreground" />}
      >
        <DeInvestmentActComplianceSwitch projectId={projectId} germanLoansCount={germanLoansCount} />
      </FormSection>
      {project && (
        <FormSection
          title={t('form.altfgCompliance.title')}
          icon={<Landmark className="h-4 w-4 text-muted-foreground" />}
        >
          <AltfgComplianceSettings project={project} />
        </FormSection>
      )}
    </div>
  );
}
