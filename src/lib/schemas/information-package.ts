import { InformationPackageFileKind } from '@prisma/client';
import { z } from 'zod';
import { createDateSchema } from './common';

/** Infopaket-Version: change summary, Prüfvermerk and VKI submission. */
export const informationPackageVersionFormSchema = z.object({
  changeSummary: z.string().trim().max(2000).nullable().optional(),
  auditorName: z.string().trim().max(200).nullable().optional(),
  auditorFunction: z.string().trim().max(200).nullable().optional(),
  auditorAddress: z.string().trim().max(500).nullable().optional(),
  auditedAt: createDateSchema(false),
  vkiSentAt: createDateSchema(false),
});

export type InformationPackageVersionFormData = z.infer<typeof informationPackageVersionFormSchema>;

export const informationPackageFileKindSchema = z.enum(InformationPackageFileKind);
