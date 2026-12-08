'use client';

import { useTranslations } from 'next-intl';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BlockPaddingFields } from '../../block-padding-fields';
import { FormFieldTagField } from '../fields/form-field-tag-field';
import { ShowIfField } from '../fields/show-if-field';
import { usePatchSelectedProps, useSelectedRecord } from '../use-puck-selected';
import { usePaddingAdapter } from './use-padding-adapter';

/** Settings of a Formularfeld: merge tag and label, then size, label width and lines. */
export function FormFieldSettings() {
  const t = useTranslations('templates.editor.components.formField');
  const textT = useTranslations('templates.editor.components.text');
  const patch = usePatchSelectedProps();
  const props = useSelectedRecord();
  const { paddingProps, setProp } = usePaddingAdapter();
  const number = (key: string, fallback: number) => Number(props[key] ?? fallback);
  const isCheckbox = props.kind === 'checkbox';

  const numberInput = (key: string, label: string, fallback: number, min: number, max: number) => (
    <div className="space-y-2">
      <label className="block text-xs font-medium" htmlFor={`formField-${key}`}>
        {label}
      </label>
      <input
        id={`formField-${key}`}
        type="number"
        min={min}
        max={max}
        value={number(key, fallback)}
        onChange={(event) => {
          const value = Number.parseInt(event.target.value, 10);
          patch({ [key]: Number.isNaN(value) ? fallback : value });
        }}
        className="w-full rounded border px-2 py-1 text-sm"
      />
    </div>
  );

  return (
    <div className="space-y-4 p-4">
      <Tabs defaultValue="field">
        <TabsList variant="modern" className="mt-0">
          <TabsTrigger variant="modern" size="sm" value="field">
            {t('tabField')}
          </TabsTrigger>
          <TabsTrigger variant="modern" size="sm" value="style">
            {textT('tabStyle')}
          </TabsTrigger>
          <TabsTrigger variant="modern" size="sm" value="data">
            {textT('tabData')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="field" className="mt-3 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium" htmlFor="formField-kind">
              {t('kind')}
            </label>
            <select
              id="formField-kind"
              value={isCheckbox ? 'checkbox' : 'text'}
              onChange={(event) => patch({ kind: event.target.value })}
              className="w-full rounded border bg-background px-2 py-1.5 text-sm text-foreground"
            >
              <option value="text">{t('kindText')}</option>
              <option value="checkbox">{t('kindCheckbox')}</option>
            </select>
          </div>
          {!isCheckbox && <FormFieldTagField />}
          <div className="space-y-2">
            <label className="block text-xs font-medium" htmlFor="formField-label">
              {t('label')}
            </label>
            <input
              id="formField-label"
              type="text"
              value={String(props.label ?? '')}
              onChange={(event) => patch({ label: event.target.value })}
              className="w-full rounded border px-2 py-1 text-sm"
            />
          </div>
          {!isCheckbox && numberInput('lines', t('lines'), 1, 1, 4)}
        </TabsContent>

        <TabsContent value="style" className="mt-3 space-y-4">
          {numberInput('fontSize', textT('fontSize'), 12, 8, 72)}
          {!isCheckbox && numberInput('labelWidth', t('labelWidth'), 130, 0, 400)}
          <BlockPaddingFields idPrefix="formField" props={paddingProps} setProp={setProp} />
        </TabsContent>

        <TabsContent value="data" className="mt-3">
          <ShowIfField />
        </TabsContent>
      </Tabs>
    </div>
  );
}
