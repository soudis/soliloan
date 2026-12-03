import {
  InterestMethod,
  InterestPaymentType,
  Language,
  LenderRequiredField,
  SavingsContractRule,
} from '@prisma/client';
import { z } from 'zod';
import {
  additionalFieldConfigSchema,
  addressSchema,
  bankingSchema,
  contactSchema,
  countryEnum,
  interestMethodEnum,
  interestMethodEnumRequired,
  optionalIntSchema,
  roundedOptionalNumberSchema,
  salutationEnumOptional,
  selectEnumOptional,
  selectEnumRequired,
  validateAddressOptional,
} from './common';
import { loanTerminationSchema, savingsRateTypeEnum, validateTermination } from './loan';

const configurationFormGeneralShape = z.object({
  // General Information
  name: z.string().min(1, { message: 'validation.common.required' }),
  logo: z.string().nullable().optional(),

  // Contact Information
  ...contactSchema.shape,
  website: z.string().nullable().optional(),
  ...addressSchema.shape,

  // Banking Information
  ...bankingSchema.shape,
});

const validateRange =
  (minField: 'minAmount' | 'minInterestRate', maxField: 'maxAmount' | 'maxInterestRate') =>
  (data: Partial<Record<typeof minField | typeof maxField, number | null>>, ctx: z.RefinementCtx) => {
    const min = data[minField];
    const max = data[maxField];
    if (min != null && max != null && min > max) {
      ctx.addIssue({ code: 'custom', message: 'validation.loanTemplate.minAboveMax', path: [maxField] });
    }
  };

export const loanTemplateFormSchema = z
  .object({
    id: z.string().nullable().optional(),
    name: z.string().min(1, { message: 'validation.common.required' }),
    isDefault: z.coerce.boolean().default(false),
    // Termination Information
    ...loanTerminationSchema.shape,
    // Bounds: empty means open; rounded to the precision the loan form shows
    minInterestRate: roundedOptionalNumberSchema(3).optional(),
    maxInterestRate: roundedOptionalNumberSchema(3).optional(),
    minAmount: roundedOptionalNumberSchema(2).optional(),
    maxAmount: roundedOptionalNumberSchema(2).optional(),
    // Interest: empty means free
    interestPaymentType: selectEnumOptional(InterestPaymentType),
    altInterestMethod: interestMethodEnum,
    savingsContractRule: z.enum(SavingsContractRule).default(SavingsContractRule.FREE),
    savingsRateType: savingsRateTypeEnum.nullable().optional(),
    savingsDepositCount: optionalIntSchema,
    configurationId: z.string().min(1, { message: 'validation.common.required' }),
  })
  .superRefine(validateTermination)
  .superRefine(validateRange('minAmount', 'maxAmount'))
  .superRefine(validateRange('minInterestRate', 'maxInterestRate'))
  // A Kreditvorlage that rules out an Ansparvertrag sets no Ansparvertrag details.
  .transform((data) =>
    data.savingsContractRule === SavingsContractRule.EXCLUDED
      ? { ...data, savingsRateType: null, savingsDepositCount: null }
      : data,
  );

export const configurationFormGeneralSchema = configurationFormGeneralShape.superRefine(validateAddressOptional);

export const configurationFormLenderSchema = z.object({
  userLanguage: selectEnumRequired(Language).nullable().optional(),
  lenderRequiredFields: z.array(z.enum(LenderRequiredField)).default([]).optional(),
  lenderSalutation: salutationEnumOptional.nullable().optional(),
  lenderCountry: countryEnum.nullable().optional(),
  lenderAdditionalFields: z.array(additionalFieldConfigSchema).default([]).optional(),
});

export const configurationFormLoanSchema = z.object({
  interestMethod: interestMethodEnumRequired,
  altInterestMethods: z.array(z.enum(InterestMethod)).default([]).optional(),
  loanAdditionalFields: z.array(additionalFieldConfigSchema).default([]).optional(),
});

export const configurationFormLegalSchema = z.object({
  deInvestmentActCompliance: z.coerce.boolean().default(false),
});

export const configurationFormSchema = z.union([
  configurationFormGeneralSchema,
  configurationFormLoanSchema,
  configurationFormLenderSchema,
]);

export type ConfigurationFormGeneralData = z.infer<typeof configurationFormGeneralSchema>;
export type ConfigurationFormLenderData = z.infer<typeof configurationFormLenderSchema>;
export type ConfigurationFormLoanData = z.infer<typeof configurationFormLoanSchema>;
export type ConfigurationFormLegalData = z.infer<typeof configurationFormLegalSchema>;
export type LoanTemplateFormData = z.infer<typeof loanTemplateFormSchema>;

export type ConfigurationFormData = z.infer<typeof configurationFormSchema>;
