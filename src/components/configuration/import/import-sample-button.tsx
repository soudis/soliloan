'use client';

import { Download, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import type { ImportSystemColumn } from '@/lib/import/system-columns';
import type { ImportContext } from '@/lib/import/types';
import { AdditionalFieldType, AdditionalNumberFormat } from '@/lib/schemas/common';

type Props = {
  context: ImportContext;
};

function columnComment(
  column: ImportSystemColumn,
  t: ReturnType<typeof useTranslations<'dashboard.configuration.import'>>,
): string {
  const config = column.additionalField?.config;
  if (!config) return t.has(`columnHelp.${column.key}`) ? t(`columnHelp.${column.key}`) : column.key;

  const required = t(config.required ? 'columnHelp.required' : 'columnHelp.optional');
  const name = config.name;
  switch (config.type) {
    case AdditionalFieldType.TEXT:
      return t('columnHelp.additional.text', { name, required });
    case AdditionalFieldType.DATE:
      return t('columnHelp.additional.date', { name, required });
    case AdditionalFieldType.SELECT:
      return t('columnHelp.additional.select', { name, options: config.selectOptions.join(', '), required });
    case AdditionalFieldType.BOOLEAN:
      return t('columnHelp.additional.boolean', { name, required });
    case AdditionalFieldType.NUMBER:
      if (config.numberFormat === AdditionalNumberFormat.INTEGER) {
        return t('columnHelp.additional.integer', { name, required });
      }
      if (config.numberFormat === AdditionalNumberFormat.MONEY) {
        return t('columnHelp.additional.money', { name, required });
      }
      if (config.numberFormat === AdditionalNumberFormat.PERCENT) {
        return t('columnHelp.additional.percent', { name, required });
      }
      return t('columnHelp.additional.number', { name, required });
    default:
      return name;
  }
}

/** Downloads an .xlsx of sample Kredite whose header cells explain each column. */
export function ImportSampleButton({ context }: Props) {
  const t = useTranslations('dashboard.configuration.import');
  const [pending, setPending] = useState(false);

  const download = async () => {
    setPending(true);
    try {
      const { importSampleXlsx, IMPORT_SAMPLE_FILENAME, IMPORT_SAMPLE_MIME } = await import('@/lib/import/sample-file');
      const bytes = await importSampleXlsx(context, (column) => columnComment(column, t));
      const blob = new Blob([Uint8Array.from(bytes)], { type: IMPORT_SAMPLE_MIME });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = IMPORT_SAMPLE_FILENAME;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t('wizard.upload.sampleFailed'));
    } finally {
      setPending(false);
    }
  };

  return (
    <Button type="button" variant="outline" onClick={() => void download()} disabled={pending}>
      {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
      {pending ? t('wizard.upload.samplePending') : t('wizard.upload.sample')}
    </Button>
  );
}
