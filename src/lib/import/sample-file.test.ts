import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ExcelJS from 'exceljs';
import { type AdditionalFieldConfig, AdditionalFieldType, AdditionalNumberFormat } from '@/lib/schemas/common';
import messages from '@/messages/de/dashboard.json';

import { type ImportSampleContext, importSampleXlsx } from './sample-file';
import { BASE_COLUMNS, getImportColumns, guessColumnMapping } from './system-columns';
import type { ImportCell, ImportContext } from './types';
import { getInitialDefaults, validateImport } from './validate';

const field = (config: AdditionalFieldConfig): AdditionalFieldConfig => config;

const additionalFields: AdditionalFieldConfig[] = [
  field({
    id: 'member',
    name: 'Mitgliedsnummer',
    type: AdditionalFieldType.TEXT,
    selectOptions: [],
    required: false,
  }),
  field({
    id: 'votes',
    name: 'Stimmen',
    type: AdditionalFieldType.NUMBER,
    numberFormat: AdditionalNumberFormat.INTEGER,
    selectOptions: [],
    required: true,
  }),
  field({
    id: 'color',
    name: 'Farbe',
    type: AdditionalFieldType.SELECT,
    selectOptions: ['Rot', 'Blau'],
    required: true,
  }),
  field({
    id: 'since',
    name: 'Dabei seit',
    type: AdditionalFieldType.DATE,
    selectOptions: [],
    required: false,
  }),
  field({
    id: 'active',
    name: 'Aktiv',
    type: AdditionalFieldType.BOOLEAN,
    selectOptions: [],
    required: true,
    defaultValue: 'false',
  }),
];

const sampleContext = (overrides: Partial<ImportSampleContext> = {}): ImportSampleContext => ({
  interestMethod: 'ACT_365_NOCOMPOUND',
  lenderSalutation: 'FORMAL',
  lenderCountry: 'DE',
  deInvestmentActCompliance: false,
  investmentTypeRates: [],
  lenderAdditionalFields: additionalFields.slice(0, 2),
  loanAdditionalFields: additionalFields.slice(2),
  today: '2026-11-30',
  ...overrides,
});

const importContext = (sample: ImportSampleContext): ImportContext => ({
  ...sample,
  altInterestMethods: [],
  lenderRequiredFields: [],
  loanTemplates: [],
  defaultLoanTemplateId: null,
  existingLenderNumbers: [],
  existingLoanNumbers: [],
  existingLenderEmails: [],
  existingLenderNameKeys: [],
  hasHistoricTransactions: true,
  interestChangeoverYear: null,
});

function noteText(note: ExcelJS.Cell['note']): string {
  if (!note) return '';
  if (typeof note === 'string') return note;
  return (note.texts ?? []).map((part) => part.text).join('');
}

function toImportCell(value: ExcelJS.CellValue): ImportCell {
  if (value == null || value === '') return null;
  if (typeof value === 'number') return { t: 'n', v: value };
  if (typeof value === 'boolean') return { t: 'b', v: value };
  if (typeof value === 'string') return value.trim() === '' ? null : { t: 's', v: value };
  if (value instanceof Date) return { t: 's', v: value.toISOString().slice(0, 10) };
  return null;
}

async function loadSample(context: ImportSampleContext, commentFor: (key: string) => string) {
  const bytes = await importSampleXlsx(context, (column) => commentFor(column.key));
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes as unknown as ArrayBuffer);
  const sheet = workbook.getWorksheet('Import');
  assert.ok(sheet);
  const columns = getImportColumns(context);
  const width = columns.length;
  const headerCells = Array.from({ length: width }, (_, index) => sheet.getRow(1).getCell(index + 1));
  const headers = headerCells.map((cell) => (typeof cell.value === 'string' ? cell.value : ''));
  const rows = [2, 3, 4].map((rowNumber) =>
    Array.from({ length: width }, (_, index) => toImportCell(sheet.getRow(rowNumber).getCell(index + 1).value)),
  );
  return { sheet, columns, headers, rows, headerCells };
}

describe('import sample workbook', () => {
  it('explains every base column in the German texts', () => {
    const help = messages.configuration.import.columnHelp;
    for (const column of BASE_COLUMNS) {
      const [group, name] = column.key.split('.') as ['lender' | 'loan' | 'opening', string];
      const text = (help[group] as Record<string, string>)[name];
      assert.ok(text && text.length > 15, column.key);
    }
    for (const key of ['text', 'integer', 'money', 'percent', 'number', 'date', 'select', 'boolean'] as const) {
      assert.equal(typeof help.additional[key], 'string');
    }
  });

  it('puts a comment on every header and sample rows the import accepts', async () => {
    const context = sampleContext();
    const loaded = await loadSample(context, (key) => `Hilfe:${key}`);
    const mapping = guessColumnMapping(loaded.headers, loaded.columns);

    assert.deepEqual(
      loaded.columns.map((column) => column.key).filter((key) => mapping[key] === undefined),
      [],
    );
    loaded.columns.forEach((column, index) => {
      assert.equal(noteText(loaded.headerCells[index]?.note), `Hilfe:${column.key}`);
    });

    const at = (row: number, header: string) => loaded.rows[row]?.[loaded.headers.indexOf(header)];
    assert.equal(at(0, 'Vorname')?.v, 'Anna');
    assert.equal(at(0, 'Nachname')?.v, 'Beispiel');
    assert.equal(at(0, 'Zinsmethode')?.v, 'ACT/365');
    assert.equal(at(0, 'Kündigungsart')?.v, 'Kündigung');
    assert.equal(at(0, 'Importstichtag')?.v, '31.12.2025');
    assert.equal(at(0, 'Kontostand')?.v, 10320.5);
    assert.equal(at(0, 'Einlagenstand')?.v, 10000);
    assert.equal(at(1, 'Organisation')?.v, 'Beispielverein e.V.');
    assert.equal(at(1, 'Kündigungsart')?.v, 'Enddatum');
    assert.equal(at(1, 'Enddatum')?.v, '30.06.2028');
    assert.equal(at(2, 'Vorname')?.v, 'Ben');
    assert.equal(at(2, 'Laufzeit')?.v, 5);
    assert.equal(at(2, 'Einheit Laufzeit')?.v, 'Jahre');
    assert.equal(at(0, 'Mitgliedsnummer')?.v, 'Beispiel');
    assert.equal(at(0, 'Farbe')?.v, 'Rot');
    assert.equal(at(1, 'Aktiv')?.v, 'nein');

    const full = importContext(context);
    const result = validateImport(
      { headers: loaded.headers, rows: loaded.rows, rowNumbers: [2, 3, 4] },
      {
        file: {},
        format: { decimalSeparator: ',', dateOrder: 'DMY' },
        columns: mapping,
        defaults: getInitialDefaults(full, null),
        valueAssignments: {},
        loanTemplateId: null,
      },
      full,
    );
    assert.deepEqual(
      result.rows.flatMap((row) =>
        row.issues
          .filter((issue) => issue.severity === 'error')
          .map((issue) => ({ row: row.rowNumber, column: issue.column, code: issue.code })),
      ),
      [],
    );
    assert.equal(result.summary.loans, 3);
    assert.equal(result.summary.lenders, 3);
  });

  it('uses an Anlageart rate and the project Zinsmethode', async () => {
    const context = sampleContext({
      deInvestmentActCompliance: true,
      interestMethod: 'E30_360_COMPOUND',
      investmentTypeRates: [1.5],
      lenderAdditionalFields: [],
      loanAdditionalFields: [],
    });
    const loaded = await loadSample(context, (key) => key);
    const at = (header: string) => loaded.rows[0]?.[loaded.headers.indexOf(header)]?.v;
    assert.equal(at('Zinssatz'), 1.5);
    assert.equal(at('Zinsmethode'), '30/360 mit Zinseszins');
    assert.equal(at('Land'), 'Deutschland');

    const full = importContext(context);
    const result = validateImport(
      { headers: loaded.headers, rows: loaded.rows, rowNumbers: [2, 3, 4] },
      {
        file: {},
        format: { decimalSeparator: ',', dateOrder: 'DMY' },
        columns: guessColumnMapping(loaded.headers, loaded.columns),
        defaults: getInitialDefaults(full, null),
        valueAssignments: {},
        loanTemplateId: null,
      },
      full,
    );
    assert.equal(
      result.rows.some((row) => row.issues.some((issue) => issue.severity === 'error')),
      false,
    );
  });
});
