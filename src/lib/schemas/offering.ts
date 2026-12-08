import { DeliveryEvidence, InvestorDeclarationForm, OfferingRegime } from '@prisma/client';
import { z } from 'zod';
import {
  createDateSchema,
  createNumberSchemaRequired,
  roundedOptionalNumberSchema,
  selectEnumRequired,
} from './common';

/** Emission (AltFG) */
export const offeringFormSchema = z
  .object({
    name: z.string().trim().min(1, { message: 'validation.common.required' }),
    offerStart: createDateSchema(true),
    offerEnd: createDateSchema(false),
    minimumAmount: roundedOptionalNumberSchema(2).optional(),
    maximumAmount: createNumberSchemaRequired(0.01),
    regime: selectEnumRequired(OfferingRegime),
    isPreferred: z.coerce.boolean().default(false),
    loanPurpose: z.string().trim().max(2000, { message: 'validation.common.tooLong' }).optional().nullable(),
    /** On save, Kredite of this Emission signed outside its Angebotszeitraum move to the matching Emission. */
    reassignLoansOutside: z.coerce.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.offerStart && data.offerEnd && data.offerEnd < data.offerStart) {
      ctx.addIssue({ code: 'custom', message: 'validation.offering.endBeforeStart', path: ['offerEnd'] });
    }
    if (data.minimumAmount != null && data.minimumAmount > data.maximumAmount) {
      ctx.addIssue({ code: 'custom', message: 'validation.offering.minimumAboveMaximum', path: ['minimumAmount'] });
    }
  });

export type OfferingFormData = z.infer<typeof offeringFormSchema>;

export type OfferingFormClientData = {
  name: string;
  offerStart: Date | '' | null;
  offerEnd: Date | '' | null;
  minimumAmount: string;
  maximumAmount: string;
  regime: OfferingRegime;
  isPreferred: boolean;
  loanPurpose: string;
  reassignLoansOutside: boolean;
};

/** A reason the user gives to save despite an AltFG block; logged in the audit log. */
export const overrideReasonSchema = z.string().trim().max(1000).nullable().optional();

export const altfgComplianceSettingsSchema = z.object({
  altfgCompliance: z.coerce.boolean(),
  altfgComplianceFrom: createDateSchema(false),
  altfgDefaultEvidence: z.enum(DeliveryEvidence).nullable().optional(),
  altfgDefaultDeclarationForm: z.enum(InvestorDeclarationForm).nullable().optional(),
});

export type AltfgComplianceSettingsData = z.infer<typeof altfgComplianceSettingsSchema>;
