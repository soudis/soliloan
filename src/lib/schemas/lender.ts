import { LenderType, NotificationType } from '@prisma/client';
import { z } from 'zod';

import {
  additionalFieldValuesSchema,
  addressSchema,
  bankingSchema,
  contactSchema,
  countryEnumRequired,
  optionalIntSchema,
  salutationEnumRequired,
  selectEnumRequired,
} from './common';

// Define the lender form schema based on the Prisma model
export const lenderFormSchema = z
  .object({
    // General Information
    lenderNumber: optionalIntSchema,
    type: selectEnumRequired(LenderType),
    salutation: salutationEnumRequired,
    firstName: z.string().nullable().optional(),
    lastName: z.string().nullable().optional(),
    organisationName: z.string().nullable().optional(),
    titlePrefix: z.string().nullable().optional(),
    titleSuffix: z.string().nullable().optional(),

    // Contact Information
    ...contactSchema.shape,
    ...addressSchema.shape,
    country: countryEnumRequired,

    // Banking Information
    ...bankingSchema.shape,

    // Notification
    notificationType: selectEnumRequired(NotificationType),

    // Verbraucher*in (AltFG § 3a): only shown in AltFG projects
    isConsumer: z.coerce.boolean().default(true),

    // Additional Information
    additionalFields: additionalFieldValuesSchema.default({}).optional().nullable(),
    // Project ID (required for API)
    projectId: z.string(),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'PERSON') {
      if (!data.firstName) {
        ctx.addIssue({
          code: 'custom',
          message: 'validation.common.required',
          path: ['firstName'],
        });
      }
      if (!data.lastName) {
        ctx.addIssue({
          code: 'custom',
          message: 'validation.common.required',
          path: ['lastName'],
        });
      }
    } else if (data.type === 'ORGANISATION') {
      if (!data.organisationName) {
        ctx.addIssue({
          code: 'custom',
          message: 'validation.common.required',
          path: ['organisationName'],
        });
      }
    }
  });

export type LenderFormData = z.infer<typeof lenderFormSchema>;
