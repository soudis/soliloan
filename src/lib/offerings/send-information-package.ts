import 'server-only';

import { DeliveryChannel, DeliveryEvidence, InformationPackageFileKind } from '@prisma/client';
import { db } from '@/lib/db';
import { renderSystemTemplateEmailContent, sendRawEmail } from '@/lib/email';
import { versionValidOn } from '@/lib/information-packages/version-state';
import { getTemplateData } from '@/lib/templates/template-data';
import { formatDateLong, formatDateShort } from '@/lib/utils';
import { createProofOfDeliveryUnsafe } from './loan-altfg';

/** The documents of the Infopaket itself; the Prüfvermerk and the VKI proof stay internal. */
const SENT_FILE_KINDS: InformationPackageFileKind[] = [
  InformationPackageFileKind.INFORMATION_SHEET,
  InformationPackageFileKind.ANNUAL_FINANCIAL_STATEMENT,
  InformationPackageFileKind.BUSINESS_PLAN,
  InformationPackageFileKind.CONTRACT_TERMS,
  InformationPackageFileKind.OTHER,
];
const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
/** System email template (dataset LOAN) that accompanies the Infopaket. */
const INFORMATION_PACKAGE_EMAIL_KEY = 'information-package-email';

/**
 * Emails the Infopaket-Version valid today to the Kreditgeber*in of a Kredit and records the
 * Zustellnachweis (channel E-Mail, sent now). The app's send record is the evidence.
 */
export async function sendInformationPackageUnsafe({
  projectId,
  loanId,
  userId,
}: {
  projectId: string;
  loanId: string;
  userId: string;
}) {
  const loan = await db.loan.findFirst({
    where: { id: loanId, lender: { projectId } },
    include: {
      lender: true,
      offering: { include: { packageVersions: { select: { id: true, number: true, validFrom: true } } } },
    },
  });
  if (!loan) throw new Error('error.loan.notFound');
  const email = loan.lender.email?.trim();
  if (!email) throw new Error('error.lender.noEmailForTemplate');
  if (!loan.offering) throw new Error('error.informationPackage.noOffering');

  const now = new Date();
  const version = versionValidOn(loan.offering.packageVersions, now);
  if (!version) throw new Error('error.informationPackage.noValidVersion');

  const files = await db.informationPackageFile.findMany({
    where: { versionId: version.id, kind: { in: SENT_FILE_KINDS } },
    orderBy: { kind: 'asc' },
    select: { name: true, mimeType: true, data: true },
  });
  if (files.length === 0) throw new Error('error.informationPackage.noFiles');
  const totalBytes = files.reduce((sum, file) => sum + file.data.byteLength, 0);
  if (totalBytes > MAX_ATTACHMENT_BYTES) throw new Error('error.informationPackage.tooLarge');

  // The email names the version it sends (valid today), not the one valid on the signing date.
  const templateData = await getTemplateData('LOAN', loan.id, 'de', projectId);
  const templateLoan = (templateData?.loan as Record<string, unknown> | undefined) ?? {};
  const content = await renderSystemTemplateEmailContent({
    systemKey: INFORMATION_PACKAGE_EMAIL_KEY,
    projectId,
    templateRecordId: loan.id,
    additionalMergeData: {
      loan: {
        ...templateLoan,
        informationPackage: {
          versionNumber: String(version.number),
          validFrom: formatDateShort(version.validFrom, 'de'),
          validFromLong: formatDateLong(version.validFrom, 'de'),
        },
      },
    },
    fallbackSubject: `Infopaket ${loan.offering.name}`,
  });
  if (!content) throw new Error('error.informationPackage.emailTemplateMissing');

  await sendRawEmail(email, content.subject, content.html, {
    attachments: files.map((file) => ({
      filename: file.name,
      content: Buffer.from(file.data),
      contentType: file.mimeType,
    })),
  });

  const proof = await createProofOfDeliveryUnsafe({
    loan,
    proof: { versionId: version.id, deliveredAt: now, channel: DeliveryChannel.EMAIL, evidence: DeliveryEvidence.NONE },
    userId,
  });
  return { proofId: proof.id, versionNumber: version.number, to: email };
}
