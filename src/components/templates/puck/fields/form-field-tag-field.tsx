'use client';

import { useTranslations } from 'next-intl';
import { useMergeTagConfig } from '../../merge-tag-context';
import { usePatchSelectedProps, useSelectedRecord } from '../use-puck-selected';

/** Picks the merge tag of a Formularfeld; an empty label takes the merge tag's label. */
export function FormFieldTagField() {
  const t = useTranslations('templates.editor.components.formField');
  const config = useMergeTagConfig();
  const patch = usePatchSelectedProps();
  const record = useSelectedRecord();
  const mergeTag = String(record.mergeTag ?? '');
  const label = String(record.label ?? '');
  // Page numbers exist only while the PDF is laid out, so they have no value to put in a field.
  const fields = (config?.topLevelFields ?? []).filter((field) => !field.key.startsWith('page.'));

  return (
    <div className="space-y-2">
      <label className="text-xs font-medium" htmlFor="puckFormFieldTag">
        {t('mergeTag')}
      </label>
      <select
        id="puckFormFieldTag"
        value={mergeTag}
        onChange={(event) => {
          const next = fields.find((field) => field.key === event.target.value);
          patch({ mergeTag: event.target.value, ...(next && !label && { label: next.label }) });
        }}
        className="w-full rounded border bg-background px-2 py-1.5 text-sm text-foreground"
      >
        <option value="">{t('mergeTagPlaceholder')}</option>
        {fields.map((field) => (
          <option key={field.key} value={field.key}>
            {field.label}
          </option>
        ))}
      </select>
      <p className="text-[11px] text-muted-foreground">{t('mergeTagHint')}</p>
    </div>
  );
}
