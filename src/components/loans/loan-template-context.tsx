'use client';

import type { LoanTemplate } from '@prisma/client';
import { LockKeyhole } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { type UseFormReturn, useFormContext } from 'react-hook-form';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  checkLoanTerms,
  type LoanTerms,
  type LoanTermsField,
  loanTemplatePreset,
  lockedLoanFields,
} from '@/lib/loan-templates/loan-template-rules';
import type { LoanFormClientData } from '@/lib/schemas/loan';
import { formatNumber } from '@/lib/utils';

/** An interest rate as the loan form shows it: up to three decimals. */
export const formatInterestRate = (value: number | null | undefined) => formatNumber(value, 0, 3);

/** The preset of a Kreditvorlage as loan form values (amounts as formatted strings). */
export function loanTemplateFormValues(template: LoanTemplate): Partial<LoanFormClientData> {
  const { amount, interestRate, savingsDepositCount, ...rest } = loanTemplatePreset(template);
  return {
    ...rest,
    ...(amount !== undefined && { amount: formatNumber(amount) }),
    ...(interestRate !== undefined && { interestRate: formatInterestRate(interestRate) }),
    ...(savingsDepositCount !== undefined && { savingsDepositCount: savingsDepositCount ?? '' }),
  };
}

/** Sets loan form values one by one, so watchers see each change. */
function setLoanFormValues(form: UseFormReturn<LoanFormClientData>, values: Partial<LoanFormClientData>) {
  for (const field of Object.keys(values) as (keyof LoanFormClientData)[]) {
    form.setValue(field, values[field], { shouldDirty: true });
  }
}

export type LoanTemplateSelection = { templateId: string | null; active: boolean };

/**
 * Where the loan form starts: on create with the default Kreditvorlage, applied. On edit with the
 * Kredit's own Kreditvorlage, applied only while the Kredit still fits it (ADR 0016).
 */
export function initialLoanTemplateSelection(
  templates: LoanTemplate[],
  initialData: (Partial<LoanTerms> & { id?: string; loanTemplateId?: string | null }) | undefined,
): LoanTemplateSelection {
  if (!initialData?.id) {
    const defaultTemplate = templates.find((template) => template.isDefault);
    return { templateId: defaultTemplate?.id ?? null, active: !!defaultTemplate };
  }
  const template = templates.find((candidate) => candidate.id === initialData.loanTemplateId);
  if (!template) return { templateId: null, active: false };
  return { templateId: template.id, active: checkLoanTerms(initialData as LoanTerms, template).length === 0 };
}

type LoanTemplateContextValue = {
  templates: LoanTemplate[];
  template: LoanTemplate | null;
  /** Locks and checks apply. */
  active: boolean;
  /** A Kreditvorlage is selected but the Kredit no longer fits it. */
  differs: boolean;
  isLocked: (field: LoanTermsField) => boolean;
  selectTemplate: (templateId: string | null) => void;
};

const LoanTemplateContext = createContext<LoanTemplateContextValue | null>(null);

/**
 * Kreditvorlage selection of the loan form. `activeTemplateRef` holds the applied Kreditvorlage,
 * so the form schema can check against it at validation time; the caller creates it with the
 * initially applied one.
 */
function useLoanTemplateSelection(
  form: UseFormReturn<LoanFormClientData>,
  templates: LoanTemplate[],
  initial: LoanTemplateSelection,
  activeTemplateRef: RefObject<LoanTemplate | null>,
) {
  const [selection, setSelection] = useState(initial);
  const template = templates.find((candidate) => candidate.id === selection.templateId) ?? null;
  const activeTemplate = selection.active ? template : null;

  const selectTemplate = useCallback(
    (templateId: string | null) => {
      const next = templates.find((candidate) => candidate.id === templateId) ?? null;
      activeTemplateRef.current = next;
      form.setValue('loanTemplateId', next?.id ?? null, { shouldDirty: true });
      setSelection({ templateId: next?.id ?? null, active: !!next });
      if (!next) return; // "Individuell" keeps the current values

      setLoanFormValues(form, loanTemplateFormValues(next));
      if (form.formState.isSubmitted) void form.trigger();
    },
    [activeTemplateRef, form, templates],
  );

  // A Kredit edited while it fits its Kreditvorlage may not be an Ansparvertrag yet, so the form
  // lacks the Ansparvertrag details the Kreditvorlage fixes. Copy them in when it becomes one.
  const isSavingsContract = form.watch('isSavingsContract');
  useEffect(() => {
    if (!isSavingsContract || !activeTemplate) return;
    const { savingsRateType, savingsDepositCount } = loanTemplateFormValues(activeTemplate);
    const missing: Partial<LoanFormClientData> = {
      ...(savingsRateType !== undefined &&
        form.getValues('savingsRateType') !== savingsRateType && { savingsRateType }),
      ...(savingsDepositCount !== undefined &&
        form.getValues('savingsDepositCount') !== savingsDepositCount && { savingsDepositCount }),
    };
    setLoanFormValues(form, missing);
  }, [activeTemplate, form, isSavingsContract]);

  const value = useMemo<LoanTemplateContextValue>(() => {
    const locked = activeTemplate ? lockedLoanFields(activeTemplate) : new Set<LoanTermsField>();
    return {
      templates,
      template,
      active: !!activeTemplate,
      differs: !!template && !selection.active,
      isLocked: (field) => locked.has(field),
      selectTemplate,
    };
  }, [activeTemplate, selectTemplate, selection.active, template, templates]);

  return value;
}

type LoanTemplateProviderProps = {
  templates: LoanTemplate[];
  initial: LoanTemplateSelection;
  activeTemplateRef: RefObject<LoanTemplate | null>;
  children: ReactNode;
};

/** Kreditvorlage state for the loan form around it. */
export function LoanTemplateProvider({ templates, initial, activeTemplateRef, children }: LoanTemplateProviderProps) {
  const form = useFormContext<LoanFormClientData>();
  const value = useLoanTemplateSelection(form, templates, initial, activeTemplateRef);
  return <LoanTemplateContext.Provider value={value}>{children}</LoanTemplateContext.Provider>;
}

const NO_TEMPLATE: LoanTemplateContextValue = {
  templates: [],
  template: null,
  active: false,
  differs: false,
  isLocked: () => false,
  selectTemplate: () => undefined,
};

/** Kreditvorlage state of the surrounding loan form; outside one, nothing is locked. */
export function useLoanTemplate() {
  return useContext(LoanTemplateContext) ?? NO_TEMPLATE;
}

/** A field label with a lock icon while the Kreditvorlage fixes the field. */
export function LockedLabel({ children, locked }: { children: ReactNode; locked: boolean }) {
  const t = useTranslations('dashboard.loans.new.form');
  if (!locked) return children;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{children}</span>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <LockKeyhole className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={t('loanTemplateLocked')} />
          </TooltipTrigger>
          <TooltipContent>{t('loanTemplateLocked')}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </span>
  );
}
