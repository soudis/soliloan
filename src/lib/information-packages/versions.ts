import 'server-only';

import { Entity, type InformationPackageVersion, InformationPackageFileKind, Operation } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import {
  createAuditEntry,
  getChangedFields,
  getInformationPackageVersionContext,
  pickWrittenFields,
  removeNullFields,
} from '@/lib/audit-trail';
import { invalidateDashboardWidgetResultsCache } from '@/lib/dashboard/widget-results-cache';
import { db } from '@/lib/db';
import { requireAltfgComplianceUnsafe } from '@/lib/offerings/offering-access';
import type { InformationPackageVersionFormData } from '@/lib/schemas/information-package';
import { MAX_UPLOAD_BYTES } from '@/lib/utils/file';
import { sniffMimeType, UNKNOWN_FILE_MIME } from '@/lib/utils/mime';
import { hasAuditConfirmation, isVersionFrozen } from './version-state';

/** Fields and files that may still change after "gültig ab": the VKI submission is a record of sending. */
const EDITABLE_WHEN_FROZEN_FILE_KINDS: InformationPackageFileKind[] = [InformationPackageFileKind.VKI_PROOF];

export async function getVersionInProjectUnsafe(projectId: string, versionId: string) {
  const version = await db.informationPackageVersion.findFirst({
    where: { id: versionId, offering: { projectId } },
    include: { offering: true },
  });
  if (!version) throw new Error('error.informationPackage.notFound');
  return version;
}

function revalidateOffering(offeringId: string, projectId: string) {
  revalidatePath(`/offerings/${offeringId}`);
  revalidatePath('/offerings');
  invalidateDashboardWidgetResultsCache(projectId);
}

/** A new Entwurf; optionally a copy of an earlier version's texts and files, also from another Emission. */
export async function createVersionUnsafe({
  projectId,
  offeringId,
  copyFromVersionId,
  userId,
}: {
  projectId: string;
  offeringId: string;
  copyFromVersionId?: string | null;
  userId: string;
}) {
  await requireAltfgComplianceUnsafe(projectId);
  const offering = await db.offering.findFirst({ where: { id: offeringId, projectId } });
  if (!offering) throw new Error('error.offering.notFound');
  const source = copyFromVersionId
    ? await db.informationPackageVersion.findFirst({
        where: { id: copyFromVersionId, offering: { projectId } },
        include: { files: true },
      })
    : null;
  if (copyFromVersionId && !source) throw new Error('error.informationPackage.notFound');

  const max = await db.informationPackageVersion.aggregate({ where: { offeringId }, _max: { number: true } });
  const version = await db.informationPackageVersion.create({
    data: {
      offeringId,
      number: (max._max.number ?? 0) + 1,
      changeSummary: source?.changeSummary ?? null,
      files: source
        ? {
            create: source.files
              .filter(
                (file) => !EDITABLE_WHEN_FROZEN_FILE_KINDS.includes(file.kind) && file.kind !== 'AUDIT_CONFIRMATION',
              )
              .map((file) => ({
                kind: file.kind,
                name: file.name,
                mimeType: file.mimeType,
                data: file.data,
                createdById: userId,
              })),
          }
        : undefined,
    },
  });

  await createAuditEntry(db, {
    entity: Entity.information_package_version,
    operation: Operation.CREATE,
    primaryKey: version.id,
    before: {},
    after: removeNullFields(version),
    context: getInformationPackageVersionContext(version, offering),
    projectId,
  });
  revalidateOffering(offeringId, projectId);
  return version;
}

/** Texts, Prüfvermerk and VKI date of an Entwurf; once valid, only the VKI date may change. */
export async function updateVersionUnsafe(
  projectId: string,
  versionId: string,
  data: InformationPackageVersionFormData,
) {
  const version = await getVersionInProjectUnsafe(projectId, versionId);
  const values = isVersionFrozen(version)
    ? { vkiSentAt: data.vkiSentAt ?? null }
    : {
        changeSummary: data.changeSummary || null,
        auditorName: data.auditorName || null,
        auditorFunction: data.auditorFunction || null,
        auditorAddress: data.auditorAddress || null,
        auditedAt: data.auditedAt ?? null,
        vkiSentAt: data.vkiSentAt ?? null,
      };
  const updated = await db.informationPackageVersion.update({ where: { id: version.id }, data: values });

  const { before, after } = getChangedFields<InformationPackageVersion>(
    pickWrittenFields<InformationPackageVersion>(version, values),
    values,
  );
  if (Object.keys(after).length > 0 || Object.keys(before).length > 0) {
    await createAuditEntry(db, {
      entity: Entity.information_package_version,
      operation: Operation.UPDATE,
      primaryKey: version.id,
      before,
      after,
      context: getInformationPackageVersionContext(version, version.offering),
      projectId,
    });
  }
  revalidateOffering(version.offeringId, projectId);
  return updated;
}

/**
 * Sets "gültig ab": from that day the version is handed out and frozen. Without a Prüfvermerk
 * this is blocked unless an override reason is given (logged).
 */
export async function publishVersionUnsafe({
  projectId,
  versionId,
  validFrom,
  overrideReason,
}: {
  projectId: string;
  versionId: string;
  validFrom: Date;
  overrideReason?: string | null;
}) {
  const version = await getVersionInProjectUnsafe(projectId, versionId);
  if (isVersionFrozen(version)) throw new Error('error.informationPackage.frozen');
  const reason = overrideReason?.trim() || null;
  const files = await db.informationPackageFile.findMany({ where: { versionId: version.id }, select: { kind: true } });
  const audited = hasAuditConfirmation({ ...version, files });
  if (!audited && !reason) {
    return { missingAudit: true as const };
  }

  const updated = await db.informationPackageVersion.update({ where: { id: version.id }, data: { validFrom } });
  await createAuditEntry(db, {
    entity: Entity.information_package_version,
    operation: Operation.UPDATE,
    primaryKey: version.id,
    before: {},
    after: { validFrom },
    context: {
      ...getInformationPackageVersionContext(version, version.offering),
      ...(!audited && reason && { overrideReason: reason }),
    },
    projectId,
  });
  revalidateOffering(version.offeringId, projectId);
  return { version: updated };
}

/** Only an Entwurf without Zustellnachweise can be deleted. */
export async function deleteVersionUnsafe(projectId: string, versionId: string) {
  const version = await getVersionInProjectUnsafe(projectId, versionId);
  if (isVersionFrozen(version)) throw new Error('error.informationPackage.frozen');
  const proofs = await db.proofOfDelivery.count({ where: { versionId: version.id } });
  if (proofs > 0) throw new Error('error.informationPackage.hasProofs');

  await db.informationPackageVersion.delete({ where: { id: version.id } });
  await createAuditEntry(db, {
    entity: Entity.information_package_version,
    operation: Operation.DELETE,
    primaryKey: version.id,
    before: removeNullFields(version),
    after: {},
    context: getInformationPackageVersionContext(version, version.offering),
    projectId,
  });
  revalidateOffering(version.offeringId, projectId);
}

function assertFileEditable(frozen: boolean, kind: InformationPackageFileKind) {
  if (frozen && !EDITABLE_WHEN_FROZEN_FILE_KINDS.includes(kind)) {
    throw new Error('error.informationPackage.frozen');
  }
}

export async function addVersionFileUnsafe({
  projectId,
  versionId,
  kind,
  name,
  base64Data,
  userId,
}: {
  projectId: string;
  versionId: string;
  kind: InformationPackageFileKind;
  name: string;
  base64Data: string;
  userId: string;
}) {
  const version = await getVersionInProjectUnsafe(projectId, versionId);
  assertFileEditable(isVersionFrozen(version), kind);
  const binary = Buffer.from(base64Data, 'base64');
  if (binary.byteLength > MAX_UPLOAD_BYTES) throw new Error('error.file.tooLarge');

  const file = await db.informationPackageFile.create({
    data: {
      versionId: version.id,
      kind,
      name,
      mimeType: sniffMimeType(binary) ?? UNKNOWN_FILE_MIME,
      data: new Uint8Array(binary),
      createdById: userId,
    },
    select: { id: true, kind: true, name: true },
  });
  await createAuditEntry(db, {
    entity: Entity.information_package_version,
    operation: Operation.UPDATE,
    primaryKey: version.id,
    before: {},
    after: { addedFile: { kind: file.kind, name: file.name } },
    context: getInformationPackageVersionContext(version, version.offering),
    projectId,
  });
  revalidateOffering(version.offeringId, projectId);
  return file;
}

export async function deleteVersionFileUnsafe(projectId: string, fileId: string) {
  const file = await db.informationPackageFile.findFirst({
    where: { id: fileId, version: { offering: { projectId } } },
    select: { id: true, kind: true, name: true, version: { include: { offering: true } } },
  });
  if (!file) throw new Error('error.informationPackage.notFound');
  assertFileEditable(isVersionFrozen(file.version), file.kind);

  await db.informationPackageFile.delete({ where: { id: file.id } });
  await createAuditEntry(db, {
    entity: Entity.information_package_version,
    operation: Operation.UPDATE,
    primaryKey: file.version.id,
    before: { removedFile: { kind: file.kind, name: file.name } },
    after: {},
    context: getInformationPackageVersionContext(file.version, file.version.offering),
    projectId,
  });
  revalidateOffering(file.version.offeringId, projectId);
}
