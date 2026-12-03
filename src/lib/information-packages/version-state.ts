import { endOfDay } from 'date-fns';

/** Lifecycle of an Infopaket-Version: Entwurf → Geprüft (Prüfvermerk) → gültig ab. */
export type InformationPackageVersionPhase = 'draft' | 'audited' | 'valid';

type VersionState = { auditedAt: Date | null; validFrom: Date | null };

export function versionPhase(version: VersionState): InformationPackageVersionPhase {
  if (version.validFrom) return 'valid';
  if (version.auditedAt) return 'audited';
  return 'draft';
}

/** A version with a "gültig ab" date may be handed out, so its content can no longer change. */
export function isVersionFrozen(version: Pick<VersionState, 'validFrom'>): boolean {
  return version.validFrom !== null;
}

/** The version valid on a day: the latest one whose "gültig ab" is on or before it, or null. */
export function versionValidOn<T extends { number: number; validFrom: Date | null }>(
  versions: T[],
  date: Date,
): T | null {
  const valid = versions.filter((version) => version.validFrom !== null && version.validFrom <= endOfDay(date));
  if (valid.length === 0) return null;
  return valid.reduce((latest, version) => {
    const latestFrom = latest.validFrom?.getTime() ?? 0;
    const from = version.validFrom?.getTime() ?? 0;
    if (from !== latestFrom) return from > latestFrom ? version : latest;
    return version.number > latest.number ? version : latest;
  });
}
