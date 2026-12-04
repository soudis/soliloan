'use client';

import type { BankConnection } from '@prisma/client';
import { Files as FilesIcon, FileText, FileUp, Scale, Settings2, User, UserCog, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useState } from 'react';
import { toast } from 'sonner';
import { updateConfigurationAction } from '@/actions/projects/mutations/update-project-configuration';
import type { ImportListEntry } from '@/lib/import/list-imports';
import type { ConfigurationFormData } from '@/lib/schemas/configuration';
import type { ProjectSystemTemplateOverviewRow } from '@/lib/templates/project-system-templates-overview';
import { convertEmptyToNull } from '@/lib/utils/form';
import type { ProjectWithConfiguration } from '@/types/projects';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { ConfigurationFormGeneral } from './configuration-form-general';

import { ConfigurationFormLegal } from './configuration-form-legal';
import { ConfigurationFormLender } from './configuration-form-lender';
import { ConfigurationFormLoans } from './configuration-form-loans';
import { ConfigurationFormManagers } from './configuration-form-managers';
import { ImportTab } from './import/import-tab';
import { ProjectTemplatesTab } from './project-templates-tab';

export type ConfigurationTabValue =
  | 'general'
  | 'managers'
  | 'lender'
  | 'loans'
  | 'legal'
  | 'templates'
  | 'import'
  | 'files';

type Props = {
  project: ProjectWithConfiguration;
  germanLoansCount: number;
  inviteValidDays: number;
  systemTemplatesOverviewRows: ProjectSystemTemplateOverviewRow[];
  bankConnections: BankConnection[];
  imports: ImportListEntry[];
};

export const ConfigurationPage = ({
  project,
  germanLoansCount,
  inviteValidDays,
  systemTemplatesOverviewRows,
  bankConnections,
  imports,
}: Props) => {
  const t = useTranslations('dashboard.configuration');
  const [activeTab, setActiveTab] = useQueryState(
    'tab',
    parseAsStringLiteral([
      'general',
      'managers',
      'lender',
      'loans',
      'legal',
      'templates',
      'import',
      'files',
    ] as const).withDefault('general'),
  );
  const [error, setError] = useState<string | null>(null);

  const { executeAsync: updateConfiguration, isExecuting } = useAction(updateConfigurationAction);

  const handleSubmit = async (data: Partial<ConfigurationFormData>) => {
    setError(null);

    // Update the configuration using the server action
    const result = await updateConfiguration({
      projectId: project.id,
      data: convertEmptyToNull(data),
    });

    if (result.serverError) {
      setError(result.serverError);
    } else {
      // Show success message
      toast.success(t('form.success'));
    }
  };

  return (
    <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as ConfigurationTabValue)}>
      <div className="mb-6 mr-10">
        <h1 className="text-3xl font-bold whitespace-nowrap">{project.configuration.name}</h1>
      </div>
      <TabsList variant="modern">
        <TabsTrigger value="general" variant="modern">
          <Settings2 className="h-5 w-5 md:h-4 md:w-4" />
          <span>{t('tabs.general')}</span>
        </TabsTrigger>
        <TabsTrigger value="managers" variant="modern">
          <UserCog className="h-5 w-5 md:h-4 md:w-4" />
          <span>{t('tabs.managers')}</span>
        </TabsTrigger>
        <TabsTrigger value="lender" variant="modern">
          <User className="h-5 w-5 md:h-4 md:w-4" />
          <span>{t('tabs.lender')}</span>
        </TabsTrigger>
        <TabsTrigger value="loans" variant="modern">
          <Wallet className="h-5 w-5 md:h-4 md:w-4" />
          <span>{t('tabs.loans')}</span>
        </TabsTrigger>
        <TabsTrigger value="legal" variant="modern">
          <Scale className="h-5 w-5 md:h-4 md:w-4" />
          <span>{t('tabs.legal')}</span>
        </TabsTrigger>
        <TabsTrigger value="templates" variant="modern">
          <FileText className="h-5 w-5 md:h-4 md:w-4" />
          <span>{t('tabs.templates')}</span>
        </TabsTrigger>
        <TabsTrigger value="import" variant="modern">
          <FileUp className="h-5 w-5 md:h-4 md:w-4" />
          <span>{t('tabs.import')}</span>
        </TabsTrigger>
        <TabsTrigger value="files" variant="modern">
          <FilesIcon className="h-5 w-5 md:h-4 md:w-4" />
          <span>{t('tabs.files')}</span>
        </TabsTrigger>
      </TabsList>
      <TabsContent value="general">
        <ConfigurationFormGeneral
          onSubmit={handleSubmit}
          initialData={project.configuration}
          isLoading={isExecuting}
          error={error}
          projectId={project.id}
          bankConnections={bankConnections}
        />
      </TabsContent>
      <TabsContent value="managers">
        <ConfigurationFormManagers project={project} inviteValidDays={inviteValidDays} />
      </TabsContent>
      <TabsContent value="lender">
        <ConfigurationFormLender
          onSubmit={handleSubmit}
          initialData={project.configuration}
          isLoading={isExecuting}
          error={error}
        />
      </TabsContent>
      <TabsContent value="loans">
        <ConfigurationFormLoans
          onSubmit={handleSubmit}
          project={project}
          hasHistoricTransactions={project.hasHistoricTransactions}
          initialData={project.configuration}
          isLoading={isExecuting}
          error={error}
        />
      </TabsContent>
      <TabsContent value="legal">
        <ConfigurationFormLegal
          projectId={project.id}
          project={project}
          germanLoansCount={germanLoansCount}
          initialEnabled={project.configuration.deInvestmentActCompliance}
        />
      </TabsContent>
      <TabsContent value="templates">
        <ProjectTemplatesTab project={project} systemTemplatesOverviewRows={systemTemplatesOverviewRows} />
      </TabsContent>
      <TabsContent value="import">
        <ImportTab projectId={project.id} imports={imports} />
      </TabsContent>
      <TabsContent value="files">Files</TabsContent>
    </Tabs>
  );
};
