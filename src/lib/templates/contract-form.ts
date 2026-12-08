import type { DurationType, InterestMethod, InterestPaymentType, TerminationType } from '@prisma/client';

import { formatCurrency, formatDateLong, formatDateShort, formatPercentage } from '@/lib/utils';
import { interestPaymentTypeLabel } from './interest-payment-type-label';
import { periodText, usesCompoundInterest } from './merge-field-text';
import { FIELD_TYPES } from './merge-tags';
import { matchesTemplateCondition, parseTemplateCondition } from './template-condition';

/**
 * A contract printed as a form (Vertragsformular, Blankovertrag) carries which merge tags have no value yet,
 * so the PDF shows them as fillable fields, and hints such as the range a Kreditvorlage allows.
 */
export type ContractFormContext = {
  /** Merge tags without a value, e.g. `loan.amount`; a Bedingung on one of them prints every variant to tick. */
  unknownFields: string[];
  /** Hint per merge tag, shown under its Formularfeld, e.g. "500,00 € bis 50.000,00 €". */
  hints: Record<string, string>;
};

const CONTRACT_FORM_KEY = '__contractForm';

/**
 * What a form print is: the Kreditvertrag (any LOAN document with Formularfelder), or one of the AltFG
 * documents a project hands out separately when its settings say so.
 */
export const CONTRACT_FORM_KINDS = ['contract', 'receipt', 'declaration'] as const;
export type ContractFormKind = (typeof CONTRACT_FORM_KINDS)[number];

const SEPARATE_DOCUMENT_KEYS: Record<Exclude<ContractFormKind, 'contract'>, string> = {
  receipt: 'information-package-receipt',
  declaration: 'investor-declaration-altfg',
};

/** The kind of form print a template (or a project's copy of a system template) is for. */
export function contractFormKindOf(systemKey: string | null | undefined): ContractFormKind {
  if (systemKey === SEPARATE_DOCUMENT_KEYS.receipt) return 'receipt';
  if (systemKey === SEPARATE_DOCUMENT_KEYS.declaration) return 'declaration';
  return 'contract';
}

/** What an unknown merge tag prints inside running text, so it can be filled in by hand. */
export const BLANK_LINE = '_______________';

export function withContractForm<T extends Record<string, unknown>>(data: T, form: ContractFormContext): T {
  return { ...data, [CONTRACT_FORM_KEY]: form };
}

export function readContractForm(data: Record<string, unknown> | null | undefined): ContractFormContext | null {
  const form = data?.[CONTRACT_FORM_KEY];
  if (!form || typeof form !== 'object') return null;
  const record = form as Partial<ContractFormContext>;
  return {
    unknownFields: Array.isArray(record.unknownFields) ? record.unknownFields : [],
    hints: record.hints && typeof record.hints === 'object' ? record.hints : {},
  };
}

/**
 * A block whose Bedingung reads a merge tag without a value, while its Regeln on known values match: the
 * form prints it with a checkbox to tick. A failing Regel on a known value still hides the block.
 */
export function isContractFormVariant(
  showIf: unknown,
  form: ContractFormContext | null,
  raw: Record<string, unknown>,
): boolean {
  if (!form) return false;
  const rules = parseTemplateCondition(showIf);
  const unknown = rules.filter((rule) => form.unknownFields.includes(rule.field));
  const known = rules.filter((rule) => !form.unknownFields.includes(rule.field));
  return unknown.length > 0 && matchesTemplateCondition(known, raw);
}

/** Every merge tag of a scope (`loan`, `lender`) as a blank line, nested like the merge data. */
export function blankScope(scope: 'loan' | 'lender'): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const tag of Object.keys(FIELD_TYPES)) {
    const [head, ...path] = tag.split('.');
    if (head !== scope || path.length === 0) continue;
    let target = result;
    for (const part of path.slice(0, -1)) {
      if (!target[part] || typeof target[part] !== 'object') target[part] = {};
      target = target[part] as Record<string, unknown>;
    }
    target[path[path.length - 1]] = BLANK_LINE;
  }
  return result;
}

/** The merge tags of a scope, e.g. all `lender.*` tags. */
export function scopeTags(scope: 'loan' | 'lender'): string[] {
  return Object.keys(FIELD_TYPES).filter((tag) => tag.startsWith(`${scope}.`));
}

/** The project's Zinsmethode and the alternatives a Kredit may pick. */
export type ProjectInterestMethods = {
  interestMethod: InterestMethod | null;
  altInterestMethods: InterestMethod[];
};

export type LoanTemplateTerms = {
  terminationType: TerminationType;
  terminationPeriod: number | null;
  terminationPeriodType: DurationType | null;
  duration: number | null;
  durationType: DurationType | null;
  endDate: Date | null;
  minInterestRate: number | null;
  maxInterestRate: number | null;
  minAmount: number | null;
  maxAmount: number | null;
  interestPaymentType: InterestPaymentType | null;
  altInterestMethod: InterestMethod | null;
};

function rangeHint(min: number | null, max: number | null, format: (value: number) => string) {
  if (min != null && max != null) return `${format(min)} bis ${format(max)}`;
  if (min != null) return `ab ${format(min)}`;
  if (max != null) return `bis ${format(max)}`;
  return '';
}

/**
 * The `loan.*` values a form print takes from a Kreditvorlage: fixed terms are printed, ranges stay fillable
 * with the range as hint, and a range whose ends are the same counts as fixed. Compounding is known when the
 * Kreditvorlage fixes the Zinsmethode or every Zinsmethode the Kredit may pick compounds alike.
 */
export function loanTemplateFormValues(
  terms: LoanTemplateTerms | null,
  interestMethods: ProjectInterestMethods,
  locale: string,
) {
  const display: Record<string, string> = {};
  const raw: Record<string, unknown> = {};
  const hints: Record<string, string> = {};
  const unknownFields = new Set<string>(['loan.amount', 'loan.interestRate']);

  const compounding = new Set(
    (terms?.altInterestMethod
      ? [terms.altInterestMethod]
      : [interestMethods.interestMethod, ...interestMethods.altInterestMethods]
    ).map((method) => usesCompoundInterest(method, interestMethods.interestMethod)),
  );
  if (compounding.size === 1) {
    raw.compoundInterest = [...compounding][0];
    display.compoundInterest = raw.compoundInterest ? 'Ja' : 'Nein';
  } else {
    // The Kredit may still pick a Zinsmethode that compounds differently.
    unknownFields.add('loan.compoundInterest');
  }

  if (!terms) {
    for (const tag of [
      'loan.terminationType',
      'loan.terminationPeriodText',
      'loan.durationText',
      'loan.interestPaymentType',
      'loan.endDate',
      'loan.repayDate',
    ]) {
      unknownFields.add(tag);
    }
    return { display, raw, hints, unknownFields: [...unknownFields] };
  }

  raw.terminationType = terms.terminationType;
  display.terminationType = terms.terminationType;
  const periodOf = (type: TerminationType, tag: string, period: number | null, unit: DurationType | null) => {
    if (terms.terminationType !== type) return '';
    const text = periodText(period, unit);
    if (text) return text;
    unknownFields.add(tag);
    return BLANK_LINE;
  };
  display.terminationPeriodText = periodOf(
    'TERMINATION',
    'loan.terminationPeriodText',
    terms.terminationPeriod,
    terms.terminationPeriodType,
  );
  display.durationText = periodOf('DURATION', 'loan.durationText', terms.duration, terms.durationType);
  if (terms.terminationType === 'ENDDATE' && terms.endDate) {
    display.endDate = formatDateShort(terms.endDate, locale);
    display.endDateLong = formatDateLong(terms.endDate, locale);
    display.repayDate = display.endDate;
    display.repayDateLong = display.endDateLong;
    raw.endDate = terms.endDate;
  }

  if (terms.interestPaymentType) {
    raw.interestPaymentType = terms.interestPaymentType;
    display.interestPaymentType = interestPaymentTypeLabel(terms.interestPaymentType);
  } else {
    unknownFields.add('loan.interestPaymentType');
  }

  const fixedOrHint = (
    tag: 'amount' | 'interestRate',
    min: number | null,
    max: number | null,
    format: (value: number) => string,
  ) => {
    if (min != null && max != null && min === max) {
      unknownFields.delete(`loan.${tag}`);
      display[tag] = format(min);
      raw[tag] = min;
      return;
    }
    const hint = rangeHint(min, max, format);
    if (hint) hints[`loan.${tag}`] = hint;
  };
  fixedOrHint('amount', terms.minAmount, terms.maxAmount, (value) => formatCurrency(value, locale));
  fixedOrHint('interestRate', terms.minInterestRate, terms.maxInterestRate, (value) => formatPercentage(value, locale));

  return { display, raw, hints, unknownFields: [...unknownFields] };
}
