'use client';

import type { CommunicationTemplate } from '@prisma/client';
import type { ColumnDef } from '@tanstack/react-table';
import { Copy, Download, Edit, FileText, FolderSync, Mail, Trash2, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { deleteTemplateAction } from '@/actions/templates/mutations/delete-template';
import { duplicateTemplateAction } from '@/actions/templates/mutations/duplicate-template';
import { restoreSystemTemplateFromFileAction } from '@/actions/templates/mutations/restore-system-template-from-file';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useRouter } from '@/i18n/navigation';
import { useProjectId } from '@/lib/hooks/use-project-id';
import { withProjectId } from '@/lib/project-href';
import { getDatasetDisplayName } from '@/lib/templates/merge-tags';
import { templateFileDownloadName } from '@/lib/templates/template-file';
import type { ProjectWithConfiguration } from '@/types/projects';
import type { CommunicationTemplateWithProject } from '@/types/templates';
import { ConfirmDialog } from '../generic/confirm-dialog';
import { useImportTemplateFile } from './import-template-file-button';

interface TemplateListProps {
  project?: ProjectWithConfiguration | null;
  templates?: CommunicationTemplateWithProject[];
  isAdmin?: boolean;
}

export function TemplateList({ project, templates: externalTemplates, isAdmin }: TemplateListProps) {
  const t = useTranslations('templates');
  const router = useRouter();
  const currentProjectId = useProjectId();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<Pick<CommunicationTemplate, 'id' | 'name'> | null>(null);
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [templateToRestore, setTemplateToRestore] = useState<Pick<CommunicationTemplate, 'id' | 'name'> | null>(null);

  const { executeAsync: deleteTemplate } = useAction(deleteTemplateAction);
  const { executeAsync: duplicateTemplate } = useAction(duplicateTemplateAction);
  const { executeAsync: restoreFromFile, isExecuting: isRestoringFromFile } = useAction(
    restoreSystemTemplateFromFileAction,
  );
  const importScope = project ? { projectId: project.id } : isAdmin ? { global: true as const } : null;
  const { fileInput, openFilePicker, isExecuting: isImporting } = useImportTemplateFile(importScope);

  const handleOpenTemplate = useCallback(
    (template: Pick<CommunicationTemplate, 'id' | 'isGlobal'>) => {
      if (isAdmin && template.isGlobal) {
        router.push(`/admin/templates/${template.id}`);
      } else if (currentProjectId) {
        router.push(withProjectId(`/configuration/templates/${template.id}`, currentProjectId));
      }
    },
    [isAdmin, currentProjectId, router],
  );

  const handleDuplicate = useCallback(
    async (template: Pick<CommunicationTemplate, 'id' | 'name'>) => {
      if (!project) return;
      const result = await duplicateTemplate({
        id: template.id,
        name: `${template.name} (${t('list.copy')})`,
        projectId: project.id,
      });

      if (result?.serverError) {
        toast.error(result.serverError);
      } else {
        toast.success(t('list.duplicated'));
      }
    },
    [project, duplicateTemplate, t],
  );

  const handleDeleteClick = useCallback((template: Pick<CommunicationTemplate, 'id' | 'name'>) => {
    setTemplateToDelete(template);
    setDeleteDialogOpen(true);
  }, []);

  const handleRestoreFromFileClick = useCallback((template: Pick<CommunicationTemplate, 'id' | 'name'>) => {
    setTemplateToRestore(template);
    setRestoreDialogOpen(true);
  }, []);

  const handleDownload = useCallback(
    async (template: Pick<CommunicationTemplate, 'id' | 'name'>) => {
      try {
        const response = await fetch(`/api/templates/${template.id}/file`);
        if (!response.ok) {
          toast.error(t('list.downloadFailed'));
          return;
        }
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = templateFileDownloadName(template.name);
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
      } catch {
        toast.error(t('list.downloadFailed'));
      }
    },
    [t],
  );

  const tableData = useMemo(() => {
    if (externalTemplates !== undefined) return externalTemplates;
    const list = project?.templates ?? [];
    return list.map((template) => ({
      ...template,
      project: project
        ? { id: project.id, configuration: { name: project.configuration.name } }
        : { id: '', configuration: { name: '' } },
      createdBy: template.createdBy,
    }));
  }, [externalTemplates, project]);

  const handleDeleteConfirm = async () => {
    if (!templateToDelete) return;

    const result = await deleteTemplate({
      templateId: templateToDelete.id,
    });

    if (result?.serverError) {
      toast.error(result.serverError);
    } else {
      toast.success(t('list.deleted'));
    }

    setDeleteDialogOpen(false);
    setTemplateToDelete(null);
  };

  const handleRestoreFromFileConfirm = async () => {
    if (!templateToRestore) return;

    const result = await restoreFromFile({
      templateId: templateToRestore.id,
    });

    if (result?.serverError) {
      toast.error(result.serverError);
    } else {
      toast.success(t('list.restoredFromFile'));
      router.refresh();
    }

    setRestoreDialogOpen(false);
    setTemplateToRestore(null);
  };

  const columns = useMemo<ColumnDef<CommunicationTemplateWithProject>[]>(
    () => [
      {
        accessorKey: 'name',
        enableSorting: false,
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('list.columns.name')} />,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            {row.original.type === 'EMAIL' ? (
              <Mail className="h-4 w-4 text-muted-foreground" />
            ) : (
              <FileText className="h-4 w-4 text-muted-foreground" />
            )}
            <span className="font-medium">{row.original.name}</span>
            {row.original.isSystem && (
              <Badge variant="default" className="text-xs">
                {t('list.system')}
              </Badge>
            )}
            {row.original.isGlobal && !row.original.isSystem && (
              <Badge variant="secondary" className="text-xs">
                {t('list.global')}
              </Badge>
            )}
            {row.original.type === 'DOCUMENT' && row.original.isPublic && (
              <Badge variant="outline" className="text-xs">
                {t('list.publicLender')}
              </Badge>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'type',
        enableSorting: false,
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('list.columns.type')} />,
        cell: ({ row }) => <span>{row.original.type === 'EMAIL' ? t('types.email') : t('types.document')}</span>,
      },
      {
        accessorKey: 'dataset',
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('list.columns.dataset')}
            description={t('list.columns.datasetDescription')}
          />
        ),
        cell: ({ row }) => <span>{getDatasetDisplayName(row.original.dataset)}</span>,
      },
      {
        accessorKey: 'createdAt',
        enableSorting: false,
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title={t('list.columns.createdAtShort')}
            longTitle={t('list.columns.createdAt')}
          />
        ),
        cell: ({ row }) => <span>{new Intl.DateTimeFormat('de-DE').format(new Date(row.original.createdAt))}</span>,
      },
    ],
    [t],
  );

  const rowActions = useCallback(
    (row: CommunicationTemplateWithProject) => (
      <>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuItem onClick={() => handleOpenTemplate(row)}>
              <Edit className="h-4 w-4 mr-2" />
              {t('list.actions.edit')}
            </DropdownMenuItem>
          </TooltipTrigger>
          <TooltipContent side="left" className="max-w-xs">
            {t('list.actions.editTooltip')}
          </TooltipContent>
        </Tooltip>
        {project ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuItem onClick={() => handleDuplicate(row)}>
                <Copy className="h-4 w-4 mr-2" />
                {t('list.actions.duplicate')}
              </DropdownMenuItem>
            </TooltipTrigger>
            <TooltipContent side="left" className="max-w-xs">
              {t('list.actions.duplicateTooltip')}
            </TooltipContent>
          </Tooltip>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuItem onClick={() => handleDownload(row)}>
              <Download className="h-4 w-4 mr-2" />
              {t('list.actions.download')}
            </DropdownMenuItem>
          </TooltipTrigger>
          <TooltipContent side="left" className="max-w-xs">
            {t('list.actions.downloadTooltip')}
          </TooltipContent>
        </Tooltip>
        {importScope ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuItem
                disabled={isImporting}
                onSelect={() => {
                  setTimeout(() => openFilePicker(), 0);
                }}
              >
                <Upload className="h-4 w-4 mr-2" />
                {t('list.actions.upload')}
              </DropdownMenuItem>
            </TooltipTrigger>
            <TooltipContent side="left" className="max-w-xs">
              {t('list.actions.uploadTooltip')}
            </TooltipContent>
          </Tooltip>
        ) : null}
        {isAdmin && row.isSystem && row.systemKey ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuItem disabled={isRestoringFromFile} onClick={() => handleRestoreFromFileClick(row)}>
                <FolderSync className="h-4 w-4 mr-2" />
                {t('list.actions.restoreFromFile')}
              </DropdownMenuItem>
            </TooltipTrigger>
            <TooltipContent side="left" className="max-w-xs">
              {t('list.actions.restoreFromFileTooltip')}
            </TooltipContent>
          </Tooltip>
        ) : null}
        {(!row.isSystem || project) && (
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuItem
                onClick={() => handleDeleteClick(row)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                {t('list.actions.delete')}
              </DropdownMenuItem>
            </TooltipTrigger>
            <TooltipContent side="left" className="max-w-xs">
              {t('list.actions.deleteTooltip')}
            </TooltipContent>
          </Tooltip>
        )}
      </>
    ),
    [
      project,
      isAdmin,
      t,
      handleOpenTemplate,
      handleDuplicate,
      handleDownload,
      handleDeleteClick,
      handleRestoreFromFileClick,
      isRestoringFromFile,
      importScope,
      isImporting,
      openFilePicker,
    ],
  );

  return (
    <>
      {fileInput}
      <TooltipProvider delayDuration={400}>
        <DataTable
          columns={columns}
          data={tableData}
          hideHeader
          showColumnVisibility={false}
          showFilter={false}
          showPagination={false}
          onRowClick={handleOpenTemplate}
          actions={rowActions}
        />
      </TooltipProvider>

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onConfirm={handleDeleteConfirm}
        title={t('list.deleteDialog.title')}
        description={t('list.deleteDialog.description', { name: templateToDelete?.name ?? '' })}
        confirmText={t('list.deleteDialog.confirm')}
        cancelText={t('list.deleteDialog.cancel')}
      />
      <ConfirmDialog
        open={restoreDialogOpen}
        onOpenChange={setRestoreDialogOpen}
        onConfirm={handleRestoreFromFileConfirm}
        title={t('list.restoreFromFileDialog.title')}
        description={t('list.restoreFromFileDialog.description', { name: templateToRestore?.name ?? '' })}
        confirmText={t('list.restoreFromFileDialog.confirm')}
        cancelText={t('list.restoreFromFileDialog.cancel')}
      />
    </>
  );
}
