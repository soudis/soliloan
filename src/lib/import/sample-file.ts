import ExcelJS from 'exceljs';

import { type AdditionalFieldConfig, AdditionalFieldType, AdditionalNumberFormat } from '@/lib/schemas/common';
import { normalizeLoanInterestRate } from '@/lib/schemas/investment-type';

import { getImportColumns, type ImportSystemColumn } from './system-columns';
import type { ImportContext } from './types';

export const IMPORT_SAMPLE_FILENAME = 'Import-Beispiel.xlsx';

export const IMPORT_SAMPLE_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export type ImportSampleContext = Pick<
  ImportContext,
  | 'interestMethod'
  | 'lenderSalutation'
  | 'lenderCountry'
  | 'deInvestmentActCompliance'
  | 'investmentTypeRates'
  | 'lenderAdditionalFields'
  | 'loanAdditionalFields'
  | 'today'
>;

type SampleValue = string | number | null;

/** Year of `today` (`yyyy-mm-dd`). Falls back to a fixed year when the string is not a date. */
function sampleYear(today: string): number {
  const year = Number(today.slice(0, 4));
  return year >= 1900 && year <= 9999 ? year : 2026;
}

/** A rate the project can import: an Anlageart rate when German lenders need one, otherwise 2 %. */
function sampleInterestRate(context: ImportSampleContext): number {
  const [rate] = context.investmentTypeRates;
  if (context.deInvestmentActCompliance && rate !== undefined) return normalizeLoanInterestRate(rate);
  return 2;
}

/** The label a file should contain: the first name that is not the canonical code. */
function fileLabel(column: ImportSystemColumn, canonical: string): string {
  const labels = column.options?.[canonical];
  if (!labels) return canonical;
  return labels.find((label) => label !== canonical) ?? canonical;
}

/** Header that the import recognises on its own: the German column name, or the additional field's name. */
function sampleHeader(column: ImportSystemColumn): string {
  if (column.additionalField) return column.additionalField.config.name;
  return column.synonyms[1] ?? column.synonyms[0] ?? column.key;
}

function additionalSample(config: AdditionalFieldConfig, rowIndex: number): SampleValue {
  switch (config.type) {
    case AdditionalFieldType.TEXT:
      return 'Beispiel';
    case AdditionalFieldType.NUMBER:
      if (config.numberFormat === AdditionalNumberFormat.INTEGER) return 3;
      if (config.numberFormat === AdditionalNumberFormat.MONEY) return 150;
      if (config.numberFormat === AdditionalNumberFormat.PERCENT) return 10;
      return 1.5;
    case AdditionalFieldType.DATE:
      return '15.01.2024';
    case AdditionalFieldType.SELECT:
      return config.selectOptions[0] ?? null;
    case AdditionalFieldType.BOOLEAN:
      return rowIndex === 1 ? 'nein' : 'ja';
    default:
      return null;
  }
}

/** Three Kredite: a person with Kündigung, an organisation with Enddatum, a person with Laufzeit. */
function sampleRows(context: ImportSampleContext): Record<string, SampleValue>[] {
  const year = sampleYear(context.today);
  const rate = sampleInterestRate(context);
  const country = context.lenderCountry ?? 'DE';
  const salutation = context.lenderSalutation ?? 'FORMAL';
  const method = context.interestMethod;
  const cutOff = `31.12.${year - 1}`;
  const shared = {
    'lender.salutation': salutation,
    'lender.country': country,
    'loan.interestRate': rate,
    'loan.interestMethod': method,
    'loan.contractStatus': 'COMPLETED',
    'opening.importstichtag': cutOff,
  };
  return [
    {
      ...shared,
      'lender.lenderNumber': 101,
      'lender.type': 'PERSON',
      'lender.titlePrefix': 'Dr.',
      'lender.firstName': 'Anna',
      'lender.lastName': 'Beispiel',
      'lender.titleSuffix': null,
      'lender.organisationName': null,
      'lender.email': 'anna.beispiel@example.org',
      'lender.telNo': '+49 30 1234567',
      'lender.street': 'Musterstraße 1',
      'lender.addon': null,
      'lender.zip': '10115',
      'lender.place': 'Berlin',
      'lender.iban': 'DE89370400440532013000',
      'lender.bic': 'COBADEFFXXX',
      'lender.notificationType': 'EMAIL',
      'lender.note': 'Beispielnotiz zur Kreditgeber*in',
      'loan.loanNumber': 1001,
      'loan.signDate': `15.01.${year - 1}`,
      'loan.amount': 10000,
      'loan.interestPaymentType': 'YEARLY',
      'loan.terminationType': 'TERMINATION',
      'loan.terminationDate': `15.11.${year - 1}`,
      'loan.terminationPeriod': 6,
      'loan.terminationPeriodType': 'MONTHS',
      'loan.endDate': null,
      'loan.duration': null,
      'loan.durationType': null,
      'loan.note': 'Beispielnotiz zum Kredit',
      'opening.kontostand': 10320.5,
      'opening.einlagenstand': 10000,
    },
    {
      ...shared,
      'lender.lenderNumber': 102,
      'lender.type': 'ORGANISATION',
      'lender.titlePrefix': null,
      'lender.firstName': null,
      'lender.lastName': null,
      'lender.titleSuffix': null,
      'lender.organisationName': 'Beispielverein e.V.',
      'lender.email': 'vorstand@example.org',
      'lender.telNo': '+49 89 9876543',
      'lender.street': 'Vereinsweg 4',
      'lender.addon': 'c/o Vorstand',
      'lender.zip': '80331',
      'lender.place': 'München',
      'lender.iban': null,
      'lender.bic': null,
      'lender.notificationType': 'POST',
      'lender.note': null,
      'loan.loanNumber': 1002,
      'loan.signDate': `15.06.${year - 2}`,
      'loan.amount': 5000,
      'loan.interestPaymentType': 'END',
      'loan.terminationType': 'ENDDATE',
      'loan.terminationDate': null,
      'loan.terminationPeriod': null,
      'loan.terminationPeriodType': null,
      'loan.endDate': `30.06.${year + 2}`,
      'loan.duration': null,
      'loan.durationType': null,
      'loan.note': null,
      'opening.kontostand': 5000,
      'opening.einlagenstand': 5000,
    },
    {
      ...shared,
      'lender.lenderNumber': 103,
      'lender.type': 'PERSON',
      'lender.titlePrefix': null,
      'lender.firstName': 'Ben',
      'lender.lastName': 'Beispiel',
      'lender.titleSuffix': 'M.A.',
      'lender.organisationName': null,
      'lender.email': 'ben.beispiel@example.org',
      'lender.telNo': null,
      'lender.street': 'Gartenweg 9',
      'lender.addon': null,
      'lender.zip': '50667',
      'lender.place': 'Köln',
      'lender.iban': null,
      'lender.bic': null,
      'lender.notificationType': 'ONLINE',
      'lender.note': null,
      'loan.loanNumber': 1003,
      'loan.signDate': `20.03.${year - 3}`,
      'loan.amount': 2500,
      'loan.interestPaymentType': 'YEARLY',
      'loan.terminationType': 'DURATION',
      'loan.terminationDate': null,
      'loan.terminationPeriod': null,
      'loan.terminationPeriodType': null,
      'loan.endDate': null,
      'loan.duration': 5,
      'loan.durationType': 'YEARS',
      'loan.note': null,
      'opening.kontostand': 2600,
      'opening.einlagenstand': 2500,
    },
  ];
}

function sampleCell(column: ImportSystemColumn, row: Record<string, SampleValue>, rowIndex: number): SampleValue {
  if (column.additionalField) return additionalSample(column.additionalField.config, rowIndex);
  const raw = row[column.key];
  if (raw == null || raw === '') return null;
  if (column.kind === 'choice' && typeof raw === 'string') return fileLabel(column, raw);
  return raw;
}

function columnWidth(column: ImportSystemColumn, header: string): number {
  const minimum = column.kind === 'money' || column.kind === 'date' ? 16 : 12;
  return Math.min(36, Math.max(minimum, header.length + 2));
}

function numberFormat(column: ImportSystemColumn): string | undefined {
  if (column.kind === 'money') return '#,##0.00';
  if (column.kind === 'percent' || column.kind === 'number') return '0.00';
  if (column.kind === 'int') return '0';
  return undefined;
}

/**
 * An .xlsx with one row per sample Kredit. The first row is the header; each header cell carries the comment
 * `commentFor` returns, shown in Excel as a note on that column.
 */
export async function importSampleXlsx(
  context: ImportSampleContext,
  commentFor: (column: ImportSystemColumn) => string,
): Promise<Uint8Array> {
  const columns = getImportColumns(context);
  const rows = sampleRows(context);
  const headers = columns.map(sampleHeader);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Soliloan';
  workbook.title = 'Import-Beispiel';
  const sheet = workbook.addWorksheet('Import');
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.addRow(headers);

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.alignment = { vertical: 'middle' };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F4F5' } };

  columns.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1);
    const comment = commentFor(column).trim() || headers[index] || column.key;
    cell.note = { texts: [{ text: comment }] };
    const excelColumn = sheet.getColumn(index + 1);
    excelColumn.width = columnWidth(column, headers[index] ?? '');
    const format = numberFormat(column);
    if (format) excelColumn.numFmt = format;
  });

  rows.forEach((row, rowIndex) => {
    sheet.addRow(columns.map((column) => sampleCell(column, row, rowIndex)));
  });

  if (columns.length > 0) {
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}
