import { DeliveryChannel, DeliveryEvidence, InvestorDeclarationGround } from '@prisma/client';
import { z } from 'zod';
import { createDateSchema } from './common';

/** Bulk entry of Zustellnachweise and Anlegererklärungen for existing Kredite ("nachtragen"). */
export const backfillFormSchema = z
  .object({
    description: z.string().trim().min(1, { message: 'validation.common.required' }).max(500),
    signDateFrom: createDateSchema(true),
    signDateTo: createDateSchema(true),
    offeringId: z.preprocess((val) => (val === '' || val === 'clear' ? null : val), z.string().nullable().optional()),
    withProof: z.coerce.boolean().default(false),
    proofChannel: z.enum(DeliveryChannel).nullable().optional(),
    proofEvidence: z.enum(DeliveryEvidence).nullable().optional(),
    withDeclaration: z.coerce.boolean().default(false),
    declarationGround: z.enum(InvestorDeclarationGround).nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.signDateFrom && data.signDateTo && data.signDateTo < data.signDateFrom) {
      ctx.addIssue({ code: 'custom', message: 'validation.offering.endBeforeStart', path: ['signDateTo'] });
    }
    if (data.withProof && !data.proofChannel) {
      ctx.addIssue({ code: 'custom', message: 'validation.common.required', path: ['proofChannel'] });
    }
    if (data.withProof && !data.proofEvidence) {
      ctx.addIssue({ code: 'custom', message: 'validation.common.required', path: ['proofEvidence'] });
    }
    if (data.withDeclaration && !data.declarationGround) {
      ctx.addIssue({ code: 'custom', message: 'validation.common.required', path: ['declarationGround'] });
    }
    if (!data.withProof && !data.withDeclaration) {
      ctx.addIssue({ code: 'custom', message: 'validation.backfill.nothingSelected', path: ['withProof'] });
    }
  });

export type BackfillFormData = z.infer<typeof backfillFormSchema>;
