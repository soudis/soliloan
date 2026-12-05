'use client';

import { paddingPropsToReactStyle } from '@/lib/templates/padding-utils';
import { useMergeTagConfig } from '../../merge-tag-context';

/**
 * Formularfeld in the editor: the label and a box naming the merge tag. In the PDF the box is the value,
 * or a fillable field when the value is not known yet.
 */
export function FormFieldBlock({
  label,
  mergeTag,
  fontSize,
  labelWidth,
  lines,
  padding,
  paddingTop,
  paddingRight,
  paddingBottom,
  paddingLeft,
}: {
  label: string;
  mergeTag: string;
  fontSize: number;
  labelWidth: number;
  lines: number;
  padding?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
}) {
  const config = useMergeTagConfig();
  const tagLabel = config?.topLevelFields.find((field) => field.key === mergeTag)?.label ?? mergeTag;

  return (
    <div
      style={{
        display: 'flex',
        gap: 8,
        alignItems: 'center',
        fontSize,
        lineHeight: 1.5,
        ...paddingPropsToReactStyle({ padding, paddingTop, paddingRight, paddingBottom, paddingLeft }),
      }}
    >
      {label ? <span style={{ width: labelWidth, flexShrink: 0 }}>{label}</span> : null}
      <span
        style={{
          flexGrow: 1,
          minHeight: `${1.5 * Math.max(1, lines)}em`,
          borderBottom: '1px solid #555555',
          background: '#f1f4fa',
          color: '#6b7280',
          padding: '0 4px',
        }}
      >
        {tagLabel ? `{{${tagLabel}}}` : ''}
      </span>
    </div>
  );
}
