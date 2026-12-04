import type { Lender, Loan } from '@prisma/client';
import { TerminationType } from '@prisma/client';
import type { CellContext, ColumnDef, Row, VisibilityState } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import type { ColumnGroupMeta, DataTableColumnFilters } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';

import { formatTotalRuntime, getTotalRuntime, type TotalRuntime } from '@/lib/calculations/loan-duration-metrics';
import { formatCalendarSpan, isCalendarSpan } from '@/lib/calendar-span';
import {
  matchesBooleanFilter,
  matchesDateFilter,
  matchesDurationFilter,
  matchesEnumFilter,
  matchesTextFilter,
} from '@/lib/entity-filters/filter-matchers';
import { formatDurationDays } from '@/lib/format-duration';

import { formatCurrency, formatPercentage, getLenderName, NumberParser, resolveIntlLocaleForDates } from '@/lib/utils';
import { type AdditionalFieldConfig, AdditionalFieldType, AdditionalNumberFormat } from './schemas/common';
import { isAdditionalBooleanTrue } from './utils/additional-fields';

// Define the custom filter function for compound text fields
export function compoundTextFilter<T>(row: Row<T>, columnId: string, filterValue: unknown) {
  return matchesTextFilter(row.getValue(columnId), filterValue);
}

// Define the custom filter function for boolean fields
export function booleanFilter<T>(row: Row<T>, columnId: string, filterValue: unknown) {
  const raw = isAdditionalBooleanTrue(row.getValue(columnId)) ? 'true' : 'false';
  return matchesBooleanFilter(raw, filterValue);
}

// Define the custom filter function for enum fields
export function enumFilter<T>(row: Row<T>, columnId: string, filterValue: unknown) {
  return matchesEnumFilter(row.getValue(columnId), filterValue, 'eq');
}

// Define the custom filter function for date fields
export function dateRangeFilter<T>(row: Row<T>, columnId: string, filterValue: unknown) {
  return matchesDateFilter(row.getValue(columnId), filterValue, new Date());
}

export function durationRangeFilter<T>(row: Row<T>, columnId: string, filterValue: unknown) {
  return matchesDurationFilter(row.getValue(columnId), filterValue);
}

// Define the custom filter function type
export type FilterFn = 'equals' | 'contains' | 'startsWith' | 'endsWith' | 'compoundText' | 'numberRange' | 'enum';

// Convert accessorKey to column ID by replacing dots with underscores
// Without this TanStack would change the the column id internally and accessing with accessorKey would not work.
export function accessorKeyToColumnId(accessorKey: string): string {
  return accessorKey.replaceAll('.', '_');
}

type TranslateFn = ((key: string) => string) & { has?: (key: string) => boolean };

type ColumnConfig<T> = ColumnDef<T> & {
  accessorKey: string;
  /** Translation key for the long column name (filters, export, column menu). */
  header?: string | undefined;
  /** Optional translation key for the short header label. Defaults to `${header}Short` when present. */
  headerShort?: string | undefined;
  /** Optional translation key for the column description. Defaults to `${header}Description` when present. */
  headerDescription?: string | undefined;
  id?: string | undefined;
  align?: 'left' | 'right' | 'center';
};

function resolveOptionalTranslation(t: TranslateFn, key: string | undefined): string | undefined {
  if (!key) return undefined;
  if (t.has && !t.has(key)) return undefined;
  return t(key);
}

function resolveColumnLabels(
  t: TranslateFn,
  headerKey: string | undefined,
  options?: { headerShort?: string; headerDescription?: string },
): { shortName?: string; longName?: string; description?: string } {
  if (!headerKey) return {};
  const longName = t(headerKey);
  const shortName = resolveOptionalTranslation(t, options?.headerShort ?? `${headerKey}Short`) ?? longName;
  const description = resolveOptionalTranslation(t, options?.headerDescription ?? `${headerKey}Description`);
  return { shortName, longName, description };
}

function mergeExportMeta<T>(
  column: ColumnDef<T>,
  exportMeta: {
    type?: import('@/components/ui/data-table').ColumnExportType;
    label?: string;
    getValue?: (row: unknown) => string | number | Date | null | undefined;
    wrapText?: boolean;
  },
): ColumnDef<T> {
  return {
    ...(column as ColumnDef<T>),
    meta: {
      ...column.meta,
      export: {
        ...column.meta?.export,
        ...exportMeta,
      },
    },
  };
}

// Create a basic column definition
export function createColumn<T>(config: ColumnConfig<T>, t: TranslateFn): ColumnDef<T> {
  const { headerShort, headerDescription, header, ...restConfig } = config;
  const { shortName, longName, description } = resolveColumnLabels(t, header, {
    headerShort,
    headerDescription,
  });

  const column = {
    ...restConfig,
    header: ({ column }) =>
      shortName ? (
        <DataTableColumnHeader column={column} title={shortName} longTitle={longName} description={description} />
      ) : undefined,
    filterFn: config.filterFn || compoundTextFilter,
    sortingFn:
      config.sortingFn ||
      ((rowA, rowB, columnId) => {
        const a = rowA.getValue(columnId);
        const b = rowB.getValue(columnId);
        if (a === b) return 0;
        if (a === null || a === undefined) return 1;
        if (b === null || b === undefined) return -1;
        return a < b ? -1 : 1;
      }),
    meta: {
      ...config.meta,
      labelShort: shortName,
      labelLong: longName,
      description,
      style: {
        textAlign: config.align ?? 'left',
        ...config.meta?.style,
      },
      export: {
        type: 'text' as const,
        label: longName ?? config.meta?.export?.label,
        ...config.meta?.export,
      },
    },
  } satisfies ColumnDef<T>;

  return column;
}

export function withColumnGroup<T>(columns: ColumnDef<T>[], columnGroup?: ColumnGroupMeta): ColumnDef<T>[] {
  if (!columnGroup) {
    return columns;
  }
  return columns.map((column) => ({
    ...column,
    meta: {
      ...column.meta,
      columnGroup,
    },
  }));
}

function readFieldPath(source: Record<string, unknown>, fieldPath: string): unknown {
  if (fieldPath.startsWith('additionalFields.')) {
    const key = fieldPath.replace('additionalFields.', '');
    const additionalFields = source.additionalFields as Record<string, unknown> | null | undefined;
    return additionalFields?.[key];
  }
  return source[fieldPath];
}

function getColumnFieldId<T>(column: ColumnDef<T>): string {
  if (column.id) {
    return column.id;
  }
  if ('accessorKey' in column && typeof column.accessorKey === 'string') {
    return column.accessorKey;
  }
  return '';
}

function getColumnAccessorFn<T>(column: ColumnDef<T>): ((row: T, index: number) => unknown) | undefined {
  const accessorFn = (column as { accessorFn?: (row: T, index: number) => unknown }).accessorFn;
  return typeof accessorFn === 'function' ? accessorFn : undefined;
}

function getColumnCellRenderer<T>(column: ColumnDef<T>): ((ctx: CellContext<T, unknown>) => ReactNode) | undefined {
  const cell = column.cell;
  if (typeof cell !== 'function') {
    return undefined;
  }
  return cell as (ctx: CellContext<T, unknown>) => ReactNode;
}

function wrapExportGetValue<TSource, TTarget>(
  meta: ColumnDef<TSource>['meta'],
  getSource: (row: TTarget) => TSource,
): ColumnDef<TTarget>['meta'] {
  const getValue = meta?.export?.getValue;
  if (!meta || !getValue) {
    return meta;
  }
  return {
    ...meta,
    export: {
      ...meta.export,
      getValue: (row: unknown) => getValue(getSource(row as TTarget)),
    },
  };
}

/** Re-map loan (or other nested) column defs onto a parent row via getSource + id prefix. */
export function remapColumnsForNestedAccessor<TSource, TTarget>(
  columns: ColumnDef<TSource>[],
  options: {
    idPrefix: string;
    getSource: (row: TTarget) => TSource;
  },
): ColumnDef<TTarget>[] {
  const { idPrefix, getSource } = options;

  return columns.map((column) => {
    const sourceId = getColumnFieldId(column);
    const targetId = idPrefix ? `${idPrefix}${sourceId}` : sourceId;

    const createSourceRow = (original: TSource): Row<TSource> => {
      const getValue = (columnId: string) => {
        const fieldId = idPrefix && columnId.startsWith(idPrefix) ? columnId.slice(idPrefix.length) : columnId;
        const sourceColumn = columns.find((entry) => getColumnFieldId(entry) === fieldId);
        const sourceAccessorFn = sourceColumn ? getColumnAccessorFn(sourceColumn) : undefined;
        if (sourceAccessorFn) {
          return sourceAccessorFn(original, 0);
        }
        return readFieldPath(original as Record<string, unknown>, fieldId);
      };

      return {
        id: targetId,
        index: 0,
        original,
        getValue,
        getUniqueValues: () => new Map(),
        columnFilters: {},
        columnFiltersMeta: {},
        _valuesCache: {},
        depth: 0,
        subRows: [],
        getAllCells: () => [],
        getVisibleCells: () => [],
        getIsSelected: () => false,
        getCanSelect: () => false,
        getToggleSelectedHandler: () => () => undefined,
        getIsExpanded: () => false,
        getCanExpand: () => false,
        getToggleExpandedHandler: () => () => undefined,
        getIsGrouped: () => false,
        getGroupingValue: () => undefined,
      } as unknown as Row<TSource>;
    };

    return {
      ...column,
      id: targetId,
      accessorKey: targetId,
      accessorFn: (row: TTarget, index: number) => {
        const source = getSource(row);
        const accessorFn = getColumnAccessorFn(column);
        if (accessorFn) {
          return accessorFn(source, index);
        }
        return readFieldPath(source as Record<string, unknown>, sourceId);
      },
      cell: (() => {
        const cellRenderer = getColumnCellRenderer<TSource>(column);
        if (!cellRenderer) {
          return undefined;
        }
        return (ctx: CellContext<TTarget, unknown>) =>
          cellRenderer({
            ...(ctx as unknown as CellContext<TSource, unknown>),
            row: createSourceRow(getSource(ctx.row.original)),
          });
      })(),
      sortingFn: column.sortingFn,
      filterFn: column.filterFn,
      meta: wrapExportGetValue(column.meta, getSource),
    };
  }) as ColumnDef<TTarget>[];
}

export function createNumberColumn<T>(
  accessorKey: string,
  headerKey: string | undefined,
  t: (key: string) => string,
  locale: string,
  options?: { integer?: boolean; hashPrefix?: boolean },
): ColumnDef<T> {
  const parser = new NumberParser(locale);
  const column = createColumn<T>(
    {
      accessorKey,
      header: headerKey,
      cell: ({ row }) => {
        const value = formatTableNumberValue(row.getValue(accessorKey), parser);
        if (value === '' || value == null) {
          return <div className="tabular-nums" />;
        }
        const display = options?.hashPrefix ? `#${value}` : value;
        return <div className="tabular-nums">{display}</div>;
      },
    },
    t,
  );

  // Add the filter function after creation
  column.filterFn = 'inNumberRange';
  return mergeExportMeta(column, { type: options?.integer === false ? 'number' : 'integer' });
}

function formatTableNumberValue(rawValue: unknown, parser: NumberParser): number | string | null {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return '';
  }

  if (typeof rawValue === 'number') {
    return rawValue;
  }

  return parser.parse(String(rawValue));
}

// Create a currency column
export function createCurrencyColumn<T>(
  accessorKey: string,
  headerKey: string | undefined,
  t: (key: string) => string,
  _: string,
): ColumnDef<T> {
  const parser = new NumberParser('de-DE');
  const column = createColumn<T>(
    {
      accessorKey,
      header: headerKey,
      align: 'right',
      cell: ({ row }) => {
        const value = parser.parse(row.getValue(accessorKey) as string) || 0;
        return <div className="text-right tabular-nums">{formatCurrency(value)}</div>;
      },
    },
    t,
  );

  // Add the filter function after creation
  column.filterFn = 'inNumberRange';
  return mergeExportMeta(column, { type: 'currency' });
}

export function createNullableCurrencyColumn<T>(
  accessorKey: string,
  headerKey: string | undefined,
  t: (key: string) => string,
): ColumnDef<T> {
  const parser = new NumberParser('de-DE');
  const column = createColumn<T>(
    {
      accessorKey,
      header: headerKey,
      align: 'right',
      cell: ({ row }) => {
        const rawValue = row.getValue(accessorKey);
        if (rawValue === null || rawValue === undefined) {
          return '';
        }
        const value = parser.parse(String(rawValue)) || 0;
        return <div className="text-right tabular-nums">{formatCurrency(value)}</div>;
      },
    },
    t,
  );

  column.filterFn = 'inNumberRange';
  return mergeExportMeta(column, { type: 'currency' });
}
export function createDateColumn<T>(
  accessorKey: string,
  headerKey: string | undefined,
  t: (key: string) => string,
  locale?: string,
): ColumnDef<T> {
  const column = createColumn<T>(
    {
      accessorKey,
      header: headerKey,
      cell: ({ row }) => {
        const dateStr = row.getValue(accessorKey) as string;
        if (!dateStr) return '';
        try {
          const date = new Date(dateStr);
          return Number.isNaN(date.getTime())
            ? ''
            : date.toLocaleDateString(resolveIntlLocaleForDates(locale ?? 'de'), {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              });
        } catch (_) {
          return '';
        }
      },
    },
    t,
  );
  column.filterFn = dateRangeFilter as ColumnDef<T>['filterFn'];
  return mergeExportMeta(column, { type: 'date' });
}

function formatTableDate(value: unknown, locale?: string): string {
  if (!value) return '';
  try {
    const date = value instanceof Date ? value : new Date(String(value));
    return Number.isNaN(date.getTime())
      ? ''
      : date.toLocaleDateString(resolveIntlLocaleForDates(locale ?? 'de'), {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });
  } catch {
    return '';
  }
}

export function showsRepayDateAfterTermination(loan: {
  terminationType: TerminationType | string | null | undefined;
  terminationDate?: Date | string | null;
}): boolean {
  return loan.terminationType === TerminationType.TERMINATION && !loan.terminationDate;
}

export function createRepayDateColumn<
  T extends {
    terminationType: TerminationType;
    terminationDate?: Date | string | null;
    repayDate?: Date | string | null;
  },
>(t: (key: string) => string, locale?: string): ColumnDef<T> {
  const afterTerminationLabel = t('table.repayDateAfterTermination');
  const column = createColumn<T>(
    {
      accessorKey: 'repayDate',
      header: 'table.repayDate',
      cell: ({ row }) => {
        if (showsRepayDateAfterTermination(row.original)) {
          return afterTerminationLabel;
        }
        return formatTableDate(row.getValue('repayDate'), locale);
      },
      sortingFn: (rowA, rowB, columnId) => {
        const aTermination = showsRepayDateAfterTermination(rowA.original);
        const bTermination = showsRepayDateAfterTermination(rowB.original);
        if (aTermination && bTermination) return 0;
        if (aTermination) return 1;
        if (bTermination) return -1;

        const a = rowA.getValue(columnId) as string | Date | null | undefined;
        const b = rowB.getValue(columnId) as string | Date | null | undefined;
        const aTime = a ? new Date(a).getTime() : Number.NaN;
        const bTime = b ? new Date(b).getTime() : Number.NaN;
        const aMissing = Number.isNaN(aTime);
        const bMissing = Number.isNaN(bTime);
        if (aMissing && bMissing) return 0;
        if (aMissing) return 1;
        if (bMissing) return -1;
        if (aTime === bTime) return 0;
        return aTime < bTime ? -1 : 1;
      },
    },
    t,
  );
  column.filterFn = dateRangeFilter as ColumnDef<T>['filterFn'];
  return mergeExportMeta(column, {
    type: 'date',
    getValue: (row) => {
      const loan = row as T;
      if (showsRepayDateAfterTermination(loan)) {
        return afterTerminationLabel;
      }
      if (!loan.repayDate) return '';
      return loan.repayDate instanceof Date ? loan.repayDate : new Date(String(loan.repayDate));
    },
  });
}

type PercentageColumnFormattingOptions = {
  align?: 'left' | 'right' | 'center';
};
export function createDurationDaysColumn<T>(
  accessorKey: string,
  headerKey: string | undefined,
  t: (key: string) => string,
  durationT: (key: string, values?: Record<string, number>) => string,
): ColumnDef<T> {
  const column = createColumn<T>(
    {
      accessorKey,
      header: headerKey,
      cell: ({ row }) => {
        const value = row.getValue(accessorKey);
        const label = isCalendarSpan(value)
          ? formatCalendarSpan(value, durationT)
          : formatDurationDays(value as number | null, durationT);
        return <div className="tabular-nums">{label}</div>;
      },
      sortingFn: (rowA, rowB, columnId) => {
        const a = calendarSpanSortDays(rowA.getValue(columnId));
        const b = calendarSpanSortDays(rowB.getValue(columnId));
        if (a === b) return 0;
        if (a == null) return 1;
        if (b == null) return -1;
        return a < b ? -1 : 1;
      },
    },
    t,
  );

  column.filterFn = durationRangeFilter as ColumnDef<T>['filterFn'];
  return mergeExportMeta(column, {
    type: 'integer',
    getValue: (row) => calendarSpanSortDays((row as Record<string, unknown>)[accessorKey]),
  });
}

function calendarSpanSortDays(value: unknown): number | null {
  if (isCalendarSpan(value)) {
    return value.totalDays;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return null;
}

export function totalRuntimeSortValue(runtime: TotalRuntime | null | undefined): number | null {
  if (!runtime) {
    return null;
  }
  if (runtime.terminationType === TerminationType.TERMINATION) {
    return Number.NEGATIVE_INFINITY;
  }
  return runtime.days;
}

export function createTotalRuntimeColumn<
  T extends Pick<Loan, 'terminationType' | 'signDate' | 'endDate' | 'duration' | 'durationType'> & {
    totalRuntime?: TotalRuntime;
  },
>(t: (key: string) => string, durationT: (key: string, values?: Record<string, number>) => string): ColumnDef<T> {
  const column = createColumn<T>(
    {
      id: 'totalRuntime',
      accessorKey: 'totalRuntime',
      header: 'table.totalRuntime',
      accessorFn: (row) => row.totalRuntime ?? getTotalRuntime(row),
      cell: ({ row }) => <div className="tabular-nums">{formatTotalRuntime(row.original, durationT)}</div>,
      sortingFn: (rowA, rowB, columnId) => {
        const a = totalRuntimeSortValue(rowA.getValue(columnId) as TotalRuntime | null | undefined);
        const b = totalRuntimeSortValue(rowB.getValue(columnId) as TotalRuntime | null | undefined);
        if (a === b) return 0;
        if (a == null) return 1;
        if (b == null) return -1;
        return a < b ? -1 : 1;
      },
    },
    t,
  );

  column.filterFn = durationRangeFilter as ColumnDef<T>['filterFn'];
  return mergeExportMeta(column, {
    type: 'integer',
    getValue: (row) => {
      const runtime = (row as T).totalRuntime ?? getTotalRuntime(row as T);
      if (runtime.terminationType === TerminationType.TERMINATION) {
        return durationT('byTermination');
      }
      return runtime.days;
    },
  });
}

export function createPercentageColumn<T>(
  accessorKey: string,
  headerKey: string | undefined,
  t: (key: string) => string,
  locale: string,
  formatting: PercentageColumnFormattingOptions = {},
): ColumnDef<T> {
  const parser = new NumberParser(locale);
  const align = formatting.align ?? 'right';
  const column = createColumn<T>(
    {
      accessorKey,
      header: headerKey,
      align,
      cell: ({ row }) => {
        const value = parser.parse(row.getValue(accessorKey) as string) || 0;
        return <div className={`${getTextAlignClass(align)} tabular-nums`}>{formatPercentage(value, locale)}</div>;
      },
    },
    t,
  );

  // Add the filter function after creation
  column.filterFn = 'inNumberRange';
  return mergeExportMeta(column, { type: 'percent' });
}

function getTextAlignClass(align: 'left' | 'right' | 'center') {
  switch (align) {
    case 'center':
      return 'text-center';
    case 'right':
      return 'text-right';
    default:
      return 'text-left';
  }
}

// Create an enum column with badge
export function createEnumBadgeColumn<T>(
  accessorKey: string,
  headerKey: string | undefined,
  enumPrefix: string,
  t: (key: string) => string,
  commonT: (key: string) => string,
  getBadgeVariant?: (value: string) => 'default' | 'secondary' | 'destructive' | 'outline',
  options?: { align?: 'left' | 'right' | 'center' },
): ColumnDef<T> {
  const columnId = accessorKeyToColumnId(accessorKey);
  const align = options?.align ?? 'left';
  const column = createColumn<T>(
    {
      accessorKey,
      id: columnId,
      header: headerKey,
      align,
      cell: ({ row }) => {
        const value = row.getValue(columnId) as string;
        if (!value) return '';

        const enumText = commonT(`${enumPrefix}.${value}`);

        // Define badge variant based on status
        let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'default';

        if (getBadgeVariant) {
          variant = getBadgeVariant(value);
        }

        return (
          <div className={`${getTextAlignClass(align)} whitespace-nowrap`}>
            <Badge variant={variant} className="whitespace-nowrap">
              {enumText}
            </Badge>
          </div>
        );
      },
      filterFn: enumFilter,
      sortingFn: (rowA, rowB, columnId) => {
        const a = rowA.getValue(columnId) as string;
        const b = rowB.getValue(columnId) as string;

        if (!a && !b) return 0;
        if (!a) return 1;
        if (!b) return -1;

        const aLocal = commonT(`${enumPrefix}.${a}`);
        const bLocal = commonT(`${enumPrefix}.${b}`);

        return aLocal.localeCompare(bLocal);
      },
    },
    t,
  );

  return mergeExportMeta(column, {
    type: 'text',
    getValue: (row) => {
      const value = (row as Record<string, unknown>)[accessorKey];
      if (!value) return '';
      return commonT(`${enumPrefix}.${String(value)}`);
    },
  });
}

export function createBooleanColumn<T>(
  accessorKey: string,
  headerKey: string,
  t: (key: string) => string,
  commonT: (key: string) => string,
  options?: { align?: 'left' | 'right' | 'center' },
): ColumnDef<T> {
  const formatBoolean = (value: unknown) =>
    isAdditionalBooleanTrue(value) ? commonT('ui.boolean.yes') : commonT('ui.boolean.no');
  const align = options?.align ?? 'left';

  const column = createColumn<T>(
    {
      accessorKey,
      header: headerKey,
      align,
      cell: ({ row }) => <div className={getTextAlignClass(align)}>{formatBoolean(row.getValue(accessorKey))}</div>,
      filterFn: booleanFilter,
      sortingFn: (rowA, rowB, columnId) => {
        const a = isAdditionalBooleanTrue(rowA.getValue(columnId)) ? 1 : 0;
        const b = isAdditionalBooleanTrue(rowB.getValue(columnId)) ? 1 : 0;
        return a - b;
      },
    },
    t,
  );

  return mergeExportMeta(column, {
    type: 'text',
    getValue: (row) => formatBoolean((row as Record<string, unknown>)[accessorKey]),
  });
}

export function createTerminationTypeColumn<T>(
  t: (key: string) => string,
  commonT: (key: string) => string,
): ColumnDef<T> {
  return mergeExportMeta(
    createColumn<T>(
      {
        accessorKey: 'terminationType',
        header: 'table.terminationType',
        cell: ({ row }) => {
          const terminationType = row.getValue('terminationType') as string;
          if (!terminationType) return '';

          return commonT(`enums.loan.terminationType.${terminationType}`);
        },
        filterFn: enumFilter,
        sortingFn: (rowA, rowB, columnId) => {
          const a = rowA.getValue(columnId) as number;
          const b = rowB.getValue(columnId) as number;
          return a - b;
        },
      },
      t,
    ),
    {
      type: 'text',
      getValue: (row) => {
        const terminationType = (row as Record<string, unknown>).terminationType;
        if (!terminationType) return '';
        return commonT(`enums.loan.terminationType.${String(terminationType)}`);
      },
    },
  );
}

// Create a name column for lenders
export function createLenderNameColumn<
  T extends Pick<Lender, 'type' | 'firstName' | 'lastName' | 'organisationName' | 'titlePrefix' | 'titleSuffix'>,
>(t: (key: string) => string): ColumnDef<T> {
  return createColumn<T>(
    {
      accessorKey: 'name',
      header: 'table.name',
      accessorFn: (row: T) => {
        return getLenderName(row);
      },
      cell: ({ row }) => {
        const lender = row.original;
        return getLenderName(lender);
      },
      filterFn: compoundTextFilter,
      sortingFn: (rowA, rowB, columnId) => {
        const a = rowA.getValue(columnId) as string;
        const b = rowB.getValue(columnId) as string;
        return a.localeCompare(b);
      },
    },
    t,
  );
}

// Create an address column for lenders
export function formatLenderAddressForExport(
  row: Pick<Lender, 'street' | 'addon' | 'zip' | 'place' | 'country'>,
): string {
  const street = row.street || '';
  const addon = row.addon ? `, ${row.addon}` : '';
  const zip = row.zip || '';
  const place = row.place || '';
  const country = row.country || '';

  if (!street && !zip && !place && !country) return '';

  const lines: string[] = [];
  if (street) {
    lines.push(`${street}${addon}`);
  }
  if (zip || place || country) {
    lines.push(`${zip} ${place}${country ? `, ${country}` : ''}`.trim());
  }
  return lines.join('\n');
}

export function createLenderAddressColumn<T extends Pick<Lender, 'street' | 'addon' | 'zip' | 'place' | 'country'>>(
  t: (key: string) => string,
): ColumnDef<T> {
  const column = createColumn<T>(
    {
      accessorKey: 'address',
      header: 'table.address',
      accessorFn: (row: T) => {
        const street = row.street || '';
        const addon = row.addon ? `, ${row.addon}` : '';
        const zip = row.zip || '';
        const place = row.place || '';
        const country = row.country || '';

        if (!street && !zip && !place && !country) return '';

        return `${street}${addon} ${zip} ${place} ${country}`.trim();
      },
      cell: ({ row }) => {
        const street = row.original.street || '';
        const addon = row.original.addon ? `, ${row.original.addon}` : '';
        const zip = row.original.zip || '';
        const place = row.original.place || '';
        const country = row.original.country || '';

        if (!street && !zip && !place && !country) return '';

        return (
          <div className="flex flex-col">
            {street && <div className="whitespace-nowrap">{`${street}${addon}`}</div>}
            {(zip || place || country) && <div>{`${zip} ${place}${country ? `, ${country}` : ''}`}</div>}
          </div>
        );
      },
      filterFn: compoundTextFilter,
      sortingFn: (rowA, rowB, columnId) => {
        const a = rowA.getValue(columnId) as string;
        const b = rowB.getValue(columnId) as string;
        return a.localeCompare(b);
      },
    },
    t,
  );

  return mergeExportMeta(column, {
    type: 'text',
    getValue: (row) =>
      formatLenderAddressForExport(row as Pick<Lender, 'street' | 'addon' | 'zip' | 'place' | 'country'>),
    wrapText: true,
  });
}

// Create a banking column for lenders
export function createLenderBankingColumn<T extends Pick<Lender, 'iban' | 'bic'>>(
  t: (key: string) => string,
): ColumnDef<T> {
  return createColumn<T>(
    {
      accessorKey: 'banking',
      header: 'table.banking',
      accessorFn: (row: T) => {
        const iban = row.iban || '';
        const bic = row.bic || '';

        if (!iban && !bic) return '';

        return `${iban} ${bic}`.trim();
      },
      cell: ({ row }) => {
        const iban = row.original.iban || '';
        const bic = row.original.bic || '';

        if (!iban && !bic) return '';

        return (
          <div className="flex flex-col">
            {iban && <div className="whitespace-nowrap">{iban}</div>}
            {bic && <div className="text-muted-foreground">{bic}</div>}
          </div>
        );
      },
      filterFn: compoundTextFilter,
      sortingFn: (rowA, rowB, columnId) => {
        const a = rowA.getValue(columnId) as string;
        const b = rowB.getValue(columnId) as string;
        return a.localeCompare(b);
      },
    },
    t,
  );
}

// Create an enum badge column for lenders
export function createLenderEnumBadgeColumn<T>(
  accessorKey: string,
  headerKey: string,
  enumPrefix: string,
  t: (key: string) => string,
  commonT: (key: string) => string,
  getBadgeVariant?: (value: string) => 'default' | 'secondary' | 'destructive' | 'outline',
): ColumnDef<T> {
  const column = createColumn<T>(
    {
      accessorKey,
      header: headerKey,
      cell: ({ row }) => {
        const value = row.getValue(accessorKey) as string;
        if (!value) return '';

        const enumText = commonT(`${enumPrefix}.${value}`);

        // Define badge variant based on status
        let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'default';

        if (getBadgeVariant) {
          variant = getBadgeVariant(value);
        }

        return <Badge variant={variant}>{enumText}</Badge>;
      },
      filterFn: enumFilter,
      sortingFn: (rowA, rowB, columnId) => {
        const a = rowA.getValue(columnId) as string;
        const b = rowB.getValue(columnId) as string;
        return a.localeCompare(b);
      },
    },
    t,
  );

  return mergeExportMeta(column, {
    type: 'text',
    getValue: (row) => {
      const value = (row as Record<string, unknown>)[accessorKey];
      if (!value) return '';
      return commonT(`${enumPrefix}.${String(value)}`);
    },
  });
}

export function createAdditionalFieldsColumns<T>(
  config: AdditionalFieldConfig[] | undefined | null,
  accessorKey: string,
  t: (key: string) => string,
  locale: string,
  commonT?: (key: string) => string,
): ColumnDef<T>[] {
  return (config?.map((field) => {
    const fieldKey = `${accessorKey}.${field.id}`;

    if (field.type === AdditionalFieldType.DATE) {
      return mergeExportMeta(
        {
          ...createDateColumn<T>(fieldKey, undefined, t, locale),
          header: ({ column }) => <DataTableColumnHeader column={column} title={field.name} longTitle={field.name} />,
          id: fieldKey,
        } as ColumnDef<T>,
        { label: field.name },
      );
    }

    if (field.type === AdditionalFieldType.NUMBER) {
      if (field.numberFormat === AdditionalNumberFormat.MONEY) {
        return mergeExportMeta(
          {
            ...createCurrencyColumn<T>(fieldKey, undefined, t, locale),
            header: ({ column }) => <DataTableColumnHeader column={column} title={field.name} longTitle={field.name} />,
            id: fieldKey,
          } as ColumnDef<T>,
          { label: field.name },
        );
      }
      if (field.numberFormat === AdditionalNumberFormat.PERCENT) {
        return mergeExportMeta(
          {
            ...createPercentageColumn<T>(fieldKey, undefined, t, locale),
            header: ({ column }) => <DataTableColumnHeader column={column} title={field.name} longTitle={field.name} />,
            id: fieldKey,
          } as ColumnDef<T>,
          { label: field.name },
        );
      }
      return mergeExportMeta(
        {
          ...createNumberColumn<T>(fieldKey, undefined, t, locale, { integer: false }),
          header: ({ column }) => <DataTableColumnHeader column={column} title={field.name} longTitle={field.name} />,
          id: fieldKey,
        } as ColumnDef<T>,
        { label: field.name },
      );
    }

    if (field.type === AdditionalFieldType.BOOLEAN) {
      const formatBoolean = (value: unknown) =>
        isAdditionalBooleanTrue(value)
          ? (commonT?.('ui.boolean.yes') ?? 'true')
          : (commonT?.('ui.boolean.no') ?? 'false');
      return mergeExportMeta(
        {
          ...createColumn<T>(
            {
              accessorKey: fieldKey,
              cell: ({ row }) => formatBoolean(row.getValue(fieldKey)),
              filterFn: booleanFilter,
              sortingFn: (rowA, rowB, columnId) => {
                const a = isAdditionalBooleanTrue(rowA.getValue(columnId)) ? 1 : 0;
                const b = isAdditionalBooleanTrue(rowB.getValue(columnId)) ? 1 : 0;
                return a - b;
              },
            },
            t,
          ),
          id: fieldKey,
          header: ({ column }) => <DataTableColumnHeader column={column} title={field.name} longTitle={field.name} />,
        } as ColumnDef<T>,
        {
          label: field.name,
          type: 'text',
          getValue: (row) => formatBoolean(readFieldPath(row as Record<string, unknown>, fieldKey)),
        },
      );
    }

    if (field.type === AdditionalFieldType.SELECT) {
      return mergeExportMeta(
        {
          ...createColumn<T>(
            {
              accessorKey: fieldKey,
              cell: ({ row }) => {
                const value = row.getValue(fieldKey) as string;
                if (!value) return '';
                return <Badge variant="outline">{value}</Badge>;
              },
              filterFn: enumFilter,
            },
            t,
          ),
          id: fieldKey,
          header: ({ column }) => <DataTableColumnHeader column={column} title={field.name} longTitle={field.name} />,
        } as ColumnDef<T>,
        { label: field.name },
      );
    }

    return mergeExportMeta(
      {
        ...createColumn<T>(
          {
            accessorKey: fieldKey,
            header: undefined,
            id: fieldKey,
          },
          t,
        ),
        header: ({ column }) => <DataTableColumnHeader column={column} title={field.name} longTitle={field.name} />,
      } as ColumnDef<T>,
      { label: field.name },
    );
  }) ?? []) as ColumnDef<T>[];
}

// biome-ignore lint/correctness/noUnusedVariables: needed
export function createAdditionalFieldDefaultColumnVisibility<T>(
  accessorKey: string,
  config: AdditionalFieldConfig[] | undefined | null,
) {
  const defaultColumnVisibility: VisibilityState = {};
  config?.forEach((field) => {
    defaultColumnVisibility[`${accessorKey}.${field.id}`] = false;
  });
  return defaultColumnVisibility;
}

// biome-ignore lint/correctness/noUnusedVariables: needed
export function createAdditionalFieldFilters<T>(
  accessorKey: string,
  config: AdditionalFieldConfig[] | undefined | null,
) {
  const filters: DataTableColumnFilters = {};
  config?.forEach((field) => {
    if (field.type === AdditionalFieldType.TEXT) {
      filters[`${accessorKey}.${field.id}`] = {
        type: 'text' as const,
        label: field.name,
        allowEmpty: true,
      };
    }
    if (field.type === AdditionalFieldType.SELECT) {
      filters[`${accessorKey}.${field.id}`] = {
        type: 'select' as const,
        label: field.name,
        allowEmpty: true,
        options: field.selectOptions.map((option) => ({ label: option, value: option })),
      };
    }
    if (field.type === AdditionalFieldType.DATE) {
      filters[`${accessorKey}.${field.id}`] = {
        type: 'date' as const,
        label: field.name,
        allowEmpty: true,
      };
    }
    if (field.type === AdditionalFieldType.NUMBER) {
      filters[`${accessorKey}.${field.id}`] = {
        type: 'number' as const,
        label: field.name,
        allowEmpty: true,
      };
    }
    if (field.type === AdditionalFieldType.BOOLEAN) {
      filters[`${accessorKey}.${field.id}`] = {
        type: 'boolean' as const,
        label: field.name,
      };
    }
  });

  return filters;
}

// Create a lender name column
export function createLenderColumn<
  T extends {
    lender: Pick<Lender, 'organisationName' | 'firstName' | 'lastName' | 'type' | 'titlePrefix' | 'titleSuffix'>;
  },
>(t: (key: string) => string): ColumnDef<T> {
  return createColumn<T>(
    {
      accessorKey: 'lenderName',
      header: 'table.lenderName',
      accessorFn: (row: T) => {
        const lender = row.lender;
        if (lender.organisationName) {
          return lender.organisationName;
        }
        return `${lender.firstName || ''} ${lender.lastName || ''}`.trim();
      },
      cell: ({ row }) => {
        const lender = row.original.lender;
        if (lender.organisationName) {
          return lender.organisationName;
        }
        return `${lender.firstName || ''} ${lender.lastName || ''}`.trim();
      },
      filterFn: compoundTextFilter,
      sortingFn: (rowA, rowB, columnId) => {
        const a = rowA.getValue(columnId) as string;
        const b = rowB.getValue(columnId) as string;
        return a.localeCompare(b);
      },
    },
    t,
  );
}

type TerminationModalitiesData = Pick<
  Loan,
  | 'terminationType'
  | 'signDate'
  | 'endDate'
  | 'duration'
  | 'durationType'
  | 'terminationPeriod'
  | 'terminationPeriodType'
>;

export function formatTerminationModalities(
  data: TerminationModalitiesData,
  commonT: (key: string, values?: Record<string, string>) => string,
  formatDate?: (date: Date) => string,
): string {
  const { terminationType } = data;
  if (!terminationType) return '-';

  const defaultFormatDate = (d: Date) => (Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('de-DE'));
  const durationUnitLabel = (unit: string) =>
    unit === 'MONTHS' ? commonT('enums.loan.durationUnit.MONTHS') : commonT('enums.loan.durationUnit.YEARS');

  switch (terminationType) {
    case 'ENDDATE': {
      if (!data.endDate) return '-';
      const date = new Date(data.endDate);
      const formatted = (formatDate ?? defaultFormatDate)(date);
      return commonT('enums.loan.terminationModalities.ENDDATE', { date: formatted || '-' });
    }
    case 'DURATION': {
      if (!data.duration || !data.durationType) return '-';
      const duration = `${data.duration} ${durationUnitLabel(data.durationType)}`;
      return commonT('enums.loan.terminationModalities.DURATION', { duration });
    }
    case 'TERMINATION': {
      if (!data.terminationPeriod || !data.terminationPeriodType) return '-';
      const duration = `${data.terminationPeriod} ${durationUnitLabel(data.terminationPeriodType)}`;
      return commonT('enums.loan.terminationModalities.TERMINATION', { duration });
    }
    default:
      return '-';
  }
}
