'use client';

import { MoreHorizontal, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { type ChangeEvent, type ReactNode, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { importGlobalTemplateAction, importProjectTemplateAction } from '@/actions/templates/mutations/import-template';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useRouter } from '@/i18n/navigation';
import { parseTemplateFile, TEMPLATE_FILE_MAX_BYTES, templateFileDownloadName } from '@/lib/templates/template-file';

type ImportTemplateScope = { projectId: string } | { global: true };

export function useImportTemplateFile(scope: ImportTemplateScope | null) {
  const t = useTranslations('templates');
  const errorT = useTranslations('error');
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const { executeAsync: importProject, isExecuting: importingProject } = useAction(importProjectTemplateAction);
  const { executeAsync: importGlobal, isExecuting: importingGlobal } = useAction(importGlobalTemplateAction);
  const isExecuting = scope == null ? false : 'projectId' in scope ? importingProject : importingGlobal;

  const openFilePicker = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const onInputChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file || scope == null) return;

      if (file.size > TEMPLATE_FILE_MAX_BYTES) {
        toast.error(errorT('template.fileInvalid'));
        return;
      }

      let json: unknown;
      try {
        json = JSON.parse(await file.text());
      } catch {
        toast.error(errorT('template.fileInvalid'));
        return;
      }

      if (!parseTemplateFile(json).ok) {
        toast.error(errorT('template.fileInvalid'));
        return;
      }

      const result =
        'projectId' in scope
          ? await importProject({ projectId: scope.projectId, file: json })
          : await importGlobal({ file: json });

      if (result?.serverError || !result?.data) {
        toast.error(result?.serverError ?? errorT('serverError'));
        return;
      }

      toast.success(t('list.uploaded'));
      router.refresh();
    },
    [errorT, importGlobal, importProject, router, scope, t],
  );

  const fileInput: ReactNode = (
    <input
      ref={inputRef}
      type="file"
      accept="application/json,.json"
      className="sr-only"
      aria-label={t('list.actions.upload')}
      onChange={onInputChange}
    />
  );

  return { fileInput, openFilePicker, isExecuting };
}

export async function downloadTemplateFile(template: { id: string; name: string }): Promise<boolean> {
  const response = await fetch(`/api/templates/${template.id}/file`);
  if (!response.ok) return false;

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = templateFileDownloadName(template.name);
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

/** … menu next to Neue Vorlage. Hochladen lives in that menu. */
export function ImportTemplateFileMenu({ projectId }: { projectId: string }) {
  const t = useTranslations('templates');
  const dataTableT = useTranslations('dataTable');
  const { fileInput, openFilePicker, isExecuting } = useImportTemplateFile({ projectId });

  return (
    <>
      {fileInput}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="icon" className="h-9 w-9" aria-label={dataTableT('rowActions')}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            disabled={isExecuting}
            onSelect={() => {
              setTimeout(() => openFilePicker(), 0);
            }}
          >
            <Upload className="h-4 w-4 mr-2" />
            {t('list.actions.upload')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
