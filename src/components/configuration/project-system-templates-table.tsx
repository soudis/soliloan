'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { Download, Edit, Loader2, RotateCcw, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { deleteTemplateAction } from '@/actions/templates/mutations/delete-template';
import { duplicateTemplateAction } from '@/actions/templates/mutations/duplicate-template';
import { getProjectSystemTemplatesOverviewAction } from '@/actions/templates/queries/get-project-system-templates-overview';
import { ConfirmDialog } from '@/components/generic/confirm-dialog';
import { downloadTemplateFile, useImportTemplateFile } from '@/components/templates/import-template-file-button';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { withProjectId } from '@/lib/project-href';
import { getDatasetDisplayName } from '@/lib/templates/merge-tags';
import type { ProjectSystemTemplateOverviewRow } from '@/lib/templates/project-system-templates-overview';

interface ProjectSystemTemplatesTableProps {
  projectId: string;
  initialRows: ProjectSystemTemplateOverviewRow[];
}

export function ProjectSystemTemplatesTable({ projectId, initialRows }: ProjectSystemTemplatesTableProps) {
  const t = useTranslations('templates');
  const router = useRouter();
  const [rows, setRows] = useState<ProjectSystemTemplateOverviewRow[]>(initialRows);
  const [loading, setLoading] = useState(false);
  const [resetTarget, setResetTarget] = useState<Pick<
    ProjectSystemTemplateOverviewRow,
    'effectiveTemplateId' | 'name'
  > | null>(null);

  const { executeAsync: duplicateTemplate, isExecuting: isDuplicating } = useAction(duplicateTemplateAction);
  const { executeAsync: deleteTemplate, isExecuting: isDeleting } = useAction(deleteTemplateAction);
  const { fileInput, openFilePicker, isExecuting: isImporting } = useImportTemplateFile({ projectId });

  const load = useCallback(() => {
    setLoading(true);
    getProjectSystemTemplatesOverviewAction({ projectId })
      .then((result) => {
        setRows(result?.data?.rows ?? []);
      })
      .finally(() => setLoading(false));
  }, [projectId]);

  useEffect(() => {
    setRows(initialRows);
  }, [initialRows]);

  const handleCustomize = useCallback(
    async (row: ProjectSystemTemplateOverviewRow) => {
      const result = await duplicateTemplate({
        id: row.globalTemplateId,
        name: row.name,
        projectId,
      });

      if (result?.serverError) {
        toast.error(result.serverError);
      } else if (result?.data?.id) {
        toast.success(t('project.systemList.toast.customized'));
        load();
        router.push(withProjectId(`/configuration/templates/${result.data.id}`, projectId));
      }
    },
    [duplicateTemplate, load, projectId, router, t],
  );

  const handleEdit = useCallback(
    (row: ProjectSystemTemplateOverviewRow) => {
      router.push(withProjectId(`/configuration/templates/${row.effectiveTemplateId}`, projectId));
    },
    [router, projectId],
  );

  const handleDownload = useCallback(
    async (row: ProjectSystemTemplateOverviewRow) => {
      try {
        const ok = await downloadTemplateFile({ id: row.effectiveTemplateId, name: row.name });
        if (!ok) toast.error(t('list.downloadFailed'));
      } catch {
        toast.error(t('list.downloadFailed'));
      }
    },
    [t],
  );

  const handleResetConfirm = useCallback(async () => {
    if (!resetTarget) return;
    const result = await deleteTemplate({ templateId: resetTarget.effectiveTemplateId });
    if (result?.serverError) {
      toast.error(result.serverError);
    } else {
      toast.success(t('project.systemList.resetDialog.success'));
      load();
      router.refresh();
    }
    setResetTarget(null);
  }, [deleteTemplate, resetTarget, load, router, t]);

  const columns = useMemo<ColumnDef<ProjectSystemTemplateOverviewRow>[]>(
    () => [
      {
        accessorKey: 'name',
        enableSorting: false,
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('list.columns.name')} />,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-medium">{row.original.name}</span>
            {row.original.isProjectClone ? (
              <Badge variant="secondary" className="text-xs">
                {t('project.systemList.customizedBadge')}
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs">
                {t('list.system')}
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

  const fileActions = useCallback(
    (row: ProjectSystemTemplateOverviewRow) => (
      <>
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
      </>
    ),
    [handleDownload, isImporting, openFilePicker, t],
  );

  const rowActions = useCallback(
    (row: ProjectSystemTemplateOverviewRow) => {
      if (row.isProjectClone) {
        return (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuItem disabled={isDeleting || isDuplicating} onClick={() => setResetTarget(row)}>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  {t('project.systemList.actions.reset')}
                </DropdownMenuItem>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-xs">
                {t('project.systemList.actions.resetTooltip')}
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuItem disabled={isDuplicating || isDeleting} onClick={() => handleEdit(row)}>
                  <Edit className="h-4 w-4 mr-2" />
                  {t('list.actions.edit')}
                </DropdownMenuItem>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-xs">
                {t('project.systemList.actions.editTooltip')}
              </TooltipContent>
            </Tooltip>
            {fileActions(row)}
          </>
        );
      }

      return (
        <>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuItem disabled={isDuplicating || isDeleting} onClick={() => handleCustomize(row)}>
                <Edit className="h-4 w-4 mr-2" />
                {t('project.systemList.actions.customize')}
              </DropdownMenuItem>
            </TooltipTrigger>
            <TooltipContent side="left" className="max-w-xs">
              {t('project.systemList.actions.customizeTooltip')}
            </TooltipContent>
          </Tooltip>
          {fileActions(row)}
        </>
      );
    },
    [fileActions, handleCustomize, handleEdit, isDuplicating, isDeleting, t],
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 rounded-md border text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground py-4">{t('project.systemList.empty')}</p>;
  }

  return (
    <TooltipProvider delayDuration={400}>
      {fileInput}
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(r) => r.effectiveTemplateId}
        hideHeader
        showColumnVisibility={false}
        showFilter={false}
        showPagination={false}
        actions={rowActions}
      />

      <ConfirmDialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
        onConfirm={handleResetConfirm}
        title={t('project.systemList.resetDialog.title')}
        description={t('project.systemList.resetDialog.description', { name: resetTarget?.name ?? '' })}
        confirmText={t('project.systemList.resetDialog.confirm')}
        cancelText={t('project.systemList.resetDialog.cancel')}
      />
    </TooltipProvider>
  );
}
