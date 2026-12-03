'use client';

import type { View, ViewType } from '@prisma/client';
import {
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type RowData,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from '@tanstack/react-table';
import { MoreHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  matchesDateFilter,
  matchesDurationFilter,
  matchesGlobalFilter,
  matchesNumberRangeFilter,
  matchesTextFilter,
} from '@/lib/entity-filters/filter-matchers';
import { type SetTableUrlState, type TableUrlState, useTableUrlState } from '@/lib/hooks/use-table-url-state';
import {
  addPresentFilter,
  cleanupFiltersForHiddenColumns,
  type FilterPresenceApi,
  isFilterPresent,
  removePresentFilter,
} from '@/lib/table-filter-presence';
import { cn } from '@/lib/utils';
import type { NumberFilterOperator } from '@/types/number-filter-value';

import { Checkbox } from './checkbox';
import { DataTableBody } from './data-table-body';
import { DataTableBulkBar } from './data-table-bulk-bar';
import { FilterPresenceProvider } from './data-table-filter-presence-context';
import { DataTableHeader } from './data-table-header';
import { DataTablePagination } from './data-table-pagination';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from './dropdown-menu';

const EMPTY_COLUMN_VISIBILITY: VisibilityState = {};

export type ColumnExportType = 'text' | 'integer' | 'number' | 'currency' | 'percent' | 'date' | 'duration';

export type ColumnExportMeta = {
  type?: ColumnExportType;
  /** Resolved header for Excel; set in column builders */
  label?: string;
  /** Optional override when accessorFn/getValue is insufficient (enums) */
  getValue?: (row: unknown) => string | number | Date | null | undefined;
  /** Enable wrapped text in Excel (e.g. multi-line address). */
  wrapText?: boolean;
};

export type ColumnGroupKey =
  | 'transaction'
  | 'loanGeneral'
  | 'loanInterest'
  | 'loanSavings'
  | 'loanTerm'
  | 'lenderGeneral'
  | 'lenderContact'
  | 'lenderAddress'
  | 'lenderBanking'
  | 'lenderAccount'
  | 'lenderAdditional';

export type ColumnGroupMeta = {
  /** Translation key under dataTable.columnGroups */
  key: ColumnGroupKey;
  /** Lower = earlier in selector */
  order: number;
};

declare module '@tanstack/react-table' {
  interface ColumnMeta<TData extends RowData, TValue> {
    style?: {
      textAlign?: 'left' | 'center' | 'right';
    };
    fixed?: boolean;
    /** Narrow column with no padding; used for the row … menu. */
    actionsColumn?: boolean;
    /** Bulk checkbox column: full-cell hit area, not sticky. */
    bulkSelectColumn?: boolean;
    export?: ColumnExportMeta;
    columnGroup?: ColumnGroupMeta;
    /** Short label shown in the table header. */
    labelShort?: string;
    /** Long label shown in the column menu, filters, and export. */
    labelLong?: string;
    /** Optional explanation shown in the column menu. */
    description?: string;
  }
}

// Define the custom filter function for compound text fields
export const compoundTextFilter: FilterFn<unknown> = (row, columnId, filterValue) => {
  return matchesTextFilter(row.getValue(columnId), filterValue);
};

// Define the custom number range filter function for number filtering
export const inNumberRangeFilter: FilterFn<unknown> = (row, columnId, filterValue) => {
  return matchesNumberRangeFilter(row.getValue(columnId), filterValue);
};

// Define the custom date filter function for date range filtering
export const dateRangeFilter: FilterFn<unknown> = (row, columnId, filterValue) => {
  const value = row.getValue(columnId);
  return matchesDateFilter(value, filterValue, new Date());
};

export const durationRangeFilter: FilterFn<unknown> = (row, columnId, filterValue) => {
  return matchesDurationFilter(row.getValue(columnId), filterValue);
};

export type DataTableColumnFilters = {
  [key: string]: {
    type: 'text' | 'select' | 'multi-select' | 'number' | 'duration' | 'date' | 'boolean';
    options?: { label: string; value: string }[];
    label?: string;
    allowEmpty?: boolean;
    terminationValue?: boolean;
    defaultOperator?: NumberFilterOperator;
  };
};

export interface BulkAction {
  label: string;
  icon?: React.ReactNode;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  onClick: (ids: string[]) => void | Promise<void>;
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  onRowClick?: (row: TData) => void;
  /** Hide toolbar (search, filters, column visibility, views). Use for simple tables. */
  hideHeader?: boolean;
  showColumnVisibility?: boolean;
  showPagination?: boolean;
  showFilter?: boolean;
  columnFilters?: DataTableColumnFilters;
  defaultColumnVisibility?: VisibilityState;
  /** Baseline column filters when no saved view is selected. */
  defaultColumnFilters?: ColumnFiltersState;
  /** Open the filter chip bar when no saved view is selected. */
  defaultFiltersExpanded?: boolean;
  defaultSorting?: SortingState;
  /** Shown in the table body when the current filter matches no rows. */
  emptyMessage?: string;
  viewType?: ViewType;
  isLoading?: boolean;
  /** Render `DropdownMenuItem` (and optional `DropdownMenuSeparator`) children; shown inside the row … menu. */
  actions?: (row: TData) => React.ReactNode;
  bulkActions?: BulkAction[];
  views?: View[];
  /** Lender/loan: offer "pin to sidebar" in save dialog. */
  allowSidebarViews?: boolean;
  getRowId?: (row: TData) => string;
  /** Extra fields persisted in saved views (transaction table time range, etc.). */
  extraViewData?: Record<string, unknown>;
  /** Compare extra view fields for dirty state. */
  isExtraViewDataDirty?: (savedData: Record<string, unknown> | undefined) => boolean;
  toolbarContent?: React.ReactNode;
  /** Where `toolbarContent` sits in the table header. */
  toolbarAlign?: 'start' | 'center' | 'end';
  /** Fill parent height: toolbar and pagination stay fixed; table body scrolls vertically. */
  fillHeight?: boolean;
  /** Show Excel export button in the toolbar. */
  showExport?: boolean;
  /** Filename prefix for exports; defaults to `export-{date}.xlsx` when omitted. */
  exportPrefix?: string;
  /** Controlled table URL state (e.g. transaction table with extra params). */
  tableState?: TableUrlState;
  setTableState?: SetTableUrlState;
  /** Saved view id from the `/list/[view]` route. */
  viewId?: string;
  /** When set, changing the selected view navigates here and wipes table query params. */
  listPath?: string;
  /** Controlled row selection; when omitted, selection is managed internally. */
  rowSelection?: Record<string, boolean>;
  onRowSelectionChange?: (selection: Record<string, boolean>) => void;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  onRowClick,
  hideHeader = false,
  showColumnVisibility = true,
  showPagination = true,
  showFilter = true,
  columnFilters = {},
  defaultColumnVisibility,
  defaultColumnFilters,
  defaultFiltersExpanded = false,
  defaultSorting,
  emptyMessage,
  viewType,
  views,
  allowSidebarViews = false,
  isLoading,
  actions,
  bulkActions,
  getRowId = (row) => (row as Record<string, unknown>).id as string,
  fillHeight = false,
  showExport = false,
  exportPrefix,
  toolbarContent,
  toolbarAlign = 'center',
  extraViewData,
  isExtraViewDataDirty,
  tableState: controlledTableState,
  setTableState: controlledSetTableState,
  viewId,
  listPath,
  rowSelection: controlledRowSelection,
  onRowSelectionChange: controlledOnRowSelectionChange,
}: DataTableProps<TData, TValue>) {
  const t = useTranslations('dataTable');

  const internalUrlState = useTableUrlState({
    defaultColumnVisibility,
    defaultColumnFilters,
    defaultFiltersExpanded,
    views,
    controlledState: controlledTableState,
    controlledSetState: controlledSetTableState,
    viewId,
    listPath,
  });

  const tableState = internalUrlState.state;
  const setTableState = internalUrlState.setState;

  const sorting = tableState.sorting;
  const columnFilterState = tableState.columnFilters;

  const pagination = {
    pageIndex: tableState.pageIndex,
    pageSize: tableState.pageSize,
  };

  const columnVisibility = tableState.columnVisibility;
  const globalFilter = tableState.globalFilter;

  const [internalRowSelection, setInternalRowSelection] = useState<Record<string, boolean>>({});
  const isRowSelectionControlled = controlledRowSelection !== undefined;
  const rowSelection = isRowSelectionControlled ? controlledRowSelection : internalRowSelection;

  const handleRowSelectionChange = useCallback(
    (updater: Record<string, boolean> | ((old: Record<string, boolean>) => Record<string, boolean>)) => {
      const next = typeof updater === 'function' ? updater(rowSelection) : updater;
      if (isRowSelectionControlled) {
        controlledOnRowSelectionChange?.(next);
      } else {
        setInternalRowSelection(next);
      }
    },
    [controlledOnRowSelectionChange, isRowSelectionControlled, rowSelection],
  );
  /** After the row-actions menu closes, ignore row navigations briefly (avoids ghost click-through). */
  const lastRowActionsMenuClosedAtRef = useRef(0);

  // Clear selection when data changes (e.g., after bulk delete + revalidation)
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentionally reset selection when data reference changes
  useEffect(() => {
    if (!isRowSelectionControlled) {
      setInternalRowSelection({});
    }
  }, [data, isRowSelectionControlled]);

  const filterPresence = useMemo<FilterPresenceApi>(
    () => ({
      config: columnFilters,
      isPresent: (columnId) => isFilterPresent(columnId, tableState),
      setPresent: (columnId, present) => {
        const config = columnFilters[columnId];
        if (!config) return;

        if (present) {
          if (isFilterPresent(columnId, tableState)) return;
          setTableState({
            columnFilters: addPresentFilter(tableState.columnFilters, columnId, config),
            filtersExpanded: true,
          });
          return;
        }

        const next: Partial<TableUrlState> = {
          columnFilters: removePresentFilter(tableState.columnFilters, columnId),
        };
        if (tableState.quickSearchField === columnId) {
          next.quickSearchField = '';
          next.globalFilter = '';
        }
        setTableState(next);
      },
    }),
    [columnFilters, tableState, setTableState],
  );

  const hasBulkActions = !!bulkActions?.length;

  // Build columns with optional checkbox select and actions columns
  const allColumns = useMemo(() => {
    const cols: ColumnDef<TData, TValue>[] = [];

    if (hasBulkActions) {
      cols.push({
        id: 'select',
        header: ({ table }) => (
          // biome-ignore lint/a11y/noLabelWithoutControl: Radix Checkbox is not a native input; wrapping label gives full-cell hit area.
          <label
            className={cn(
              'absolute inset-0 z-10 flex min-h-0 cursor-pointer items-center justify-center bg-card leading-none rounded-none transition-colors hover:bg-muted',
              fillHeight && 'shadow-[inset_0_-1px_0_0_var(--table-border)]',
            )}
            data-bulk-select
          >
            <Checkbox
              checked={table.getIsAllRowsSelected() || (table.getIsSomeRowsSelected() && 'indeterminate')}
              onCheckedChange={(value) => table.toggleAllRowsSelected(!!value)}
              aria-label="Select all"
            />
          </label>
        ),
        cell: ({ row }) => (
          // biome-ignore lint/a11y/noLabelWithoutControl: Radix Checkbox is not a native input; wrapping label gives full-cell hit area.
          <label
            className="absolute inset-0 z-[1] flex min-h-0 cursor-pointer items-center justify-center leading-none rounded-none transition-colors hover:bg-muted"
            data-bulk-select
          >
            <Checkbox
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
              aria-label="Select row"
            />
          </label>
        ),
        enableSorting: false,
        enableHiding: false,
        meta: {
          fixed: false,
          bulkSelectColumn: true,
        },
      });
    }

    cols.push(...columns);

    if (actions) {
      cols.push({
        id: 'actions',
        header: () => (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground" aria-hidden>
            <MoreHorizontal className="h-4 w-4 shrink-0" />
          </div>
        ),
        cell: ({ row }) => (
          <div className="absolute inset-0 min-h-0" data-row-actions>
            <DropdownMenu
              modal
              onOpenChange={(open) => {
                if (!open) lastRowActionsMenuClosedAtRef.current = Date.now();
              }}
            >
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="absolute inset-0 z-10 flex min-h-0 cursor-pointer items-center justify-center leading-none rounded-none text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  aria-label={t('rowActions')}
                >
                  <MoreHorizontal className="h-4 w-4 shrink-0" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={4}
                data-row-actions-menu-content=""
                className="z-[200]"
                onCloseAutoFocus={(e) => e.preventDefault()}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {actions(row.original)}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
        enableSorting: false,
        enableHiding: false,
        meta: {
          fixed: true,
          actionsColumn: true,
        },
      });
    }
    return cols;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, actions, hasBulkActions, fillHeight, t]);

  // Compute selected row IDs for bulk actions
  const selectedIds = useMemo(() => {
    return Object.keys(rowSelection).filter((key) => rowSelection[key]);
  }, [rowSelection]);

  const handleBulkComplete = () => {
    handleRowSelectionChange({});
  };

  let globalFilterRows: { getValue: (columnId: string) => unknown }[] | null = null;

  const table = useReactTable({
    data,
    columns: allColumns,
    getRowId: (row) => getRowId(row),
    enableRowSelection: hasBulkActions,
    // Disabled: the auto page reset fires onPaginationChange during client-side
    // navigation (view -> view) and the resulting nuqs replaceState cancels the
    // in-flight Next.js navigation. Page resets are done explicitly instead.
    autoResetPageIndex: false,
    onSortingChange: (updater) => {
      setTableState({
        sorting: updater instanceof Function ? updater(sorting) : updater,
        pageIndex: 0,
      });
    },
    onColumnFiltersChange: (updater) => {
      setTableState({
        columnFilters: updater instanceof Function ? updater(columnFilterState) : updater,
        pageIndex: 0,
      });
    },
    getCoreRowModel: getCoreRowModel(),
    ...(showPagination ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: (updater) => {
      const next = updater instanceof Function ? updater(columnVisibility) : updater;
      const cleanup = cleanupFiltersForHiddenColumns({
        nextVisibility: next,
        quickSearchField: tableState.quickSearchField,
      });
      setTableState({
        columnVisibility: next,
        ...(cleanup ?? {}),
      });
    },
    onGlobalFilterChange: (updater) => {
      const next = updater instanceof Function ? updater(globalFilter) : updater;
      setTableState({ globalFilter: next, pageIndex: 0 });
    },
    onPaginationChange: (updater) => {
      const resolved = updater instanceof Function ? updater(pagination) : updater;
      // Skip no-op pagination writes so they don't trigger a nuqs URL update.
      if (resolved.pageIndex === pagination.pageIndex && resolved.pageSize === pagination.pageSize) return;
      setTableState({
        pageIndex: resolved.pageIndex,
        pageSize: resolved.pageSize,
      });
    },
    onRowSelectionChange: handleRowSelectionChange,

    state: {
      sorting,
      columnFilters: columnFilterState,
      columnVisibility,
      rowSelection,
      globalFilter,
      pagination,
    },
    // Add initial column visibility
    initialState: {
      columnVisibility,
    },
    // Register the custom filter functions
    filterFns: {
      compoundText: compoundTextFilter,
      dateRange: dateRangeFilter,
      inNumberRange: inNumberRangeFilter,
      durationRange: durationRangeFilter,
    },
    // Add global filter function to search across all columns.
    // A leading `#` scopes the search to loan/lender number only (display uses `#`,
    // but accessors stay numeric so column filters are unaffected).
    globalFilterFn: (row, columnId, filterValue) => {
      const rawFilter = String(filterValue).trim();
      const isHashSearch = rawFilter.startsWith('#');

      if (isHashSearch) {
        const hashTargetColumnId = viewType === 'LOAN' ? 'loanNumber' : viewType === 'LENDER' ? 'lenderNumber' : null;
        if (!hashTargetColumnId || columnId !== hashTargetColumnId) {
          return false;
        }

        const value = row.getValue(columnId);
        const searchFilter = rawFilter.slice(1).trim();
        if (!searchFilter) {
          return value != null && value !== '';
        }

        return matchesGlobalFilter(value, searchFilter);
      }

      return matchesGlobalFilter(row.getValue(columnId), rawFilter);
    },
    // Enable global filtering for all columns. Duration columns hold objects, which
    // TanStack would otherwise skip after looking at the first row.
    enableGlobalFilter: true,
    getColumnCanGlobalFilter: (column) => {
      if (column.columnDef.filterFn === durationRangeFilter) {
        return true;
      }
      const value = globalFilterRows?.[0]?.getValue(column.id);
      return typeof value === 'string' || typeof value === 'number';
    },
  });
  globalFilterRows = table.getCoreRowModel().flatRows;

  const exportDisabled = table.getSelectedRowModel().rows.length === 0 && table.getFilteredRowModel().rows.length === 0;

  if (isLoading) {
    return (
      <div
        className={cn(
          'py-24 text-center text-muted-foreground',
          fillHeight && 'flex max-h-full items-center justify-center py-0',
        )}
      >
        {tableState.globalFilter ? 'Suchen...' : 'Laden...'}
      </div>
    );
  }

  return (
    <FilterPresenceProvider value={Object.keys(columnFilters).length > 0 ? filterPresence : null}>
      <div className={cn(fillHeight && 'flex min-h-0 max-h-full flex-col overflow-hidden')}>
        {!hideHeader && (
          <div className={cn(fillHeight && 'shrink-0')}>
            <DataTableHeader<TData>
              table={table}
              showColumnVisibility={showColumnVisibility}
              showFilter={showFilter}
              columnFilters={columnFilters}
              defaultColumnVisibility={defaultColumnVisibility ?? EMPTY_COLUMN_VISIBILITY}
              defaultSorting={defaultSorting}
              views={views || []}
              viewType={viewType}
              tableState={tableState}
              setTableState={setTableState}
              allowSidebarViews={allowSidebarViews}
              autoSelectDefaultView={!listPath}
              showExport={showExport}
              exportPrefix={exportPrefix}
              exportDisabled={exportDisabled}
              toolbarExtra={toolbarContent}
              toolbarAlign={toolbarAlign}
              extraViewData={extraViewData}
              isExtraViewDataDirty={isExtraViewDataDirty}
              toolbarContent={toolbarContent}
              onRowClick={onRowClick}
            />
          </div>
        )}

        {bulkActions && selectedIds.length > 0 && (
          <div className={cn(fillHeight && 'shrink-0')}>
            <DataTableBulkBar
              selectedCount={selectedIds.length}
              selectedIds={selectedIds}
              bulkActions={bulkActions}
              onComplete={handleBulkComplete}
            />
          </div>
        )}

        <DataTableBody
          table={table}
          onRowClick={onRowClick}
          hasBulkSelect={hasBulkActions}
          lastRowActionsMenuClosedAtRef={actions && onRowClick ? lastRowActionsMenuClosedAtRef : undefined}
          fillHeight={fillHeight}
          emptyMessage={emptyMessage}
        />

        {showPagination && (
          <div className={cn(fillHeight && 'shrink-0')}>
            <DataTablePagination
              table={table}
              onPageSizeChange={(pageSize) => setTableState({ pageSize, pageIndex: 0 })}
            />
          </div>
        )}
      </div>
    </FilterPresenceProvider>
  );
}
