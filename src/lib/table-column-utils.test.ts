import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TerminationType } from '@prisma/client';
import type { ColumnDef } from '@tanstack/react-table';

import { remapColumnsForNestedAccessor, totalRuntimeSortValue } from './table-column-utils';

describe('remapColumnsForNestedAccessor', () => {
  it('exports the nested Kredit value from a Zahlung row', () => {
    const columns: ColumnDef<{ termDays: number }>[] = [
      {
        accessorKey: 'termDays',
        meta: {
          export: {
            type: 'integer',
            getValue: (row) => (row as { termDays: number }).termDays,
          },
        },
      },
    ];

    const remapped = remapColumnsForNestedAccessor(columns, {
      idPrefix: 'loan.',
      getSource: (row: { loan: { termDays: number } }) => row.loan,
    });

    assert.equal(remapped[0]?.meta?.export?.getValue?.({ loan: { termDays: 400 } }), 400);
  });
});

describe('totalRuntimeSortValue', () => {
  it('sorts Durch Kündigung before a measured Kreditlaufzeit', () => {
    const notice = totalRuntimeSortValue({
      terminationType: TerminationType.TERMINATION,
      days: null,
      years: null,
      months: null,
      remainderDays: null,
    });
    const measured = totalRuntimeSortValue({
      terminationType: TerminationType.ENDDATE,
      days: 100,
      years: 0,
      months: 3,
      remainderDays: 10,
    });
    assert.ok(notice != null && measured != null && notice < measured);
  });
});
