import 'server-only';

import { Entity, Operation } from '@prisma/client';
import { createAuditEntry, getFileContext, getLenderContext, getLoanContext } from '@/lib/audit-trail';
import { db } from '@/lib/db';
import { createThumbnail, MAX_UPLOAD_BYTES } from '@/lib/utils/file';
import { sniffMimeType, UNKNOWN_FILE_MIME } from '@/lib/utils/mime';

/**
 * Attaches a scan of the Empfangsbestätigung to a Zustellnachweis. The scan is kept as a file of
 * the Kredit; a scan attached earlier stays among the Kredit's files.
 */
export async function attachProofScanUnsafe({
  loanId,
  proofId,
  name,
  base64Data,
  userId,
}: {
  loanId: string;
  proofId: string;
  name: string;
  base64Data: string;
  userId: string;
}) {
  const proof = await db.proofOfDelivery.findFirst({
    where: { id: proofId, loanId },
    include: { loan: { include: { lender: true } } },
  });
  if (!proof) throw new Error('error.informationPackage.notFound');

  const binaryData = Buffer.from(base64Data, 'base64');
  if (binaryData.byteLength > MAX_UPLOAD_BYTES) throw new Error('error.file.tooLarge');
  const mimeType = sniffMimeType(binaryData) ?? UNKNOWN_FILE_MIME;

  const { loan } = proof;
  const file = await db.file.create({
    data: {
      name,
      mimeType,
      data: new Uint8Array(binaryData),
      thumbnail: await createThumbnail(binaryData, mimeType),
      public: false,
      lender: { connect: { id: loan.lenderId } },
      loan: { connect: { id: loan.id } },
      createdBy: { connect: { id: userId } },
    },
  });
  await db.proofOfDelivery.update({ where: { id: proof.id }, data: { fileId: file.id } });

  const context = { ...getLenderContext(loan.lender), ...getLoanContext(loan) };
  await createAuditEntry(db, {
    entity: Entity.file,
    operation: Operation.CREATE,
    primaryKey: file.id,
    before: {},
    after: {
      name: file.name,
      mimeType: file.mimeType,
      public: file.public,
      lenderId: file.lenderId,
      loanId: file.loanId,
    },
    context: { ...context, ...getFileContext(file) },
    projectId: loan.lender.projectId,
  });
  await createAuditEntry(db, {
    entity: Entity.proof_of_delivery,
    operation: Operation.UPDATE,
    primaryKey: proof.id,
    before: { fileId: proof.fileId },
    after: { fileId: file.id },
    context,
    projectId: loan.lender.projectId,
  });

  return { fileId: file.id, name: file.name, lenderId: loan.lenderId };
}
