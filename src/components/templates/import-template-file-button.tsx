'use client';

import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { type ChangeEvent, type ReactNode, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { importGlobalTemplateAction, importProjectTemplateAction } from '@/actions/templates/mutations/import-template';
import { ActionButton } from '@/components/ui/action-button';
import { useRouter } from '@/i18n/navigation';
import { parseTemplateFile, TEMPLATE_FILE_MAX_BYTES } from '@/lib/templates/template-file';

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

export function ImportTemplateFileButton(props: { projectId: string } | { isGlobal: true }) {
  const t = useTranslations('templates');
  const scope: ImportTemplateScope = 'projectId' in props ? { projectId: props.projectId } : { global: true };
  const { fileInput, openFilePicker, isExecuting } = useImportTemplateFile(scope);

  return (
    <>
      {fileInput}
      <ActionButton
        intent="neutral"
        density="header"
        icon={<Upload className="h-4 w-4" />}
        label={t('list.actions.upload')}
        tooltip={t('list.actions.uploadTooltip')}
        disabled={isExecuting}
        onClick={openFilePicker}
      />
    </>
  );
}
